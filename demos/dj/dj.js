// DJ Gorse: the hands on the decks, and everything on the page that answers to them.
import { grooveAt, partAt, REST } from "./stage.js";
import { Projection } from "./projection.js";
import { Sound } from "./sound.js";
import { Deck, BAR } from "./player.js";
import { RECORDS } from "./records.js";

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const canvas = $("[data-stage]");
const hero = $(".hero");
const surface = $("[data-surface]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const SIDES = ["Left", "Right"];
// On the portfolio this page also runs on the little screen in a picture. There it fetches the records
// only once the mouse has come, and when the mouse leaves it goes quiet and stops drawing.
const screen_ = self !== top && frameElement?.closest(".screen");

let stage;
try {
  stage = new Projection(canvas);
} catch {
  // Without WebGL the opening screen is a still picture, and the buttons still play the records.
  root.classList.add("still");
}
const decks = [0, 1].map(() => ({ play: new Deck(), record: null, arm: REST, lift: 1, still: 1, turn: 0, off: 0, grab: null, loading: true, wanted: false, seek: null }));
const mix = { fade: 0.5, filter: [0, 0], echo: [false, false], sync: true, pitch: [0, 0] };
let tried = false;
let intro = Boolean(stage); // until something plays, the left record is one big button
let woken = false;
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
  const r = decks[i].record;
  stage?.groove(i, RECORDS[r].groove.split("").map((c) => (parseInt(c, 36) / 35) ** 1.5 * 255));
  $$(`[data-title="${i}"]`).forEach((t) => (t.textContent = RECORDS[r].title));
  $$("[data-put]").forEach((b) => b.setAttribute("aria-pressed", decks[b.dataset.put]?.record === b.dataset.record));
}
function put(i, id) {
  const d = decks[i];
  if (d.record === id) return;
  d.record = id;
  const start = RECORDS[id].cue * BAR;
  tell(i, { needle: false });
  Object.assign(d.play, { pos: start, length: 64 * BAR });
  d.lift = 1;
  d.loading = true;
  dress(i);
  if (sound.ctx) fetchRecord(i);
}
async function fetchRecord(i) {
  const d = decks[i];
  const id = d.record;
  d.loading = true;
  d.failed = false;
  buttons();
  try {
    const done = await sound.load(i, file(id), 64, RECORDS[id].cue * BAR);
    if (!done) return;
    d.loading = false;
    if (d.wanted) tell(i, { motor: true, needle: true });
    d.wanted = false;
    buttons();
  } catch {
    if (d.record !== id) return;
    d.failed = true;
    sound.records[i] = null;
    if (!running(i)) return;
    tried = true;
    stop(i);
    say(`${RECORDS[id].title} didn’t load. Check your connection and press play again.`);
  }
}
// The sound is built and both records are loaded ahead of time, silently.
let prepared;
const prepare = () =>
  (prepared ??= sound.prepare().then(() => {
    decks.forEach((d, i) => {
      const { ang, pos, rate, motor, needle, held, target, pitch, length } = d.play;
      sound.send({ type: "set", deck: i, values: { ang, pos, rate, motor, needle, held, target, pitch, length } });
    });
    sound.crossfade(mix.fade);
    // The left one first: that is what the big button plays.
    return fetchRecord(0).then(() => fetchRecord(1));
  }));
// The first tap on anything that makes a noise turns the sound on.
function wake() {
  if (!woken) prepare();
  sound.wake();
  woken = true;
  root.classList.add("live");
}

/* ---------- what a deck does ---------- */

// A record that is still on its way counts as on, but doesn't turn until it can be heard.
const running = (i) => (decks[i].play.motor || decks[i].wanted) && decks[i].play.needle;
function start(i) {
  wake();
  const d = decks[i];
  d.wanted = d.loading;
  if (d.failed) fetchRecord(i);
  tell(i, { motor: !d.loading, needle: true, thrown: false });
  // A record nobody can hear is no use.
  if (i && mix.fade < 0.2 && !running(0)) fade(0.5);
  if (!i && mix.fade > 0.8 && !running(1)) fade(0.5);
  buttons();
}
function stop(i) {
  decks[i].wanted = false;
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
    if (stage) stage.on[i] = on ? 1 : 0;
    $$(`[data-play="${i}"]`).forEach((b) => {
      b.textContent = on ? (decks[i].loading ? "loading" : "stop") : "play";
      b.setAttribute("aria-label", `${on ? "Stop" : "Play"} the ${SIDES[i].toLowerCase()} record`);
    });
  }
  // A record that is on a deck sits further out of its sleeve, and turns while it plays.
  $$("[data-sleeve]").forEach((li) => {
    const i = decks.findIndex((d) => d.record === li.dataset.sleeve);
    li.toggleAttribute("data-on", i >= 0);
    li.toggleAttribute("data-turning", i >= 0 && running(i));
    $$("[data-put]", li).forEach((b) => (b.textContent = `${+b.dataset.put === i ? "on the " : ""}${SIDES[b.dataset.put].toLowerCase()} deck`));
  });
  root.classList.toggle("playing", running(0) || running(1));
  if (intro) {
    $("[data-press-text]").textContent = running(0) ? "loading" : tried && decks[0].failed ? "try again" : "press play";
    if (decks.some((d) => d.play.motor || d.play.held)) intro = false;
  }
  root.classList.toggle("intro", intro);
}
let touched = false;
function hold(i, on) {
  const { play } = decks[i];
  if (on) {
    wake();
    auto.stop();
    tell(i, { held: true, target: play.ang, needle: true });
  } else {
    tell(i, { held: false, thrown: true });
    // The first record anyone touches carries on by itself.
    if (!touched && !decks.some((d) => d.play.motor)) start(i);
    touched = true;
  }
  buttons();
}
const drag = (i, by) => tell(i, { target: decks[i].play.target + by });

