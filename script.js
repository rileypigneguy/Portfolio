"use strict";
const EMAIL = "riley.pigneguy@gmail.com";

document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));

const header = document.querySelector(".site-header");
const updateHeader = () => header.classList.toggle("at-top", scrollY < 8);
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

// The homepage shows one demo picture at a time, for whichever demo is reached, pointed at or focused.
const demos = document.querySelector("[data-demos]");
if (demos) {
  const items = [...demos.querySelectorAll(".demo")];
  const show = (item) =>
    items.forEach((el) => el.classList.toggle("current", el === item));
  items.forEach((item) => {
    const copy = item.querySelector(".demo-copy");
    copy.addEventListener("pointerenter", () => show(item));
    copy.addEventListener("focusin", () => show(item));
  });
  show(items[0]);
  demos.classList.add("picker");
  // While the section holds still, scrolling moves on to the next demo.
  const section = demos.closest("section");
  let step = 0;
  addEventListener(
    "scroll",
    () => {
      const spare = section.offsetHeight - section.firstElementChild.offsetHeight;
      if (getComputedStyle(section.firstElementChild).position !== "sticky") return;
      const done = (header.offsetHeight - section.getBoundingClientRect().top) / spare;
      const next = Math.min(Math.max(Math.floor(done * items.length), 0), items.length - 1);
      if (next !== step) show(items[(step = next)]);
    },
    { passive: true },
  );
  // The hidden pictures never count as on screen, so ask for them when the list is close.
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      for (const picture of demos.querySelectorAll("img")) picture.loading = "eager";
      observer.disconnect();
    },
    { rootMargin: "600px" },
  ).observe(demos);
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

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
    ctx.clearRect(0, 0, width, height);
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
    else if (visible) frame = requestAnimationFrame(tick);
  };

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    climb = -canvas.offsetTop;
    bleed = Math.max(height - climb - host.clientHeight - 60, 0);
    lanes = Math.round((height - climb - bleed) / 21);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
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
  addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - box.left;
    pointer.toY = event.clientY - box.top;
    if (pointer.force < 0.02) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.until = performance.now() + 900;
  });
};
swell(document.querySelector("[data-swell]"), (near) =>
  near < 0.7 ? 0.1 + near * 0.7 : 0.59 - ((near - 0.7) / 0.3) * 0.5,
);
swell(document.querySelector(".contact"), (near) => 0.06 + near ** 1.3 * 1.1);

// With a mouse, a label follows the pointer over pictures that open a demo.
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const label = document.createElement("div");
  label.className = "pointer";
  label.textContent = "Open the demo";
  label.setAttribute("aria-hidden", "true");
  document.body.append(label);
  const hide = () => label.classList.remove("on");
  for (const shot of document.querySelectorAll('.demo-shot, .shot[href^="/demos/"]')) {
    shot.addEventListener("pointermove", (event) => {
      label.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
      label.classList.add("on");
    });
    shot.addEventListener("pointerleave", hide);
  }
  addEventListener("scroll", hide, { passive: true });
}

// Visitors who come from a demo get a head start on their message.
const demoMessages = {
  cafe: "Hi Riley, I had a look at the cafe demo and I’d like something similar for ",
  barber: "Hi Riley, I had a look at the barber demo and I’d like something similar for ",
  painter: "Hi Riley, I had a look at the painter demo and I’d like something similar for ",
};
const fromDemo = new URLSearchParams(location.search).get("demo");
if (Object.hasOwn(demoMessages, fromDemo ?? ""))
  document.querySelector("#contact-message").value = demoMessages[fromDemo];

const copy = document.querySelector("[data-copy]");
let copyTimer;
copy.addEventListener("click", async () => {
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

const form = document.querySelector(".contact-form");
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
    say(`Note received. I’ll get back to you at ${email}.`, "ok");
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
