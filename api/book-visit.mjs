// The painter demo's live booking: a Stripe test payment, then an event in a Google Calendar.
// It only answers to Riley's private link (/demos/painter/?live=<VISIT_DEMO_CODE>). Everyone else gets
// the practice version, which sends nothing. It refuses any Stripe key that isn't a test key.
//
// Set in Vercel, for Preview (and Production once approved), never in the repo:
//   VISIT_DEMO_CODE      the private part of the link, at least 16 characters
//   STRIPE_TEST_KEY      sk_test_… or rk_test_… (Checkout Sessions: write, Refunds: write)
//   GOOGLE_CLIENT_EMAIL  a Google service account's address
//   GOOGLE_PRIVATE_KEY   its private key
//   GOOGLE_CALENDAR_ID   a calendar shared with that address ("Make changes to events")
//
// Before a real client uses this, add a Stripe webhook that calls `confirm`, so a customer who closes
// the page straight after paying still gets their visit.
import { createHash, createSign, timingSafeEqual } from "node:crypto";

const SITE_ORIGINS = ["https://rileypigneguy.com", "https://riley-pigneguy-portfolio.vercel.app"];
const STRIPE = "https://api.stripe.com/v1";
const GOOGLE = "https://www.googleapis.com/calendar/v3";
const HOUR = 36e5;
const LENGTH = HOUR / 2;
// The same fee and times as demos/painter/shop.js. Change them together.
const FEE = 6000; // cents
const TIMES = { 2: [17.5, 18, 18.5], 4: [17.5, 18, 18.5], 6: [9, 9.5, 10, 10.5] };

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const origins = new Set(SITE_ORIGINS);
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) if (host) origins.add(`https://${host}`);
  const origin = req.headers.origin;
  if (!origins.has(origin)) return res.status(403).json({ error: "This only works from Riley's portfolio." });
  try {
    const { VISIT_DEMO_CODE: code = "", STRIPE_TEST_KEY: key = "", GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_CALENDAR_ID } = process.env;
    if (code.length < 16 || !/^(sk|rk)_test_/.test(key) || !GOOGLE_CLIENT_EMAIL || !GOOGLE_PRIVATE_KEY || !GOOGLE_CALENDAR_ID) throw new Refusal(503, "The live booking isn't set up yet.");
    const body = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) ?? {};
    const hash = (text) => createHash("sha256").update(String(text)).digest();
    if (!timingSafeEqual(hash(body.code), hash(code))) throw new Refusal(403, "That live link isn't right.");

    if (body.action === "times") {
      return res.status(200).json({ busy: await busy(Date.now(), Date.now() + 35 * 24 * HOUR) });
    }
    if (body.action === "pay") {
      const start = startOf(body.visit);
      if ((await busy(start, start + LENGTH)).length) throw new Refusal(409, "That time just went. Pick another.");
      return res.status(200).json({ url: await checkout(origin, start, body) });
    }
    if (body.action === "confirm") return res.status(200).json({ link: await confirm(body.session) });
    throw new Refusal(400, "Invalid request.");
  } catch (error) {
    if (error instanceof Refusal) return res.status(error.status).json({ error: error.message });
    console.error("Visit booking failed:", error.message);
    return res.status(502).json({ error: "The live booking isn't answering. Try again in a minute." });
  }
}

// A visit has to be one of the times Theo offers, in the next five weeks.
function startOf(visit) {
  const day = String(visit?.day ?? "");
  const start = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(`${day}T00:00:00+08:00`) + Number(visit.hour) * HOUR : NaN;
  const offered = Number.isFinite(start) && TIMES[new Date(`${day}T00:00:00Z`).getUTCDay()]?.includes(visit.hour);
  if (!offered || start < Date.now() || start > Date.now() + 35 * 24 * HOUR) throw new Refusal(400, "Pick one of the times shown.");
  return start;
}
const text = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

async function call(url, options, allow = []) {
  const answer = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (allow.includes(answer.status)) return null;
  const said = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error(`${new URL(url).hostname} ${answer.status}: ${said.error?.message ?? said.error ?? ""}`);
  return said;
}

