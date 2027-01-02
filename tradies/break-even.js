// The example stays in the browser and is independent of the enquiry form.
const calculator = document.querySelector("#break-even");
const inputs = calculator.querySelectorAll("[inputmode=numeric]");
const care = calculator.querySelector("#site-care");
const bookings = calculator.querySelector("#site-bookings");
const jobs = calculator.querySelector(".job-result strong");
const explanation = calculator.querySelector(".job-result p");
const format = new Intl.NumberFormat("en-AU");
const dollars = value => "$" + format.format(value);

function updateBreakEven() {
  const values = Array.from(inputs, input => {
    const raw = input.value.trim();
    const amount = /^\$?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw) ? Number(raw.replace(/[$,]/g, "")) : NaN;
    const valid = Number.isSafeInteger(amount) && amount <= 99999999 && (amount > 0 || input.id === "job-cost");
    input.setAttribute("aria-invalid", String(!valid));
    return valid ? amount : NaN;
  });
  const [price, costs, build] = values;
  const left = price - costs;
  const extras = [care.checked && "$300 for hosting and management", bookings.checked && "$300 for online bookings and quotes"].filter(Boolean);
  const total = build + 12 * 25 * (care.checked + bookings.checked);
  const invalid = values.findIndex(Number.isNaN);
  if (invalid !== -1) {
    jobs.textContent = "";
    const field = ["job price", "costs per job", "website cost"][invalid];
    const limit = invalid === 1 ? "You can enter $0." : "Use at least $1.";
    explanation.textContent = "Enter your " + field + " in whole dollars. " +
      (inputs[invalid].value.replace(/[$,]/g, "").length > 8 ? "The maximum is $99,999,999." : limit);
  } else if (left <= 0) {
    jobs.textContent = "";
    explanation.textContent = "Direct costs use up the full job price. There’s nothing left to put towards a website at these rates.";
  } else {
    const count = Math.ceil(total / left);
    jobs.textContent = format.format(count) + (count === 1 ? " extra job" : " extra jobs");
    explanation.textContent = "After direct costs, each job leaves " + dollars(left) +
      " towards the " + dollars(total) + " website cost" + (extras.length ? ", including " + extras.join(" and ") + "." : ".");
  }
}

calculator.querySelector(".job-costs").hidden = false;
calculator.addEventListener("input", updateBreakEven);
window.addEventListener("pageshow", updateBreakEven);
updateBreakEven();
