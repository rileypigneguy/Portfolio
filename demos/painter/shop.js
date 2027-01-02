"use strict";
// What the customer's page and Theo's side (jobs/) share: prices, which jobs need a visit, when Theo
// visits, and the diary. Everything is kept in this browser only. The mobile number isn't kept at all.

// The price: getting set up, then so much a square metre, more if the wall needs fixing first.
// These are the numbers a painter would change.
const RATES = {
  inside: { setup: 220, wall: 22, cracks: 6, flaking: 14 },
  brick: { setup: 450, wall: 30, cracks: 8, flaking: 18 },
  timber: { setup: 450, wall: 42, cracks: 8, flaking: 18 },
};
const EACH = { doors: 120, windows: 90 };
const CEILING = 20;
const SKIRTING = 9;
const EAVES = 24;
const HIGH = 12; // a square metre, for walls too tall for trestles
// How far the final price can land from the sums. Worse walls hide more.
const SPREAD = { sound: [0.9, 1.2], cracks: [0.9, 1.3], flaking: [0.85, 1.45] };
const KINDS = { inside: "Inside walls", brick: "Outside, brick or render", timber: "Outside, timber" };
const SHAPES = { sound: "sound", cracks: "cracked", flaking: "flaking" };

const dollars = (n) => "$" + n.toLocaleString("en-AU");
const ten = (n) => Math.round(n / 10) * 10;
const metres = (n) => (Math.round(n * 10) / 10).toLocaleString("en-AU");
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// job: kind, shape, m2, run (metres along), high, tall, and the extras.
function priceOf(job) {
  const { kind, shape, m2, run } = job;
  const inside = kind === "inside";
  const rate = RATES[kind];
  const lines = [];
  const add = (what, cost) => cost && lines.push([what, ten(cost)]);
  add(inside ? "Getting set up: moving, covering, masking" : "Getting set up: washing, covering, masking", rate.setup);
  add(`${m2} m² at $${rate.wall}, two coats, paint included`, m2 * rate.wall);
  if (shape !== "sound") add(`${shape === "cracks" ? "Filling and sanding" : "Scraping, sanding, priming"}, $${rate[shape]} a m²`, m2 * rate[shape]);
  if (job.tall) add(`Working up high, $${HIGH} a m²`, m2 * HIGH);
  // A room's ceiling is close to its distance around, less a little.
  if (inside && job.ceiling) add(`Ceiling, about ${Math.round(run * 0.95)} m² at $${CEILING}`, Math.round(run * 0.95) * CEILING);
  if (inside && job.skirting) add(`Skirting boards, about ${metres(run)} m`, run * SKIRTING);
  if (!inside && job.eaves) add(`Gutters and eaves, about ${metres(run)} m`, run * EAVES);
  if (job.doors) add(plural(job.doors, "door"), job.doors * EACH.doors);
  if (job.windows) add(plural(job.windows, "window frame"), job.windows * EACH.windows);
  const sum = lines.reduce((t, [, cost]) => t + cost, 0);
  const round = (n) => (n < 2000 ? ten(n) : Math.round(n / 100) * 100);
  const [low, top] = SPREAD[shape].map((by) => round(sum * by));
  return { lines, sum, low, top, days: daysFor(sum) };
}
const daysFor = (price) => Math.max(1, Math.ceil(price / 1250));
const alsoIn = (job) =>
  [
    job.kind === "inside" && job.ceiling && "ceiling",
    job.kind === "inside" && job.skirting && "skirting boards",
    job.kind !== "inside" && job.eaves && "gutters and eaves",
    job.doors && plural(job.doors, "door"),
    job.windows && plural(job.windows, "window frame"),
  ].filter(Boolean);

// Which jobs Theo will price from photos, and what he charges to come and look at the rest.
const VISIT_FEE = 60;
const PHOTO_LIMIT = 80; // square metres
const needsVisit = (job) =>
  job.kind !== "inside"
    ? "Outside walls need a look. Height, access and old paint all change the price."
    : job.shape === "flaking"
      ? "Flaking walls need a look, because what’s underneath changes the price."
      : job.m2 > PHOTO_LIMIT
        ? "A job this size needs measuring properly before we fix a price."
        : "";

// Visits happen after work and on Saturdays, one side of town at a time.
const SIDES = {
  2: ["Maylands", "Inglewood", "Bayswater", "Bedford", "Mount Lawley", "Embleton", "Morley", "Dianella", "Noranda"],
  4: ["Guildford", "Bassendean", "Ashfield", "Eden Hill", "South Guildford", "Midland", "Woodbridge", "Caversham", "Beechboro", "Kiara", "Lockridge"],
};
const TIMES = { 2: [17.5, 18, 18.5], 4: [17.5, 18, 18.5], 6: [9, 9.5, 10, 10.5] };
const tidy = (place) => place.trim().toLowerCase().replace(/\s+/g, " ").replace(/^mt\.? /, "mount ");
// A suburb he covers, spelled properly, or what they typed.
const suburbNamed = (place) => Object.values(SIDES).flat().find((s) => tidy(s) === tidy(place)) ?? place.trim();
// The weekday Theo is on that side of town, or nothing if it's too far.
const sideOf = (place) => Number(Object.keys(SIDES).find((day) => SIDES[day].some((s) => tidy(s) === tidy(place)))) || 0;

