// Trying out other ways to show the two quotes, with a switch to compare them. Only until Riley picks one.
{
const ways = ["As it is now", "Two cards on a table", "One line on a wave", "Pick a name", "Rows that open", "Beside the form", "A note in each picture", "One huge line", "Messages on phones", "Postcards that flip"];
const parts = [...document.querySelectorAll("[data-way]")];
const bar = document.createElement("div");
bar.className = "switch";
bar.setAttribute("role", "group");
bar.setAttribute("aria-label", "Ways to show the quotes");
bar.innerHTML = `<span></span>${ways.map((name, i) => `<button type="button"${i ? "" : ' class="now"'} aria-label="${name}">${i || "Now"}</button>`).join("")}`;
document.body.append(bar);
// 6. The clients' own pictures change to the ones with a note standing in them.
const noted = {
  "scene-sound": ["scene-sound-note-960-48d069e7a7.webp", "scene-sound-note-2000-c28eaf8291.webp"],
  "scene-danielle": ["scene-danielle-note-960-b8cb447191.webp", "scene-danielle-note-2000-b288421168.webp"],
};
const pictures = Object.entries(noted).map(([name, [small, big]]) => {
  const img = document.querySelector(`#work img[src*="${name}"]`);
  return { img, was: [img.srcset, img.src], now: [`/Assets/previews/${small} 960w, /Assets/previews/${big} 2000w`, `/Assets/previews/${big}`] };
});
const notes = (on) => {
  for (const { img, was, now } of pictures) {
    const [srcset, src] = on ? now : was;
    if (img.srcset === srcset) continue;
    img.srcset = srcset;
    img.src = src;
  }
};
const show = (way, go) => {
  for (const part of parts) part.hidden = +part.dataset.way !== way;
  notes(way === 6);
  bar.firstChild.textContent = ways[way];
  [...bar.querySelectorAll("button")].forEach((b, i) => b.setAttribute("aria-pressed", i === way));
  const url = new URL(location);
  url.searchParams.set("quotes", way);
  history.replaceState(null, "", url);
  if (!go) return;
  // the last one, because in way 6 that is Danielle’s picture, with the real quote
  const part = parts.findLast((el) => +el.dataset.way === way);
  const box = (part.closest("article") ?? part).getBoundingClientRect();
  scrollTo({ top: scrollY + box.top - Math.max(90, (innerHeight - box.height) / 2), behavior: "instant" });
};
bar.addEventListener("click", ({ target }) => {
  const i = [...bar.querySelectorAll("button")].indexOf(target);
  if (i >= 0) show(i, true);
});
const asked = new URLSearchParams(location.search).get("quotes");
show(ways[asked] ? +asked : 1, asked !== null);
if (asked !== null) addEventListener("load", () => show(ways[asked] ? +asked : 1, true));

// 3. The words of the one you leave drop away and the other’s come up, one after another.
const names = [...document.querySelectorAll(".pick .who button")];
const said = [...document.querySelectorAll(".said figure")];
for (const p of document.querySelectorAll(".said blockquote p"))
  p.innerHTML = p.textContent.split(" ").map((w, n) => `<i style="--n:${n}">${w}</i>`).join(" ");
const pick = (i) => {
  names.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  said.forEach((f, n) => f.classList.toggle("away", n !== i));
};
names.forEach((b, i) => {
  b.addEventListener("click", () => pick(i));
  b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && pick(i));
});
pick(0);

// 7. One line as wide as the page. The letters ride the swell.
const huge = document.querySelector(".huge");
const lines = [...huge.querySelectorAll(".line")];
for (const p of lines) p.innerHTML = p.textContent.split(" ").map((w) => `<span style="white-space:nowrap">${[...w].map((c) => `<i>${c === "\u00a0" ? "&nbsp;" : c}</i>`).join("")}</span>`).join(" ");
const fit = () => {
  if (huge.hidden) return;
  for (const p of lines) {
    if (p.hidden) continue;
    p.style.setProperty("--fit", "100px");
    const range = document.createRange();
    range.selectNodeContents(p);
    p.style.setProperty("--fit", `${(97 * p.clientWidth) / range.getBoundingClientRect().width}px`);
  }
};
document.fonts.ready.then(() => new ResizeObserver(fit).observe(huge));
const says = [...huge.querySelectorAll(".who button")];
const say = (i) => {
  says.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  lines.forEach((p, n) => (p.hidden = n !== i));
  fit();
};
says.forEach((b, i) => {
  b.addEventListener("click", () => say(i));
  b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && say(i));
});
let riding = 0;
const rideLetters = (now) => {
  for (const p of lines)
    if (!p.hidden) {
      const size = parseFloat(getComputedStyle(p).fontSize);
      [...p.querySelectorAll("i")].forEach((el, n) => (el.style.transform = `translateY(${(size * 0.05 * (Math.sin(n * 0.42 - now / 900) + 0.45 * Math.sin(n * 0.87 + now / 1500))).toFixed(2)}px)`));
    }
  riding = requestAnimationFrame(rideLetters);
};
if (!calm.matches)
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(riding);
    if (e.isIntersecting) riding = requestAnimationFrame(rideLetters);
  }).observe(huge);

