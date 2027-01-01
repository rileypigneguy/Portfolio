"use strict";
// What the booking page and the barber's diary share. A booking made on one shows up on the other.
// It is kept in this browser only and sent nowhere, and the mobile number isn't kept at all.
const BARBERS = ["Marcus", "Toby", "Jess"];
const PORTRAITS = {
  Marcus: "/Assets/previews/barber-marcus-smiling-280-19e8b9eb15.webp",
  Toby: "/Assets/previews/barber-toby-280-d58ae20d31.webp",
  Jess: "/Assets/previews/barber-jess-280-d4b0361c86.webp",
};
const SERVICES = {
  Haircut: { price: 50, minutes: 30 },
  "Skin fade": { price: 58, minutes: 45 },
  "Longer hair": { price: 58, minutes: 45 },
  "Cut and beard": { price: 78, minutes: 60 },
  "Hot towel shave": { price: 48, minutes: 30 },
  "Kids under 12": { price: 35, minutes: 30 },
};
const KEY = "three-chairs-diary-2";
const iso = (date) => date.toISOString().slice(0, 10);
const perthToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(new Date());
// Public holidays the shop shuts for: the same date every year, then each year's Good Friday.
const HOLIDAYS = {
  "01-01": "New Year’s Day",
  "01-26": "Australia Day",
  "04-25": "Anzac Day",
  "12-25": "Christmas Day",
  "12-26": "Boxing Day",
  "2027-03-26": "Good Friday",
  "2028-04-14": "Good Friday",
  "2029-03-30": "Good Friday",
};
const holiday = (date) => HOLIDAYS[iso(date)] ?? HOLIDAYS[iso(date).slice(5)];
const dayAhead = (ahead) => {
  const date = new Date(`${perthToday}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + ahead);
  return date;
};
// The next opening days, by Perth's calendar. The shop shuts Sunday, Monday and public holidays.
const openDays = (count) => {
  const days = [];
  for (let ahead = 0; days.length < count; ahead++) {
    const date = dayAhead(ahead);
    if (date.getUTCDay() > 1 && !holiday(date)) days.push(date);
  }
  return days;
};
// Opening and closing time. Times are hours, so 14.5 is half past two.
const openHours = (date) => (date.getUTCDay() === 6 ? [8, 15] : [9, 18]);
const clock = (hour) => `${Math.floor(hour) % 12 || 12}${hour % 1 ? ":30" : ""}\u00a0${hour < 12 ? "am" : "pm"}`;
// Bookings start on the hour or half hour, so a 45-minute fade keeps the chair for an hour.
const endOf = (hour, minutes) => hour + Math.ceil(minutes / 30) / 2;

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
    return true;
  } catch {
    return false;
  }
};
// Made-up customers. The same date always gives the same ones, so both pages agree.
const CUSTOMERS = ["Liam", "Dan", "Noah", "Jack", "Tane", "Tom", "Wei", "Ben", "Omar", "Sam", "Kai", "Luca", "Ari", "Pete", "Josh", "Mo", "Will", "Zac", "Hugh", "Raj", "Finn", "Leo", "Ed", "Marlon", "Ty", "Nate", "Cam", "Angus", "Dom", "Viet"];
const sample = (date, chair) => {
  let seed = (date / 864e5) * 31 + chair * 977;
  const roll = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  roll(9);
  const [first, close] = openHours(date);
  const names = Object.keys(SERVICES);
  const list = [];
  for (let hour = first; hour < close; ) {
    const cut = names[roll(names.length)];
    const end = endOf(hour, SERVICES[cut].minutes);
    if (roll(10) < 5 && end <= close) {
      list.push({ day: iso(date), hour, barber: BARBERS[chair], cut, name: CUSTOMERS[(date / 864e5 + chair * 11 + list.length) % CUSTOMERS.length] });
      hour = end;
    } else hour += 0.5;
  }
  return list;
};
// Everything in one barber's day.
const booked = (date, chair) => {
  const mine = saved().filter((b) => b.day === iso(date) && b.barber === BARBERS[chair] && SERVICES[b.cut]);
  return [...sample(date, chair), ...mine.map((b) => ({ ...b, mine: true }))];
};
// Is this barber's chair empty for as long as this cut takes?
const free = (date, hour, minutes, chair) => {
  const end = endOf(hour, minutes);
  return end <= openHours(date)[1] && !booked(date, chair).some((b) => b.hour < end && hour < endOf(b.hour, SERVICES[b.cut].minutes));
};
const [nowHour, nowMinute] = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Perth", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
const now = nowHour + nowMinute / 60;
const isToday = (date) => iso(date) === perthToday;

// When one barber could start this cut on a day. Today's have to be at least ten minutes away.
const timesOn = (date, minutes, chair) => {
  const [first, close] = openHours(date);
  const list = [];
  for (let hour = first; hour < close; hour += 0.5) if ((!isToday(date) || hour > now + 1 / 6) && free(date, hour, minutes, chair)) list.push(hour);
  return list;
};
const bookingDays = () => openDays(7).filter((date) => !isToday(date) || BARBERS.some((_, chair) => timesOn(date, 30, chair).length)).slice(0, 6);
