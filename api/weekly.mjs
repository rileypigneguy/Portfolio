// Emails Riley last week's numbers. Vercel runs this three times a day (`crons` in `vercel.json`):
// the first run on a Monday, between 8 and 9 am in Perth, sends the summary, a later one tries again
// if that failed, and the daily use should keep the free Supabase project from pausing. Anyone can
// open this address, so it says nothing and doesn't send the same week twice.
import { sendEmail } from "./_lib/email.mjs";
import { DEMOS, PAGES, database } from "./_lib/visits.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const summary = await database("visits_weekly_summary");
    if (summary) {
      if (!(await sendEmail({ once: `week-${summary.week}`, ...write(summary) }))) return res.status(502).end();
      await database("visits_summary_sent", { p_week: summary.week });
    }
    return res.status(204).end();
  } catch (error) {
    console.error("Weekly summary failed:", error);
    const perth = new Date(Date.now() + 8 * 60 * 60 * 1000);
    if (perth.getUTCDay() === 1)
      await sendEmail({
        once: `visits-down-${perth.toISOString().slice(0, 10)}`,
        subject: "Portfolio visits can't be counted right now",
        text: "The website couldn't reach its Supabase project, so this week's summary may be late or missing. If the project is paused, open it at supabase.com/dashboard and choose Resume project. The contact form isn't affected.",
      }).catch(() => {});
    return res.status(502).end();
  }
}

function write({ week, now, before, batches, pages, demos }) {
  const line = (label, key) => `${label}: ${now[key]} (week before: ${before[key]})`;
  const list = (rows, row) => (rows.length ? rows.map(row).join("\n") : "None this week.");
  const text = [
    `${date(week, 0)} to ${date(week, 6)}`,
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
  return {
    subject: `Portfolio week: ${plural(now.visits, "visit")}, ${plural(now.sent, "enquiry", "enquiries")}`,
    text,
  };
}
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const date = (week, days) =>
  new Date(Date.parse(week) + days * 24 * 60 * 60 * 1000).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
