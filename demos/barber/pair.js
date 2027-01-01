// Show a window of the real demo diary around the selected chair and time.
const barberPair = (() => {
  const root = document.querySelector("[data-pair]");
  const walkthrough = root.closest("[data-walkthrough]");
  const caption = walkthrough?.querySelector("p");
  const prompt = caption?.textContent;
  const follow = mountCounter(root, "Three Chairs", "Shop calendar", `
      <img class="pair-cut" src="/Assets/previews/barber-blowdry-2000-3ff417c89c.webp" srcset="/Assets/previews/barber-blowdry-280-9d49a7abf1.webp 280w, /Assets/previews/barber-blowdry-400-8e5288b055.webp 400w, /Assets/previews/barber-blowdry-640-8a04ef5c27.webp 640w, /Assets/previews/barber-blowdry-960-7a1a241a9a.webp 960w, /Assets/previews/barber-blowdry-1280-56aa68ab57.webp 1280w, /Assets/previews/barber-blowdry-1600-4018eca153.webp 1600w, /Assets/previews/barber-blowdry-2000-3ff417c89c.webp 2000w" sizes="232px" alt="" loading="lazy">
      <div data-select>
        <div class="pair-title">Haircut · $50</div>
        <label class="pair-field">Day <select data-date></select></label>
        <label class="pair-field">Time <select data-slot></select></label>
        <button type="button" class="pair-action">Book haircut</button>
      </div>
      <div data-visit hidden>
        <div class="pair-title">Booking confirmed</div>
        <div data-details></div>
      </div>
      <div role="status" data-result></div>
      <button type="button" class="pair-again" hidden>Book another time</button>
    `, `
      <div class="pair-head"><b>Shop calendar</b><a target="_blank" rel="noopener" href="/demos/barber/diary/">Full diary</a></div>
      <div class="pair-line"><b data-date-line></b><span data-count></span></div>
      <table aria-label="Shop appointments around the selected time">
        <thead><tr><th scope="col">Time</th></tr></thead>
        <tbody></tbody>
      </table>
    `);
  const get = selector => root.querySelector(selector);
  const dates = get("[data-date]");
  const slots = get("[data-slot]");
  const book = get(".pair-action");
  const again = get(".pair-again");
  const dayLabel = date => date.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const element = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });
  for (const name of BARBERS) {
    const th = element("th", name);
    const portrait = document.createElement("img");
    portrait.src = PORTRAITS[name];
    portrait.alt = "";
    portrait.loading = "lazy";
    th.prepend(portrait);
    th.scope = "col";
    get("thead tr").append(th);
  }
  let chosen;
  function draw(selection, confirmed) {
    const date = new Date(selection.day);
    const [open, close] = openHours(date);
    const start = Math.min(close - 2, Math.max(open, selection.hour - 0.5));
    const columns = BARBERS.map((_, chair) => booked(date, chair));
    const chair = BARBERS.indexOf(selection.barber);
    // Even when storage is disabled, the two panels can still work on this page.
    if (confirmed && !columns[chair].some(b => b.hour === selection.hour)) columns[chair].push(selection);
    get("[data-date-line]").textContent = dayLabel(date);
    const daily = columns.flat();
    const value = daily.reduce((sum, b) => sum + SERVICES[b.cut].price, 0);
    get("[data-count]").textContent = daily.length + " booked · $" + value.toLocaleString("en-AU");
    const rows = [];
    for (let hour = start; hour < start + 2; hour += 0.5) {
      const tr = document.createElement("tr");
      const time = element("th", clock(hour));
      time.scope = "row";
      tr.append(time);
      columns.forEach((list, i) => {
        const visit = list.find(b => b.hour <= hour && endOf(b.hour, SERVICES[b.cut].minutes) > hour);
        // A longer cut occupies both half-hours, even across the edge of this view.
        if (visit && visit.hour < hour && hour > start) return;
        const selected = i === chair && hour === selection.hour;
        const td = element("td", visit ? visit.name : isToday(date) && hour <= now ? "–" : "Free");
        if (visit) {
          td.className = "occupied";
          td.rowSpan = 2 * (Math.min(start + 2, endOf(visit.hour, SERVICES[visit.cut].minutes)) - hour);
          td.title = visit.name + " · " + visit.cut + " · " + SERVICES[visit.cut].minutes + " min";
        }
        if (selected) {
          td.className = confirmed ? "reserved" : "selected-time";
          if (confirmed) td.append(element("b", "$" + SERVICES[selection.cut].price));
        }
        tr.append(td);
      });
      rows.push(tr);
    }
    get("tbody").replaceChildren(...rows);
  }
  function choose() {
    const [hour, barber] = slots.value.split(" ");
    chosen = { day: dates.value, hour: Number(hour), barber, cut: "Haircut", name: ["Alex", "Charlie", "Ali", "Sam", "Kim"][saved().length % 5] };
    draw(chosen, false);
  }
  function options() {
    const day = new Date(dates.value);
    const available = BARBERS.flatMap((barber, chair) => timesOn(day, 30, chair).map(hour => ({ hour, barber })));
    const last = slots.value;
    slots.replaceChildren();
    for (const { hour, barber } of available.sort((a, b) => a.hour - b.hour))
      slots.add(new Option(clock(hour) + " · " + barber, hour + " " + barber));
    if (available.some(s => s.hour + " " + s.barber === last)) slots.value = last;
    choose();
  }
  function refresh() {
    const last = dates.value;
    dates.replaceChildren();
    for (const day of bookingDays())
      if (BARBERS.some((_, i) => timesOn(day, 30, i).length)) dates.add(new Option(dayLabel(day), iso(day)));
    if (!dates.length) {
      get("[data-select]").hidden = true;
      get("[data-result]").textContent = "This week is full. Clear the practice bookings in the full diary to start again.";
      return;
    }
    if ([...dates.options].some(o => o.value === last)) dates.value = last;
    get("[data-select]").hidden = false;
    options();
  }
  function reserve(visit) {
    window.visits?.finished("barber");
    const stored = save(visit);
    get(".pair-head a").hidden = !stored;
    get("[data-select]").hidden = true;
    get("[data-visit]").hidden = false;
    again.hidden = !walkthrough;
    const details = SERVICES[visit.cut];
    get("[data-details]").textContent = visit.cut + " with " + visit.barber + " · " + details.minutes + " min · $" + details.price;
    get("[data-result]").textContent = dayLabel(new Date(visit.day)) + " at " + clock(visit.hour) + " booked for " + visit.name + ".";
    root.classList.add("arrived");
    draw(visit, true);
    if (caption) caption.textContent = `That ${clock(visit.hour)} gap is now a $${details.price} booking for ${visit.barber}. The customer picked a time without calling the shop.`;
    get(".pair-owner").setAttribute("aria-label", "Shop calendar. " + get("[data-result]").textContent + " $" + details.price + " added to bookings.");
    follow(true, walkthrough && get(".pair-owner"));
  }
  if (walkthrough) {
    dates.onchange = options;
    slots.onchange = choose;
    book.onclick = () => {
      if (free(new Date(chosen.day), chosen.hour, 30, BARBERS.indexOf(chosen.barber))) reserve(chosen);
      else {
        get("[data-result]").textContent = "That time was just booked. Choose a new time.";
        refresh();
      }
    };
    again.onclick = () => {
      caption.textContent = prompt;
      root.classList.remove("arrived");
      get(".pair-owner").setAttribute("aria-label", "Shop calendar");
      get("[data-visit]").hidden = true;
      again.hidden = true;
      get("[data-result]").textContent = "";
      refresh();
      follow(false, dates);
    };
    addEventListener("storage", event => {
      if (event.key === KEY && get("[data-visit]").hidden) refresh();
    });
    refresh();
    walkthrough.hidden = false;
  }
  return { reserve };
})();
