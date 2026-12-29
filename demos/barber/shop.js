"use strict";
// What the booking page and the barber's diary share. A booking made on one shows up on the other.
// It is kept in this browser only and sent nowhere, and the mobile number isn't kept at all.
const BARBERS = { Marco: "Skin fades", Tess: "Scissor cuts", Dev: "Beards" };
const KEY = "three-chairs-bookings";
const iso = (date) => date.toISOString().slice(0, 10);
const perthToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(new Date());
// The next opening days, by Perth's calendar, starting `from` days ahead. The shop shuts Sunday and Monday.
const openDays = (from, count) => {
  const days = [];
  for (let ahead = from; days.length < count; ahead++) {
    const date = new Date(`${perthToday}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + ahead);
    if (date.getUTCDay() > 1) days.push(date);
  }
  return days;
};
const openHours = (date) => (date.getUTCDay() === 6 ? [8, 14] : [9, 17]);
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
};
const save = (booking) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...saved(), booking]));
  } catch {
    // Private windows may not allow it. The booking page still says thanks.
  }
};
// Sample customers: a fixed pattern for each date, so some times are always taken.
const sample = (date, hour, chair) => (hour * 7 + Math.floor(date / 864e5) * 5 + chair * 4) % 3 === 0;
const taken = (date, hour, chair) =>
  sample(date, hour, chair) ||
  saved().some((b) => b.day === iso(date) && b.hour === hour && b.barber === Object.keys(BARBERS)[chair]);
