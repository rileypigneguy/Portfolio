"use strict";
const EMAIL = "riley.pigneguy@gmail.com";

document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));

const header = document.querySelector(".site-header");
const opening = document.querySelector(".opening");
const updateHeader = () => {
  header.classList.toggle("at-top", scrollY < 8);
};
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

const websiteMenu = header.querySelector(".website-menu");
if (websiteMenu) {
  const trigger = websiteMenu.querySelector("summary");
  document.addEventListener("click", event => {
    if (websiteMenu.open && !websiteMenu.contains(event.target)) websiteMenu.open = false;
  });
  websiteMenu.addEventListener("focusout", event => {
    if (event.relatedTarget && !websiteMenu.contains(event.relatedTarget)) websiteMenu.open = false;
  });
  websiteMenu.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !websiteMenu.open) return;
    websiteMenu.open = false;
    trigger.focus();
  });
  websiteMenu.addEventListener("click", event => {
    if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    trigger.focus({ preventScroll: true });
    websiteMenu.open = false;
  });
  window.addEventListener("pageshow", () => { websiteMenu.open = false; });
}

// On the homepage, mark the section you are in on the menu: the last one to have passed a line
// a little above the middle of the window.
const places = [...header.querySelectorAll('nav > a[href^="#"], .website-menu-price a[href^="#"]')]
  .map((link) => [link, document.querySelector(link.hash)])
  .filter(([, section]) => section);
const websiteRoutes = document.querySelector("#websites");
if (websiteRoutes && websiteMenu) places.push([websiteMenu.querySelector("summary"), websiteRoutes]);
// Clear the active link over the testimonial.
const testimonial = document.querySelector("#words");
if (testimonial) places.push([null, testimonial]);
// In the order of the page, whatever the order of the menu.
places.sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
if (places.length > 2) {
  const mark = () => {
    const [here] = places.findLast(([, el]) => el.getBoundingClientRect().top < innerHeight * 0.4) ?? [];
    for (const [link] of places)
      if (!link) continue;
      else if (link === here) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
  };
  mark();
  addEventListener("scroll", mark, { passive: true });
  addEventListener("resize", mark);
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// The choices only appear once the gallery works. Without JS all the sites are visible.
const picker = document.querySelector(".demo-picker");
if (picker) {
  const choices = [...picker.querySelectorAll("button")];
  const samples = choices.map((button) => document.getElementById(button.getAttribute("aria-controls")));
  const status = document.createElement("span");
  status.className = "visually-hidden";
  status.setAttribute("role", "status");
  picker.append(status);

  const choose = (index, userAction) => {
    samples.forEach((sample, i) => {
      choices[i].setAttribute("aria-pressed", i === index);
      sample.hidden = i !== index;
    });
    if (!userAction) return;
    const current = samples[index];
    status.textContent = current.querySelector("h3").textContent + ". " + current.querySelector("p").textContent;
    // Keep the choice on a trip to the industry page and back, without filling browser history.
    const url = new URL(location.href);
    url.searchParams.set("example", current.id.slice("sample-".length));
    url.hash = "demos";
    history.replaceState(history.state, "", url);
    if (!calm.matches)
      current.animate([{ opacity: 0.55, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 260 });
  };
  const restore = () => {
    const key = new URLSearchParams(location.search).get("example");
    choose(Math.max(0, samples.findIndex((sample) => sample.id === "sample-" + key)), false);
  };
  choices.forEach((button, i) => button.addEventListener("click", () => {
    if (samples[i].hidden) choose(i, true);
  }));
  restore();
  addEventListener("popstate", restore);
  picker.hidden = false;
}

// Turn a postcard by tapping, clicking or using the keyboard (a key press on its button arrives
// here as a click). Its link and selecting the note leave it alone. Reveal the first note once.
const postcards = document.querySelectorAll(".flip");
for (const card of postcards) {
  const button = card.querySelector("button");
  button.disabled = false;
  card.addEventListener("click", ({ target }) => {
    if (target.closest("a") || (target !== button && String(getSelection()))) return;
    button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") !== "true");
  });
}
if (postcards.length && !calm.matches) {
  const first = postcards[0];
  const button = first.querySelector("button");
  button.setAttribute("aria-pressed", "false");
  const reveal = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    reveal.disconnect();
    button.setAttribute("aria-pressed", "true");
  }, { threshold: 0.7 });
  first.addEventListener("click", () => reveal.disconnect(), { once: true });
  reveal.observe(first);
}

let zooming = false; // true while a screen's picture moves in or out (see `hold`)
// Swell: stripes that start hair-thin and thicken as they come closer. They move with time,
// with scrolling, and rise around the pointer. With reduced motion they are drawn once.
// `fill` says how much of its lane each stripe covers, from the far edge (0) to the near one (1).
// The canvas can reach above and below its host; there the swell climbs and falls on the right,
// so it runs into its neighbours in a curve instead of being cut off straight.
const swell = (host, fill) => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  host.classList.add("drawn");
  const ctx = canvas.getContext("2d");
  const colours = getComputedStyle(document.documentElement);
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, force: 0, until: 0 };
  const flipped = host.matches(".ebb");
  const room = parseFloat(colours.getPropertyValue("--room")); // space past the far edge, for lines the mouse lifts
  let width = 0,
    height = 0,
    lanes = 0,
    climb = 0,
    bleed = 0,
    paint,
    visible = false,
    frame = 0;

  const draw = (now) => {
    const t = now / 1000 + scrollY / 500;
    const size = Math.min(36, 20 + width / 70);
    const narrow = Math.max(1, 700 / width);
    const floor = bleed ? height - bleed - 90 : height;
    ctx.clearRect(0, -room, width, height + room);
    ctx.fillStyle = paint;
    // Where the edge of a lane sits at x. Neighbouring lanes are slightly out of step, which
    // is what bunches the stripes together and opens them out again.
    const edge = (lane, x) => {
      const near = lane / lanes;
      const across = Math.min(Math.max((x / width - 0.52) / 0.48, 0), 1);
      const far = size * 1.5 + climb * (1 - across * across * (3 - 2 * across));
      const close = floor + bleed * across * across * (3 - 2 * across);
      const flat = far + (close - far) * near ** 1.45;
      let y =
        flat +
        (0.35 + near * 0.65) *
          size *
          (Math.sin(x * 0.0052 * narrow + lane * 0.34 - t * 0.5) +
            0.45 * Math.sin(x * 0.0113 * narrow - lane * 0.21 + t * 0.33));
      if (pointer.force > 0.01) {
        const away = Math.hypot(x - pointer.x, (flat - pointer.y) * 1.3);
        y -= pointer.force * 52 * Math.exp(-((away / 170) ** 2));
      }
      return y;
    };
    for (let lane = 0; lane < lanes + (bleed ? 0 : 4); lane++) {
      const thick = fill(Math.min(lane / lanes, 1));
      ctx.beginPath();
      for (let x = 0; x <= width + 10; x += 10) ctx.lineTo(x, edge(lane, x));
      for (let x = width + 10; x >= -10; x -= 10) {
        const top = edge(lane, x);
        ctx.lineTo(x, top + Math.max(1, (edge(lane + 1, x) - top) * thick));
      }
      ctx.fill();
    }
  };
  const tick = (now) => {
    pointer.x += (pointer.toX - pointer.x) * 0.12;
    pointer.y += (pointer.toY - pointer.y) * 0.12;
    pointer.force += ((now < pointer.until ? 1 : 0) - pointer.force) * 0.05;
    draw(now);
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (calm.matches) draw(0);
    else if (visible && !zooming) frame = requestAnimationFrame(tick);
  };

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight - room;
    climb = flipped ? 0 : -canvas.offsetTop - room;
    bleed = Math.max(height - climb - host.clientHeight - 60, 0);
    lanes = Math.round((height - climb - bleed) / 21);
    canvas.width = width * scale;
    canvas.height = (height + room) * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, room * scale);
    paint = ctx.createLinearGradient(0, 0, 0, height);
    paint.addColorStop(0, colours.getPropertyValue("--glow"));
    paint.addColorStop(0.85, colours.getPropertyValue("--ember"));
    draw(calm.matches ? 0 : performance.now());
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  calm.addEventListener("change", run);
  addEventListener("zooming", run);
  addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - box.left;
    pointer.toY = (flipped ? box.bottom - event.clientY : event.clientY - box.top) - room;
    if (pointer.force < 0.02) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.until = performance.now() + 900;
  });
};
const openingSwell = document.querySelector("[data-swell]");
if (openingSwell) swell(openingSwell, (near) =>
  near < 0.7 ? 0.1 + near * 0.7 : 0.59 - ((near - 0.7) / 0.3) * 0.5,
);
// The stripes thicken into solid colour under the demos and the form. After the demos the same
// drawing is turned upside down in the CSS, so the colour thins back out.
for (const host of document.querySelectorAll(".demos, .ebb, .contact"))
  swell(host, (near) => 0.06 + near ** 1.3 * 1.25);

