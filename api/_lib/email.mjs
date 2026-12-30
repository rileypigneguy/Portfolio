// Every email goes to Riley, through Resend. RESEND_API_KEY and CONTACT_EMAIL (the address to send
// to) are settings in Vercel. Resend's shared sender only delivers to the Resend account's address.
const FROM = "Riley Pigneguy Portfolio <onboarding@resend.dev>";

// Resend sends one email per `once` key in 24 hours, however often it is asked.
export async function sendEmail({ once, ...email }) {
  const { RESEND_API_KEY, CONTACT_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_EMAIL) {
    console.error("RESEND_API_KEY or CONTACT_EMAIL is not set");
    return false;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(once && { "Idempotency-Key": once }),
    },
    body: JSON.stringify({ from: FROM, to: [CONTACT_EMAIL], ...email }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) console.error("Resend rejected the email:", response.status, await response.text());
  return response.ok;
}