const stripe = (path, body, once) =>
  call(STRIPE + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.STRIPE_TEST_KEY}`, ...(once && { "Idempotency-Key": once }) },
    ...(body && { body: new URLSearchParams(body) }),
  });

async function checkout(origin, start, { name, suburb, job }) {
  const when = new Date(start).toLocaleString("en-AU", { timeZone: "Australia/Perth", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const page = `${origin}/demos/painter/`;
  const session = await stripe("/checkout/sessions", {
    mode: "payment",
    success_url: `${page}?paid={CHECKOUT_SESSION_ID}#price`,
    cancel_url: `${page}?unpaid=1#price`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "aud",
    "line_items[0][price_data][unit_amount]": String(FEE),
    "line_items[0][price_data][product_data][name]": "Visit from Theo, Second Coat (demo)",
    "line_items[0][price_data][product_data][description]": `${when}. Comes off your price if you go ahead.`,
    "metadata[for]": "second-coat-visit",
    "metadata[start]": String(start),
    "metadata[name]": text(name, 60),
    "metadata[suburb]": text(suburb, 60),
    "metadata[job]": text(job, 400),
  });
  return session.url;
}

// Asking twice about the same payment gives the same event, so a reload can't book it again.
async function confirm(id) {
  if (!/^cs_test_\w{10,200}$/.test(id ?? "")) throw new Refusal(400, "Invalid request.");
  const session = await stripe(`/checkout/sessions/${id}`);
  const about = session.metadata ?? {};
  if (about.for !== "second-coat-visit") throw new Refusal(400, "Invalid request.");
  if (session.payment_status !== "paid") throw new Refusal(402, "That payment didn't go through, so nothing is booked.");

  const event = createHash("sha256").update(id).digest("hex").slice(0, 40);
  const there = await google(`/events/${event}`, null, [404, 410]);
  if (there && there.status !== "cancelled") return there.htmlLink;
  const start = Number(about.start);
  if (there || (await busy(start, start + LENGTH)).length) {
    // Somebody took it while the card page was open. Give the money back.
    await stripe("/refunds", { payment_intent: session.payment_intent }, `refund-${id}`);
    throw new Refusal(409, "That time went while you were paying, so the fee was refunded. Pick another.");
  }
  const at = (time) => ({ dateTime: new Date(time).toISOString(), timeZone: "Australia/Perth" });
  const made = await google(
    "/events",
    {
      id: event,
      summary: `Visit: ${about.name}, ${about.suburb}`,
      location: `${about.suburb} WA`,
      description: `${about.job}\n\nVisit fee paid: $${FEE / 100} (Stripe test mode).\nBooked on the Second Coat demo.`,
      start: at(start),
      end: at(start + LENGTH),
    },
    [409], // the same payment, confirmed by another tab a moment ago
  );
  return (made ?? (await google(`/events/${event}`))).htmlLink;
}

async function busy(from, to) {
  const id = process.env.GOOGLE_CALENDAR_ID;
  const said = await call(`${GOOGLE}/freeBusy`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), items: [{ id }] }),
  });
  const calendar = said.calendars?.[id];
  if (!calendar || calendar.errors) throw new Error(`Calendar can't be read: ${calendar?.errors?.[0]?.reason ?? "missing"}`);
  return calendar.busy;
}

const google = async (path, body, allow) =>
  call(
    `${GOOGLE}/calendars/${encodeURIComponent(process.env.GOOGLE_CALENDAR_ID)}${path}`,
    {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      ...(body && { body: JSON.stringify(body) }),
    },
    allow,
  );

// A service account signs its own request for a pass, which lasts an hour.
let pass = { until: 0 };
async function token() {
  if (pass.until > Date.now()) return pass.value;
  const url = "https://oauth2.googleapis.com/token";
  const part = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
  const seconds = Math.floor(Date.now() / 1000);
  const claim = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: process.env.GOOGLE_CLIENT_EMAIL, scope: "https://www.googleapis.com/auth/calendar", aud: url, iat: seconds, exp: seconds + 3600 })}`;
  // Pasted into Vercel, the key's line breaks may arrive written out as \n.
  const signature = createSign("RSA-SHA256").update(claim).sign(process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"), "base64url");
  const said = await call(url, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${claim}.${signature}` }) });
  pass = { value: said.access_token, until: Date.now() + 50 * 60 * 1000 };
  return pass.value;
}
