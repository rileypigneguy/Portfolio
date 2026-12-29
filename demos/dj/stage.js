// The slab: one worn surface behind the whole page, with the name and two turning records cut into it.
// Everything is drawn by one WebGL shader from engraved slopes (cut/*.webp), lit by a single low light.

export const REACH = 1.3; // length of the arm, in record radii
const PIVOT = [0.75, -1.22];
const FAR = Math.hypot(...PIVOT);
const TO_CENTRE = Math.atan2(-PIVOT[1], -PIVOT[0]);
const swing = (r) => Math.acos((FAR * FAR + REACH * REACH - r * r) / (2 * FAR * REACH));
const OUT = 0.95;
const IN = 0.42;
export const REST = 0;
const AWAY = swing(1.09);
// The arm is measured from its rest, in radians, growing as it moves inwards.
export const grooveAt = (part) => AWAY - swing(OUT + (IN - OUT) * part);
export const partAt = (arm) => (Math.sqrt(FAR * FAR + REACH * REACH - 2 * FAR * REACH * Math.cos(AWAY - arm)) - OUT) / (IN - OUT);

export const VERT = `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at, 0., 1.); }`;

export const FRAG = `#version 300 es
precision highp float;
uniform sampler2D plates, slab, name, book, late, marks, wall, waves;
uniform vec2 size, hero, heroSize, deck[2], pivot[2], tip[2], fader, knob[2], pad[2], start[2], light;
uniform vec4 bookAt, lateAt;
uniform float dpr, scroll, R, turn[2], lift[2], knobTurn[2], padDown[2], on[2], fade, faderWide, tall, neg, power, kick, bands[6], time, soft, loud[2], rub[2];
out vec4 ink;

float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat2 spin(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float capsule(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }

float armShape(vec2 p, int i){
  vec2 a = pivot[i], b = tip[i], d = normalize(b - a);
  float k = R / 270.;
  float rod = capsule(p, a - d * R * .1, b - d * R * .08) - 3.1 * k;
  vec2 q = p - (b - d * R * .035); vec2 e = normalize(d + vec2(-d.y, d.x) * .36);
  float head = box(vec2(dot(q, e), dot(q, vec2(-e.y, e.x))), vec2(17., 7.) * k) - 2. * k;
  vec2 w = p - (a - d * R * .13);
  float weight = box(vec2(dot(w, d), dot(w, vec2(-d.y, d.x))), vec2(15., 11.) * k) - 2. * k;
  return min(min(rod, head), min(weight, length(p - a) - 15. * k));
}
float things(vec2 p){
  float d = min(armShape(p, 0), armShape(p, 1));
  for (int i = 0; i < 2; i++) d = min(d, min(length(p - knob[i]) - 19., min(length(p - pad[i]) - 13., length(p - start[i]) - 21.)));
  return min(d, box(p - fader - vec2((fade - .5) * faderWide, 0.), vec2(7., 19.)) - 3.);
}

void main(){
  vec2 screen = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  vec2 page = screen + vec2(0., scroll);
  vec2 p = screen - hero; // where we are in the opening screen
  float inside = step(p.y, heroSize.y);
  float near = 1. - smoothstep(heroSize.y - 170., heroSize.y, p.y); // the light thins out before the reading starts

  // Which record are we on, and where on it?
  vec2 q = p; float ang = 0.; int rec = -1; float r = 9.; vec2 dir = vec2(0.);
  for (int i = 0; i < 2; i++){
    vec2 d = p - deck[i]; float l = length(d) / R;
    if (l < 1.){ rec = i; r = l; dir = d / max(length(d), .001); ang = turn[i]; q = deck[i] + spin(-ang) * d; }
    else if (l < r && rec < 0){ r = l; dir = d / length(d); }
  }
  mat2 back = spin(ang), away = spin(-ang);
  vec2 dx = away * vec2(1. / dpr, 0.), dy = away * vec2(0., 1. / dpr);

  // The crazed surface. Every plate listens to its own part of the sound, and lifts with it.
  float tile = mix(1180., 860., soft);
  vec2 s = (q + vec2(0., scroll + hero.y)) / tile + vec2(.13, .31);
  vec3 a = textureGrad(slab, s, dx / tile, dy / tile).rgb;
  float heard = bands[int(mod(textureLod(plates, s, 0.).r * 12.75 + .5, 6.))];
  vec2 slope = (a.rg * 2. - 1.) * (.62 + 1.5 * heard) * mix(.6, 1., near);

  // The name.
  vec2 n; float side = 0.;
  vec2 mid = (deck[0] + deck[1]) * .5;
  vec3 b = vec3(.498, .498, 0.);
  if (tall < .5){
    vec2 span = vec2(2800., 1500.) / 500. * R;
    n = (q - mid) / span + .5;
    if (n == clamp(n, 0., 1.)) b = textureGrad(name, n, dx / span, dy / span).rgb;
  } else {
    int i = rec >= 0 ? rec : (p.y > mid.y ? 1 : 0);
    float span = 2.6 * R;
    n = (q - deck[i]) / span + .5;
    if (n == clamp(n, 0., 1.)) b = textureGrad(name, vec2(n.x, (n.y + float(i)) * .5), dx / span * vec2(1., .5), dy / span * vec2(1., .5)).rgb;
  }
  b.rg = b.rg * 2. - 1.; b *= inside;
  // Two more words further down the page.
  vec2 w = (screen - bookAt.xy) / bookAt.zw;
  if (w == clamp(w, 0., 1.)){ vec3 c = textureLod(book, w, 0.).rgb; b += vec3(c.rg * 2. - 1., c.b); }
  w = (screen - lateAt.xy) / lateAt.zw;
  if (w == clamp(w, 0., 1.)){ vec3 c = textureLod(late, w, 0.).rgb; b += vec3(c.rg * 2. - 1., c.b); }
  float cut = b.z;
  slope = slope * (1. - cut * .6) + b.xy * (mix(2.3, mix(1.5, 2.1, tall), inside) + .7 * kick);

  // Cuts the visitor has made in the wall, and the wear their scratching leaves on a record.
  float worn = 0.;
  if (inside > .5){
    vec2 e; float m, mx, my;
    if (rec >= 0){
      vec2 u = (q - deck[rec]) / R * .5 + .5; u.x = (u.x + float(rec)) * .5; e = vec2(1. / 2048., 1. / 1024.);
      worn = texture(marks, u).r;
    } else {
      vec2 u = p / heroSize; e = 1. / heroSize;
      m = texture(wall, u).r; mx = texture(wall, u + vec2(e.x, 0.)).r; my = texture(wall, u + vec2(0., e.y)).r;
      slope += vec2(m - mx, m - my) * 1.5; cut = max(cut, m * .7);
    }
  }
  slope = back * slope;

  // The records: grooves, a cut edge, a label ring and a hole.
  float fan = 0., gap = 0., edge = (r - 1.) * R;
  if (rec >= 0 && r > .345){
    float ring = r * R * min(1.1, dpr * .85); // never finer than the screen can show
    float g = floor(ring), amp = texture(waves, vec2((OUT_R - r) / (OUT_R - IN_R), (float(rec) + .5) / 2.)).r;
    float deep = (r < IN_R || r > OUT_R) ? .1 : .3 + amp * .7;
    float rough = mix(hash(g), hash(g + 1.), smoothstep(.3, .7, fract(ring))) - .5;
    slope += dir * rough * deep * (1. - cut) * (.85 + loud[rec] * .8) * step(r, .965);
    vec2 toward = normalize(light - p);
    fan = pow(abs(dot(dir, toward)), 14.) * (.35 + .65 * deep) * (1. - cut * .8) * step(r, .965);
    fan += pow(abs(dot(dir, normalize(vec2(-toward.y, toward.x) + .3 * toward))), 40.) * .3 * deep * (1. - cut);
    worn *= smoothstep(.97, .95, r);
    fan += worn * .5;
  }
  if (inside > .5){
    slope += dir * smoothstep(5., 0., abs(edge + 4.)) * .8 * step(edge, 0.);
    slope -= dir * smoothstep(5., 0., abs(edge - 4.)) * .8 * step(0., edge) * step(edge, 9.);
    gap = smoothstep(2.2, .6, abs(edge));
    if (rec >= 0){
      float l = (r - .345) * R; slope += dir * (smoothstep(3., 0., abs(l + 2.)) - smoothstep(3., 0., abs(l - 2.))) * .6;
      float h = length(p - deck[rec]); gap = max(gap, smoothstep(5.5, 4.2, h)); slope += dir * smoothstep(3., 0., abs(h - 8.)) * .7;
    }
  }

  // The mixer's slot, then the shadow of everything that stands up from the surface.
  float shade = 1., metal = 0.;
  if (inside > .5){
    float slot = capsule(p, fader - vec2(faderWide * .5, 0.), fader + vec2(faderWide * .5, 0.)) - 2.5;
    gap = max(gap, smoothstep(1., -1., slot));
    vec2 sun = normalize(p - light);
    float up = 7. + 9. * max(lift[0], lift[1]);
    shade = min(shade, mix(.36, 1., smoothstep(-2., 9., things(p - sun * up))));
    shade = min(shade, mix(.6, 1., smoothstep(-6., 26., things(p - sun * up * 2.2))));
    float d = things(p);
    if (d < 1.){
      vec2 g = vec2(things(p + vec2(.7, 0.)) - things(p - vec2(.7, 0.)), things(p + vec2(0., .7)) - things(p - vec2(0., .7))) / 1.4;
      float k = smoothstep(1., 0., d);
      metal = k; slope = mix(slope, g * smoothstep(-6., 0., d) * 1.5 + (hash2(floor(p * 2.)) - .5) * .1, k);
      gap *= 1. - k; shade = mix(shade, 1., k); cut *= 1. - k; fan *= 1. - k;
      for (int i = 0; i < 2; i++){
        vec2 v = spin(-knobTurn[i]) * (p - knob[i]);
        if (length(v) < 19.) gap = max(gap, smoothstep(1.6, .6, abs(v.x)) * step(v.y, -4.) * step(-15., v.y));
        v = p - pad[i];
        if (length(v) < 13.) shade *= mix(1., .55, padDown[i]);
        v = p - start[i];
        if (length(v) < 21.){
          float t = max(-v.x - 5., abs(v.y) + v.x * .62 - 5.2), q = max(abs(v.x), abs(v.y)) - 5.5;
          gap = max(gap, smoothstep(.6, -.4, mix(t, q, on[i])));
        }
      }
      vec2 f = p - fader - vec2((fade - .5) * faderWide, 0.);
      if (box(f, vec2(9., 21.)) < 0.) gap = max(gap, smoothstep(1.4, .5, abs(f.x)));
    }
  }

  // One low light, up and to the right, a little closer when the kick lands.
  vec3 N = normalize(vec3(-slope * 1.15, 1.));
  vec3 L = vec3(light - p, size.y * .52);
  float far = length(L); L /= far;
  float reach = size.y * 1.15 / (far + size.y * .28);
  float lit = max(dot(N, L), 0.);
  float glint = pow(max(dot(N, normalize(L + vec3(0., 0., 1.))), 0.), 38.);
  float v = .1 + lit * reach * .74 * power + glint * .1 * reach * power + fan * .24 * reach * power + metal * .13;
  v *= shade; v *= 1. - mix(.3, .45, tall) * cut; v = mix(v, .035, gap);
  if (rec >= 0 && r > .345) v *= .9;
  // Never so bright that the bone lettering is lost: it rolls off like film, and the top edge is in shade.
  v = .92 * (1. - exp(-v * 1.55));
  if (inside > .5) v *= mix(tall > .5 ? .5 : .46, 1., smoothstep(30., tall > .5 ? 150. : 230., p.y));
  v = mix(v * .56, v * mix(1., .8, tall), near);
  v += (hash2(floor(page * dpr) + floor(time * 12.) * 7.) - .5) * .045;
  v = clamp(v, 0., 1.);
  // Brown where it is dark, a cold lilac grey where the light falls.
  vec3 c = v < .42 ? mix(vec3(.075, .062, .056), vec3(.405, .372, .358), v / .42) : mix(vec3(.405, .372, .358), vec3(.93, .905, .905), (v - .42) / .58);
  c *= mix(vec3(1.03, .985, .92), vec3(.985, .985, 1.03), clamp(reach * .95 - .25, 0., 1.));
  vec3 back2 = mix(vec3(.29, .25, .19), vec3(.9, .885, .91), clamp(1.08 - dot(c, vec3(.33)) * 1.35, 0., 1.));
  ink = vec4(mix(c, back2, neg), 1.);
}`.replaceAll("OUT_R", OUT.toFixed(2)).replaceAll("IN_R", IN.toFixed(2));

