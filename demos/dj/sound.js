// Two records in, one mix out: filter, echo and crossfader, and the levels everything on the page listens to.
import { BEAT } from "./player.js";

const BANDS = [40, 110, 220, 480, 1300, 3600, 12000];

export class Sound {
  constructor(onState) {
    this.onState = onState;
    this.records = [null, null];
    this.levels = [0, 0];
    this.bands = [0, 0, 0, 0, 0, 0];
    this.peaks = [0.2, 0.2, 0.2, 0.2, 0.2, 0.2];
    this.floors = [0, 0, 0, 0, 0, 0];
    this.kick = 0;
    this.fade = 0.5;
    this.ctx = null;
  }
  // Everything is built and loaded before anyone presses play, so the press itself can be instant.
  prepare() {
    return (this.ready ??= this.build());
  }
  // Must be called from a tap or a key: browsers keep a page silent until then.
  wake() {
    const ready = this.prepare();
    if (this.ctx.state !== "running") this.ctx.resume();
    return ready;
  }
  async build() {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // so an iPhone's silent switch doesn't mute a page you asked for sound from
    const ctx = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
    await ctx.audioWorklet.addModule(new URL("./player.js", import.meta.url));
    const node = (this.node = new AudioWorkletNode(ctx, "decks", { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2] }));
    node.port.onmessage = ({ data }) => this.onState(data);
    const out = new GainNode(ctx, { gain: 0.9 });
    const limit = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 4, ratio: 14, attack: 0.002, release: 0.12 });
    this.meter = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0.35 });
    out.connect(limit).connect(this.meter).connect(ctx.destination);
    const echo = new GainNode(ctx, { gain: 1 });
    const delay = new DelayNode(ctx, { delayTime: BEAT * 0.75, maxDelayTime: 2 });
    const dull = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2600 });
    const thin = new BiquadFilterNode(ctx, { type: "highpass", frequency: 320 });
    const again = new GainNode(ctx, { gain: 0.68 });
    echo.connect(delay).connect(dull).connect(thin).connect(again).connect(delay);
    thin.connect(out);
    this.strips = [0, 1].map((i) => {
      const low = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 20000, Q: 1.1 });
      const high = new BiquadFilterNode(ctx, { type: "highpass", frequency: 20, Q: 1.1 });
      const send = new GainNode(ctx, { gain: 0 });
      const dry = new GainNode(ctx, { gain: 1 });
      const fade = new GainNode(ctx, { gain: this.gains()[i] });
      const meter = new AnalyserNode(ctx, { fftSize: 1024 });
      node.connect(low, i).connect(high).connect(dry).connect(fade).connect(out);
      high.connect(send).connect(echo);
      high.connect(meter);
      return { low, high, send, dry, fade, meter, wave: new Float32Array(1024) };
    });
    this.spectrum = new Uint8Array(this.meter.frequencyBinCount);
    [0, 1].forEach((i) => this.filter(i, this.filters?.[i] ?? 0));
  }
  // Kept once fetched, so a record can go back on without another download.
  fetch(url) {
    this.files ??= new Map();
    if (!this.files.has(url)) {
      const file = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))));
      file.catch(() => this.files.delete(url));
      this.files.set(url, file);
    }
    return this.files.get(url);
  }
  async load(deck, url, bars, pos) {
    await this.prepare();
    const wanted = (this.records[deck] = url);
    const audio = await this.ctx.decodeAudioData((await this.fetch(url)).slice(0));
    if (this.records[deck] !== wanted) return false;
    const l = audio.getChannelData(0);
    const r = audio.getChannelData(audio.numberOfChannels - 1);
    const data = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      data[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
      data[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
    }
    // Some browsers leave a few milliseconds of silence on the front of an MP3. The first beat says how much.
    let offset = 0;
    while (offset < 6000 && Math.abs(l[offset]) < 0.04) offset++;
    if (offset >= 6000) offset = 0;
    this.send({ type: "record", deck, data, rate: audio.sampleRate, offset, length: bars * BEAT * 4, pos }, [data.buffer]);
    return true;
  }
  send(message, transfer) {
    this.node?.port.postMessage(message, transfer);
  }
  gains() {
    const x = this.fade;
    return [x < 0.5 ? 1 : Math.cos((x - 0.5) * Math.PI), x > 0.5 ? 1 : Math.cos((0.5 - x) * Math.PI)].map((g) => Math.max(0, g));
  }
  crossfade(x) {
    this.fade = x;
    this.strips?.forEach((strip, i) => strip.fade.gain.setTargetAtTime(this.gains()[i], this.ctx.currentTime, 0.008));
  }
  // -1 takes the top off, 1 takes the bottom out, 0 leaves the record alone.
  filter(deck, x) {
    (this.filters ??= [0, 0])[deck] = x;
    if (!this.strips) return;
    const now = this.ctx.currentTime;
    this.strips[deck].low.frequency.setTargetAtTime(x < -0.03 ? 20000 * 0.006 ** -x : 20000, now, 0.015);
    this.strips[deck].high.frequency.setTargetAtTime(x > 0.03 ? 20 * 210 ** x : 20, now, 0.015);
  }
  echo(deck, on) {
    if (!this.strips) return;
    const now = this.ctx.currentTime;
    this.strips[deck].send.gain.setTargetAtTime(on ? 0.75 * this.gains()[deck] : 0, now, 0.01);
    this.strips[deck].dry.gain.setTargetAtTime(on ? 0.35 : 1, now, 0.03);
  }
  // Read once a frame. Everything comes back between 0 and 1.
  listen(dt) {
    if (!this.strips || this.ctx.state !== "running") return;
    const gains = this.gains();
    this.strips.forEach((strip, i) => {
      strip.meter.getFloatTimeDomainData(strip.wave);
      let sum = 0;
      for (const v of strip.wave) sum += v * v;
      const level = Math.min(1, Math.sqrt(sum / strip.wave.length) * 2.6) * gains[i];
      this.levels[i] += (level - this.levels[i]) * (1 - Math.exp(-dt / (level > this.levels[i] ? 0.012 : 0.14)));
    });
    this.meter.getByteFrequencyData(this.spectrum);
    const hz = this.ctx.sampleRate / 2 / this.spectrum.length;
    for (let b = 0; b < 6; b++) {
      const from = Math.max(1, Math.round(BANDS[b] / hz));
      const to = Math.max(from + 1, Math.round(BANDS[b + 1] / hz));
      let top = 0;
      for (let i = from; i < to; i++) top += this.spectrum[i];
      top = (top / (to - from) / 255) ** 1.6;
      // Measured against its own recent loudest and quietest, so every band keeps moving.
      this.peaks[b] = Math.max(top, this.peaks[b] - dt * 0.05, 0.12);
      this.floors[b] += (top - this.floors[b]) * (top < this.floors[b] ? 0.4 : 1 - Math.exp(-dt / 2.5));
      const v = Math.min(1, Math.max(0, (top - this.floors[b]) / Math.max(0.06, this.peaks[b] - this.floors[b])));
      this.bands[b] += (v - this.bands[b]) * (1 - Math.exp(-dt / (v > this.bands[b] ? 0.014 : 0.13)));
    }
    this.kick = this.bands[0] ** 2;
  }
}
