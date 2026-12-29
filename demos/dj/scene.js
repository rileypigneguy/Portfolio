// Two white decks, a mixer and a name on a white table, under two coloured lamps.
// Everything here only draws and points; what the decks do is decided in dj.js.
import * as T from "./vendor/three.js";
import { LETTERS } from "./letters.js";

const SPINDLE = -0.45; // the record sits left of the middle of its deck, to leave room for the arm
const RECORD = 1.5;
const GROOVE = [1.43, 0.66];
const PIVOT = [1.62, -1.12];
const ARM = 2.5;
const TOP = 0.55; // height of the deck's lid
const VINYL = 0.735;
const REACH = Math.hypot(PIVOT[0] - SPINDLE, PIVOT[1]);
const HOME = Math.atan2(-PIVOT[1], SPINDLE - PIVOT[0]); // from the pivot to the spindle

// The arm's angle when the needle is this far from the spindle, and the other way round.
export const armAt = (radius) => HOME - Math.acos((REACH ** 2 + ARM ** 2 - radius ** 2) / (2 * REACH * ARM));
export const radiusAt = (angle) => Math.sqrt(REACH ** 2 + ARM ** 2 - 2 * REACH * ARM * Math.cos(angle - HOME));
export const REST = armAt(1.86);
export const grooveAt = (part) => armAt(GROOVE[0] + (GROOVE[1] - GROOVE[0]) * part);
export const partAt = (angle) => (radiusAt(angle) - GROOVE[0]) / (GROOVE[1] - GROOVE[0]);

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const screen = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function outline(w, h, r) {
  const s = new T.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2).absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
  s.lineTo(w / 2, h / 2 - r).absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
  s.lineTo(-w / 2 + r, h / 2).absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-w / 2, -h / 2 + r).absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A box with round corners and a soft top edge, lying on the table.
