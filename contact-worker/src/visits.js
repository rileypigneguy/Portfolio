// Stores the steps of each visit and writes the weekly summary. See `visits.js` in the site's root.

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TAG = /^[a-z0-9-]{0,40}$/;
// Adding a page or demo to the site? Add it here too, or it isn't counted.
const PAGES = {
  home: "Homepage",
  about: "About",
  cafes: "Cafes page",
  barbers: "Barbers page",
  tradies: "Tradies page",
  creatives: "Creatives page",
  "sound-sculptor": "The Sound Sculptor's story",
  "danielle-thompson": "Danielle Thompson's story",
};
const DEMOS = {
  cafe: "Early Tern (cafe)",
  averley: "Averley (cafe)",
  barber: "Three Chairs (barber)",
  painter: "Second Coat (painter)",
  dj: "DJ Gorse (DJ)",
};
const STEPS = { page: PAGES, try: DEMOS, finish: DEMOS, start: PAGES };
// Far more than real visitors make. Keeps a flood of made-up steps inside the free plan.
const DAILY_CAP = 1000;
const DAY = 24 * 60 * 60 * 1000;
const PERTH = 8 * 60 * 60 * 1000; // no daylight saving

export async function addStep(env, body, now = Date.now()) {
  const { visit, step, detail, from = "" } = body ?? {};
  const known =
    ID.test(visit) && Object.hasOwn(STEPS, step) && Object.hasOwn(STEPS[step], detail) && TAG.test(from);
  if (!known) return false;
  await env.VISITS.prepare(
    `INSERT OR IGNORE INTO steps (visit, step, detail, source, at)
     SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM steps WHERE at > ?6) < ?7`,
  )
    .bind(visit, step, detail, from, now, now - DAY, DAILY_CAP)
    .run();
  return true;
}

// `visit` comes with the enquiry: null from Riley's own devices and previews, "unknown" if the
// browser blocked the counter, and missing from older versions of the site.
export async function addEnquiry(env, visit, now = Date.now()) {
  if (!visit || !env.VISITS) return;
  const known = ID.test(visit.id);
  if (!known && visit !== "unknown") return;
  await env.VISITS.prepare(
    "INSERT OR IGNORE INTO steps (visit, step, detail, source, at) VALUES (?, 'sent', ?, ?, ?)",
  )
    .bind(
      known ? visit.id : crypto.randomUUID(),
      Object.hasOwn(PAGES, visit.page) ? visit.page : "",
      TAG.test(visit.from) ? visit.from ?? "" : "",
      now,
    )
    .run();
}

// The last full week, Monday to Sunday in Perth, beside the one before it.
export async function weeklySummary(env, now = Date.now()) {
  const local = new Date(now + PERTH);
  const today = Math.floor((now + PERTH) / DAY) * DAY - PERTH;
  const end = today - ((local.getUTCDay() + 6) % 7) * DAY;
  const start = end - 7 * DAY;
  const count = "COUNT(DISTINCT visit) AS visits";
  const [totals, before, pages, demos, batches] = (
    await env.VISITS.batch([
      totalsFor(env, start, end),
      totalsFor(env, start - 7 * DAY, start),
      env.VISITS.prepare(
        `SELECT detail, ${count} FROM steps WHERE step = 'page' AND at >= ? AND at < ? GROUP BY detail ORDER BY visits DESC`,
      ).bind(start, end),
      env.VISITS.prepare(
        `SELECT detail, COUNT(DISTINCT CASE WHEN step = 'try' THEN visit END) AS tried,
                COUNT(DISTINCT CASE WHEN step = 'finish' THEN visit END) AS finished
         FROM steps WHERE step IN ('try', 'finish') AND at >= ? AND at < ? GROUP BY detail ORDER BY tried DESC`,
      ).bind(start, end),
      env.VISITS.prepare(
        `SELECT source, ${count},
                COUNT(DISTINCT CASE WHEN step = 'try' THEN visit END) AS tried,
                COUNT(DISTINCT CASE WHEN step = 'sent' THEN visit END) AS sent
         FROM steps WHERE at >= ? AND at < ? GROUP BY source ORDER BY source = '', visits DESC`,
      ).bind(start, end),
    ])
  ).map((result) => result.results);

  const [now7, last7] = [totals[0], before[0]];
  const line = (label, key) => `${label}: ${now7[key]} (week before: ${last7[key]})`;
  const list = (rows, write) => (rows.length ? rows.map(write).join("\n") : "None this week.");
  const text = [
    `${date(start)} to ${date(end - DAY)}`,
    [
      line("Visits", "visits"),
      line("Tried a demo", "tried"),
      line("Finished a demo", "finished"),
      line("Started an enquiry", "started"),
      line("Sent an enquiry", "sent"),
    ].join("\n"),
    "BY EMAIL BATCH\n" +
      list(
        batches,
        (row) =>
          `${row.source || "No tag"}: ${plural(row.visits, "visit")}, ${row.tried} tried a demo, ${row.sent} sent an enquiry`,
      ),
    "BY PAGE\n" + list(pages, (row) => `${PAGES[row.detail] ?? row.detail}: ${plural(row.visits, "visit")}`),
    "BY DEMO\n" +
      list(demos, (row) => `${DEMOS[row.detail] ?? row.detail}: ${row.tried} tried, ${row.finished} finished`),
    "Averley has nothing to order or book, so opening its menu counts as finishing. With few visits, treat changes as clues, not proof.",
  ].join("\n\n");
  return { subject: `Portfolio week: ${plural(now7.visits, "visit")}, ${plural(now7.sent, "enquiry", "enquiries")}`, text };
}

const totalsFor = (env, start, end) =>
  env.VISITS.prepare(
    `SELECT COUNT(DISTINCT visit) AS visits,
            COUNT(DISTINCT CASE WHEN step = 'try' THEN visit END) AS tried,
            COUNT(DISTINCT CASE WHEN step = 'finish' THEN visit END) AS finished,
            COUNT(DISTINCT CASE WHEN step = 'start' THEN visit END) AS started,
            COUNT(DISTINCT CASE WHEN step = 'sent' THEN visit END) AS sent
     FROM steps WHERE at >= ? AND at < ?`,
  ).bind(start, end);
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const date = (at) =>
  new Date(at).toLocaleDateString("en-AU", { day: "numeric", month: "long", timeZone: "Australia/Perth" });