export const NAMES = ["size", "hero", "heroSize", "deck", "pivot", "tip", "fader", "knob", "pad", "start", "light", "bookAt", "lateAt", "dpr", "scroll", "R", "turn", "lift", "knobTurn", "padDown", "on", "fade", "faderWide", "tall", "neg", "power", "kick", "bands", "time", "soft", "loud", "rub"];

export class Stage {
  // Another landing can draw the same decks its own way: see projection.js.
  static frag = FRAG;
  static names = NAMES;
  static files = ["name-wide.webp", "name-tall.webp"];
  constructor(canvas) {
    const { frag, names } = this.constructor;
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" }));
    if (!gl) throw new Error("No WebGL");
    const make = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram();
    const parts = [make(gl.VERTEX_SHADER, VERT), make(gl.FRAGMENT_SHADER, frag)];
    parts.forEach((s) => gl.attachShader(program, s));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(parts.map((s) => gl.getShaderInfoLog(s)).join() || gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(program, "at"));
    gl.vertexAttribPointer(gl.getAttribLocation(program, "at"), 2, gl.FLOAT, false, 0, 0);
    this.at = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));
    ["slab", "name", "book", "late", "marks", "wall", "waves", "plates"].forEach((n, i) => {
      gl.uniform1i(gl.getUniformLocation(program, n), i);
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([127, 127, 0, 255]));
      const wrap = n === "slab" || n === "plates" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    });
    this.sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    // Wear and cuts are kept as plain bytes, so only the few that change are sent.
    this.marks = this.sheet(4, 2048, 1024);
    this.waves = new Uint8Array(512);
    this.quality = 1;
    this.deck = [{}, {}];
    this.turn = [0, 0];
    this.arm = [0, 0];
    this.lift = [1, 1];
    this.pads = [0, 0];
    this.on = [0, 0];
    this.knobs = [0, 0];
    this.fade = 0.5;
    this.neg = 0;
    this.power = 1;
    this.kick = 0;
    this.loud = [0, 0];
    this.bands = [0, 0, 0, 0, 0, 0];
    this.light = { x: 0, y: 0 };
    this.hands = [false, false];
    this.words = { bookAt: [-9, -9, 1, 1], lateAt: [-9, -9, 1, 1] };
  }
  async load(base, tall) {
    const { gl } = this;
    const put = async (unit, file, flat) => {
      const image = new Image();
      image.src = base + file;
      await image.decode();
      const bitmap = await createImageBitmap(image, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(() => image);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      if (flat) return ["MIN", "MAG"].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (this.sharp) gl.texParameterf(gl.TEXTURE_2D, this.sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    };
    this.put = put;
    this.base = base;
    this.shape = tall;
    await Promise.all([put(0, "slab.webp"), put(7, "plates.webp", true), put(1, this.constructor.files[tall ? 1 : 0])]);
    put(2, "word-book.webp").catch(() => {});
    put(3, "word-late.webp").catch(() => {});
  }
  sheet(unit, w, h) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const data = new Uint8Array(w * h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    return { unit, w, h, data };
  }
  // A line of dots on one of the sheets, uneven like a real scratch.
  scrape(sheet, points, wide, deep) {
    let [x0, y0, x1, y1] = [sheet.w, sheet.h, 0, 0];
    for (const [cx, cy] of points) {
      const w = wide * (0.7 + Math.random() * 0.5);
      for (let y = Math.max(0, Math.floor(cy - w - 1)); y <= Math.min(sheet.h - 1, cy + w + 1); y++)
        for (let x = Math.max(0, Math.floor(cx - w - 1)); x <= Math.min(sheet.w - 1, cx + w + 1); x++) {
          const v = Math.max(0, Math.min(1, w + 0.5 - Math.hypot(x - cx, y - cy))) * deep * 255;
          const k = y * sheet.w + x;
          if (v > sheet.data[k]) sheet.data[k] = v;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
    }
    if (x1 < x0) return;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + sheet.unit);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, sheet.w);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RED, gl.UNSIGNED_BYTE, sheet.data);
    for (const k of ["ROW_LENGTH", "SKIP_PIXELS", "SKIP_ROWS"]) gl.pixelStorei(gl[`UNPACK_${k}`], 0);
  }
  // Scratching wears the record under the needle.
  wear(i, from, to) {
    const [x, y] = this.needle(i);
    const d = this.deck[i];
    const r = (Math.hypot(x - d.x, y - d.y) / this.R + (Math.random() - 0.5) * 0.007) * 512;
    const base = Math.atan2(y - d.y, x - d.x);
    const n = Math.min(400, Math.ceil(Math.abs(to - from) * r));
    const dots = [];
    for (let k = 0; k <= n; k++) {
      const a = base - (from + ((to - from) * k) / Math.max(n, 1));
      dots.push([512 + i * 1024 + Math.cos(a) * r, 512 + Math.sin(a) * r]);
    }
    this.scrape(this.marks, dots, 0.6, 0.25 + Math.random() * 0.6);
  }
  carve(a, b) {
    if (!this.wall) return;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.4));
    const at = (t) => [((a[0] + (b[0] - a[0]) * t) / this.heroSize[0]) * this.wall.w, ((a[1] + (b[1] - a[1]) * t) / this.heroSize[1]) * this.wall.h];
    this.scrape(this.wall, Array.from({ length: n + 1 }, (_, k) => at(k / n)), 1.1, 0.9);
  }
  groove(i, values) {
    this.waves.set(values, i * 256);
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE6);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 2, 0, gl.RED, gl.UNSIGNED_BYTE, this.waves);
  }
  // Put everything out for a wide window or a tall one. All in CSS pixels, from the top left of the opening screen.
  arrange({ view, hero, top, bottom }) {
    const [w, h] = (this.heroSize = hero);
    const tall = (this.tall = w / h < 0.8);
    if (this.put && this.shape !== tall) {
      this.shape = tall;
      this.put(1, this.constructor.files[tall ? 1 : 0]);
    }
    const [a, b] = this.deck;
    if (tall) {
      const R = (this.R = w * 0.415);
      Object.assign(a, { x: w * 0.47, y: top + R * 1.3 });
      Object.assign(b, { x: w * 0.47, y: a.y + R * 3.15 });
      const y = a.y + R * 1.5;
      this.fader = [w * 0.5, y];
      this.faderWide = w * 0.3;
      this.knob = [[w * 0.09 + 6, y], [w * 0.91 - 6, y]];
      this.pad = [[w * 0.22 + 4, y], [w * 0.78 - 4, y]];
      this.start = [a, b].map((d) => [w - 34, d.y + R * 0.93]);
    } else {
      const room = h - top - bottom;
      const R = (this.R = Math.min(room / 2.32, w / 5.35));
      const y = top + R * 1.2 + Math.max(0, room - R * 2.32) * 0.45;
      Object.assign(a, { x: w / 2 - 1.55 * R, y: y + 0.09 * R });
      Object.assign(b, { x: w / 2 + 1.55 * R, y: y - 0.09 * R });
      const f = y + R * 1.0;
      this.fader = [w / 2, f];
      this.faderWide = Math.min(190, R * 0.68);
      const k = Math.max(46, R * 0.3);
      this.knob = [[w / 2 - k, f - R * 0.27], [w / 2 + k, f - R * 0.27]];
      this.pad = [[w / 2 - k * 0.32 + 0, f - R * 0.27 + 0], [w / 2 + k * 0.32, f - R * 0.27]].map(([x, yy]) => [x, yy]);
      this.start = [[a.x + R * 0.86, a.y + R * 0.84], [b.x + R * 0.86, b.y + R * 0.84]];
    }
    this.resize(view, [w, h]);
  }
  resize(view, [w, h]) {
    const [vw, vh] = view;
    const dpr = Math.min(devicePixelRatio, vw < 700 ? 2 : 1.5) * this.quality;
    this.dpr = dpr;
    this.view = view;
    this.canvas.width = Math.round(vw * dpr);
    this.canvas.height = Math.round(vh * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (!this.wall || Math.abs(this.wall.cw - w) > 60 || Math.abs(this.wall.ch - h) > 160) this.wall = Object.assign(this.sheet(5, Math.min(2048, Math.round(w)), Math.min(2048, Math.round(h))), { cw: w, ch: h });
  }
  // The opening screen lies flat here, so a point in the window is the same point on the decks.
  flat(x, y) {
    return [x, y];
  }
  pivot(i) {
    return [this.deck[i].x + PIVOT[0] * this.R, this.deck[i].y + PIVOT[1] * this.R];
  }
  angle(i) {
    return TO_CENTRE - AWAY + this.arm[i];
  }
  needle(i) {
    const [x, y] = this.pivot(i);
    const a = this.angle(i);
    return [x + Math.cos(a) * REACH * this.R, y + Math.sin(a) * REACH * this.R];
  }
  // What is under the pointer?
  pick(x, y) {
    const near = (p, r) => Math.hypot(x - p[0], y - p[1]) < r;
    for (const i of [0, 1]) {
      if (near(this.start[i], 27)) return { name: "start", deck: i };
      if (near(this.pad[i], 17)) return { name: "echo", deck: i };
      if (near(this.knob[i], 26)) return { name: "filter", deck: i };
    }
    if (Math.abs(y - this.fader[1]) < 28 && Math.abs(x - this.fader[0]) < this.faderWide / 2 + 18) return { name: "fader" };
    for (const i of [0, 1]) {
      const n = this.needle(i);
      const p = this.pivot(i);
      const [dx, dy] = [n[0] - p[0], n[1] - p[1]];
      const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)));
      if (t > 0.35 && near([p[0] + dx * t, p[1] + dy * t], t > 0.85 ? 20 : 11)) return { name: "arm", deck: i };
    }
    for (const i of [0, 1]) if (near([this.deck[i].x, this.deck[i].y], this.R)) return { name: "record", deck: i };
    return null;
  }
  draw(now, scroll, heroAt) {
    const { gl, at } = this;
    const [vw, vh] = this.view;
    const two = (name, list) => gl.uniform2fv(at[name], list.flat());
    gl.uniform2f(at.size, vw, vh);
    gl.uniform2f(at.hero, 0, heroAt);
    gl.uniform2fv(at.heroSize, this.heroSize);
    two("deck", this.deck.map((d) => [d.x, d.y]));
    two("pivot", [this.pivot(0), this.pivot(1)]);
    two("tip", [this.needle(0), this.needle(1)]);
    two("knob", this.knob);
    two("pad", this.pad);
    two("start", this.start);
    gl.uniform2fv(at.fader, this.fader);
    gl.uniform1f(at.faderWide, this.faderWide);
    gl.uniform4fv(at.bookAt, this.words.bookAt);
    gl.uniform4fv(at.lateAt, this.words.lateAt);
    // The light keeps its place in the window as the page scrolls past under it.
    gl.uniform2f(at.light, vw * (0.86 + this.light.x), vh * (-0.12 + this.light.y) - heroAt);
    gl.uniform1f(at.dpr, this.dpr);
    gl.uniform1f(at.scroll, scroll);
    gl.uniform1f(at.R, this.R);
    gl.uniform1fv(at.turn, this.turn);
    gl.uniform1fv(at.lift, this.lift);
    gl.uniform1fv(at.knobTurn, this.knobs);
    gl.uniform1fv(at.padDown, this.pads);
    gl.uniform1fv(at.on, this.on);
    gl.uniform1fv(at.loud, this.loud);
    gl.uniform1fv(at.bands, this.bands);
    gl.uniform1f(at.fade, this.fade);
    gl.uniform1f(at.tall, this.tall ? 1 : 0);
    gl.uniform1f(at.neg, this.neg);
    gl.uniform1f(at.power, this.power);
    gl.uniform1f(at.kick, this.kick);
    gl.uniform1f(at.time, now / 1000);
    gl.uniform1f(at.soft, vw < 700 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