/* ---------- hands: mouse, pen and several fingers at once ---------- */

const hands = new Map();
const spot = (e) => {
  const r = hero.getBoundingClientRect();
  return stage.flat(e.clientX - r.left, e.clientY - r.top);
};
const turnOf = (i, x, y) => [Math.atan2(y - stage.deck[i].y, x - stage.deck[i].x), Math.hypot(y - stage.deck[i].y, x - stage.deck[i].x) / stage.R];
const armOf = (i, x, y) => {
  const [px, py] = stage.pivot(i);
  return Math.atan2(y - py, x - px);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function grab(e) {
  const [x, y] = spot(e);
  const what = stage.pick(x, y);
  // A mouse on the bare wall cuts into it.
  if (!what && e.pointerType === "mouse" && e.button === 0) {
    e.preventDefault();
    surface.setPointerCapture?.(e.pointerId);
    hands.set(e.pointerId, { name: "wall", x, y });
    return;
  }
  if (!what) return;
  e.preventDefault();
  surface.setPointerCapture?.(e.pointerId);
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
  } else if (name === "fader") {
    auto.stop();
    slide(hand, x, y, true);
  }
  hands.set(e.pointerId, hand);
  surface.style.cursor = "grabbing";
  root.classList.add("touched");
}
function slide(hand, x, y, first) {
  const at = (x - stage.fader[0]) / stage.faderWide + 0.5;
  if (first) hand.off = Math.abs(at - mix.fade) < 0.2 ? mix.fade - at : 0;
  fade(at + hand.off);
}
function move(e) {
  const hand = hands.get(e.pointerId);
  const [x, y] = spot(e);
  if (!hand) {
    if (e.pointerType === "mouse") {
      const what = stage.pick(x, y);
      surface.style.cursor = !what ? "crosshair" : what.name === "start" || what.name === "echo" ? "pointer" : "grab";
    }
    return;
  }
  const { name, i } = hand;
  if (name === "wall") {
    // The blade shakes a little, so a line is never quite clean.
    const to = [x + (Math.random() - 0.5) * 0.8, y + (Math.random() - 0.5) * 0.8];
    stage.carve([hand.x, hand.y], to);
    [hand.x, hand.y] = to;
  } else if (name === "record") {
    const [angle, far] = turnOf(i, x, y);
    const by = wrap(angle - hand.angle);
    hand.angle = angle;
    if (far > 0.12) drag(i, by);
  } else if (name === "arm") {
    decks[i].seek = clamp(armOf(i, x, y) + hand.off, REST, grooveAt(1));
  } else if (name === "filter") {
    filter(i, hand.from + (x - hand.x + (hand.y - y)) / 130);
  } else if (name === "fader") slide(hand, x, y);
}
function letGo(e) {
  const hand = hands.get(e.pointerId);
  if (!hand) return;
  hands.delete(e.pointerId);
  surface.style.cursor = "";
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
if (stage) surface.addEventListener("pointerdown", grab);
if (stage) surface.addEventListener("pointermove", move);
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) surface.addEventListener(type, letGo);
// A finger on a record turns it; a finger anywhere else still scrolls the page.
surface.addEventListener("touchstart", (e) => {
  if (!stage) return;
  const r = hero.getBoundingClientRect();
  for (const t of e.changedTouches) if (stage.pick(...stage.flat(t.clientX - r.left, t.clientY - r.top))) return e.preventDefault();
}, { passive: false });
// Phones only allow sound once a finger has lifted.
for (const type of ["touchend", "click", "keydown"]) addEventListener(type, () => woken && sound.ctx.state !== "running" && sound.ctx.resume(), { passive: true });
surface.addEventListener("dblclick", (e) => {
  if (!stage) return;
  const what = stage.pick(...spot(e));
  if (what?.name === "filter") filter(what.deck, 0);
});