// The clients' words are part of the swell. The browser lays the text out as usual; this finds where
// each word landed and draws it on the wave, with a stripe leading into every line and out of it.
const words = document.querySelector("[data-words]");
if (words) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  words.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const colours = getComputedStyle(document.documentElement);
  const lane = 38;
  const room = parseFloat(colours.getPropertyValue("--room"));
  const pointer = { x: 0, y: 0, force: 0, until: 0 };
  const captions = [...words.querySelectorAll("figcaption")];
  let width = 0,
    height = 0,
    texts = [], // each word: what it says, where, and in which font
    gaps = [], // where the stripes make way
    rows = [],
    paint,
    visible = false,
    frame = 0;

  // How far the wave lifts whatever sits at x, y.
  const lift = (x, y, t) => {
    const narrow = Math.max(1, 560 / width);
    const size = Math.min(9, 4 + width / 200);
    const row = y / lane;
    let up = size * Math.sin(x * 0.0052 * narrow + row * 0.3 - t * 0.5) + size * 0.5 * Math.sin(x * 0.0113 * narrow - row * 0.18 + t * 0.33);
    if (pointer.force > 0.01) up -= pointer.force * 20 * Math.exp(-((Math.hypot(x - pointer.x, y - pointer.y) / 150) ** 2));
    return up;
  };
  const draw = (now) => {
    const t = now / 1000 + scrollY / 500;
    ctx.clearRect(0, -room, width, height + room);
    ctx.fillStyle = paint;
    for (const y of rows) {
      const here = gaps.filter((g) => y > g.top && y < g.bottom).sort((a, b) => a.from - b.from);
      let from = -10;
      for (const { from: stop, to } of [...here, { from: width + 10, to: 0 }]) {
        // A stripe thins to a hair as it reaches the words.
        if (stop - from > 24) {
          const edge = [];
          for (let x = from; ; x = Math.min(x + 10, stop)) {
            const room = Math.min(from < 0 ? 1e3 : x - from, stop > width ? 1e3 : stop - x);
            edge.push([x, y + lift(x, y, t), 0.5 + Math.min(room / 260, 1) ** 1.2 * (2 + (y / height) * 6)]);
            if (x === stop) break;
          }
          ctx.beginPath();
          for (const [x, mid, thick] of edge) ctx.lineTo(x, mid - thick / 2);
          for (const [x, mid, thick] of edge.reverse()) ctx.lineTo(x, mid + thick / 2);
          ctx.fill();
        }
        from = to;
      }
    }
    for (const { text, font, colour, x, y, mid, half } of texts) {
      ctx.font = font;
      ctx.fillStyle = colour;
      const slope = (lift(x + half * 2, y, t) - lift(x, y, t)) / (half * 2);
      ctx.save();
      ctx.translate(x + half, mid + lift(x + half, y, t));
      ctx.rotate(Math.atan(slope));
      ctx.fillText(text, -half, 0);
      ctx.restore();
    }
    for (const el of captions) {
      const { x, y } = el.place;
      el.style.transform = `translateY(${lift(x, y, t)}px)`;
    }
  };
  const tick = (now) => {
    pointer.force += ((now < pointer.until ? 1 : 0) - pointer.force) * 0.05;
    draw(now);
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (calm.matches) draw(0);
    else if (visible && !zooming) frame = requestAnimationFrame(tick);
  };
  const measure = () => {
    for (const el of captions) el.style.transform = "";
    const home = words.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2);
    width = home.width;
    height = home.height;
    canvas.width = width * scale;
    canvas.height = (height + room) * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, room * scale);
    paint = ctx.createLinearGradient(0, 0, 0, height);
    paint.addColorStop(0, colours.getPropertyValue("--glow"));
    paint.addColorStop(0.7, colours.getPropertyValue("--ember"));
    texts = [];
    gaps = [];
    const seen = new Map();
    for (const p of words.querySelectorAll("blockquote p")) {
      const style = getComputedStyle(p);
      const font = `italic ${style.fontSize} ${style.fontFamily}`;
      const colour = colours.getPropertyValue("--ink");
      const node = p.firstChild;
      const range = document.createRange();
      for (const { 0: text, index } of node.data.matchAll(/\S+/g)) {
        range.setStart(node, index);
        range.setEnd(node, index + text.length);
        const box = range.getBoundingClientRect();
        const y = (box.top + box.bottom) / 2 - home.top;
        const x = box.left - home.left;
        texts.push({ text, font, colour, x, y, mid: y + parseFloat(style.fontSize) * 0.29, half: box.width / 2 });
        const key = `${Math.round(p.getBoundingClientRect().left)} ${Math.round(y)}`;
        const line = seen.get(key) ?? { from: x, to: x, top: y - 5, bottom: y + 5 };
        line.to = x + box.width;
        seen.set(key, line);
      }
    }
    for (const line of seen.values()) gaps.push({ ...line, from: line.from - 16, to: line.to + 16 });
    for (const el of [...captions, words.querySelector("h2")]) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = range.getBoundingClientRect();
      el.place = { x: box.left - home.left + box.width / 2, y: (box.top + box.bottom) / 2 - home.top };
      gaps.push({ from: box.left - home.left - 18, to: box.right - home.left + 18, top: box.top - home.top - 8, bottom: box.bottom - home.top + 8 });
    }
    // Stripes sit on the lines of the text, and carry on above and below at the same distance.
    const lines = [...new Set(texts.map(({ y }) => Math.round(y)))];
    rows = lines.filter((y, i) => lines.findIndex((other) => Math.abs(other - y) < 12) === i).sort((a, b) => a - b);
    for (let i = 1; i < rows.length; i++) if (rows[i] - rows[i - 1] > lane * 1.5) rows.splice(i, 0, rows[i - 1] + (rows[i] - rows[i - 1]) / Math.round((rows[i] - rows[i - 1]) / lane));
    while (rows[0] > lane * 1.4) rows.unshift(rows[0] - lane);
    // The last one stays clear of the sand, which rises into this section in a wave of its own.
    const crest = parseFloat(getComputedStyle(words.nextElementSibling, "::before").height) || 0;
    while (rows.at(-1) < height - crest - lane * 1.6) rows.push(rows.at(-1) + lane);
    draw(calm.matches ? 0 : performance.now());
  };
  document.fonts.ready.then(() => {
    words.classList.add("drawn");
    new ResizeObserver(measure).observe(words);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    }).observe(words);
    calm.addEventListener("change", run);
    addEventListener("zooming", run);
    words.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const box = words.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.until = performance.now() + 700;
    });
  });
}

