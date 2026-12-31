// The landing: the name, the facts and two records thrown at a steep angle across the same wall by a projector.
// The records lie on the projector's glass, so whatever is done to one happens to the light:
// the filter is the focus, echo is a double image, a scratch shoves the words, a pull back is the negative.
import { NAMES, Stage } from "./stage.js";
import { BEAT } from "./player.js";

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D plates, slab, name, book, late, marks, wall, waves;
uniform vec2 size, hero, heroSize, plane, deck[2], pivot[2], tip[2], fader, knob[2], pad[2], start[2], light;
uniform vec4 bookAt, lateAt, word[2], letter[7];
uniform mat3 back;
uniform float dpr, scroll, R, U, turn[2], lift[2], knobTurn[2], padDown[2], on[2], intro, beat, shove[2], gain[2], fade, faderWide, tall, neg, power, kick, bands[6], time, soft, loud[2];
out vec4 ink;

float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat2 spin(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float capsule(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float cover(float d, float s){ return smoothstep(s, -s, d); }

float arm(vec2 p, int i){
  vec2 a = pivot[i], b = tip[i], d = normalize(b - a); float k = R / 200.;
  float rod = capsule(p, a - d * R * .16, b - d * R * .08) - 2.3 * k;
  vec2 q = p - (b - d * R * .04), e = normalize(d + vec2(-d.y, d.x) * .36), w = p - (a - d * R * .16);
  float head = box(vec2(dot(q, e), dot(q, vec2(-e.y, e.x))), vec2(14., 6.) * k) - k;
  return min(min(rod, head), min(box(vec2(dot(w, d), dot(w, vec2(-d.y, d.x))), vec2(11., 9.) * k) - k, length(p - a) - 10. * k));
}

// How far inside one of the letters is p, and which record does that letter belong to? Positive is inside.
vec2 words(vec2 p, float thin){
  vec2 best = vec2(-99., 0.);
  for (int j = 0; j < 7; j++){
    int k = j < 2 ? 0 : 1, side = j < 4 ? 0 : 1;
    vec4 w = word[k]; vec2 u = (p - w.xy) / w.zw; if (u.y < -.12 || u.y > 1.) continue;
    // A scratch shoves the letters along in torn strips.
    float strip = floor(u.y * 9.);
    u.x -= shove[side] * (.05 + .09 * hash(strip + 3.)) * (hash(strip + 17.) > .25 ? 1. : -.35);
    if (u.x < letter[j].x || u.x > letter[j].y) continue;
    // Every letter listens to its own part of the sound, and is pulled upwards by it.
    float grow = 1. + .16 * bands[(j * 4 + 1) % 6] * loud[side], foot = .845;
    float y = foot + (u.y - foot) / grow; if (y != clamp(y, 0., 1.)) continue;
    float d = (textureLod(name, vec2(u.x, (y + float(k)) * .5), 0.).r * 2. - 1.) * 44. / 640. * w.w - thin;
    if (d > best.x) best = vec2(d, side);
  }
  return best;
}

float disc(int i, vec2 p, float s){
  vec2 q = spin(-turn[i]) * (p - deck[i]); float r = length(q) / R; if (r > 1.06) return 0.;
  float a = atan(q.y, q.x) / 6.28318 + .5, m = 0.;
  float N = tall > .5 ? 13. : 17., k = (r - .37) * N / .59, ring = floor(k), f = abs(fract(k) - .5);
  if (ring >= 0. && ring < N){
    // The grooves are arcs of light, cut like a stencil. Each one is as long and as loud as that part of the record.
    float amp = texture(waves, vec2(1. - (ring + a) / N, (float(i) + .5) / 2.)).r;
    float n = 3. + floor(hash(ring + 7. * float(i)) * 5.), b = a * n + hash(ring * 3.1) * 7., cell = floor(b);
    float gap = abs(fract(b) - .5) * 6.28318 * r * R / n;
    float len = (.30 + .19 * hash(cell + ring * 9.)) * 6.28318 * r * R / n;
    float wide = (.13 + .17 * amp + .17 * bands[int(mod(ring, 6.))] * loud[i]) * R * .59 / N;
    m = cover((f * R * .59 / N) - wide, s) * cover(gap - len, s) * step(.12, hash(cell * 5. + ring));
  }
  float whole = i == 0 ? intro : 0.;
  m = max(m, cover(abs(r - 1.) * R - 1.1, s) * (1. - whole));
  // Before anyone has pressed play, the left record is one solid disc of light: the button. It closes down to the label.
  m = max(m, cover((r - mix(.315, 1. + beat, whole)) * R, s));
  vec2 u = q / R * .5 + .5; u.x = (u.x + float(i)) * .5;
  m = max(m, texture(marks, u).r * step(r, .97) * step(.34, r));
  m *= 1. - cover(length(q) - .022 * R, s) * (1. - whole);
  return m * gain[i];
}

float halo = 0.;
float slide(vec2 p, float s, float thin){
  vec2 w = words(p, thin); float g = mix(gain[0], gain[1], w.y);
  float m = cover(-w.x, s) * g;
  for (int k = 0; k < 2; k++){
    vec2 u = (p - word[k].xy) / word[k].zw; int side = k == 1 && u.x > letter[3].y ? 1 : 0;
    u.x -= shove[side] * .06; if (u != clamp(u, 0., 1.)) continue;
    float d = texture(name, vec2(u.x, (u.y + float(k)) * .5)).r * 2. - 1.;
    halo = max(halo, pow(clamp(d + 1., 0., 1.), 2.2) * (side == 0 ? gain[0] : gain[1]));
  }
  m = max(m, max(disc(0, p, s), disc(1, p, s)));
  return m;
}

void main(){
  vec2 screen = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr, page = screen + vec2(0., scroll), p = screen - hero;
  float beam = 1. - smoothstep(heroSize.y - 40., heroSize.y + 150., p.y);

  // The wall: the same cracked slab as the rest of the page, with one long step across it.
  float tile = mix(1180., 860., soft);
  vec2 s = (p + vec2(0., scroll + hero.y)) / tile + vec2(.13, .31), dx = vec2(1. / dpr / tile, 0.), dy = dx.yx;
  vec3 a = textureGrad(slab, s, dx, dy).rgb;
  float heard = bands[int(mod(textureLod(plates, s, 0.).r * 12.75 + .5, 6.))];
  vec2 slope = (a.rg * 2. - 1.) * (.6 + .8 * heard);
  float cut = 0.;
  vec2 w = (screen - bookAt.xy) / bookAt.zw;
  if (w == clamp(w, 0., 1.)){ vec3 c = textureLod(book, w, 0.).rgb; slope = slope * (1. - c.b * .6) + (c.rg * 2. - 1.) * 2.3; cut = c.b; }
  w = (screen - lateAt.xy) / lateAt.zw;
  if (w == clamp(w, 0., 1.)){ vec3 c = textureLod(late, w, 0.).rgb; slope = slope * (1. - c.b * .6) + (c.rg * 2. - 1.) * 2.3; cut = c.b; }
  float seam = p.y - heroSize.y * .30 - p.x * .10, step_ = exp(-abs(seam) / 1.6);
  slope.y += step_ * .8 * beam;

  // The room's own light, low and to the right, as everywhere on the page.
  vec3 N = normalize(vec3(-slope * 1.15, 1.)), L = vec3(light - p, size.y * .52);
  float far = length(L); L /= far;
  float reach = size.y * 1.15 / (far + size.y * .28);
  float v = .92 * (1. - exp(-(.1 + max(dot(N, L), 0.) * reach * .74 * power) * (1. - .3 * cut) * 1.55)) * .56;
  v = mix(v, v * .40 * (seam < 0. ? .82 : 1.), beam);

  // The projector's.
  float m = 0.;
  if (beam > .001){
    vec2 bent = p + (seam < 0. ? vec2(7., -3.) : vec2(0.)) * U;
    vec3 h = back * vec3(bent, 1.); vec2 q = h.xy / h.z;
    float px = length(vec2(dFdx(q.x), dFdy(q.x))); px = min(px, 3.);
    float left = q.x < plane.x * .5 ? 0. : 1., turned = mix(knobTurn[0], knobTurn[1], left) / 2.3;
    // In focus somewhere near the middle, and never quite in focus at the edges.
    float out_ = length((p / heroSize - vec2(.45, .4)) * vec2(1., .8));
    float s1 = max(px * .75, (.8 + 2.4 * out_ * out_ - .4 * kick) * U) + max(-turned, 0.) * 13. * U;
    float thin = max(turned, 0.) * 8. * U;
    m = slide(q, s1, thin);
    for (int i = 0; i < 2; i++) if (padDown[i] > .01)
      for (int k = 1; k < 4; k++) m = max(m, slide(q - vec2(17., 7.) * U * float(k) * padDown[i], s1 + float(k) * U, thin) * padDown[i] * .55 / float(k));

    // Until then everything else is held back, so the eye goes to the button.
    m *= mix(1., mix(1., .6, intro), smoothstep(1.03, 1.05, length(q - deck[0]) / R));

    // What you can take hold of is light too, with a little dark kept round it.
    float t = 1e3, k = clamp(U, .6, 1.5);
    for (int i = 0; i < 2; i++){
      t = min(t, arm(q, i) - lift[i] * .6);
      vec2 g = (q - knob[i]) / k; float c = abs(length(g) - 15.) - 2.; vec2 n = spin(-knobTurn[i]) * g; c = min(c, box(n + vec2(0., 8.), vec2(1.6, 6.)));
      t = min(t, c * k);
      g = (q - pad[i]) / k; c = padDown[i] > .5 ? length(g) - 12. : abs(length(g) - 10.) - 2.; t = min(t, c * k);
      g = (q - start[i]) / k; c = length(g) - 21.;
      float tri = max(-g.x - 5., abs(g.y) + g.x * .62 - 5.2), sq = max(abs(g.x), abs(g.y)) - 5.5;
      if (i == 1 || intro < .5) t = min(t, max(c, -mix(tri, sq, on[i])) * k);
    }
    vec2 g = (q - fader) / k; float rail = box(g, vec2(faderWide * .5 / k, 1.)), grip = box(g - vec2((fade - .5) * faderWide / k, 0.), vec2(6., 17.));
    t = min(t, min(grip, max(rail, 5. - grip)) * k);
    m *= smoothstep(1.5, 5., t);
    m = max(m, cover(t, max(px * .75, .8)) * mix(1., .6, intro));
    // Scratches on the slide let light through.
    vec2 u = q / plane; if (u == clamp(u, 0., 1.)) m = max(m, texture(wall, u).r);
    // Past the edge of the slide the light is bare.
    // It only spills to the left and underneath. The other two sides stay dark.
    float round_ = 34. * U; vec2 open = vec2(4e3), c0 = vec2(open.x * .5, plane.y - open.y * .5);
    m = max(m, cover(round_ - box(q - c0, open * .5 - round_), max(s1, 1.2 * U)));
    m = mix(m, 1. - m, neg);

    // It rakes the wall from the left, so every crack in it shows in the letters.
    float rake = clamp(.95 + dot(slope, vec2(-.55, -.35)) * .42 - step_ * .3, 0., 1.1);
    float grain = hash2(floor(page * dpr * .5)) - .5, dust = step(.99965, hash2(floor(page / 2.2)));
    v += (.075 + .10 * halo * (1. - m)) * beam;
    v += m * beam * (rake * (1.04 - .16 * out_) + grain * .05 + .05 * kick) * (1. - dust * .6) * .92;
    v = mix(v, v * .5, dust * beam * .5);
  }
  v += (hash2(floor(page * dpr) + floor(time * 12.) * 7.) - .5) * mix(.045, .06, beam);
  v = clamp(v, 0., 1.);
  vec3 c = v < .42 ? mix(vec3(.075, .062, .056), vec3(.405, .372, .358), v / .42) : mix(vec3(.405, .372, .358), vec3(.93, .905, .905), (v - .42) / .58);
  c *= mix(vec3(1.03, .985, .92), vec3(.985, .985, 1.03), clamp(reach * .95 - .25, 0., 1.));
  vec3 other = mix(vec3(.29, .25, .19), vec3(.9, .885, .91), clamp(1.08 - dot(c, vec3(.33)) * 1.35, 0., 1.));
  // Black and white where the projector reaches, warming to the page's own brown below it.
  ink = vec4(mix(mix(c, other, neg), vec3(v) * vec3(.985, .985, .97), beam), 1.);
}`;

// Where each letter starts and stops in its word, from words.py, as parts of the word's width.
const LETTERS = [[60, 421], [507, 329], [60, 332], [410, 312], [752, 320], [1086, 279], [1391, 287]].map(([x, w]) => [(x - 8) / 2048, (x + w + 8) / 2048, 0, 0]);

// The slide, wide and tall: its size, the four corners it is thrown at, and what is on it.
const WIDE = {
  size: [1440, 800],
  corners: [[-0.03, -0.05], [1.0, 0.16], [1.06, 1.1], [0.09, 0.81]],
  words: [[6, 12, 204], [392, 192, 236]],
  R: 158,
  decks: [[212, 566], [1200, 622]],
  knobs: [[448, 640], [592, 640]],
  pads: [[496, 640], [544, 640]],
  fader: [520, 700, 150],
  starts: [[366, 704], [1030, 734]],
};
const TALL = {
  size: [390, 1090],
  corners: [[-0.03, -0.01], [1.0, 0.05], [1.05, 1.03], [0.05, 0.955]],
  words: [[-4, 18, 112], [-4, 164, 102]],
  R: 118,
  decks: [[146, 508], [236, 784]],
  knobs: [[60, 1000], [330, 1000]],
  pads: [[110, 1000], [280, 1000]],
  fader: [195, 1000, 104],
  starts: [[272, 596], [92, 838]],
};

// The one transform that takes a rectangle to any four corners.
function throwAt([w, h], to) {
  const rows = [];
  [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], i) => {
    const [u, v] = to[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let best = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r;
    [rows[c], rows[best]] = [rows[best], rows[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = rows[r][c] / rows[c][c];
      for (let j = c; j < 9; j++) rows[r][j] -= k * rows[c][j];
    }
  }
  return [...rows.map((r, i) => r[8] / r[i]), 1];
}
function inverse([a, b, c, d, e, f, g, h, i]) {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det);
}

export class Projection extends Stage {
  static frag = FRAG;
  static names = [...NAMES, "plane", "U", "word", "letter", "back", "shove", "gain", "intro", "beat"];
  constructor(canvas) {
    super(canvas);
    this.push = [0, 0];
    this.was = [0, 0];
    this.tap = [0, 0];
    this.intro = 0;
    this.press = document.querySelector("[data-press]");
    this.slide = document.querySelector("[data-plane]");
    this.labels = [...document.querySelectorAll("[data-label]")];
  }
  arrange({ view, hero }) {
    const [w, h] = (this.heroSize = hero);
    const tall = (this.tall = w / h < 0.8);
    const plan = tall ? TALL : WIDE;
    // As large as fits, and centred on what is left over.
    const U = (this.U = tall ? w / plan.size[0] : Math.min(w / plan.size[0], (h / plan.size[1]) * 1.04));
    const [dw, dh] = plan.size.map((v) => v * U);
    const [ox, oy] = [(w - dw) / 2, tall ? 0 : (h - dh) / 2];
    const to = plan.corners.map(([x, y]) => [ox + x * dw, oy + y * dh]);
    const H = throwAt([dw, dh], to);
    this.there = inverse(H);
    this.plane = [dw, dh];
    const at = ([x, y]) => [x * U, y * U];
    this.R = plan.R * U;
    plan.decks.forEach((d, i) => ([this.deck[i].x, this.deck[i].y] = at(d)));
    this.knob = plan.knobs.map(at);
    this.pad = plan.pads.map(at);
    this.start = plan.starts.map(at);
    this.fader = at(plan.fader);
    this.faderWide = plan.fader[2] * U;
    // A word's cell is 2048 by 640, with letters 440 high starting 100 down.
    this.word = plan.words.map(([x, y, high]) => [x, y - (high * 100) / 440, (high * 2048) / 440, (high * 640) / 440].map((v) => v * U));
    const [a, b, c, d, e, f, g, k] = H;
    this.slide.style.width = `${dw}px`;
    this.slide.style.height = `${dh}px`;
    this.slide.style.setProperty("--u", `${U}px`);
    this.slide.style.transform = `matrix3d(${[a, d, 0, g, b, e, 0, k, 0, 0, 1, 0, c, f, 0, 1].join()})`;
    this.slide.classList.toggle("tall", tall);
    this.labels.forEach((l, i) => {
      l.style.left = `${this.deck[i].x}px`;
      l.style.top = `${this.deck[i].y}px`;
    });
    this.press.style.left = `${this.deck[0].x}px`;
    this.press.style.top = `${this.deck[0].y}px`;
    this.resize(view, [dw, dh]);
  }
  flat(x, y) {
    const [a, b, c, d, e, f, g, h, i] = this.there;
    const z = g * x + h * y + i;
    return [(a * x + b * y + c) / z, (d * x + e * y + f) / z];
  }
  carve(a, b) {
    const hero = this.heroSize;
    this.heroSize = this.plane;
    super.carve(a, b);
    this.heroSize = hero;
  }
  draw(now, scroll, heroAt) {
    const { gl, at } = this;
    const dt = Math.max(0, Math.min(0.05, (now - (this.last ?? now)) / 1000)) || 0.016;
    const real = Math.max(0.004, (now - (this.last ?? now - 16)) / 1000);
    this.last = now;
    for (const i of [0, 1]) {
      // How much faster or slower than playing is the record going? That is how hard the words are shoved.
      const speed = (this.turn[i] - this.was[i]) / real / 3.49 - this.on[i];
      this.was[i] = this.turn[i];
      const aim = this.quiet || !this.hands[i] || Math.abs(speed) < 0.3 ? 0 : Math.max(-1, Math.min(1, speed * 0.16));
      this.push[i] += (aim - this.push[i]) * (1 - Math.exp(-dt / (aim ? 0.05 : 0.14)));
      this.tap[i] += (this.pads[i] - this.tap[i]) * (1 - Math.exp(-dt / 0.06));
      this.labels[i].style.rotate = `${((this.turn[i] * 180) / Math.PI) % 360}deg`;
    }
    const x = this.fade;
    const gain = [x < 0.5 ? 1 : Math.cos((x - 0.5) * Math.PI), x > 0.5 ? 1 : Math.cos((0.5 - x) * Math.PI)].map((g) => 0.42 + 0.58 * Math.max(0, g));
    gl.uniform2fv(at.plane, this.plane);
    gl.uniform1f(at.U, this.U);
    gl.uniform4fv(at.word, this.word.flat());
    gl.uniform4fv(at.letter, LETTERS.flat());
    gl.uniformMatrix3fv(at.back, true, this.there);
    gl.uniform1fv(at.shove, this.push);
    gl.uniform1fv(at.gain, gain);
    // The button breathes in time with the records.
    gl.uniform1f(at.intro, this.intro);
    gl.uniform1f(at.beat, this.quiet ? 0 : 0.045 * Math.exp(-((now / 1000 / BEAT) % 1) * 4) - 0.02);
    const pads = this.pads;
    this.pads = this.tap;
    super.draw(now, scroll, heroAt);
    this.pads = pads;
  }
}