/* ---------- the same controls for keyboards and screen readers ---------- */

$("[data-press]").addEventListener("click", () => running(0) || start(0));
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
    $$("button[data-set]").forEach((b) => (b.textContent = b.dataset.set === name ? "stop" : "play"));
    wake();
  },
  stop() {
    if (!this.steps) return;
    this.steps = null;
    this.name = null;
    $$("button[data-set]").forEach((b) => (b.textContent = "play"));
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
    say("The decks are playing by themselves. Touch anything to take over.");
  }),
);

/* ---------- every frame ---------- */

let seen = true;
let last = 0;
let slow = 0;
let frames = 0;
let heroTop = 0;
let neg = 0;
let pulled = 0;
let inverted = false;
let turned = 0;
let sway = 0;
let swaying = 0;
const FULL = Math.PI * 2;
const pointer = { x: 0, y: 0 };

function step(dt, now) {
  sound.listen(dt);
  auto.tick();
  let backwards = 0;
  let push = 0;
  decks.forEach((d, i) => {
    const { play } = d;
    if (!live) for (let n = 0; n < 4; n++) play.step(dt / 4);
    // The arm: carried by a hand, riding the groove, or parked.
    const goal = d.seek ?? (play.needle ? grooveAt(play.pos / (64 * BAR)) : REST);
    const up = d.seek != null || !play.needle || Math.abs(goal - d.arm) > 0.03 ? 1 : 0;
    d.arm += (goal - d.arm) * (1 - Math.exp(-dt / (d.seek != null ? 0.03 : up ? 0.13 : 0.05)));
    d.lift += (up - d.lift) * (1 - Math.exp(-dt / 0.09));
    // A record left alone settles the right way up, and the name is whole again.
    const resting = !play.motor && !play.held && play.rate === 0;
    d.still = resting ? d.still + dt : 0;
    if (d.still > 0.35) {
      const away = play.ang + d.off;
      d.off += (Math.round(away / FULL) * FULL - away) * (1 - Math.exp(-dt / 0.45));
    }
    const was = d.turn;
    if (stage) stage.hands[i] = play.held || play.thrown;
    d.turn = play.ang + d.off;
    // How fast is it being pulled backwards, in turns of a playing record?
    if (play.held || play.thrown) backwards = Math.max(backwards, clamp(((was - d.turn) / dt / 3.4) * 1.4, 0, 1));
    // Scratching wears the groove under the needle.
    if (stage && play.needle && !up && (play.held || play.thrown) && Math.abs(d.turn - was) > 0.004) stage.wear(i, was, d.turn);
    if (play.held || play.thrown) push += clamp(play.rate - (play.motor ? 1 : 0), -5, 5);
  });
  // A record pulled backwards turns the picture to its negative. It can turn only about once
  // a second, however fast the scratching, so it never flickers.
  pulled += ((still.matches ? 0 : backwards) - pulled) * (1 - Math.exp(-dt / 0.16));
  if (now - turned > 550 && (inverted ? pulled < 0.12 : pulled > 0.4)) {
    inverted = !inverted;
    turned = now;
  }
  neg += ((inverted ? 1 : 0) - neg) * (1 - Math.exp(-dt / 0.09));
  // Pushing a record about sets the light swinging.
  swaying += ((still.matches ? 0 : push * 0.05) - sway) * 60 * dt - swaying * 7 * dt;
  sway += swaying * dt;
}
function show(dt, now) {
  const quiet = still.matches;
  decks.forEach((d, i) => {
    stage.turn[i] = d.turn;
    stage.arm[i] = d.arm;
    stage.lift[i] = d.lift;
    stage.knobs[i] = mix.filter[i] * 2.3;
    stage.pads[i] = mix.echo[i] ? 1 : 0;
    stage.loud[i] = quiet ? 0 : sound.levels[i];
  });
  stage.intro += ((intro ? 1 : 0) - stage.intro) * (quiet ? 1 : 1 - Math.exp(-dt / 0.11));
  stage.fade = mix.fade;
  stage.neg = neg;
  stage.quiet = quiet;
  stage.bands = quiet ? [0, 0, 0, 0, 0, 0] : sound.bands;
  stage.kick = quiet ? 0 : sound.kick;
  stage.power = 1 + stage.kick * 0.16;
  const ease = 1 - Math.exp(-dt / 0.5);
  const drift = quiet ? 0 : Math.sin(now / 5200) * 0.05;
  stage.light.x += (pointer.x + drift + sway - stage.light.x) * ease;
  stage.light.y += (pointer.y - Math.abs(sway) * 0.3 - stage.light.y) * ease;
  if (Math.abs(sway) > 0.01) stage.light.x += sway * dt * 2;
  const y = scrollY;
  for (const [key, box] of cuts) stage.words[key] = [box[0], box[1] - y, box[2], box[3]];
  stage.draw(now, y, heroTop - y);
}
let shown = -1;
let awake = false;
let rest = 0; // when to stop drawing, once the mouse has left
function frame(now) {
  requestAnimationFrame(frame);
  if (screen_) {
    const live = screen_.matches(".live");
    if (live && !awake) prepare();
    if (!live && awake) {
      auto.stop();
      for (const i of [0, 1]) if (running(i)) stop(i);
    }
    if (live !== awake || !rest) rest = now + 2000;
    awake = live;
    // Nor while the picture is zooming, which needs the graphics card to itself.
    if (screen_.matches(".waking") || (!live && now > rest)) return;
  }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  step(dt, now);
  const n = Math.round(neg * 50) / 50;
  if (n !== shown) root.style.setProperty("--neg", (shown = n));
  if (!stage) return;
  // Away from the decks, with nothing playing, half the frames are plenty.
  if (!seen && !root.classList.contains("playing") && frames++ % 2) return;
  show(dt, now);
  // If the machine can't keep up, draw fewer dots rather than fewer frames.
  if (dt > 0.03) slow++;
  if (++frames > 90) {
    if (slow > 45 && stage.quality > 0.65) {
      stage.quality *= 0.8;
      lay();
    }
    frames = slow = 0;
  }
}
const cuts = new Map();
function lay() {
  if (!stage) return;
  heroTop = hero.getBoundingClientRect().top + scrollY;
  const w = hero.clientWidth;
  const h = hero.clientHeight;
  stage.arrange({ view: [canvas.clientWidth, canvas.clientHeight], hero: [w, h] });
  $$("[data-cut]").forEach((el) => {
    const r = el.getBoundingClientRect();
    cuts.set(el.dataset.cut, [r.left, r.top + scrollY, r.width, r.height]);
  });
  if (last) show(0.001, performance.now()); // a resized canvas is empty until it is drawn on again
}
new ResizeObserver(lay).observe(document.body);
addEventListener("resize", lay);
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  root.classList.toggle("below", !seen);
}).observe(hero);
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || still.matches || hands.size) return;
  pointer.x = (e.clientX / innerWidth - 0.75) * 0.45;
  pointer.y = (e.clientY / innerHeight - 0.4) * 0.35;
}, { passive: true });

