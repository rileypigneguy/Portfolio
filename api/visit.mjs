// Passes one step of a visit (see `visits.js`) to the Worker that stores it.
import { isOwn } from "./_lib/own.mjs";

const WORKER_URL =
  "https://riley-portfolio-contact.soundsculptor-riley.workers.dev/visit";
// The Worker's allowlist still names the old address, as in `contact.mjs`.
const WORKER_ORIGIN = "https://rileypigneguy.github.io";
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
  if (isOwn(req)) return res.status(204).end();
  try {
    const body = JSON.stringify(req.body ?? {});
    if (body.length > 500) return res.status(413).end();
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: WORKER_ORIGIN },
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error("Visit not stored:", response.status);
    return res.status(response.ok ? 204 : 502).end();
  } catch (error) {
    // Vercel throws on reading a body that isn't valid JSON.
    if (error?.statusCode === 400 || error instanceof SyntaxError) return res.status(400).end();
    console.error("Visit counter unavailable");
    return res.status(502).end();
  }
}
