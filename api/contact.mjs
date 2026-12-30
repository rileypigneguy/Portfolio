// The contact form. Emails each message to Riley, then counts it as an enquiry.
import { sendEmail } from "./_lib/email.mjs";
import { addEnquiry } from "./_lib/visits.mjs";

const SITE_ORIGINS = [
  "https://rileypigneguy.com",
  "https://riley-pigneguy-portfolio.vercel.app",
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Real people take a few seconds to write a message; instant submissions are bots.
const MIN_FILL_MS = 2500;

export default async function handler(req, res) {
  const fail = (status, error) => res.status(status).json({ ok: false, error });
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "Method not allowed.");
  }
  const allowedOrigins = new Set(SITE_ORIGINS);
  for (const hostname of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
    if (hostname) allowedOrigins.add(`https://${hostname}`);
  }
  if (!allowedOrigins.has(req.headers.origin)) {
    return fail(403, "This form only works from Riley's portfolio.");
  }
  let payload;
  try {
    payload = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) ?? {};
  } catch {
    return fail(400, "Invalid request.");
  }
  if (Buffer.byteLength(JSON.stringify(payload), "utf8") > 20000) {
    return fail(413, "That message is too long.");
  }

  // Bots fill the hidden field or submit instantly: accept quietly and send nothing.
  if (payload.website || Number(payload.elapsed) < MIN_FILL_MS) {
    return res.status(200).json({ ok: true });
  }

  const name = clean(payload.name, 100);
  const email = clean(payload.email, 320);
  const message = clean(payload.message, 5000, true);
  if (!name) return fail(400, "Please enter your name.");
  if (!message) return fail(400, "Please write a message first.");
  if (!EMAIL_PATTERN.test(email)) return fail(400, "Please enter a valid email so I can reply.");

  const sent = await sendEmail({
    reply_to: email,
    subject: `Portfolio message from ${name}`,
    text: `${message}\n\n— ${name} <${email}>\nSent from the contact form on rileypigneguy.com`,
  }).catch((error) => console.error("Contact email service unavailable:", error));
  if (!sent) return fail(502, "The message couldn't be sent right now.");

  // The message has gone, so a problem with the count must not look like a failure.
  await addEnquiry(payload.visit).catch((error) => console.error("Enquiry not counted:", error));
  return res.status(200).json({ ok: true });
}

// Trim, cap the length, and strip control characters. Single-line fields also
// lose line breaks, so a name can't smuggle extra lines into the subject.
function clean(value, maxLength, multiline = false) {
  const pattern = multiline ? /[\u0000-\u0008\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g;
  return String(value ?? "").replace(pattern, " ").trim().slice(0, maxLength);
}
