"use strict";
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const EMAIL = "riley.pigneguy@gmail.com";

// A local clock is a small reminder that there is a person behind the work.
const perthClock = new Intl.DateTimeFormat("en-AU", {
  timeZone: "Australia/Perth",
  hour: "numeric",
  minute: "2-digit",
});
function updateClock() {
  document.querySelectorAll("[data-perth-time]").forEach((el) => {
    el.textContent = perthClock.format(new Date());
  });
}
updateClock();
setInterval(updateClock, 60000);
document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));

const header = document.querySelector(".site-header");
const updateHeader = () => header.classList.toggle("at-top", scrollY < 8);
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

// Three words in the headline have a colour and a drawing. Pointing at a word (or its
// drawing) brings them up. On load, each takes one turn, then the hero settles.
const hero = document.querySelector("[data-hero]");
if (hero) {
  const words = [...hero.querySelectorAll("[data-word]")];
  const show = (name) => {
    if (name) hero.dataset.active = name;
    else delete hero.dataset.active;
    words.forEach((el) => el.classList.toggle("on", el.dataset.word === name));
  };
  let tour = [];
  if (!motion.matches)
    tour = ["design", "build", "perth", ""].map((name, index) =>
      setTimeout(() => show(name), 1300 + index * 1500),
    );
  words.forEach((el) =>
    el.addEventListener("pointerenter", () => {
      tour.forEach(clearTimeout);
      tour = [];
      show(el.dataset.word);
    }),
  );
  hero.addEventListener("pointerleave", () => {
    if (!tour.length) show("");
  });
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
