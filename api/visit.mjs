// Stores one step of a visit (see `visits.js` in the site's root).
import { addStep } from "./_lib/visits.mjs";

// Previews are left out on purpose, so testing doesn't count.
const SITE_ORIGINS = new Set([
  "https://rileypigneguy.com",
  "https://riley-pigneguy-portfolio.vercel.app",
]);
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (!SITE_ORIGINS.has(req.headers.origin)) return res.status(403).end();
  if (BOTS.test(req.headers["user-agent"] ?? "bot")) return res.status(204).end();
  let body;
  try {
    body = req.body; // Vercel throws here if it isn't valid JSON
  } catch {
    return res.status(400).end();
  }
  try {
    return res.status((await addStep(body)) ? 204 : 400).end();
  } catch (error) {
    console.error("Visit not stored:", error);
    return res.status(502).end();
  }
}