// Tapping a sleeve puts that record on whichever deck isn't being listened to.
$$("[data-any]").forEach((b) =>
  b.addEventListener("click", () => {
    const id = b.dataset.any;
    const on = decks.findIndex((d) => d.record === id);
    if (on >= 0 && running(on)) return auto.stop(), stop(on);
    const i = on >= 0 ? on : !running(0) ? 0 : !running(1) ? 1 : mix.fade > 0.5 ? 0 : 1;
    $(`[data-put="${i}"][data-record="${id}"]`).click();
  }),
);

// Film grain for the photographs, made here once instead of being downloaded in every one of them.
{
  const tile = document.createElement("canvas");
  tile.width = tile.height = 384;
  const pen = tile.getContext("2d");
  const dots = pen.createImageData(384, 384);
  for (let k = 0; k < dots.data.length; k += 4) {
    const v = Math.random() + Math.random() + Math.random() + Math.random() - 2;
    dots.data.fill(v > 0 ? 255 : 0, k, k + 3);
    dots.data[k + 3] = Math.abs(v) * 27;
  }
  pen.putImageData(dots, 0, 0);
  root.style.setProperty("--grain", `url(${tile.toDataURL()})`);
}

put(0, "folding-chair");
put(1, "extension-cord");
fade(0.5);
buttons();
if (stage) {
  lay();
  stage.intro = 1;
  try {
    await stage.load(new URL("./cut/", import.meta.url).href);
    root.classList.add("ready");
  } catch {
    root.classList.add("still");
    stage = null;
    intro = false;
    buttons();
  }
}
// Fetch the rest while the visitor is still up here: the records on the decks, so that pressing play is instant,
// and the pictures further down.
if (!navigator.connection?.saveData && !screen_) {
  prepare();
  const pictures = () => $$("main img").forEach((img) => (img.loading = "eager"));
  if (document.readyState === "complete") pictures();
  else addEventListener("load", pictures, { once: true });
}
requestAnimationFrame(frame);
// For testing and for filming the page.
window.deck = { get stage() { return stage; }, decks, sound, mix, auto, put, start, stop, fade, filter, speed, hold, drag };
