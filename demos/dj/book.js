// Dates, prices and the booking form. Nothing is sent anywhere.
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const dollars = (n) => `$${n.toLocaleString("en-AU")}`;

// Today in Perth, whatever the visitor's clock says.
const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(new Date()).split("-").map(Number);
const today = new Date(year, month - 1, day);
const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const nth = (y, m, weekday, n) => new Date(y, m, 1 + ((weekday - new Date(y, m, 1).getDay() + 7) % 7) + (n - 1) * 7);
const lastOf = (y, m, weekday) => {
  const end = new Date(y, m + 1, 0);
  return new Date(y, m, end.getDate() - ((end.getDay() - weekday + 7) % 7));
};

const NIGHTS = [
  { on: (y, m) => nth(y, m, 6, 1), name: "First Saturdays", place: "basement bar, Northbridge", time: "9 pm till 1 am" },
  { on: (y, m) => nth(y, m, 0, 3), name: "Slow Sunday", place: "brewery yard, Fremantle", time: "3 pm till 7 pm" },
  { on: (y, m) => lastOf(y, m, 5), name: "After Hours", place: "record shop, Maylands", time: "6 pm till 9 pm" },
];
const gigs = [];
for (let m = 0; m < 8; m++) for (const n of NIGHTS) gigs.push({ ...n, date: n.on(year, month - 1 + m) });
gigs.sort((a, b) => a.date - b.date);
const long = new Intl.DateTimeFormat("en-AU", { weekday: "short", day: "numeric", month: "long" });
const coming = gigs.filter((g) => g.date >= today);
const day2 = (d) => long.format(d).replace(",", "");
$("[data-gigs]").replaceChildren(
  ...coming.slice(0, 6).map((g) => {
    const li = document.createElement("li");
    li.append(make("b", day2(g.date)), make("span", g.name), make("span", g.place), make("span", g.time));
    return li;
  }),
);
$("[data-soon]").replaceChildren(make("span", day2(coming[0].date)), make("span", coming[0].name), make("span", coming[0].place), make("span", coming[0].time));

/* ---------- the calendar ---------- */
const booked = new Set(gigs.map((g) => key(g.date)));
// Some private nights as well, the same ones each time you look.
const taken = (d) => {
  if (booked.has(key(d))) return true;
  const n = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) * 2654435761;
  const luck = ((n >>> 0) % 1000) / 1000;
  return luck < { 5: 0.42, 6: 0.5, 0: 0.2, 4: 0.18 }[d.getDay()];
};
const form = $("[data-form]");
// Near the end of a month, open on the next one.
let shown = new Date(year, month, 0).getDate() - day < 7 ? 1 : 0;
let picked = null;
function calendar() {
  const first = new Date(year, month - 1 + shown, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  $("[data-month-name]").textContent = first.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
  $('[data-month="-1"]').disabled = shown === 0;
  $('[data-month="1"]').disabled = shown === 6;
  const cells = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => make("span", d));
  for (let d = 1; d <= days; d++) {
    const date = new Date(first.getFullYear(), first.getMonth(), d);
    const gone = date <= today;
    const full = !gone && taken(date);
    const b = make("button", d, { type: "button", disabled: gone || full, className: full ? "taken" : "" });
    b.setAttribute("aria-label", `${long.format(date)}${full ? ", taken" : ""}`);
    b.setAttribute("aria-pressed", picked !== null && key(picked) === key(date));
    if (d === 1) b.style.gridColumnStart = ((date.getDay() + 6) % 7) + 1;
    b.addEventListener("click", () => {
      picked = date;
      $$("[data-days] button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      price();
    });
    cells.push(b);
  }
  $("[data-days]").replaceChildren(...cells);
}
$$("[data-month]").forEach((b) => b.addEventListener("click", () => ((shown += +b.dataset.month), calendar())));

/* ---------- the price ---------- */
const pair = (a, b) => {
  const div = document.createElement("div");
  div.append(make("dt", a), make("dd", b));
  return div;
};
function sums() {
  const hours = +form.elements.hours.value;
  const gear = form.elements.gear.value;
  const lines = [["Three hours", 480]];
  if (hours > 3) lines.push([`${hours - 3} more ${hours === 4 ? "hour" : "hours"}`, (hours - 3) * 120]);
  if (gear !== "Has speakers and turntables") lines.push(["Turntables and mixer", 120]);
  if (gear === "Has nothing") lines.push(["Speakers, up to 120 people", 250]);
  return { hours, gear, lines, sum: lines.reduce((n, [, v]) => n + v, 0) };
}
function price() {
  const { lines, sum } = sums();
  $("[data-lines]").replaceChildren(pair("Night", picked ? long.format(picked) : "none yet"), ...lines.map(([a, b]) => pair(a, dollars(b))));
  $("[data-sum]").textContent = dollars(sum);
  $("[data-error]").textContent = "";
}
form.addEventListener("change", price);
const swap = (sent) => {
  form.hidden = sent;
  $("[data-sent]").hidden = !sent;
};
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = form.elements;
  const error = $("[data-error]");
  if (!picked) {
    error.textContent = "Pick a night first.";
    $("[data-days] button:not(:disabled)")?.focus();
    return;
  }
  for (const [name, text] of [["name", "Add your name."], ["email", "Add an email to write back to."], ["place", "Add the venue or suburb."]])
    if (!f[name].value.trim() || (name === "email" && !f.email.checkValidity())) {
      error.textContent = name === "email" && f.email.value.trim() ? "That email doesn’t look finished." : text;
      f[name].focus();
      return;
    }
  const { hours, gear, sum } = sums();
  $("[data-thanks]").textContent = `${day2(picked)}, on hold.`;
  $("[data-mail]").replaceChildren(
    pair("Night", long.format(picked)),
    pair("From", `${f.name.value.trim()}, ${f.email.value.trim()}`),
    pair("What", `${f.kind.value}, ${hours} hours`),
    pair("Where", f.place.value.trim()),
    pair("Gear", gear),
    pair("Quoted", `${dollars(sum)}, deposit ${dollars(Math.round(sum * 0.3))}`),
  );
  swap(true);
  window.visits?.finished();
  $("[data-sent]").focus({ preventScroll: true });
  $("#book").scrollIntoView();
});
$("[data-again]").addEventListener("click", () => swap(false));
calendar();
price();

$("[data-copy]").addEventListener("click", async ({ target }) => {
  try {
    await navigator.clipboard.writeText($("[data-bio]").textContent);
    target.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("[data-bio]"));
    target.textContent = "Selected, now copy it";
  }
  setTimeout(() => (target.textContent = "Copy the bio"), 2200);
});
