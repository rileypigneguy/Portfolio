// The machinery behind the picture: the arms' geometry, WebGL, textures, scratches, and what is under the pointer.
// projection.js extends it with the picture itself.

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

const VERT = `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at, 0., 1.); }`;

export const NAMES = ["size", "hero", "heroSize", "deck", "pivot", "tip", "fader", "knob", "pad", "start", "light", "bookAt", "lateAt", "dpr", "scroll", "R", "turn", "lift", "knobTurn", "padDown", "on", "fade", "faderWide", "tall", "neg", "power", "kick", "bands", "time", "soft", "loud"];

export class Stage {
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
  async load(base) {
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
    await Promise.all([put(0, "slab.webp"), put(7, "plates.webp", true), put(1, "words.webp")]);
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