// The screens in the pictures work. As soon as the mouse moves onto a picture, it turns and moves
// in until the site is face-on and fills it, and leaving the picture puts everything back. The demos
// are the real pages. The two clients' sites are long pictures: The Sound Sculptor doesn't allow being
// shown inside another site, and Danielle's has a contact form that would really send.
// `corners` are the screen's corners in the picture, in percent, clockwise from the top left.
// `bar` is the height of the part above the page (the address bar, or the phone's clock), and `top`
// a sharp picture of it, since the one in the scene blurs when it is enlarged. `face` is the same
// room seen square to the screen, which takes over as the picture moves in: the screen is in its
// middle, and it is 1.2 times the screen's height and 2.875 times that height wide.
const screens = {
  sound: [
    {
      size: [1400, 814],
      bar: 44,
      top: "bar-sound-2800-2d0b849768.webp",
      face: "face-sound0-2400-f0b873e86b.webp",
      corners: [[21.78, 17.79], [76.72, 15.89], [76.4, 77.47], [21.49, 74.34]],
      pictures: ["long-sound-2100-323f241c13.webp"],
      // What can be pressed in the picture: left, top, width, height, and what pressing it would do.
      // sound-nav.js, next to long.js, measures these.
      site: "https://thesoundsculptor.com.au/",
      presses: [
        [609, 411, 182, 45, 1289],
        [931, 2012, 322, 45, "buy"],
        [85, 2951, 361, 83, "listen"],
        [319, 3087, 127, 38, "buy"],
        [520, 2920, 361, 83, "listen"],
        [711, 3087, 169, 38, "buy"],
        [1150, 3087, 165, 38, "buy"],
        [130, 3568, 188, 45, 1289],
      ],
      // Its menu, as on Danielle's site below. About and Contact name a person, so they lead to the real site.
      header: "long-sound-head-2800-581bad3311.webp",
      headHeight: 81,
      menu: [
        ["The Sound Sculptor", 60, 195, 0],
        ["Resources", 971, 64, 1289],
        ["About", 1067, 39, "https://thesoundsculptor.com.au/#about"],
        ["Contact", 1138, 51, "https://thesoundsculptor.com.au/#contact"],
        ["View resources", 1230, 102, 1289],
      ],
    },
  ],
  danielle: [
    {
      size: [1400, 848],
      bar: 44,
      top: "bar-danielle-2800-edc29a2f88.webp",
      face: "face-danielle0-3000-2150b84fb0.webp",
      radius: 34,
      corners: [[18.8, 21.92], [59.02, 19.55], [64.31, 66.93], [24.16, 77.3]],
      header: "long-danielle-head-2800-f47a142f97.webp",
      pictures: [
        "long-danielle1-1400-6d1f859a73.webp",
        "long-danielle2-1400-af326f52f5.webp",
        "long-danielle3-1400-736dcef421.webp",
        "long-danielle4-1400-95729c6364.webp",
        "long-danielle5-1400-32d7f70e4a.webp",
      ],
      // Her menu: where each link sits in the header (left, width) and how far down it leads,
      // or the page it opens. dan-nav.js, next to long.js, measures these.
      menu: [
        ["Work", 40, 35, 1326],
        ["About", 95, 40, 7323],
        ["Archive", 155, 49, 8762],
        ["CV download", 224, 86, "https://daniellethompson.au/documents/danielle-thompson-cv.pdf"],
        ["Danielle Thompson", 547, 305, 0],
        ["Contact", 1308, 52, "long-danielle-contact-1400-f42bc5480d.webp"],
      ],
    },
  ],
  cafe: [
    {
      size: [820, 1130],
      bar: 28,
      top: "bar-cafe-2460-1b1cd5ebe8.webp",
      face: "face-cafe0-2400-afd456d4e4.webp",
      radius: 21,
      corners: [[32.29, 17.0], [62.51, 8.96], [70.26, 82.76], [38.22, 91.83]],
      demo: "/demos/cafe/",
    },
  ],
  averley: [
    {
      size: [820, 1130],
      bar: 28,
      top: "bar-averley-2460-43c889affb.webp",
      face: "face-averley0-2400-683fce7bbd.webp",
      radius: 21,
      corners: [[38.51, 10.43], [66.3, 10.75], [64.41, 81.17], [35.85, 78.74]],
      demo: "/demos/averley/",
    },
  ],
  barber: [
    {
      size: [390, 848],
      bar: 46,
      top: "bar-barber-1170-d6b3966822.webp",
      face: "face-barber0-2400-49bd1ec54f.webp",
      radius: 57,
      corners: [[36.31, 8.89], [56.34, 9.36], [59.25, 88.85], [38.7, 90.53]],
      demo: "/demos/barber/",
    },
  ],
  painter: [
    {
      size: [390, 848],
      bar: 46,
      top: "bar-painter-1170-215266ba25.webp",
      face: "face-painter0-2400-a282f5ad82.webp",
      radius: 57,
      corners: [[30.13, 17.33], [46.5, 16.53], [48.84, 80.57], [32.39, 82.81]],
      demo: "/demos/painter/",
    },
    {
      size: [390, 848],
      bar: 46,
      top: "bar-painter-1170-215266ba25.webp",
      face: "face-painter1-2400-5c48baecbd.webp",
      radius: 57,
      corners: [[53.17, 15.05], [69.23, 15.4], [68.33, 78.0], [52.18, 77.02]],
      demo: "/demos/painter/",
      start: ".guide",
    },
  ],
  dj: [
    {
      size: [1400, 848],
      bar: 44,
      top: "bar-dj-2800-78a4a4af54.webp",
      face: "face-dj0-3000-5ff2fea3a1.webp",
      radius: 34,
      corners: [[38.54, 17.8], [79.1, 20.57], [74.92, 72.57], [34.21, 63.56]],
      demo: "/demos/dj/",
    },
  ],
};
// The CSS transform that puts a flat w by h box onto four corners.
const onto = (w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) => {
  const [ax, ay, bx, by] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
  const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
  const det = ax * by - bx * ay;
  const g = (sx * by - bx * sy) / det;
  const k = (ax * sy - sx * ay) / det;
  const across = [x1 - x0 + g * x1, y1 - y0 + g * y1, 0, g].map((n) => n / w);
  const down = [x3 - x0 + k * x3, y3 - y0 + k * y3, 0, k].map((n) => n / h);
  return `matrix3d(${[...across, ...down, 0, 0, 1, 0, x0, y0, 0, 1]})`;
};
const demoPage = (screen, { demo, start }) => {
  const frame = document.createElement("iframe");
  frame.title = "Demo website";
  frame.tabIndex = -1;
  const choices = (of) =>
    of.contentDocument.querySelectorAll("button[aria-pressed], input[type=checkbox]");
  const chosen = (el) => el.checked ?? el.getAttribute("aria-pressed") === "true";
  frame.addEventListener("load", () => {
    const page = frame.contentDocument;
    const style = page.createElement("style");
    style.textContent = ".demo-bar{display:none!important}:root{--demo-height:0px!important;scrollbar-width:none}";
    page.head.append(style);
    if (start) {
      const { top } = page.querySelector(start).getBoundingClientRect();
      frame.contentWindow.scrollTo({ top: top - 84, behavior: "instant" });
    }
    // Links that leave the demo open in the whole window, not on the little screen.
    // Links within it are scrolled to by hand, or the browser would move the homepage as well.
    for (const link of page.links) {
      if (link.pathname !== demo && link.target !== "_blank") link.target = "_top";
      else if (link.hash.length > 1)
        link.addEventListener("click", (event) => {
          event.preventDefault();
          const { top } = page.querySelector(link.hash).getBoundingClientRect();
          frame.contentWindow.scrollBy({ top: top - 60 });
        });
    }
    page.addEventListener("keydown", (event) => event.key === "Escape" && sleep());
    // The window doesn't hear the mouse while it is in here.
    page.addEventListener("pointermove", (event) => {
      const box = frame.getBoundingClientRect();
      const scale = box.width / frame.clientWidth;
      follow(box.left + event.clientX * scale, box.top + event.clientY * scale, event.pointerType);
    });
    page.addEventListener("pointerdown", () => used(screen), { passive: true });
    page.addEventListener(
      "wheel",
      (event) => {
        used(screen);
        giveBack(screen, event);
      },
      { passive: true },
    );
    // The painter's two phones show one visit, so what is tapped on one shows on the other.
    page.addEventListener("click", () => {
      for (const other of screen.parentElement.querySelectorAll("iframe"))
        if (other !== frame) {
          const theirs = choices(other);
          choices(frame).forEach((el, i) => {
            if (theirs[i] && chosen(el) !== chosen(theirs[i])) theirs[i].click();
          });
        }
    });
    screen.classList.add("ready");
  });
  frame.src = demo;
  return frame;
};
// Buying and listening only work on the client's own site, so offer to go there.
const ask = (screen, site, what) => {
  const box = document.createElement("div");
  box.className = "ask";
  box.innerHTML = `<div>
    <p>${what === "buy" ? "Want to buy this?" : "Want to hear this?"}</p>
    <p>This is only a preview, so you can’t ${what} here. You can on the real site.</p>
    <a href="${site}" target="_blank" rel="noreferrer" tabindex="-1">Go to the real site ↗</a>
    <button type="button" tabindex="-1">Keep looking</button>
  </div>`;
  box.addEventListener("click", (event) => {
    if (event.target === box || event.target.closest("a, button")) box.remove();
  });
  box.addEventListener("wheel", (event) => {
    event.preventDefault(); // or the homepage would scroll instead
    box.remove();
  });
  screen.append(box);
};
const longPicture = (screen, { header, headHeight = 89, pictures, menu = [], site, presses = [] }) => {
  const page = document.createElement("div");
  for (const [left, top, width, height, what] of presses) {
    const press = document.createElement("button");
    press.className = "press";
    press.tabIndex = -1;
    press.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    press.addEventListener("click", () => {
      if (typeof what === "string") ask(screen, site, what);
      else page.scrollTo({ top: what, behavior: calm.matches ? "instant" : "smooth" });
    });
    page.append(press);
  }
  const add = (name, to = page) => {
    const image = new Image();
    image.alt = "";
    image.src = "/Assets/previews/" + name;
    to.append(image);
    return image;
  };
  if (header) {
    const head = document.createElement("div");
    head.className = "head";
    head.style.cssText = `height:${headHeight}px;margin-bottom:-${headHeight}px`;
    add(header, head);
    page.append(head);
    // Links over the words in the picture of the header.
    for (const [name, left, width, to] of menu) {
      const outside = /^https/.test(to);
      const link = document.createElement(outside ? "a" : "button");
      link.style.cssText = `left:${left - 8}px;width:${width + 16}px`;
      link.setAttribute("aria-label", name);
      link.tabIndex = -1;
      if (outside) Object.assign(link, { href: to, target: "_blank", rel: "noreferrer" });
      else
        link.addEventListener("click", () => {
          const elsewhere = typeof to === "string";
          const moved = page.classList.contains("contact-page") !== elsewhere;
          if (elsewhere && !page.querySelector(".page")) add(to).className = "page";
          page.classList.toggle("contact-page", elsewhere);
          const smooth = !moved && !calm.matches;
          page.scrollTo({ top: elsewhere ? 0 : to, behavior: smooth ? "smooth" : "instant" });
        });
      head.append(link);
    }
  }
  const [first] = pictures.map((name) => add(name));
  first.decode().then(() => screen.classList.add("ready"));
  return page;
};
// While a picture zooms, the stripes hold still, so the computer has only one thing to draw.
const hold = (on) => {
  zooming = on;
  dispatchEvent(new Event("zooming"));
};
let mouse = { x: 0, y: 0, type: "" };
const follow = (x, y, type) => {
  mouse = { x, y, type };
  tell();
};
// A message beside the mouse says what can be done with the picture under it. On a screen it goes
// away at the first click or scroll, so it isn't in the way, and is back on the next visit.
const label = document.createElement("div");
label.className = "pointer";
label.setAttribute("aria-hidden", "true");
document.body.append(label);
let coming = 0;
let tried; // the picture whose screen has been used since the mouse came to it
const hideLabel = () => {
  clearTimeout(coming);
  coming = 0;
  label.classList.remove("on");
};
const message = () => {
  if (mouse.type !== "mouse") return "";
  const under = document.elementFromPoint(mouse.x, mouse.y);
  const view = under?.closest(".view");
  if (view !== tried) tried = undefined;
  // Not while the picture is still visibly moving in.
  if (view?.querySelector(".arriving")) return "";
  const screen = under?.closest(".screen");
  if (screen) return !tried && (calm.matches || screen.matches(".live")) ? screen.dataset.message : "";
  const to = under?.closest(".shot")?.getAttribute("href") ?? "";
  if (to.startsWith("/demos/")) return "Open the demo";
  if (to.includes("/#") && !to.startsWith("/work/")) return "Explore the project";
  return to.startsWith("/work/") ? "Read the story" : "";
};
const tell = () => {
  const text = message();
  if (!text) return hideLabel();
  if (label.textContent !== text) label.textContent = text;
  const { x, y } = mouse;
  const [width, height] = [label.offsetWidth, label.offsetHeight];
  const left = x + 11 + width > document.documentElement.clientWidth - 8 ? x - 6 - width : x + 11;
  const top = y + 14 + height > innerHeight - 8 ? y - 6 - height : y + 14;
  label.style.transform = `translate(${Math.max(8, left)}px, ${top}px)`;
  // On a screen at once. Around it, not until the mouse has had time to reach the screen.
  if (text.startsWith("Scroll")) label.classList.add("on");
  else coming ||= setTimeout(() => label.classList.add("on"), 150);
};
const used = (screen) => {
  tried = screen.closest(".view");
  hideLabel();
};
const track = (event) => follow(event.clientX, event.clientY, event.pointerType);
addEventListener("pointermove", track, { capture: true, passive: true });
addEventListener("pointerover", track, { capture: true, passive: true });
document.documentElement.addEventListener("pointerleave", () => {
  mouse.type = "";
  hideLabel();
});
// The page can also bring a picture to the mouse, or take it away.
addEventListener("scroll", () => tell(), { passive: true });
const aims = new Map(); // for each screen, what moves its picture in (true) and out (false)
const sleep = (except) => {
  for (const screen of document.querySelectorAll(".screen.live"))
    if (screen !== except) {
      screen.classList.remove("live", "waking", "arriving");
      screen.querySelector(".ask")?.remove();
      aims.get(screen)(false);
      if (caught === screen) release();
    }
};
// Wherever the mouse is on a picture, the wheel scrolls the site on its screen, from the first moment
// and even in the middle of scrolling the page. Browsers keep a scroll with whatever it began on, so
// a picture that arrives under the mouse mid-scroll catches it: the page is kept still and the wheel is
// passed on by hand, until it has rested long enough for the browser to start afresh.
let caught; // the screen that has the scroll
let resting;
const release = () => {
  clearTimeout(resting);
  caught = undefined;
  document.documentElement.classList.remove("caught");
};
const rest = () => {
  clearTimeout(resting);
  resting = setTimeout(release, 1600); // Firefox needs 1.5 seconds
};
const inner = (screen) => screen.firstChild?.contentDocument?.scrollingElement ?? screen.firstChild;
const glides = new Map(); // for each site being scrolled by hand, where it is on its way to
const pass = (screen, by) => {
  const site = inner(screen);
  const end = site.scrollHeight - site.clientHeight;
  const from = glides.get(site) ?? site.scrollTop;
  const to = Math.min(Math.max(from + by, 0), end);
  if (Math.abs(to - from) < 1 && Math.abs(to - site.scrollTop) < 2) return false; // it's at its end
  used(screen);
  if (glides.has(site)) return glides.set(site, to);
  glides.set(site, to);
  let at = site.scrollTop;
  let last = performance.now();
  const step = (now) => {
    const goal = glides.get(site);
    at += (goal - at) * (1 - Math.exp(-Math.max(now - last, 0) / 60));
    last = now;
    if (Math.abs(goal - at) < 0.5) {
      at = goal;
      glides.delete(site);
    } else requestAnimationFrame(step);
    site.scrollTo({ top: at, behavior: "instant" });
  };
  return requestAnimationFrame(step);
};
// At its end a site gives the scroll back to the page. Browsers only do that after a pause, so if the
// page hasn't moved by itself, move it by hand.
let owed = 0;
const giveBack = (screen, event) => {
  if (event.ctrlKey || caught || glides.has(inner(screen))) return;
  const site = inner(screen);
  const by = pixels(event);
  const left = by > 0 ? site.scrollHeight - site.clientHeight - site.scrollTop : site.scrollTop;
  if (left > 1 || !by) return;
  const before = scrollY;
  if (!owed)
    setTimeout(() => {
      if (scrollY === before) scrollBy({ top: owed, behavior: "smooth" });
      owed = 0;
    }, 80);
  owed += by;
};
const pixels = (event) => event.deltaY * [1, 18, innerHeight][event.deltaMode];
// On phones the screens would be too small to use, so there the pictures stay plain links.
const wakers = new Map(); // for each picture, what wakes the screen under the mouse or nearest to it
const setUpScreens = () => {
  // As the page scrolls, a picture wakes the moment it passes under the mouse and goes back once it
  // has gone past. The browser is slow to say what is under a still mouse, so work it out here.
  let wheeled = -1000;
  let down = 0;
  addEventListener(
    "wheel",
    (event) => {
      wheeled = performance.now();
      down = Math.sign(event.deltaY) || down;
      if (!caught) return;
      rest();
      if (event.ctrlKey || inner(caught)?.contains(event.target)) return;
      if (event.target.closest?.(".view")?.contains(caught)) return; // the picture passes it on
      if (pass(caught, pixels(event))) return;
      release(); // the site is at its end, so the page goes on
      scrollBy({ top: pixels(event), behavior: "smooth" });
    },
    { passive: true, capture: true },
  );
  // Keep the page still under a picture that has just caught the scroll, with all of it in the window.
  const catchScroll = (view, screen) => {
    const header = document.querySelector(".site-header").getBoundingClientRect().bottom;
    const { top, bottom } = view.getBoundingClientRect();
    const [above, below] = [top - header - 16, bottom - innerHeight + 16];
    const by = down > 0 ? Math.max(0, Math.min(above, below)) : Math.min(0, Math.max(above, below));
    caught = screen;
    document.documentElement.classList.add("caught");
    scrollTo({ top: scrollY + by, behavior: "smooth" });
    rest();
  };
  addEventListener(
    "scroll",
    () => {
      if (mouse.type !== "mouse") return;
      const { x, y } = mouse;
      if (document.elementFromPoint(x, y)?.closest(".site-header")) return;
      let found;
      for (const [view, wake] of wakers) {
        const box = view.getBoundingClientRect();
        if (x < box.left || x >= box.right || y < box.top || y >= box.bottom) continue;
        found = true;
        wake();
      }
      if (!found) sleep();
    },
    { passive: true },
  );
  for (const shot of document.querySelectorAll(".shot")) {
    const picture = shot.querySelector("img");
    const showcase = !!shot.closest(".sample");
    const name = picture.getAttribute("src").match(/scene-(\w+?)-/)?.[1];
    if (!screens[name]) continue;
    const layer = document.createElement("div");
    layer.className = "screens";
    layer.setAttribute("aria-hidden", "true");
    const view = document.createElement("div");
    const room = document.createElement("div");
    view.className = "view";
    room.className = "has-screens";
    shot.replaceWith(view);
    view.append(room);
    room.append(shot, layer);
    view.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") sleep();
    });
    // The close-up of each device, ready before the mouse gets there (early.js fetches these).
    for (const { face, top } of screens[name])
      (window.early ??= []).push("/Assets/previews/" + face, "/Assets/previews/" + top);
    const near = [];
    let glide; // the zoom that is running, if any
    let landing;
    const placed = screens[name].map((details) => {
      const screen = document.createElement("div");
      const [w, h] = details.size;
      screen.className = "screen";
      screen.style.cssText = `width:${w}px;height:${h}px;--bar-height:${details.bar}px;border-radius:${details.radius ?? 0}px`;
      const fill = () => {
        if (screen.firstChild) return;
        face.src = "/Assets/previews/" + details.face;
        const top = new Image();
        top.className = "top";
        top.alt = "";
        top.src = "/Assets/previews/" + details.top;
        screen.append((details.demo ? demoPage : longPicture)(screen, details), top);
      };
      const face = new Image();
      face.className = "face";
      face.alt = "";
      face.decoding = "async";
      face.width = h * 2.875;
      face.height = h * 1.2;
      near.push(fill);
      // Move the room so that the screen's own corners glide to a flat rectangle in the middle
      // of the picture. `turn` runs from 0, at rest, to 1, face-on.
      const spot = { screen, w, h, corners: details.corners, turn: 0 };
      const flat = () => {
        const [across, down] = [view.clientWidth, view.clientHeight];
        // Leave the device in the room at rest. In the demo chooser, zoom in enough
        // to read a site on a tall screen, with any content below the frame reachable by scrolling.
        const wide = across / (w * 1.12);
        const whole = down / (h * (h > w ? 1.09 : 1.15));
        const close = h > w * 2 ? 0.82 : 0.65;
        const fit = Math.min(wide, showcase && h > w ? Math.max(whole, close) : whole);
        const scale = Math.max(fit, across / (h * 2.8));
        const edge = (across - w * scale) / 2;
        const top = Math.max((down - h * scale) / 2, showcase && h > w ? Math.min(edge, 18) : 0);
        const [right, bottom] = [across - edge, top + h * scale];
        // What runs off the bottom needs room to scroll to its end.
        const hidden = Math.max(0, (bottom - down) / scale);
        return { hidden, to: [[edge, top], [right, top], [right, bottom], [edge, bottom]] };
      };
      // The room's transform at a given turn.
      const pose = (turn) => {
        if (!turn) return "none";
        const { to } = flat();
        const now = spot.from.map(([x, y], i) => [
          x + (to[i][0] - x) * turn,
          y + (to[i][1] - y) * turn,
        ]);
        const rest = new DOMMatrix(onto(w, h, spot.from));
        return new DOMMatrix(onto(w, h, now)).multiply(rest.inverse()).toString();
      };
      // Lay the face-on picture around the screen, in the same plane.
      spot.settle = () => {
        const [x, y] = [(face.width - w) / 2, (face.height - h) / 2];
        face.style.transform = `${screen.style.transform} translate(${-x}px, ${-y}px)`;
      };
      spot.pose = () => (room.style.transform = pose(spot.turn));
      // Leave room to scroll to the end of a tall screen. Done ahead of time, because laying the
      // site out again as the zoom starts would make it stutter.
      spot.pad = () => {
        if (!view.clientWidth) return;
        const { hidden } = flat();
        const inside = screen.firstChild?.contentDocument?.documentElement ?? screen.firstChild;
        if (inside) inside.style.paddingBottom = `${hidden}px`;
      };
      // Where it is at this instant, even halfway through a zoom.
      spot.turned = () => spot.turn;
      aims.set(screen, (goal) => {
        // Two screens can share a room, so whichever moved last takes over from the other.
        const start = spot.turned();
        for (const other of placed) {
          if (other !== spot && goal) other.turn = 0;
          other.turned = () => other.turn;
        }
        glide?.cancel();
        glide = undefined;
        spot.turn = goal ? 1 : 0;
        spot.pose();
        const done = () => {
          glide = undefined;
          spot.turned = () => spot.turn;
          screen.classList.remove("waking", "arriving");
          hold(false);
          tell();
        };
        if (calm.matches || start === spot.turn) return done();
        // The whole path is worked out first and handed to the browser, which can then play it on
        // the graphics card at the screen's full framerate, however busy the page is.
        const at = (u) => start + (spot.turn - start) * (1 - (1 - u) ** 3);
        const path = Array.from({ length: 25 }, (_, i) => ({ transform: pose(at(i / 24)) }));
        path[0].transform = pose(start || 0.0001);
        path[24].transform = pose(spot.turn || 0.0001);
        hold(true);
        const zoom = (glide = room.animate(path, 420));
        // It has all but arrived after 280 ms, so the message can fade in as it lands.
        clearTimeout(landing);
        landing = setTimeout(() => {
          screen.classList.remove("arriving");
          tell();
        }, 280);
        spot.turned = () => at(zoom.effect.getComputedTiming().progress ?? 1);
        zoom.onfinish = done;
      });
      spot.wake = () => {
        if (screen.classList.contains("live")) return;
        fill();
        sleep(screen);
        screen.classList.add("live", "waking", "arriving");
        if (performance.now() - wheeled < 500) catchScroll(view, screen);
        hideLabel();
        aims.get(screen)(true);
      };
      screen.addEventListener("click", () => {
        spot.wake();
        used(screen);
      });
      screen.addEventListener("wheel", () => used(screen), { passive: true });
      screen.dataset.message = "Scroll to look around";
      layer.append(screen, face);
      return spot;
    });
    // The mouse wakes the screen from anywhere on the picture, whether it moves there or the page
    // brings the picture to it.
    const wake = (target) => {
      if (mouse.type !== "mouse" || calm.matches) return;
      // The screen under the mouse, or else the nearest one, unless one is awake already.
      let spot = placed.find(({ screen }) => screen.contains(target));
      if (!spot) {
        if (view.querySelector(".live")) return;
        const off = ({ screen }) => {
          const box = screen.getBoundingClientRect();
          return Math.abs(mouse.x - box.left - box.width / 2);
        };
        spot = placed.reduce((best, next) => (off(next) < off(best) ? next : best));
      }
      spot.wake();
    };
    const over = (event) => {
      if (!event.buttons) wake(event.target);
    };
    wakers.set(view, wake);
    view.addEventListener("pointerover", over);
    view.addEventListener("pointermove", over);
    // Around the screen, and on it while it is still moving in, the wheel has to be passed on by hand.
    view.addEventListener(
      "wheel",
      (event) => {
        const screen = view.querySelector(".screen.live");
        if (!screen || event.ctrlKey || !event.deltaY) return;
        if (inner(screen)?.contains(event.target)) return giveBack(screen, event);
        if (pass(screen, pixels(event))) {
          if (event.cancelable) event.preventDefault();
        } else if (caught) {
          release();
          scrollBy({ top: pixels(event), behavior: "smooth" });
        }
      },
      { passive: false },
    );
    // The picture is cropped to fit its box, so work out where the corners have ended up.
    const place = () => {
      const [boxW, boxH] = [picture.clientWidth, picture.clientHeight];
      if (!boxW || !boxH) return; // The demo is currently hidden.
      const scale = Math.max(boxW / 16, boxH / 9);
      const [width, height] = [scale * 16, scale * 9];
      const [px, py] = getComputedStyle(picture).objectPosition.split(" ").map(parseFloat);
      const [left, top] = [((boxW - width) * px) / 100, ((boxH - height) * py) / 100];
      layer.style.cssText = `left:${shot.offsetLeft}px;top:${shot.offsetTop}px;width:${boxW}px;height:${boxH}px`;
      for (const spot of placed) {
        spot.from = spot.corners.map(([x, y]) => [left + (x * width) / 100, top + (y * height) / 100]);
        spot.screen.style.transform = onto(spot.w, spot.h, spot.from);
        spot.settle();
        if (spot.turn) spot.pose();
        spot.pad();
      }
    };
    new ResizeObserver(place).observe(picture);
    // Load the sites shortly before they come into view, so they are there when the mouse is.
    new IntersectionObserver(
      ([{ isIntersecting }], observer) => {
        if (!isIntersecting) return;
        observer.disconnect();
        for (const fill of near) fill();
        for (const spot of placed) {
          spot.pad();
          spot.screen.firstChild.addEventListener("load", spot.pad);
        }
      },
      { rootMargin: "300px" },
    ).observe(view);
  }
  addEventListener("keydown", (event) => event.key === "Escape" && sleep());
  addEventListener("pointerdown", (event) => sleep(event.target.closest(".screen")));
};
// A window that starts out narrow gets them when it's made wider.
const roomy = matchMedia("(min-width: 901px)");
if (roomy.matches) setUpScreens();
else roomy.addEventListener("change", setUpScreens, { once: true });