function slab(w, h, tall, r, soft = 0.05) {
  const g = new T.ExtrudeGeometry(outline(w - soft * 2, h - soft * 2, Math.max(0.001, r - soft)), { depth: tall - soft, bevelThickness: soft, bevelSize: soft, bevelSegments: 5, curveSegments: 12 });
  return g.rotateX(-Math.PI / 2);
}
function print(w, h, draw, scale = 256) {
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const x = c.getContext("2d");
  x.scale(scale, scale);
  draw(x);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const GROOVES = 256;
const LAMP = 2.45; // how bright a lamp is, and the plain light there always is
const SKY = 0.22;
const WHITE = linear(0xee / 255) / Math.PI;
const NAME = "DJ LOU PIKE";
const DARKEST = 0.36; // the table never gets darker than this, so black words on it stay easy to read

// Black vinyl. The shine is a bow tie pointing at each lamp, broken up by the grooves,
// and the grooves are drawn from the record's own loudness, so a quiet break shows as a dark, smooth ring.
const vinylShader = {
  vertexShader: `
    varying vec2 at; varying vec3 world;
    void main() { at = position.xy; vec4 w = modelMatrix * vec4(position, 1.); world = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform sampler2D grooves; uniform float turn, played; uniform vec3 lampA, lampB, lightA, lightB, sky;
    varying vec2 at; varying vec3 world;
    float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float shine(vec3 lamp, vec3 tangent, vec3 eye, float tight) {
      vec3 h = normalize(lamp + eye);
      float t = dot(tangent, h);
      return pow(max(0., 1. - t * t), tight) * smoothstep(0., .3, lamp.y);
    }
    void main() {
      float r = length(at);
      float part = (${GROOVE[0].toFixed(3)} - r) / ${(GROOVE[0] - GROOVE[1]).toFixed(3)};
      float cut = step(0., part) * step(part, 1.);
      float loud = texture2D(grooves, vec2(part, .5)).r * cut;
      float around = atan(at.y, at.x);
      vec3 tangent = normalize(vec3(-at.y, 0., -at.x));
      vec3 eye = normalize(cameraPosition - world);
      // Fine rings, faded out before they can shimmer.
      float ring = floor(r * 210.), width = fwidth(r * 210.);
      float fine = mix(hash(ring), .5, clamp(width * 1.3, 0., 1.));
      float broad = mix(hash(floor(r * 46.)), .5, clamp(fwidth(r * 46.) * 1.3, 0., 1.));
      float spun = around - turn;
      float warp = .5 + .5 * sin(spun * 2. + r * 5.) ;
      float rough = mix(150., 26., loud) * mix(.75, 1.3, warp);
      float face = cut * (.32 + .75 * loud) + (1. - cut) * .22;
      vec3 c = vec3(.0065, .006, .0075) + sky * .012;
      vec3 a = lightA * (shine(lampA, tangent, eye, rough) + .22 * shine(lampA, tangent, eye, rough * .1));
      vec3 b = lightB * (shine(lampB, tangent, eye, rough) + .22 * shine(lampB, tangent, eye, rough * .1));
      c += (a + b) * face * (.30 + .5 * fine * .7 + .5 * broad * .5) * .34;
      c += (lightA + lightB) * .004 * (.4 + loud);
      // A hairline of light round the very edge and where the grooves stop.
      c += (lightA * max(0., dot(normalize(vec3(at.x, 0., -at.y)), lampA)) + lightB * max(0., dot(normalize(vec3(at.x, 0., -at.y)), lampB))) * smoothstep(${(RECORD - 0.018).toFixed(3)}, ${(RECORD - 0.004).toFixed(3)}, r) * .5;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
};

export class Stage {
  constructor(canvas, { small = false } = {}) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.small = small;
    const r = this.renderer;
    r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(17, 1, 1, 200);
    this.white = new T.MeshStandardMaterial({ color: "#eeeeee", roughness: 0.5, metalness: 0 });
    this.table = new T.MeshLambertMaterial({ color: "#eeeeee" });
    this.black = new T.MeshStandardMaterial({ color: "#09080c", roughness: 0.5, metalness: 0 });
    this.metal = new T.MeshStandardMaterial({ color: "#d6d6da", roughness: 0.24, metalness: 0.85 });
    // Only the shiny things see the studio, so the table's colour stays exactly the lamps'.
    const studio = this.studio();
    for (const [m, strength] of [[this.white, 0.06], [this.black, 0.14], [this.metal, 0.3]]) Object.assign(m, { envMap: studio, envMapIntensity: strength });
    this.sky = new T.AmbientLight("#ffffff", SKY);
    this.scene.add(this.sky);
    this.lamps = [0, 1].map((i) => {
      const lamp = new T.DirectionalLight("#fff", 3);
      lamp.castShadow = true;
      lamp.shadow.mapSize.setScalar(small ? 2048 : 4096);
      lamp.shadow.radius = 1.6;
      lamp.shadow.bias = -0.0004;
      lamp.shadow.normalBias = 0.02;
      this.scene.add(lamp, lamp.target);
      return { lamp, side: i ? 1 : -1, color: new T.Color("#fff"), goal: new T.Color("#fff"), power: 1, swing: 0, speed: 0, low: 0, dir: new T.Vector3() };
    });
    const floor = new T.Mesh(new T.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), this.table);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.hits = [];
    this.decks = [this.deck(0), this.deck(1)];
    this.mixer = this.desk();
    this.letters = this.name();
    this.ray = new T.Raycaster();
    this.look = { x: 0, y: 0 };
  }

  // Soft white panels for the metal and the plastic to reflect.
  studio() {
    const s = new T.Scene();
    const room = new T.Mesh(new T.BoxGeometry(20, 10, 20), new T.MeshBasicMaterial({ color: "#8a8a90", side: T.BackSide }));
    s.add(room);
    for (const [x, y, z, w, h] of [[0, 4.8, 0, 7, 3], [-9, 1, 2, 3, 6], [9, 1, -2, 3, 6]]) {
      const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(5, 5, 5), side: T.DoubleSide }));
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      s.add(p);
    }
    const make = new T.PMREMGenerator(this.renderer);
    const map = make.fromScene(s, 0.03).texture;
    make.dispose();
    return map;
  }

  mesh(parent, geometry, material, x = 0, y = 0, z = 0, cast = true) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  hit(parent, geometry, x, y, z, name, deck) {
    const m = new T.Mesh(geometry, new T.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData = { name, deck };
    parent.add(m);
    this.hits.push(m);
    return m;
  }

  deck(index) {
    const g = new T.Group();
    this.scene.add(g);
    this.mesh(g, slab(4.5, 3.5, TOP, 0.34, 0.07), this.white);
    // The well the platter sits in, a thin dark gap.
    this.mesh(g, new T.CircleGeometry(1.7, 96).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: "#26252b", roughness: 0.8 }), SPINDLE, TOP + 0.004, 0, false);
    const platter = new T.Group();
    platter.position.set(SPINDLE, 0, 0);
    g.add(platter);
    this.mesh(platter, new T.CylinderGeometry(1.655, 1.665, 0.16, 128), this.metal, 0, TOP + 0.07, 0);
    // Strobe dots on the rim: they are what tells a DJ the speed is right.
    const dots = new T.InstancedMesh(new T.CircleGeometry(0.0165, 10).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: "#131217", roughness: 0.5 }), 330);
    const m = new T.Matrix4();
    let n = 0;
    for (const [r, count] of [[1.625, 120], [1.58, 110], [1.535, 100]])
      for (let i = 0; i < count; i++) dots.setMatrixAt(n++, m.makeTranslation(Math.cos((i / count) * 2 * Math.PI) * r, TOP + 0.152, Math.sin((i / count) * 2 * Math.PI) * r));
    dots.receiveShadow = true;
    platter.add(dots);
    this.mesh(platter, new T.CylinderGeometry(RECORD, RECORD, 0.03, 128), new T.MeshStandardMaterial({ color: "#08080a", roughness: 0.5 }), 0, VINYL - 0.017, 0);

    const data = new Uint8Array(GROOVES);
    const grooves = new T.DataTexture(data, GROOVES, 1, T.RedFormat, T.UnsignedByteType);
    grooves.magFilter = grooves.minFilter = T.LinearFilter;
    const vinyl = new T.ShaderMaterial({
      ...vinylShader,
      uniforms: { grooves: { value: grooves }, turn: { value: 0 }, played: { value: 0 }, lampA: { value: this.lampDir(0) }, lampB: { value: this.lampDir(1) }, lightA: { value: new T.Color() }, lightB: { value: new T.Color() }, sky: { value: new T.Color("#fff") } },
    });
    // The face stays still and the shader turns the grooves, because the shine doesn't turn with the record.
    this.mesh(g, new T.CircleGeometry(RECORD, 128), vinyl, SPINDLE, VINYL, 0, false).rotation.x = -Math.PI / 2;

    const label = this.mesh(platter, new T.CircleGeometry(0.52, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: "#fff", roughness: 0.75 }), 0, VINYL + 0.004, 0, false);
    // A strip of tape at the first beat, the way DJs mark their records.
    this.mesh(platter, new T.PlaneGeometry(0.075, 0.36).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: "#f4f4f4", roughness: 0.8 }), 0, VINYL + 0.003, -0.68, false);
    this.mesh(platter, new T.CylinderGeometry(0.035, 0.045, 0.16, 20), this.metal, 0, VINYL + 0.07, 0);

    // The arm.
    this.mesh(g, new T.CylinderGeometry(0.44, 0.46, 0.09, 64), this.white, PIVOT[0], TOP + 0.045, PIVOT[1]);
    this.mesh(g, new T.CylinderGeometry(0.2, 0.22, 0.3, 40), this.metal, PIVOT[0], TOP + 0.2, PIVOT[1]);
    this.mesh(g, slab(0.2, 0.34, 0.3, 0.05, 0.03), this.white, PIVOT[0] - 0.29, TOP, PIVOT[1] + 0.97); // the rest
    const arm = new T.Group();
    arm.position.set(PIVOT[0], 0.99, PIVOT[1]);
    arm.rotation.order = "YZX";
    g.add(arm);
    const rod = new T.CylinderGeometry(0.043, 0.043, ARM - 0.12, 20).rotateZ(Math.PI / 2);
    this.mesh(arm, rod, this.metal, (ARM - 0.12) / 2, 0, 0);
    this.mesh(arm, new T.CylinderGeometry(0.043, 0.043, 0.55, 20).rotateZ(Math.PI / 2), this.metal, -0.27, 0, 0);
    this.mesh(arm, new T.CylinderGeometry(0.17, 0.17, 0.3, 40).rotateZ(Math.PI / 2), this.black, -0.46, 0, 0);
    this.mesh(arm, new T.CylinderGeometry(0.13, 0.13, 0.17, 40), this.metal, 0, 0.02, 0);
    const head = new T.Group();
    head.position.set(ARM - 0.1, 0, 0);
    head.rotation.y = -0.38;
    arm.add(head);
    this.mesh(head, slab(0.46, 0.17, 0.09, 0.05, 0.025), this.black, 0.1, -0.06, 0);
    this.mesh(head, new T.BoxGeometry(0.2, 0.15, 0.11), this.white, 0.15, -0.12, 0);
    this.mesh(head, new T.CylinderGeometry(0.014, 0.014, 0.26, 10).rotateX(Math.PI / 2), this.metal, 0.2, 0.02, 0.18);

    // Start and stop.
    const start = this.mesh(g, new T.CylinderGeometry(0.29, 0.3, 0.1, 64), this.black, -1.83, TOP + 0.05, 1.38);
    const sign = this.mesh(start, new T.CircleGeometry(0.29, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, toneMapped: false }), 0, 0.052, 0, false);
    const icon = (on) => print(0.6, 0.6, (x) => {
      x.fillStyle = "#fff";
      if (on) x.fillRect(0.2, 0.2, 0.2, 0.2);
      else x.fill(new Path2D("M.225 .17 L.44 .3 L.225 .43 Z"));
    }, 320);
    const icons = [icon(false), icon(true)];
    sign.material.map = icons[0];

    // Speed.
    this.mesh(g, slab(0.09, 1.5, 0.012, 0.045, 0.004), this.black, 1.95, TOP, 0.72, false);
    const speed = this.mesh(g, slab(0.34, 0.2, 0.17, 0.05, 0.03), this.black, 1.95, TOP + 0.02, 0.72);
    this.mesh(speed, new T.PlaneGeometry(0.3, 0.022).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: "#fff" }), 0, 0.172, 0, false);

    this.hit(g, new T.CylinderGeometry(1.6, 1.6, 0.05, 48), SPINDLE, VINYL, 0, "record", index);
    const grab = this.hit(arm, new T.BoxGeometry(1.0, 0.3, 0.5), ARM - 0.3, 0.05, 0, "arm", index);
    this.hit(g, new T.CylinderGeometry(0.4, 0.4, 0.2, 24), -1.83, TOP + 0.1, 1.38, "start", index);
    this.hit(g, new T.BoxGeometry(0.62, 0.3, 1.75), 1.95, TOP + 0.1, 0.72, "speed", index);
    return { g, platter, label, vinyl, data, grooves, arm, grab, start, sign, icons, speed, on: false };
  }

  desk() {
    const g = new T.Group();
    this.scene.add(g);
    const wide = this.mesh(g, slab(2.7, 3.5, TOP, 0.34, 0.07), this.white);
    const flat = this.mesh(g, slab(4.5, 1.3, TOP, 0.34, 0.07), this.white);
    const knobs = [0, 1].map((i) => {
      const k = new T.Group();
      g.add(k);
      this.mesh(k, new T.CylinderGeometry(0.31, 0.34, 0.3, 64), this.black, 0, 0.15, 0);
      this.mesh(k, slab(0.045, 0.28, 0.012, 0.02, 0.004), new T.MeshBasicMaterial({ color: "#fff" }), 0, 0.3, -0.15, false);
      this.hit(k, new T.CylinderGeometry(0.46, 0.46, 0.3, 24), 0, 0.2, 0, "filter", i);
      return k;
    });
    const pads = [0, 1].map((i) => {
      const p = new T.Group();
      g.add(p);
      p.material = new T.MeshStandardMaterial({ color: "#f2f2f2", roughness: 0.6, emissive: "#fff", emissiveIntensity: 0 });
      this.mesh(p, slab(0.56, 0.56, 0.12, 0.1, 0.03), p.material);
      this.hit(p, new T.BoxGeometry(0.72, 0.3, 0.72), 0, 0.1, 0, "echo", i);
      return p;
    });
    const words = (text) => print(0.9, 0.2, (x) => {
      x.font = "600 .15px 'Familjen Grotesk', sans-serif";
      x.textAlign = "center";
      x.fillStyle = "#0b0a0e";
      x.fillText(text, 0.45, 0.15);
    }, 400);
    const notes = [["Filter", 0], ["Filter", 1], ["Echo", 0], ["Echo", 1]].map(([text, i]) => {
      const n = this.mesh(g, new T.PlaneGeometry(0.9, 0.2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: words(text), transparent: true }), 0, TOP + 0.006, 0, false);
      n.userData = { text, i };
      return n;
    });
    const slot = this.mesh(g, slab(2.0, 0.09, 0.012, 0.045, 0.004), this.black, 0, TOP, 1.25, false);
    const cap = this.mesh(g, slab(0.26, 0.5, 0.24, 0.06, 0.04), this.black, 0, TOP + 0.02, 1.25);
    this.mesh(cap, new T.PlaneGeometry(0.03, 0.46).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: "#fff" }), 0, 0.242, 0, false);
    const fader = this.hit(g, new T.BoxGeometry(2.5, 0.4, 0.8), 0, TOP + 0.1, 1.25, "fader", 0);
    // Two ladders of lights.
    const lights = [];
    const led = slab(0.15, 0.075, 0.03, 0.02, 0.008);
    for (let i = 0; i < 2; i++)
      for (let k = 0; k < 14; k++) {
        const l = this.mesh(g, led, new T.MeshStandardMaterial({ color: "#1a191f", roughness: 0.4, emissive: "#fff", emissiveIntensity: 0 }), 0, TOP, 0, false);
        lights.push(l);
      }
    return { g, wide, flat, knobs, pads, notes, slot, cap, fader, lights };
  }

  name() {
    const g = new T.Group();
    this.scene.add(g);
    // Black paper-flat letters that stand up like blocks; the lamps throw their shadows.
    const ink = new T.MeshLambertMaterial({ color: "#0c0b10", flatShading: true });
    return {
      g,
      all: [...NAME.replaceAll(" ", "")].map((ch) => {
        const [[narrow, a], [wide, b]] = LETTERS[ch];
        const points = (rings) => rings.map((ring) => ring.map(([x, y]) => new T.Vector2(x, y)));
        // Holes run the other way round from the outside, which is how fonts mark them.
        const rings = points(b);
        const area = (r) => T.ShapeUtils.area(r);
        const outer = rings.reduce((big, r, i) => (Math.abs(area(r)) > Math.abs(area(rings[big])) ? i : big), 0);
        const order = [outer, ...[...rings.keys()].filter((i) => i !== outer)];
        const count = order.reduce((n, i) => n + b[i].length, 0);
        const A = order.flatMap((i) => a[i]);
        const B = order.flatMap((i) => b[i]);
        const sides = [];
        let from = 0;
        for (const i of order) {
          const len = b[i].length;
          const solid = area(rings[i]) > 0 === (i === outer);
          for (let k = 0; k < len; k++) {
            const p = from + k;
            const q = from + ((k + 1) % len);
            if (solid) sides.push(p + count, q + count, q, p + count, q, p);
            else sides.push(q + count, p + count, p, q + count, p, q);
          }
          from += len;
        }
        // The top is cut into triangles at nine widths, since a cut that suits the widest letter tears a narrow one.
        const cuts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => n / 8).map((t) => {
          const at = (i) => a[i].map(([x, y], k) => new T.Vector2(x + (b[i][k][0] - x) * t, y + (b[i][k][1] - y) * t));
          const shape = order.map(at);
          const flat = shape.flat();
          const index = [];
          for (const [p, q, r] of T.ShapeUtils.triangulateShape(shape[0], shape.slice(1)))
            index.push(...(area([flat[p], flat[q], flat[r]]) > 0 ? [p, q, r] : [p, r, q]));
          return new T.BufferAttribute(new Uint16Array([...index, ...sides]), 1);
        });
        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 6), 3));
        geometry.setIndex(cuts[0]);
        const m = this.mesh(g, geometry, ink);
        m.frustumCulled = false;
        return { m, A, B, cuts, count, narrow, wide };
      }),
    };
  }

  // Stretch the letters. `parts` says how much each one wants; together they always fill each row.
  spell(parts, talls) {
    const { all } = this.letters;
    let from = 0;
    this.line.rows.forEach((words, r) => {
      const count = words.reduce((n, w) => n + w, 0);
      // A new word starts after a wider gap.
      const starts = new Set();
      words.reduce((n, w) => (starts.add(n), n + w), from);
      this.row(all.slice(from, from + count), parts.slice(from), talls.slice(from), (i) => starts.has(from + i), r);
      from += count;
    });
  }
  row(letters, parts, talls, starts, r) {
    const { width, size, gap, space, lead, rows } = this.line;
    const before = letters.map((l, i) => (!i ? 0 : starts(i) ? space : gap));
    const least = letters.reduce((n, l) => n + l.narrow, 0) * size;
    const spare = width - before.reduce((n, g) => n + g, 0) - least;
    const wants = letters.map((l, i) => (l.wide - l.narrow) * parts[i]);
    const total = wants.reduce((n, w) => n + w, 0);
    const back = -(rows.length - 1 - r) * (lead ?? 0);
    let x = -width / 2;
    letters.forEach((l, i) => {
      x += before[i];
      const wide = l.narrow * size + (spare * wants[i]) / total;
      const t = (wide / size - l.narrow) / (l.wide - l.narrow);
      l.m.geometry.setIndex(l.cuts[Math.max(0, Math.min(8, Math.round(t * 8)))]);
      const pos = l.m.geometry.getAttribute("position");
      const tall = talls[i];
      for (let k = 0; k < l.count; k++) {
        const px = (l.A[k][0] + (l.B[k][0] - l.A[k][0]) * t) * size;
        const pz = -(l.A[k][1] + (l.B[k][1] - l.A[k][1]) * t) * size;
        pos.setXYZ(k, px, tall, pz);
        pos.setXYZ(k + l.count, px, 0, pz);
      }
      pos.needsUpdate = true;
      l.m.position.set(x, 0, back);
      x += wide;
    });
  }

  // Put the pieces out for a wide window or a tall one.
  arrange(w, h, inset) {
    const tall = w / h < 1;
    this.tall = tall;
    const [a, b] = this.decks;
    const { mixer: d } = this;
    d.wide.visible = !tall;
    d.flat.visible = tall;
    const put = (o, x, y, z) => o.position.set(x, y, z);
    if (tall) {
      this.line = { width: 4.5, size: 1.45, gap: 0.1, space: 0.55, lead: 1.24, rows: [[2, 3], [4]] };
      put(this.letters.g, 0, 0, -4.02);
      put(a.g, 0, 0, -2.05);
      put(d.g, 0, 0, 0.5);
      put(b.g, 0, 0, 3.05);
      this.box = [-2.38, 2.38, -6.4, 4.95];
      d.knobs.forEach((k, i) => put(k, i ? 1.78 : -1.78, TOP, 0));
      d.pads.forEach((p, i) => put(p, i ? 1.06 : -1.06, TOP, 0));
      d.notes.forEach((n) => (n.visible = false));
      d.slot.rotation.y = d.cap.rotation.y = d.fader.rotation.y = -Math.PI / 2;
      d.slot.scale.x = 0.52;
      put(d.slot, 0, TOP, 0);
      put(d.fader, 0, TOP + 0.1, 0);
      d.lights.forEach((l, i) => put(l, i < 14 ? -0.47 : 0.47, TOP, 0.5 - (i % 14) * 0.077));
      d.lights.forEach((l) => (l.scale.z = 0.62));
      this.throwOf = (x) => put(d.cap, 0, TOP + 0.02, (x - 0.5) * 0.76);
    } else {
      this.line = { width: 12.7, size: 2.5, gap: 0.13, space: 0.85, rows: [[2, 3, 4]] };
      put(this.letters.g, 0, 0, -0.98);
      put(a.g, -4.1, 0, 1.28);
      put(d.g, 0, 0, 1.28);
      put(b.g, 4.1, 0, 1.28);
      this.box = [-6.75, 6.75, -3.2, 3.3];
      d.knobs.forEach((k, i) => put(k, i ? 0.82 : -0.82, TOP, -1.05));
      d.pads.forEach((p, i) => put(p, i ? 0.82 : -0.82, TOP, 0.05));
      d.notes.forEach((n) => {
        n.visible = true;
        put(n, n.userData.i ? 0.82 : -0.82, TOP + 0.006, n.userData.text === "Filter" ? -0.54 : 0.5);
      });
      d.slot.rotation.y = d.cap.rotation.y = d.fader.rotation.y = 0;
      d.slot.scale.x = 1;
      put(d.slot, 0, TOP, 1.22);
      put(d.fader, 0, TOP + 0.1, 1.22);
      d.lights.forEach((l, i) => put(l, i < 14 ? -0.13 : 0.13, TOP, 0.55 - (i % 14) * 0.125));
      d.lights.forEach((l) => (l.scale.z = 1));
      this.throwOf = (x) => put(d.cap, (x - 0.5) * 1.7, TOP + 0.02, 1.22);
    }
    for (const { lamp } of this.lamps) {
      const c = lamp.shadow.camera;
      const s = tall ? 7.4 : 8.2;
      c.left = -s;
      c.right = s;
      c.top = s;
      c.bottom = -s;
      c.near = 1;
      c.far = 40;
      c.updateProjectionMatrix();
    }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.small ? 2 : 1.75) * (this.quality ?? 1));
    this.renderer.setSize(w, h, false);
    this.size = [w, h];
    this.inset = inset;
    this.camera.aspect = w / h;
    this.frame();
  }
  // Stand the camera where the whole table fits between the header and the words below it.
  frame() {
    const [w, h] = this.size;
    const { top, bottom, side } = this.inset;
    const [x0, x1, z0, z1] = this.box;
    const cam = this.camera;
    const lean = 0.2;
    let far = 30;
    let tx = (x0 + x1) / 2;
    let tz = (z0 + z1) / 2;
    const v = new T.Vector3();
    for (let i = 0; i < 12; i++) {
      cam.position.set(tx + this.look.x * 1.1, Math.cos(lean) * far, tz + Math.sin(lean) * far + this.look.y * 0.8);
      cam.lookAt(tx, 0, tz);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      let l = 9, r = -9, t = -9, b = 9;
      for (const x of [x0, x1])
        for (const z of [z0, z1]) {
          v.set(x, 0.3, z).project(cam);
          l = Math.min(l, v.x); r = Math.max(r, v.x); t = Math.max(t, v.y); b = Math.min(b, v.y);
        }
      const goalT = 1 - (2 * top) / h;
      const goalB = -1 + (2 * bottom) / h;
      const goalX = 1 - (2 * side) / w;
      far *= Math.max((r - l) / (2 * goalX), (t - b) / (goalT - goalB));
      const unit = Math.tan((cam.fov * Math.PI) / 360) * far;
      tz += ((t + b) / 2 - (goalT + goalB) / 2) * -unit;
    }
  }

  lampDir(i) {
    return this.lamps[i].dir;
  }
  light(dt) {
    this.lamps.forEach((l, i) => {
      l.color.lerp(l.goal, 1 - Math.exp(-dt / 0.18));
      const azimuth = (l.side < 0 ? Math.PI - 0.42 : 0.42) + l.swing;
      const height = 0.66 - l.low * 0.2;
      l.dir.set(Math.cos(azimuth) * Math.cos(height), Math.sin(height), Math.sin(azimuth) * Math.cos(height));
      l.lamp.position.copy(l.dir).multiplyScalar(18);
      l.lamp.color.copy(l.color);
      // The table keeps its colour when a lamp drops: only the shadow gets longer.
      l.lamp.intensity = (LAMP * l.power) / Math.sin(height);
      for (const d of this.decks) d.vinyl.uniforms[i ? "lightB" : "lightA"].value.copy(l.color).multiplyScalar(l.power);
    });
    this.level();
  }
  // Two dark lamps, such as blue with violet, need some plain light added.
  level() {
    const [a, b] = this.lamps;
    const lit = (l) => (0.2126 * l.color.r + 0.7152 * l.color.g + 0.0722 * l.color.b) * l.power;
    this.sky.intensity = Math.max(SKY, DARKEST / WHITE - LAMP * (lit(a) + lit(b)));
  }
  // The colour of the bare table, and of each lamp's shadow on it, for the rest of the page to use.
  paint() {
    const [a, b] = this.lamps;
    const mix = (pa, pb) => `rgb(${["r", "g", "b"].map((c) => Math.round(Math.max(0, Math.min(255, screen(WHITE * (this.sky.intensity + LAMP * (a.color[c] * a.power * pa + b.color[c] * b.power * pb))))))).join(" ")})`;
    return { both: mix(1, 1), a: mix(1, 0), b: mix(0, 1), none: mix(0, 0) };
  }

  draw() {
    this.renderer.render(this.scene, this.camera);
  }
  aim(x, y) {
    const [w, h] = this.size;
    this.ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
    return this.ray;
  }
  pick(x, y) {
    const found = this.aim(x, y).intersectObjects(this.hits, false);
    const arm = found.find((f) => f.object.userData.name === "arm");
    return (arm ?? found[0])?.object.userData;
  }
  // Where the pointer is on a flat plane at this height, seen from the deck or the mixer.
  on(x, y, group, height) {
    const p = new T.Vector3();
    this.aim(x, y).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -height), p);
    return p.sub(group.position);
  }
  project(group, x, y, z) {
    const p = new T.Vector3(x, y, z).add(group.position).project(this.camera);
    return [((p.x + 1) / 2) * this.size[0], ((1 - p.y) / 2) * this.size[1]];
  }
}

export { SPINDLE, PIVOT, VINYL, TOP, print };
