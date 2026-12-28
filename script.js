"use strict";
const EMAIL = "riley.pigneguy@gmail.com";

document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));

const header = document.querySelector(".site-header");
const updateHeader = () => header.classList.toggle("at-top", scrollY < 8);
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

// The homepage shows one demo picture at a time, for whichever demo is pointed at or focused.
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

// Lines of swell across the bottom of the homepage opening and every contact section. They
// rise around the pointer. With reduced motion they are drawn once and stay still.
const swell = (host, below, colour) => {
  const canvas = document.createElement("canvas");
  canvas.className = "swell";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const LINES = 24;
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, force: 0, until: 0 };
  let width = 0,
    height = 0,
    top = 0,
    frame = 0;

  const draw = (now) => {
    const t = now / 1000;
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < LINES; i++) {
      const near = i / (LINES - 1);
      const base = top + (height - top) * near ** 1.7;
      const size = 2 + near * 15;
      ctx.beginPath();
      for (let x = 0; x <= width + 8; x += 8) {
        let y =
          base +
          Math.sin(x * (0.0062 - near * 0.003) + t * 0.55 + i * 0.5) * size +
          Math.sin(x * 0.012 - t * 0.35 + i * 1.3) * size * 0.35;
        if (pointer.force > 0.01) {
          const away = Math.hypot(x - pointer.x, (base - pointer.y) * 1.6);
          y -=
            pointer.force *
            (34 * Math.exp(-((away / 130) ** 2)) +
              7 * Math.sin(away * 0.045 - t * 5) * Math.exp(-away / 200));
        }
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colour(near);
      ctx.lineWidth = 0.8 + near * 0.7;
      ctx.stroke();
    }
  };
  const tick = (now) => {
    pointer.x += (pointer.toX - pointer.x) * 0.12;
    pointer.y += (pointer.toY - pointer.y) * 0.12;
    pointer.force += ((now < pointer.until ? 1 : 0) - pointer.force) * 0.05;
    draw(now);
    frame = requestAnimationFrame(tick);
  };
  let visible = false;
  const run = () => {
    cancelAnimationFrame(frame);
    if (calm.matches) draw(0);
    else if (visible) frame = requestAnimationFrame(tick);
  };

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    width = host.clientWidth;
    height = host.clientHeight;
    top = below();
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(calm.matches ? 0 : performance.now());
  }).observe(host);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(host);
  calm.addEventListener("change", run);
  host.addEventListener("pointermove", (event) => {
    const box = host.getBoundingClientRect();
    pointer.toX = event.clientX - box.left;
    pointer.toY = event.clientY - box.top;
    if (pointer.force < 0.02) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.until = performance.now() + 900;
  });
};
const hero = document.querySelector(".hero");
if (hero)
  swell(
    hero,
    // Just under the introduction, so no line runs through the words.
    () =>
      hero.querySelector(".lead").getBoundingClientRect().bottom -
      hero.getBoundingClientRect().top +
      24,
    (near) =>
      near < 0.35
        ? `rgb(23 71 90 / ${0.12 + near * 0.6})`
        : `rgb(255 255 255 / ${0.25 + near * 0.35})`,
  );
const contact = document.querySelector(".contact");
swell(
  contact,
  () => contact.clientHeight * 0.5,
  (near) => `rgb(255 255 255 / ${0.05 + near * 0.2})`,
);

// Headings further down the page ease in as they are reached.
if (!calm.matches) {
  const arrivals = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries)
      if (isIntersecting) {
        target.classList.add("arrive");
        target.classList.remove("wait");
        arrivals.unobserve(target);
      }
  });
  for (const heading of document.querySelectorAll("main h2"))
    if (heading.getBoundingClientRect().top > innerHeight) {
      heading.classList.add("wait");
      arrivals.observe(heading);
    }
}

// With a mouse, a label follows the pointer over pictures that open something.
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const label = document.createElement("div");
  label.className = "pointer";
  label.setAttribute("aria-hidden", "true");
  document.body.append(label);
  for (const shot of document.querySelectorAll("a.shot, .demo-shot")) {
    const text = shot.pathname.startsWith("/demos/")
      ? "Open the demo"
      : "Read the story";
    shot.addEventListener("pointermove", (event) => {
      label.textContent = text;
      label.classList.add("on");
      label.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
    });
    shot.addEventListener("pointerleave", () => label.classList.remove("on"));
  }
  addEventListener("scroll", () => label.classList.remove("on"), { passive: true });
}

const clock = document.querySelector("[data-clock]");
const tellTime = () => {
  const time = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    hour: "numeric",
    minute: "2-digit",
  }).format();
  clock.textContent = `It’s ${time} here in Perth.`;
};
tellTime();
clock.hidden = false;
setInterval(tellTime, 10000);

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
