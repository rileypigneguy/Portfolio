// Stores the steps of each visit in Supabase. The table and its functions are in `supabase/`.

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TAG = /^[a-z0-9-]{0,40}$/;
// Adding a page or demo to the site? Add it here too, or it isn't counted.
export const PAGES = {
  home: "Homepage",
  about: "About",
  cafes: "Cafes page",
  barbers: "Barbers page",
  tradies: "Tradies page",
  "sound-sculptor": "The Sound Sculptor's story",
  "danielle-thompson": "Danielle Thompson's story",
};
export const DEMOS = {
  cafe: "Early Tern (cafe)",
  averley: "Averley (cafe)",
  barber: "Three Chairs (barber)",
  painter: "Second Coat (painter)",
};
const STEPS = { page: PAGES, try: DEMOS, finish: DEMOS, start: PAGES };

export async function database(name, values = {}) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("Supabase isn't set up in Vercel");
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(values),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`Supabase ${name}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

// False if the step isn't one the site sends. "sent" isn't: only `addEnquiry` may add that.
export async function addStep(body) {
  const { visit, step, detail, from = "" } = body ?? {};
  const known =
    ID.test(visit) && Object.hasOwn(STEPS, step) && Object.hasOwn(STEPS[step], detail) && TAG.test(from);
  if (!known) return false;
  await database("visits_add_step", { p_visit: visit, p_step: step, p_detail: detail, p_source: from });
  return true;
}

// `visit` comes with the enquiry: null from Riley's own browsers and previews, and "unknown" if
// the visitor's browser blocked the counter.
export async function addEnquiry(visit) {
  const known = ID.test(visit?.id);
  if (!known && visit !== "unknown") return;
  await database("visits_add_step", {
    p_visit: known ? visit.id : crypto.randomUUID(),
    p_step: "sent",
    p_detail: Object.hasOwn(PAGES, visit.page) ? visit.page : "",
    p_source: typeof visit.from === "string" && TAG.test(visit.from) ? visit.from : "",
  });
}