// 9. A postcard turns over when the mouse moves onto it, or with a tap. The first turns by itself once, to
// show that they do.
const cards = [...document.querySelectorAll(".flip")];
for (const card of cards) {
  const turn = (over) => card.setAttribute("aria-pressed", over ?? card.getAttribute("aria-pressed") !== "true");
  card.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && turn(true));
  card.addEventListener("click", () => turn());
}
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return;
  me.disconnect();
  setTimeout(() => cards[0].setAttribute("aria-pressed", true), 900);
}, { threshold: 0.6 }).observe(cards[0]);

// 2. Both quotes on one line, carried along by the wave. It waits while the mouse is on it, and can be
// dragged. With reduced motion the quotes stay as plain text.
const ride = document.querySelector(".ride");
if (!calm.matches)
  document.fonts.ready.then(() => {
    ride.classList.add("drawn");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    ride.prepend(canvas);
    const ctx = canvas.getContext("2d");
    const css = getComputedStyle(document.documentElement);
    const colour = (n) => css.getPropertyValue(n).trim();
    let w = 0, h = 0, size = 0, words = [], total = 0, at = 0, speed = 1, wanted = 1, last = 0, frame = 0, held = null;
    const lift = (x, lane, t) => {
      const k = Math.max(1, 700 / w);
      return 17 * Math.sin(x * 0.0046 * k + lane * 0.3 - t * 0.5) + 9 * Math.sin(x * 0.0103 * k - lane * 0.2 + t * 0.33);
    };
    const measure = () => {
      const scale = Math.min(devicePixelRatio, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w) return;
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      size = Math.min(58, 34 + w / 60);
      const big = `italic ${size}px ${colour("--serif")}`;
      const small = `550 17px "Mona Sans", sans-serif`;
      words = [];
      let x = 0;
      for (const f of ride.querySelectorAll("figure")) {
        const waiting = f.matches(".to-come");
        ctx.font = big;
        // letter by letter, so the line bends smoothly; measured together, so the spacing stays right
        const line = f.querySelector("p").textContent;
        for (let i = 0; i < line.length; i++) {
          const from = ctx.measureText(line.slice(0, i)).width;
          const wide = ctx.measureText(line.slice(0, i + 1)).width - from;
          if (line[i] !== " ") words.push({ text: line[i], font: big, x: x + from, wide, fill: waiting ? "#a5a19e" : colour("--ink") });
        }
        x += ctx.measureText(line).width;
        ctx.font = small;
        const name = f.querySelector("figcaption").textContent.replace(" Placeholder", " (placeholder)");
        const wide = ctx.measureText(name).width;
        x += 18;
        words.push({ text: name, font: small, x, wide, fill: colour("--ember") });
        x += wide + 30;
        // a stripe of the swell joins one quote to the next
        words.push({ stripe: true, x, wide: 260 });
        x += 290;
      }
      total = x;
    };
    const draw = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      speed += (wanted - speed) * 0.08;
      if (!held) at += dt * 95 * speed;
      ctx.clearRect(0, 0, w, h);
      const mid = h / 2;
      const gap = 24;
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const y = mid + side * (size * 0.95 + 14 + i * gap);
          const thick = side < 0 ? 2.2 + (4 - i) * 0.1 - i * 0.4 : 3 + i * 1.9;
          ctx.fillStyle = side < 0 ? colour("--glow") : colour("--ember");
          ctx.beginPath();
          for (let x = 0; x <= w + 10; x += 10) ctx.lineTo(x, y + lift(x, side * (i + 1), t) - thick / 2);
          for (let x = w + 10; x >= -10; x -= 10) ctx.lineTo(x, y + lift(x, side * (i + 1), t) + thick / 2);
          ctx.fill();
        }
      const start = w * 0.08 - (((at % total) + total) % total);
      for (const off of [start - total, start, start + total])
        for (const { text, stripe, font, x, wide, fill } of words) {
          const X = off + x;
          if (X > w + 20 || X + wide < -20) continue;
          if (stripe) {
            ctx.fillStyle = colour("--ember");
            ctx.beginPath();
            const n = 26, half = (i) => 4 * Math.sin((Math.PI * i) / n);
            for (let i = 0; i <= n; i++) ctx.lineTo(X + (wide * i) / n, mid + lift(X + (wide * i) / n, 0, t) - half(i));
            for (let i = n; i >= 0; i--) ctx.lineTo(X + (wide * i) / n, mid + lift(X + (wide * i) / n, 0, t) + half(i));
            ctx.fill();
            continue;
          }
          ctx.save();
          ctx.translate(X + wide / 2, mid + lift(X + wide / 2, 0, t));
          ctx.rotate(Math.atan((lift(X + wide, 0, t) - lift(X, 0, t)) / wide));
          ctx.font = font;
          ctx.fillStyle = fill;
          ctx.fillText(text, -wide / 2, font.startsWith("italic") ? size * 0.3 : 6);
          ctx.restore();
        }
      frame = requestAnimationFrame(draw);
    };
    new ResizeObserver(measure).observe(canvas);
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) frame = requestAnimationFrame((now) => ((last = now), draw(now)));
    }).observe(canvas);
    canvas.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && (wanted = 0));
    canvas.addEventListener("pointerleave", () => (wanted = 1));
    canvas.addEventListener("pointerdown", (e) => {
      held = { x: e.clientX, at };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => held && (at = held.at + held.x - e.clientX));
    for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (held = null));
  });
}
