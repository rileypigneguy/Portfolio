// DJ Lou Pike: the hands on the decks, and everything on the page that answers to them.
import { Stage, armAt, grooveAt, partAt, REST, SPINDLE, PIVOT, VINYL, TOP, print } from "./scene.js";
import { Sound } from "./sound.js";
import { Deck, BAR, TURN } from "./player.js";
import { RECORDS } from "./records.js";

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const canvas = $("[data-stage]");
const hero = $(".hero");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const SIDES = ["Left", "Right"];

const stage = new Stage(canvas, { small: matchMedia("(max-width: 860px), (pointer: coarse)").matches });
const decks = [0, 1].map(() => ({ play: new Deck(), record: null, arm: REST, lift: 1, grab: null, loading: false, seek: null }));
const mix = { fade: 0.5, filter: [0, 0], echo: [false, false], sync: true, pitch: [0, 0] };
let live = false; // true once the worklet is reporting, and so in charge of the physics

const file = (id) => `/demos/dj/records/${id}.mp3`;
const sound = new Sound((states) => {
  live = true;
  states.forEach((s, i) => {
    const d = decks[i];
    if (d.seek == null) Object.assign(d.play, s);
  });
});
const tell = (i, values) => {
  Object.assign(decks[i].play, values);
  sound.send({ type: "set", deck: i, values });
};
const say = (text) => ($("[data-status]").textContent = text);

/* ---------- records ---------- */

function dress(i) {
  const d = decks[i];
  const r = d.record;
  const model = stage.decks[i];
  model.data.set(RECORDS[r].groove.split("").map((c) => (parseInt(c, 36) / 35) * 255));
  model.grooves.needsUpdate = true;
  model.label.material.map?.dispose();
  model.label.material.map = print(1.04, 1.04, (x) => {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, 1.04, 1.04);
    x.fillStyle = "#0b0a0e";
    // The two lamps, as two discs crossing.
    x.beginPath();
    x.arc(0.4, 0.29, 0.125, 0, 7);
    x.fill();
    x.lineWidth = 0.022;
    x.beginPath();
    x.arc(0.62, 0.29, 0.114, 0, 7);
    x.stroke();
    x.textAlign = "center";
    x.font = "800 .1px Anybody, sans-serif";
    x.fillText("Lou Pike", 0.52, 0.71);
    x.font = "600 .088px 'Familjen Grotesk', sans-serif";
    x.fillText(RECORDS[r].title, 0.52, 0.82);
    x.font = "500 .05px 'Familjen Grotesk', sans-serif";
    x.fillText("33⅓", 0.2, 0.55);
    x.fillText(`Side ${i ? "B" : "A"}`, 0.83, 0.55);
  }, 460);
  model.label.material.needsUpdate = true;
  stage.lamps[i].goal.set(RECORDS[r].lamp);
  $$(`[data-title="${i}"]`).forEach((t) => (t.textContent = RECORDS[r].title));
  $$("[data-put]").forEach((b) => {
    const on = decks[b.dataset.put]?.record === b.dataset.record;
    b.setAttribute("aria-pressed", on);
    b.textContent = `${on ? "On the left" : "Left"} deck`.replace(/left/i, (w) => (b.dataset.put === "1" ? (on ? "right" : "Right") : w));
  });
}
function put(i, id) {
  const d = decks[i];
  if (d.record === id) return;
  d.record = id;
  const start = RECORDS[id].cue * BAR;
  tell(i, { needle: false });
  Object.assign(d.play, { pos: start, length: 64 * BAR });
  d.lift = 1;
  dress(i);
  if (sound.ctx) fetchRecord(i);
}
async function fetchRecord(i) {
  const d = decks[i];
  const id = d.record;
  d.loading = true;
  buttons();
  try {
    const done = await sound.load(i, file(id), 64, RECORDS[id].cue * BAR);
    if (!done) return;
    d.loading = false;
    buttons();
    if (d.play.needle) tell(i, { needle: true });
  } catch {
    d.loading = false;
    stop(i);
    say(`${RECORDS[id].title} didn’t load. Check your connection and press play again.`);
    sound.records[i] = null;
  }
}
// The first tap anywhere on the decks turns the sound on.
async function wake() {
  const first = !sound.ctx;
  const ready = sound.wake();
  if (!first) return ready;
  root.classList.add("live");
  await ready;
  decks.forEach((d, i) => {
    const { ang, pos, rate, motor, needle, held, target, pitch, length } = d.play;
    sound.send({ type: "set", deck: i, values: { ang, pos, rate, motor, needle, held, target, pitch, length } });
    fetchRecord(i);
  });
  sound.crossfade(mix.fade);
}