const iso = (date) => date.toISOString().slice(0, 10);
const dateOf = (day) => new Date(`${day}T00:00:00Z`);
const perthToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(new Date());
const dayAhead = (ahead, from = perthToday) => {
  const date = dateOf(from);
  date.setUTCDate(date.getUTCDate() + ahead);
  return date;
};
const says = (date, options) => new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", ...options }).format(date);
const longDay = (day) => says(dateOf(day), { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
const shortDay = (day) => says(dateOf(day), { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
const clock = (hour) => `${Math.floor(hour) % 12 || 12}${hour % 1 ? ":30" : ""}\u00a0${hour < 12 ? "am" : "pm"}`;
// Western Australia's public holidays that fall on a working day.
const HOLIDAYS = ["2027-01-01", "2027-01-26", "2027-03-01", "2027-03-26", "2027-03-29", "2027-04-26", "2027-06-07", "2027-09-27", "2027-12-27", "2027-12-28", "2028-01-03", "2028-01-26"];
const holiday = (date) => HOLIDAYS.includes(iso(date));

// Jobs start two to three weeks out: the Monday after next, by Perth's calendar.
const firstStart = (() => {
  const date = dayAhead(14);
  date.setUTCDate(date.getUTCDate() + ((8 - date.getUTCDay()) % 7));
  return date;
})();

// The requests and what Theo did about them, in this browser.
const KEY = "second-coat-jobs-2";
const load = () => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    return { mine: kept?.mine ?? [], done: kept?.done ?? {} };
  } catch {
    return { mine: [], done: {} };
  }
};
const keep = (state) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};
const visitDates = (weekday, count) => {
  const days = [];
  for (let ahead = 1; days.length < count && ahead < 60; ahead++) {
    const date = dayAhead(ahead);
    if (date.getUTCDay() === weekday && !holiday(date)) days.push(iso(date));
  }
  return days;
};

// Made-up requests, so Theo's side is never empty. `more` is what they send when asked for more photos.
const SAMPLES = [
  { id: "priya", name: "Priya", suburb: "Bayswater", kind: "inside", shape: "cracks", m2: 14, run: 5.8, high: 2.4, colour: "Olive Grove", photos: ["dining", "crack"], more: ["crack-wide"], way: "photos" },
  { id: "grant", name: "Grant", suburb: "Inglewood", kind: "inside", shape: "sound", m2: 36, run: 15, high: 2.4, ceiling: true, colour: "Limestone", photos: ["lounge", "lounge-far"], more: ["sound"], way: "photos" },
  { id: "helen", name: "Helen", suburb: "Maylands", kind: "timber", shape: "flaking", m2: 119, run: 44, high: 2.7, colour: "Tidewater", photos: ["boards", "boards-close"], more: ["flaking"], way: "visit", visit: { day: visitDates(2, 1)[0], hour: 17.5, fee: VISIT_FEE } },
  { id: "dev", name: "Dev", suburb: "Guildford", kind: "brick", shape: "sound", m2: 150, run: 50, high: 3, eaves: true, colour: "", photos: ["front"], more: ["front-close"], way: "visit", visit: { day: visitDates(4, 1)[0], hour: 18, fee: VISIT_FEE } },
  { id: "mick", name: "Mick", suburb: "Rockingham", kind: "inside", shape: "sound", m2: 12, run: 5, high: 2.4, colour: "Karri", photos: ["bedroom"], more: ["hall"], way: "far" },
].map((job) => ({ ...job, sample: true }));
// Each photo small, for the list, and large, for a closer look.
const PICTURES = {
  dining: ["/Assets/previews/painter-ask-dining-400-358f92bac4.webp", "/Assets/previews/painter-ask-dining-1400-a3ae7e801e.webp"],
  crack: ["/Assets/previews/painter-ask-crack-400-a2caef44f0.webp", "/Assets/previews/painter-ask-crack-1400-f74dec4dd6.webp"],
  "crack-wide": ["/Assets/previews/painter-ask-crack-wide-400-bfabb403f4.webp", "/Assets/previews/painter-ask-crack-wide-1400-c034379c59.webp"],
  lounge: ["/Assets/previews/painter-ask-lounge-400-24e3ad90f6.webp", "/Assets/previews/painter-ask-lounge-1400-4514e346a2.webp"],
  "lounge-far": ["/Assets/previews/painter-ask-lounge-far-400-8a671efbb9.webp", "/Assets/previews/painter-ask-lounge-far-1400-d789336aaf.webp"],
  bedroom: ["/Assets/previews/painter-ask-bedroom-400-9df3859f2b.webp", "/Assets/previews/painter-ask-bedroom-1400-ce79e87c8f.webp"],
  hall: ["/Assets/previews/painter-ask-hall-400-7ff38f690b.webp", "/Assets/previews/painter-ask-hall-1400-98454cf26a.webp"],
  boards: ["/Assets/previews/painter-ask-boards-400-f397cf26cc.webp", "/Assets/previews/painter-ask-boards-1400-6612437a23.webp"],
  "boards-close": ["/Assets/previews/painter-ask-boards-close-400-0705cd2747.webp", "/Assets/previews/painter-ask-boards-close-630-b10f7862f3.webp"],
  front: ["/Assets/previews/painter-ask-front-400-9f51c723a9.webp", "/Assets/previews/painter-ask-front-1400-7c9d6ff9d8.webp"],
  "front-close": ["/Assets/previews/painter-ask-front-close-400-68b7414a5d.webp", "/Assets/previews/painter-ask-front-close-560-79a2259ff1.webp"],
  sound: ["/Assets/previews/painter-wall-sound-400-4b0cafccea.webp", "/Assets/previews/painter-wall-sound-720-a269f331df.webp"],
  flaking: ["/Assets/previews/painter-wall-flaking-400-5a059077df.webp", "/Assets/previews/painter-wall-flaking-720-c48b797780.webp"],
};
// Photos for someone trying the form without any of their own.
const BORROWED = {
  inside: { sound: ["lounge", "lounge-far"], cracks: ["dining", "crack"], flaking: ["bedroom", "flaking"] },
  outside: { sound: ["front", "front-close"], cracks: ["front", "crack-wide"], flaking: ["boards", "boards-close"] },
};
const photo = (key) => PICTURES[key] ?? [key, key];

// A request as it stands, with whatever Theo and the customer have settled since it came in.
const allRequests = (state = load()) =>
  [...state.mine, ...SAMPLES].map((r) => {
    const did = state.done[r.id] ?? {};
    return { ...r, did, photos: [...r.photos, ...(did.extra ?? [])], visit: did.visit === undefined ? r.visit : did.visit };
  });
const taken = (day, hour, state) => allRequests(state).some((r) => r.visit?.day === day && r.visit.hour === hour);
// The times to offer someone: the next two days Theo is on their side of town, and a Saturday.
const offers = (suburb, busy = () => false) => {
  const side = sideOf(suburb);
  if (!side) return [];
  return [...visitDates(side, 2).map((day) => [day, true]), ...visitDates(6, 1).map((day) => [day, false])]
    .sort()
    .map(([day, near]) => ({ day, near, hours: TIMES[dateOf(day).getUTCDay()].filter((hour) => !taken(day, hour) && !busy(day, hour)) }))
    .filter((offer) => offer.hours.length);
};

// The painting diary, about six months of working days. Up to firstStart they are booked, apart from a
// day and a pair of days that nobody took.
const workdays = (() => {
  const days = [];
  for (let ahead = 1; days.length < 130; ahead++) {
    const date = dayAhead(ahead);
    if (date.getUTCDay() % 6 && !holiday(date)) days.push(iso(date));
  }
  return days;
})();
// Who paints a job: one of them, or both when it doesn't say.
const PAINTERS = ["Theo", "Lena"];
const crew = (who) => (who ? [who] : PAINTERS);
const BOOKED = (() => {
  const before = workdays.filter((day) => day < iso(firstStart));
  const gaps = [2, 5, 6];
  // The two of them can split up for small jobs. `on` says which of the days before the first gap each job takes.
  const jobs = [
    { name: "Ros", place: "Morley", what: "the hallway", who: "Lena", on: [0, 1] },
    { name: "Jo", place: "Embleton", what: "the ceilings", who: "Theo", on: [0, 1] },
    { name: "Toni", place: "Bedford", what: "the bedroom", on: [3, 4] },
    { name: "Carl", place: "Bassendean", what: "the unit", on: before.map((_, i) => i).filter((i) => i > 6) },
  ].map(({ on, ...job }) => ({ ...job, days: on.map((i) => before[i]).filter(Boolean) }));
  return { jobs, gaps: gaps.map((i) => before[i]) };
})();
// Days are held from the moment a price is sent, so two customers can't be promised the same ones.
const diary = (state) => [
  ...BOOKED.jobs,
  ...allRequests(state)
    .filter((r) => r.did.days && (r.did.what === "yes" || r.did.what === "sent"))
    .map((r) => ({ id: r.id, name: r.name, what: r.kind === "inside" ? "the walls" : "the outside", who: r.did.who, place: r.suburb, held: r.did.what === "sent", fresh: true, days: r.did.days })),
];
// Every place a job of `count` days could start, earliest first. `skip` is the job being moved, `who` the painter if it only needs one.
function starts(count, state, skip, who) {
  const busy = diary(state).filter((job) => job.id !== skip && crew(job.who).some((each) => crew(who).includes(each)));
  const full = new Set(busy.flatMap((job) => job.days));
  const runs = [];
  for (let i = 0; i + count <= workdays.length; i++) {
    const run = workdays.slice(i, i + count);
    if (!run.some((day) => full.has(day))) runs.push(run);
  }
  return runs;
}
