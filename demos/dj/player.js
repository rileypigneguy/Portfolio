// One turntable, and the audio worklet that plays two of them.
// The page also imports Deck, so the platters can turn before there is any sound.

export const BEAT = 60 / 126; // every record is cut at 126 beats a minute
export const BAR = BEAT * 4;
export const TURN = (100 / 3 / 60) * Math.PI * 2; // radians a second at 33⅓

const ease = (dt, time) => 1 - Math.exp(-dt / time);

export class Deck {
  constructor() {
    this.ang = 0; // where the platter has turned to
    this.pos = 0; // seconds into the record
    this.rate = 0; // 1 is full speed, negative is backwards
    this.motor = false;
    this.needle = false;
    this.held = false;
    this.target = 0; // the angle the hand has pulled the record to
    this.pitch = 0;
    this.length = 0;
    this.thrown = false;
  }
  step(dt) {
    if (this.held) {
      // The record follows the hand like something with weight: quickly, but never instantly.
      const wanted = (this.target - this.ang) / (TURN * 0.024);
      this.rate += (Math.max(-14, Math.min(14, wanted)) - this.rate) * ease(dt, 0.007);
    } else {
      const goal = this.motor ? 1 + this.pitch : 0;
      // The motor pulls it up to speed; the brake stops it in about a second; a spun record coasts.
      const time = this.motor ? 0.17 : this.thrown ? 1.5 : 0.32;
      this.rate += (goal - this.rate) * ease(dt, time);
      if (!this.motor && Math.abs(this.rate) < 0.004) this.rate = 0;
    }
    this.ang += this.rate * TURN * dt;
    if (this.needle && this.length) {
      this.pos += this.rate * dt;
      if (this.pos >= this.length) this.pos -= this.length; // the last bar runs into the first
      if (this.pos < 0) this.pos = 0;
    }
  }
}

if (globalThis.registerProcessor) {
  const SLICE = 32;
  const FADE = 0.012;

  class Voice extends Deck {
    constructor() {
      super();
      this.data = null; // Int16, left and right interleaved
      this.dataRate = 44100;
      this.offset = 0;
      this.old = 0;
      this.fade = 0;
      this.loud = 0;
      this.relock = false;
    }
    read(seconds, side) {
      const data = this.data;
      const at = seconds * this.dataRate + this.offset;
      const i = Math.floor(at);
      const t = at - i;
      const last = data.length / 2 - 3;
      if (i < 1 || i > last) return 0;
      const j = i * 2 + side;
      const a = data[j - 2];
      const b = data[j];
      const c = data[j + 2];
      const d = data[j + 4];
      return (b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) / 32768;
    }
    jump(to) {
      this.old = this.pos;
      this.fade = FADE;
      this.pos = to;
    }
    render(left, right, from, rate) {
      const dt = 1 / rate;
      // A cartridge is as loud as the groove is fast, so a slow drag is quiet and a stopped record silent.
      const loud = this.needle && this.data ? Math.min(1, Math.abs(this.rate) * 1.6) : 0;
      let pos = this.pos;
      this.step(SLICE * dt);
      if (!this.data) return;
      const move = this.needle ? this.rate * dt : 0;
      const step = (loud - this.loud) / SLICE;
      for (let i = from; i < from + SLICE; i++) {
        pos += move;
        this.loud += step;
        let l = this.read(pos, 0);
        let r = this.read(pos, 1);
        if (this.fade > 0) {
          const k = this.fade / FADE;
          this.old += move;
          l += (this.read(this.old, 0) - l) * k;
          r += (this.read(this.old, 1) - r) * k;
          this.fade -= dt;
        }
        left[i] = l * this.loud;
        right[i] = r * this.loud;
      }
      this.loud = loud;
    }
  }

  class Decks extends AudioWorkletProcessor {
    constructor() {
      super();
      this.decks = [new Voice(), new Voice()];
      this.sync = true;
      this.count = 0;
      this.port.onmessage = ({ data }) => {
        const deck = this.decks[data.deck];
        if (data.type === "set") {
          Object.assign(deck, data.values);
          if ("needle" in data.values || "held" in data.values || "motor" in data.values) deck.relock = true;
        } else if (data.type === "jump") {
          deck.jump(data.pos);
          deck.relock = true;
        } else if (data.type === "record") Object.assign(deck, { data: data.data, dataRate: data.rate, offset: data.offset, length: data.length, pos: data.pos, fade: 0 });
        else if (data.type === "sync") this.sync = data.on;
      };
    }
    // After a scratch or a start, put the record back on the beat of the other one.
    keepTime(deck, other) {
      if (!deck.relock || deck.held || !deck.motor || !deck.needle || Math.abs(deck.rate - 1 - deck.pitch) > 0.004) return;
      deck.relock = false;
      if (!this.sync || !other.motor || !other.needle || other.held || other.relock || !other.data) return;
      let off = (deck.pos - other.pos) % BAR;
      if (off > BAR / 2) off -= BAR;
      if (off < -BAR / 2) off += BAR;
      if (Math.abs(off) > 0.0005) deck.jump(deck.pos - off < 0 ? deck.pos - off + BAR : deck.pos - off);
    }
    process(_, outputs) {
      const [a, b] = this.decks;
      const size = outputs[0][0].length;
      for (let i = 0; i < size; i += SLICE) {
        a.render(outputs[0][0], outputs[0][1], i, sampleRate);
        b.render(outputs[1][0], outputs[1][1], i, sampleRate);
        this.keepTime(a, b);
        this.keepTime(b, a);
      }
      this.count += size;
      if (this.count >= 512) {
        this.count = 0;
        this.port.postMessage(this.decks.map(({ ang, pos, rate }) => ({ ang, pos, rate })));
      }
      return true;
    }
  }
  registerProcessor("decks", Decks);
}