/* ---------- what a deck does ---------- */

const running = (i) => decks[i].play.motor && decks[i].play.needle;
function start(i) {
  wake();
  tell(i, { motor: true, needle: true, thrown: false });
  // The other lamp stays on, but a record nobody can hear is no use.
  if (i && mix.fade < 0.2 && !running(0)) fade(0.5);
  if (!i && mix.fade > 0.8 && !running(1)) fade(0.5);
  buttons();
}
function stop(i) {
  tell(i, { motor: false, thrown: false });
  buttons();
}
const press = (i) => (running(i) ? stop(i) : start(i));
function fade(x) {
  mix.fade = clamp(x);
  sound.crossfade(mix.fade);
  $("[data-fade]").value = Math.round(mix.fade * 100);
  $$("[data-dock-fade]").forEach((f) => (f.value = Math.round(mix.fade * 100)));
}
function filter(i, x) {
  mix.filter[i] = Math.abs(x) < 0.05 ? 0 : clamp(x, -1, 1);
  sound.filter(i, mix.filter[i]);
  $(`[data-filter="${i}"]`).value = Math.round(mix.filter[i] * 100);
}
function echo(i, on) {
  mix.echo[i] = on;
  if (on) wake();
  sound.echo(i, on);
}
function speed(i, x) {
  const v = Math.abs(x) < 0.004 ? 0 : clamp(x, -0.08, 0.08);
  for (const k of mix.sync ? [0, 1] : [i]) {
    mix.pitch[k] = v;
    tell(k, { pitch: v });
    $(`[data-speed="${k}"]`).value = Math.round(v * 1000) / 10;
  }
}
function buttons() {
  for (const i of [0, 1]) {
    const on = running(i);
    stage.decks[i].sign.material.map = stage.decks[i].icons[on ? 1 : 0];
    $$(`[data-play="${i}"]`).forEach((b) => {
      b.textContent = on ? (decks[i].loading ? "Loading" : "Stop") : "Play";
      b.setAttribute("aria-label", `${on ? "Stop" : "Play"} the ${SIDES[i].toLowerCase()} record`);
    });
  }
  root.classList.toggle("playing", running(0) || running(1));
}
function hold(i, on) {
  const { play } = decks[i];
  if (on) {
    wake();
    auto.stop();
    tell(i, { held: true, target: play.ang, needle: true });
  } else tell(i, { held: false, thrown: true });
  buttons();
}
const drag = (i, by) => tell(i, { target: decks[i].play.target + by });

/* ---------- hands: mouse, pen and several fingers at once ---------- */

