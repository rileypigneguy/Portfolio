"use strict";
// What the ordering page and the kitchen's screen share. An order made on one shows up on the other.
// It is kept in this browser only and sent nowhere.
const KEY = "early-tern-orders";
const OPEN = 390; // 6:30 am, in minutes after midnight
const CLOSE = 870; // 2:30 pm. Closed Mondays.
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const clock = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`;
const money = (n) => "$" + (n % 1 ? n.toFixed(2) : n);

// The day and the time in Perth, whatever the visitor's own clock says.
const perth = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Perth", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );
  return { day: DAYS.indexOf(parts.weekday), now: Number(parts.hour) * 60 + Number(parts.minute) };
};
// The next time the shop takes orders: today if there is time left, otherwise the next day it opens.
// `ahead` is how many days away that is.
const service = () => {
  const { day, now } = perth();
  if (day !== 1 && now < CLOSE - 15) return { label: "today", first: Math.max(OPEN, Math.ceil((now + 5) / 5) * 5), open: now >= OPEN, ahead: 0 };
  const ahead = (day + 1) % 7 === 1 ? 2 : 1;
  return { label: ahead === 1 ? "tomorrow" : `on ${DAYS[(day + ahead) % 7]}`, first: OPEN, open: false, ahead };
};

const orders = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
};
const keep = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-12)));
    return true;
  } catch {
    return false;
  }
};

// The counter preview and full kitchen start with the same morning rush.
function sampleTickets() {
  const { first, label } = service();
  return [
    { no: 45, name: "Priya", time: `${clock(first)}, ${label}`, items: ["2 × Flat white", "1 × Almond croissant"], step: 1 },
    { no: 46, name: "Tom", time: `${clock(first + 5)}, ${label}`, items: ["1 × Bacon and egg muffin", "1 × Long black"], step: 0 },
    { no: 47, name: "Office on Level 2", time: `${clock(first + 20)}, ${label}`, items: ["6 × Butter croissant", "4 × Latte", "2 × Sticky chai"], step: 0 },
  ];
}