// The films on the story and trade pages play by themselves while they are on screen, and only load then.
// With reduced motion, or if the browser won't start them, they keep the normal video controls.
// With `data-ring` the button is a circle: a ring fills as the film plays, and at the end it offers to
// play it again instead of looping.
const ring = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23"/><circle class="time" cx="26" cy="26" r="23" pathLength="100"/>
  <path class="pause" d="M21.5 19v14M30.5 19v14"/><path class="play" d="M22 18.5v15L34 26z"/><path class="again" d="M33.9 23.2a8.4 8.4 0 1 0 .3 5M34.6 17.6v5.8h-5.8"/></svg>`;
for (const figure of document.querySelectorAll("[data-film]")) {
  if (calm.matches) continue;
  const film = figure.querySelector("video");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "film-toggle";
  const round = figure.hasAttribute("data-ring");
  if (round) {
    toggle.classList.add("round");
    toggle.innerHTML = ring;
    film.loop = false;
  }
  const show = () => {
    const word = film.paused ? "Play" : "Pause";
    if (round) toggle.dataset.next = film.ended ? "again" : word.toLowerCase();
    else toggle.textContent = word;
    toggle.setAttribute("aria-label", `${word} the film${film.ended ? " again" : ""}`);
  };
  const fill = () => {
    toggle.style.setProperty("--time", film.ended ? 1 : film.currentTime / film.duration || 0);
    if (!film.paused) requestAnimationFrame(fill);
  };
  // By the visitor, so scrolling back doesn't start it again. Someone saving data starts it themselves.
  let stopped = Boolean(navigator.connection?.saveData);
  const press = () => {
    stopped = !film.paused;
    if (stopped) film.pause();
    else film.play().catch(playbackError);
  };
  film.controls = false;
  film.addEventListener("play", show);
  film.addEventListener("pause", show);
  if (round) {
    film.addEventListener("playing", fill);
    film.addEventListener("seeked", () => { if (film.paused) fill(); });
    film.addEventListener("ended", () => {
      stopped = true; // so scrolling back to it doesn't start it again
      show();
      fill();
    });
  }
  film.addEventListener("click", press);
  toggle.addEventListener("click", press);
  show();
  (figure.querySelector("figcaption") ?? figure).append(toggle);
  function playbackError(error) {
    // A quick pause, or leaving the viewport during loading, cancels play().
    if (error.name === "AbortError" || opening?.contains(figure)) return;
    film.controls = true;
    film.removeEventListener("click", press);
    toggle.remove();
  }
  new IntersectionObserver(
    (entries) => {
      // Deep links and late layout changes can queue both exit and entry together.
      if (!entries.at(-1).isIntersecting) film.pause();
      else if (!stopped) film.play().catch(playbackError);
    },
    { threshold: 0.35 },
  ).observe(film);
}

// The line under the opening film follows its clock, naming the website being shown.
if (opening && !calm.matches) {
  const film = opening.querySelector("video");
  const lines = [...opening.querySelectorAll("[data-from]")];
  const follow = () => {
    let shown = false;
    for (const line of lines) {
      const on = film.currentTime >= line.dataset.from && film.currentTime < line.dataset.to;
      line.toggleAttribute("data-on", on);
      shown ||= on;
    }
    opening.classList.toggle("showing", shown);
    if (!film.paused) requestAnimationFrame(follow);
  };
  film.addEventListener("playing", () => {
    opening.classList.add("playing");
    follow();
  });
  // A slow connection gets the lighter film.
  if (/2g|3g/.test(navigator.connection?.effectiveType)) {
    for (const source of film.querySelectorAll("[data-heavy]")) source.remove();
    film.load();
  }
}

// Buttons answer the mouse: colour spreads from where it comes in, and the words ride a small wave.
for (const button of document.querySelectorAll(".button, .copy-button")) {
  const mark = (event) => {
    const box = button.getBoundingClientRect();
    button.style.setProperty("--x", `${event.clientX - box.left}px`);
    button.style.setProperty("--y", `${event.clientY - box.top}px`);
  };
  button.addEventListener("pointerleave", mark);
  button.addEventListener("pointerenter", (event) => {
    mark(event);
    if (event.pointerType !== "mouse" || calm.matches || button.disabled) return;
    if (button.querySelector(".wave")) return;
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    const words = [];
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (text.data.trim() && !text.parentElement.closest(".visually-hidden")) words.push(text);
    }
    let count = 0;
    for (const text of words) {
      const wave = document.createElement("span");
      wave.className = "wave";
      for (const letter of text.data.trim().replace(/\s+/g, " ")) {
        const span = document.createElement("span");
        span.textContent = letter;
        span.style.animationDelay = `${count++ * 22}ms`;
        wave.append(span);
      }
      text.replaceWith(wave);
      // Put the plain words back afterwards, unless the button has changed what it says.
      setTimeout(() => wave.isConnected && wave.replaceWith(text), count * 22 + 520);
    }
  });
}

// Visitors who come from a demo get a head start on their message.
const demoMessages = {
  cafe: "Hi Riley, could you price a way for customers to order ahead and send pickup times straight to our kitchen?",
  averley: "Hi Riley, could you quote a café site with our menu, kitchen hours and directions?",
  barber: "Hi Riley, I’d like customers to find a free time and book a cut. What would work with our current setup?",
  painter: "Hi Riley, I’d like to get job details before I drive out to quote. What would a basic site cost, and how much would it be to add photos or an estimate?",
  dj: "Hi Riley, could you price a site where venues can hear my work, check dates and enquire about a gig?",
  sound: "Hi Riley, I’d like people to preview my work and buy a download. What would a shop like that cost?",
};
// Keep in-page navigation in the same document, including the live walkthrough
// and any draft the visitor has already started.
const messageField = document.querySelector("#contact-message");
let suggested = "";
let edited = false;
messageField?.addEventListener("input", () => { edited = true; });
function rememberExample(key) {
  if (!messageField || !Object.hasOwn(demoMessages, key)) return;
  const url = new URL(location.href);
  if (url.searchParams.get("demo") !== key) {
    url.searchParams.set("demo", key);
    history.replaceState(history.state, "", url);
  }
  if (!edited && (!messageField.value || messageField.value === suggested)) {
    suggested = demoMessages[key];
    messageField.value = suggested;
  }
}
function restoreExample() {
  const example = document.getElementById(location.hash.slice(1))?.dataset.example;
  rememberExample(example || new URLSearchParams(location.search).get("demo"));
}
restoreExample();
addEventListener("hashchange", restoreExample);
addEventListener("popstate", restoreExample);
for (const example of document.querySelectorAll("[data-example]")) {
  example.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!event.target.closest("a, button, select, video")) return;
    rememberExample(example.dataset.example);
    // Keep any campaign parameters too. Dropping even one reloads the page and loses a draft.
    const link = event.target.closest("a");
    if (link && link.origin === location.origin && link.pathname === location.pathname && link.hash)
      link.search = location.search;
  });
}

const copy = document.querySelector("[data-copy]");
let copyTimer;
copy?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(EMAIL);
    copy.textContent = "Copied";
    document.querySelector(".copy-status").textContent =
      "Email address copied to clipboard.";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copy.textContent = "Copy email address";
    }, 2600);
  } catch {
    window.location.href = "mailto:" + EMAIL;
  }
});

// The privacy and terms pages have no form.
const form = document.querySelector(".contact-form");
if (form) {
  const status = form.querySelector(".form-status");
  const send = form.querySelector(".send-button");
  const sendLabel = form.querySelector("[data-send-label]");
  const fields = form.elements;
  let startedAt = 0;
  form.addEventListener("focusin", () => {
    if (!startedAt) startedAt = performance.now();
  });
  const say = (text, tone = "") => {
    status.textContent = text;
    status.dataset.tone = tone;
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    const message = fields.message.value.trim(),
      email = fields.email.value.trim(),
      name = fields.name.value.trim();
    fields.name.removeAttribute("aria-invalid");
    fields.email.removeAttribute("aria-invalid");
    fields.message.removeAttribute("aria-invalid");
    if (!name) {
      fields.name.setAttribute("aria-invalid", "true");
      say("Add your name first.", "error");
      fields.name.focus();
      return;
    }
    if (!message) {
      fields.message.setAttribute("aria-invalid", "true");
      say("Write a message first.", "error");
      fields.message.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fields.email.setAttribute("aria-invalid", "true");
      say("Add a valid email so I can reply.", "error");
      fields.email.focus();
      return;
    }
    send.disabled = true;
    sendLabel.textContent = "Sending…";
    form.setAttribute("aria-busy", "true");
    say("Delivering your note…");
    try {
      const waited = startedAt ? performance.now() - startedAt : 0;
      if (waited < 2600)
        await new Promise((resolve) => setTimeout(resolve, 2600 - waited));
      const response = await fetch(form.dataset.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          message,
          website: fields.website.value,
          visit: window.visits ? window.visits.enquiry() : "unknown",
          elapsed: Math.max(
            2600,
            Math.round(performance.now() - (startedAt || 0)),
          ),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok)
        throw new Error(
          result.error || "Your message could not be sent right now.",
        );
      form.reset();
      startedAt = 0;
      say(`Thanks for your message. I’ll reply to ${email}, usually within 24 hours.`, "ok");
    } catch (error) {
      say(
        `${error instanceof TypeError || error.name === "TimeoutError" ? "Couldn’t reach the email service." : error.message} You can also email ${EMAIL} directly.`,
        "error",
      );
    } finally {
      send.disabled = false;
      sendLabel.textContent = "Send message";
      form.removeAttribute("aria-busy");
    }
  });
}