const hands = new Map();
const spot = (e) => {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
const turnOf = (i, x, y) => {
  const p = stage.on(x, y, stage.decks[i].g, VINYL);
  return [Math.atan2(p.z, p.x - SPINDLE), Math.hypot(p.z, p.x - SPINDLE)];
};
const armOf = (i, x, y) => {
  const p = stage.on(x, y, stage.decks[i].g, 0.95);
  return Math.atan2(p.z - PIVOT[1], p.x - PIVOT[0]);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function grab(e) {
  const [x, y] = spot(e);
  const what = stage.pick(x, y);
  if (!what) return;
  e.preventDefault();
  canvas.setPointerCapture?.(e.pointerId);
  const { name, deck: i } = what;
  const hand = { name, i, x, y };
  if (name === "record") {
    if (decks[i].grab !== null) return;
    decks[i].grab = e.pointerId;
    [hand.angle] = turnOf(i, x, y);
    hold(i, true);
  } else if (name === "arm") {
    auto.stop();
    wake();
    hand.off = wrap(decks[i].arm - armOf(i, x, y));
    hand.was = decks[i].play.needle;
    tell(i, { needle: false });
    decks[i].seek = decks[i].arm;
  } else if (name === "start") {
    auto.stop();
    press(i);
  } else if (name === "filter") {
    auto.stop();
    hand.from = mix.filter[i];
  } else if (name === "echo") {
    echo(i, true);
  } else if (name === "fader" || name === "speed") {
    auto.stop();
    slide(hand, x, y, true);
  }
  hands.set(e.pointerId, hand);
  canvas.style.cursor = "grabbing";
  root.classList.add("touched");
}
function slide(hand, x, y, first) {
  if (hand.name === "fader") {
    const p = stage.on(x, y, stage.mixer.g, TOP + 0.2);
    const at = stage.tall ? p.z / 0.76 + 0.5 : p.x / 1.7 + 0.5;
    if (first) hand.off = Math.abs(at - mix.fade) < 0.2 ? mix.fade - at : 0;
    fade(at + hand.off);
  } else {
    const p = stage.on(x, y, stage.decks[hand.i].g, TOP + 0.2);
    const at = ((p.z - 0.72) / 0.62) * 0.08;
    if (first) hand.off = Math.abs(at - mix.pitch[hand.i]) < 0.03 ? mix.pitch[hand.i] - at : 0;
    speed(hand.i, at + hand.off);
  }
}
function move(e) {
  const hand = hands.get(e.pointerId);
  const [x, y] = spot(e);
  if (!hand) {
    if (e.pointerType === "mouse") {
      const what = stage.pick(x, y);
      canvas.style.cursor = !what ? "" : what.name === "start" || what.name === "echo" ? "pointer" : "grab";
    }
    return;
  }
  const { name, i } = hand;
  if (name === "record") {
    const [angle, far] = turnOf(i, x, y);
    const by = wrap(angle - hand.angle);
    hand.angle = angle;
    if (far > 0.12) drag(i, by);
  } else if (name === "arm") {
    decks[i].seek = clamp(armOf(i, x, y) + hand.off, REST, grooveAt(1));
  } else if (name === "filter") {
    filter(i, hand.from + (x - hand.x + (hand.y - y)) / 130);
  } else if (name !== "echo" && name !== "start") slide(hand, x, y);
}
function letGo(e) {
  const hand = hands.get(e.pointerId);
  if (!hand) return;
  hands.delete(e.pointerId);
  canvas.style.cursor = "";
  const { name, i } = hand;
  if (name === "record") {
    decks[i].grab = null;
    hold(i, false);
  } else if (name === "arm") {
    const part = partAt(decks[i].seek);
    decks[i].seek = null;
    if (part > -0.02) {
      const pos = clamp(part, 0, 0.985) * 64 * BAR;
      decks[i].play.pos = pos;
      sound.send({ type: "jump", deck: i, pos });
      tell(i, { needle: true, motor: true, thrown: false });
    }
    buttons();
  } else if (name === "echo") echo(i, false);
}
canvas.addEventListener("pointerdown", grab);
canvas.addEventListener("pointermove", move);
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, letGo);
// A finger on a record turns it; a finger anywhere else still scrolls the page.
canvas.addEventListener("touchstart", (e) => {
  const r = canvas.getBoundingClientRect();
  for (const t of e.changedTouches) if (stage.pick(t.clientX - r.left, t.clientY - r.top)) return e.preventDefault();
}, { passive: false });
// Phones only allow sound once a finger has lifted.
for (const type of ["touchend", "click", "keydown"]) addEventListener(type, () => sound.ctx && sound.ctx.state !== "running" && sound.ctx.resume(), { passive: true });
canvas.addEventListener("dblclick", (e) => {
  const what = stage.pick(...spot(e));
  if (what?.name === "filter") filter(what.deck, 0);
  if (what?.name === "speed") speed(what.deck, 0);
});

/* ---------- the same controls for keyboards and screen readers ---------- */

$$("[data-play]").forEach((b) => b.addEventListener("click", () => (auto.stop(), press(+b.dataset.play))));
$("[data-fade]").addEventListener("input", (e) => (auto.stop(), fade(e.target.value / 100)));
$$("[data-dock-fade]").forEach((f) => f.addEventListener("input", () => (auto.stop(), fade(f.value / 100))));
$$("[data-filter]").forEach((f) => f.addEventListener("input", () => (auto.stop(), filter(+f.dataset.filter, f.value / 100))));
$$("[data-speed]").forEach((f) => f.addEventListener("input", () => (auto.stop(), speed(+f.dataset.speed, f.value / 100))));
$("[data-sync]").addEventListener("change", (e) => {
  mix.sync = e.target.checked;
  sound.send({ type: "sync", on: mix.sync });
  if (mix.sync) speed(0, mix.pitch[0]);
});
$$("[data-nudge]").forEach((b) => {
  const [i, way] = b.dataset.nudge.split(",").map(Number);
  let timer;
  const on = () => {
    if (timer) return;
    hold(i, true);
    timer = setInterval(() => drag(i, way * 0.16), 16);
  };
  const off = () => {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    hold(i, false);
  };
  b.addEventListener("keydown", (e) => (e.key === " " || e.key === "Enter") && (e.preventDefault(), on()));
  b.addEventListener("keyup", off);
  b.addEventListener("blur", off);
  b.addEventListener("pointerdown", on);
  b.addEventListener("pointerup", off);
});
$$("[data-next]").forEach((b) =>
  b.addEventListener("click", () => {
    auto.stop();
    const i = +b.dataset.next;
    const ids = Object.keys(RECORDS);
    let k = ids.indexOf(decks[i].record);
    do k = (k + 1) % ids.length;
    while (ids[k] === decks[1 - i].record);
    const was = running(i);
    put(i, ids[k]);
    if (was) start(i);
    say(`${RECORDS[ids[k]].title} is on the ${SIDES[i].toLowerCase()} deck.`);
  }),
);
$$("[data-put]").forEach((b) =>
  b.addEventListener("click", () => {
    auto.stop();
    const i = +b.dataset.put;
    const id = b.dataset.record;
    // One copy of each record: if it is on the other deck, the two swap.
    if (decks[1 - i].record === id) {
      const other = decks[i].record;
      const was = running(1 - i);
      put(1 - i, other);
      if (was) start(1 - i);
    }
    put(i, id);
    start(i);
    if (mix.fade !== 0.5) fade(i ? Math.max(0.5, mix.fade) : Math.min(0.5, mix.fade));
    say(`${RECORDS[id].title} is playing on the ${SIDES[i].toLowerCase()} deck.`);
  }),
);

/* ---------- the decks play a set by themselves ---------- */

const auto = {
  steps: null,
  clock: 0,
  slides: [],
  play(name) {
    this.stop();
    this.steps = SETS[name].map((s) => [...s]);
    this.clock = 0;
    this.slides = [];
    [0, 1].forEach((i) => (filter(i, 0), running(i) && stop(i)));
    this.name = name;
    $$("button[data-set]").forEach((b) => (b.textContent = b.dataset.set === name ? "Stop the set" : "Play this hour"));
    wake();
  },
  stop() {
    if (!this.steps) return;
    this.steps = null;
    this.name = null;
    $$("button[data-set]").forEach((b) => (b.textContent = "Play this hour"));
  },
  tick() {
    // Timed by the sound itself, so the mix lands on the music however slowly the page is drawing.
    const heard = sound.ctx?.currentTime ?? 0;
    const dt = heard - (this.heard ?? heard);
    this.heard = heard;
    if (!this.steps || !live) return;
    // Hold the clock while a record is still on its way.
    if (decks.some((d) => d.loading && d.play.needle)) return;
    this.clock += (dt / BAR) * (1 + mix.pitch[0]);
    while (this.steps.length && this.steps[0][0] <= this.clock) {
      const [bar, what, i, value, bars] = this.steps.shift();
      if (what === "put") put(i, value);
      if (what === "start") start(i);
      if (what === "stop") stop(i);
      if (what === "echo") echo(i, value);
      if (what === "fade") this.slides.push({ from: mix.fade, to: value, at: bar, bars, set: fade });
      if (what === "filter") this.slides.push({ from: mix.filter[i], to: value, at: bar, bars, set: (x) => filter(i, x) });
      if (what === "end") return this.stop();
    }
    this.slides = this.slides.filter((s) => {
      const t = clamp((this.clock - s.at) / Math.max(s.bars, 0.01));
      s.set(s.from + (s.to - s.from) * t * t * (3 - 2 * t));
      return t < 1;
    });
  },
};
// [bar, what, deck, value, over how many bars]
const blend = (at, from, to, next) => [
  [at - 6, "put", to, next],
  [at, "filter", to, 0.75, 0],
  [at + 0.05, "start", to],
  [at + 0.1, "fade", null, 0.5, 6],
  [at + 7, "filter", to, 0, 5],
  [at + 8, "filter", from, -0.55, 6],
  [at + 12, "fade", null, to, 6],
  [at + 17, "echo", from, true],
  [at + 18, "echo", from, false],
  [at + 18.2, "stop", from],
  [at + 20, "filter", from, 0, 0],
];
const set = (first, second, third) => [
  [0, "put", 0, first],
  [0, "put", 1, second],
  [0, "fade", null, 0, 0.5],
  [0, "start", 0],
  ...blend(12, 0, 1, second),
  ...blend(44, 1, 0, third),
  [76, "end"],
];
const SETS = { doors: set("paddling-pool", "box-fan", "step-ladder"), floor: set("folding-chair", "milk-crate", "box-fan"), last: set("step-ladder", "extension-cord", "milk-crate") };
$$("button[data-set]").forEach((b) =>
  b.addEventListener("click", () => {
    if (auto.name === b.dataset.set) return auto.stop();
    auto.play(b.dataset.set);
    hero.scrollIntoView();
    say("The decks are playing a set by themselves. Touch anything to take over.");
  }),
);

/* ---------- every frame ---------- */

let seen = true;
let last = 0;
let slow = 0;
let frames = 0;
const parts = Array(9).fill(1);
const talls = Array(9).fill(0.4);
const pointer = { x: 0, y: 0 };

function step(dt, now) {
  sound.listen(dt);
  auto.tick();
  const gains = sound.gains();
  const quiet = !sound.ctx;
  decks.forEach((d, i) => {
    const { play } = d;
    if (!live) for (let n = 0; n < 4; n++) play.step(dt / 4);
    // The arm: carried by a hand, riding the groove, or parked.
    const goal = d.seek ?? (play.needle ? grooveAt(play.pos / (64 * BAR)) : REST);
    const far = Math.abs(goal - d.arm);
    const up = d.seek != null || !play.needle || far > 0.03 ? 1 : 0;
    d.arm += (goal - d.arm) * (1 - Math.exp(-dt / (d.seek != null ? 0.03 : up ? 0.13 : 0.05)));
    d.lift += (up - d.lift) * (1 - Math.exp(-dt / 0.09));
    // How hard the record is being pushed about shows as the lamp swinging.
    const push = clamp((play.rate - (play.motor && !play.held ? 1 + play.pitch : 0)) * (play.held || play.thrown ? 1 : 0), -6, 6);
    const lamp = stage.lamps[i];
    const sway = still.matches ? 0 : Math.sin(now / 2600 + i * 2.1) * (quiet ? 0.16 : 0.07);
    lamp.speed += ((sway + push * 0.17 - lamp.swing) * 90 - lamp.speed * 13) * dt;
    lamp.swing += lamp.speed * dt;
    const beat = still.matches ? 0 : sound.levels[i];
    lamp.low += (beat * (0.35 + 0.65 * sound.kick) * 1.25 - lamp.low) * (1 - Math.exp(-dt / 0.045));
    const lit = 0.1 + 0.9 * Math.sin((gains[i] * Math.PI) / 2);
    lamp.power += (lit * (1 + 0.1 * beat) - lamp.power) * (1 - Math.exp(-dt / 0.07));
  });
}
function show(dt) {
  decks.forEach((d, i) => {
    const m = stage.decks[i];
    m.platter.rotation.y = -d.play.ang;
    m.vinyl.uniforms.turn.value = -d.play.ang;
    m.arm.rotation.y = -d.arm;
    m.arm.rotation.z = d.lift * 0.05;
    m.arm.position.y = 0.955 + d.lift * 0.03;
    m.speed.position.z = 0.72 + (mix.pitch[i] / 0.08) * 0.62;
    const color = stage.lamps[i].color;
    stage.mixer.knobs[i].rotation.y = -mix.filter[i] * 2.3;
    const pad = stage.mixer.pads[i];
    pad.material.emissive.copy(color);
    pad.material.emissiveIntensity = mix.echo[i] ? 0.9 : 0;
    pad.position.y = TOP - (mix.echo[i] ? 0.07 : 0);
    const on = Math.round(clamp(sound.levels[i] * 1.5) * 14);
    for (let k = 0; k < 14; k++) {
      const l = stage.mixer.lights[i * 14 + k].material;
      l.emissive.copy(color);
      l.emissiveIntensity = k < on ? 1 : 0;
    }
  });
  stage.throwOf(mix.fade);
  // Each letter listens to its own slice of the sound, low notes on the left.
  const move = still.matches ? 0 : 1;
  for (let k = 0; k < parts.length; k++) {
    const at = (k * 5) / (parts.length - 1);
    const low = Math.floor(at);
    const v = (sound.bands[low] + ((sound.bands[low + 1] ?? 0) - sound.bands[low]) * (at - low)) * move;
    parts[k] += (0.7 + v * v * 2.1 - parts[k]) * (1 - Math.exp(-dt / 0.05));
    talls[k] += ((stage.tall ? 0.34 : 0.5) + v * v * (stage.tall ? 0.22 : 0.4) - talls[k]) * (1 - Math.exp(-dt / 0.04));
  }
  stage.spell(parts, talls);
  const ease = 1 - Math.exp(-dt / 0.35);
  stage.look.x += (pointer.x - stage.look.x) * ease;
  stage.look.y += (pointer.y - stage.look.y) * ease;
  stage.frame();
  stage.draw();
}
let painted = "";
function page() {
  // The rest of the page stands under the same two lamps.
  const c = stage.paint();
  const [a, b] = stage.lamps;
  const next = [c.both, c.a, c.b, c.none, (10 + a.low * 13).toFixed(1), (10 + b.low * 13).toFixed(1), (-a.swing * 22).toFixed(1), (-b.swing * 22).toFixed(1), a.power.toFixed(2), b.power.toFixed(2)];
  const text = next.join();
  if (text === painted) return;
  painted = text;
  ["--both", "--a", "--b", "--none", "--long-a", "--long-b", "--swing-a", "--swing-b", "--power-a", "--power-b"].forEach((k, i) => root.style.setProperty(k, next[i]));
}
const discs = $$("[data-disc]");
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  step(dt, now);
  stage.light(dt);
  page();
  if (seen) {
    show(dt);
    // If the machine can't keep up, draw fewer dots rather than fewer frames.
    if (dt > 0.03) slow++;
    if (++frames > 90) {
      if (slow > 45 && (stage.quality ?? 1) > 0.55) {
        stage.quality = (stage.quality ?? 1) * 0.78;
        lay();
      }
      frames = slow = 0;
    }
  } else discs.forEach((disc) => (disc.style.rotate = `${decks[disc.dataset.disc].play.ang}rad`));
}
function lay() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const tall = w / h < 1;
  const px = (name) => $(name)?.offsetHeight ?? 0;
  stage.arrange(w, h, { top: px(".top") + (tall ? 0 : 6), bottom: tall ? 6 : px(".under") + 12, side: tall ? 10 : Math.max(24, w * 0.03) });
}
new ResizeObserver(() => {
  lay();
  if (still.matches) stage.draw();
}).observe(canvas);
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  root.classList.toggle("below", !seen);
}).observe(canvas);
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || still.matches || hands.size) return;
  pointer.x = (e.clientX / innerWidth - 0.5) * -1.6;
  pointer.y = (e.clientY / innerHeight - 0.5) * -1.2;
}, { passive: true });

