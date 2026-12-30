"use strict";
// The only moving part of this site: it knows what time it is in Perth.
const $$ = (q) => [...document.querySelectorAll(q)];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const OPEN = 7 * 60;
const CLOSE = 15 * 60;
const CLOSED = 2; // Tuesday
const clock = (m) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ":" + String(m % 60).padStart(2, "0") : ""} ${m < 720 ? "am" : "pm"}`;

function update() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Perth", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );
  const day = DAYS.indexOf(parts.weekday);
  const now = Number(parts.hour) * 60 + Number(parts.minute);
  const open = day !== CLOSED && now >= OPEN && now < CLOSE;
  let says = `Open until ${clock(CLOSE)}`;
  if (!open) {
    let ahead = now < OPEN ? 0 : 1;
    while ((day + ahead) % 7 === CLOSED) ahead++;
    says = `Opens ${["today", "tomorrow"][ahead] ?? DAYS[(day + ahead) % 7]} at ${clock(OPEN)}`;
  }
  for (const el of $$("[data-state]")) {
    el.textContent = says;
    el.classList.toggle("open", open);
  }
  for (const row of $$("[data-hours] div")) row.classList.toggle("today", row.firstElementChild.textContent === parts.weekday);
  for (const el of $$("[data-from]")) el.classList.toggle("on", open && now >= el.dataset.from && now < el.dataset.to);
  for (const el of $$("[data-now]")) {
    el.hidden = !open;
    el.style.setProperty("--at", (now - OPEN) / (CLOSE - OPEN));
    el.classList.toggle("late", now > 720);
    el.firstElementChild.textContent = `Now, ${clock(now)}`;
  }
}
update();
setInterval(update, 30000);

// On the home page the header lies over the photo until the page is scrolled.
const over = document.querySelector("[data-over]");
if (over) {
  const settle = () => over.classList.toggle("over", scrollY < 60);
  addEventListener("scroll", settle, { passive: true });
  settle();
}

const form = document.querySelector("[data-ask]");
form?.querySelector("[data-sample]").addEventListener("click", () => {
  const fields = form.elements;
  fields.name.value = "Alex";
  fields.reach.value = "alex@example.com";
  fields.people.value = "8";
  fields.more.value = "Could we book a table for a birthday breakfast at 9 am?";
  fields.day.focus();
});
form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const missing = ["name", "reach"].find((field) => !form.elements[field].value.trim());
  form.querySelector("[data-error]").textContent = missing ? (missing === "name" ? "Add your name, so we know who to ask for." : "Add a phone number or email, so we can reply.") : "";
  if (missing) return form.elements[missing].focus();
  const thanks = document.querySelector("[data-thanks]");
  form.hidden = true;
  thanks.hidden = false;
  thanks.focus();
});