// The small records in the bar at the bottom can be dragged as well.
discs.forEach((disc) => {
  const i = +disc.dataset.disc;
  let from;
  const angle = (e) => {
    const r = disc.getBoundingClientRect();
    return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
  };
  disc.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    disc.setPointerCapture(e.pointerId);
    from = angle(e);
    hold(i, true);
  });
  disc.addEventListener("pointermove", (e) => {
    if (from === undefined) return;
    const to = angle(e);
    drag(i, wrap(to - from));
    from = to;
  });
  for (const type of ["pointerup", "pointercancel"]) disc.addEventListener(type, () => from !== undefined && ((from = undefined), hold(i, false)));
});

await Promise.allSettled([document.fonts.load("800 20px Anybody"), document.fonts.load("600 20px 'Familjen Grotesk'")]);
lay();
put(0, "folding-chair");
put(1, "extension-cord");
stage.lamps.forEach((l) => l.color.copy(l.goal));
decks[0].play.ang = 5.6;
decks[1].play.ang = 0.9;
// The platters are already turning with the needles up, as they would be before a set.
if (!still.matches) decks.forEach((d) => Object.assign(d.play, { motor: true, rate: 1 }));
fade(0.5);
buttons();
root.classList.add("ready");
// Have the two records waiting, so the first press plays at once.
if (!navigator.connection?.saveData) setTimeout(() => decks.forEach((d) => sound.fetch(file(d.record)).catch(() => {})), 1200);
requestAnimationFrame(frame);
// For testing and for filming the page.
window.lou = { stage, decks, sound, mix, auto, put, start, stop, fade, filter, speed, hold, drag };
