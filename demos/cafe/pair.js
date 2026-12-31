// The short walkthrough and the full checkout use the same ticket and kitchen queue.
const cafePair = (() => {
  const root = document.querySelector("[data-pair]");
  const walkthrough = root.closest("[data-walkthrough]");
  const caption = walkthrough?.querySelector("p");
  const prompt = caption?.textContent;
  const follow = mountCounter(root, "Early Tern", "Kitchen tablet", `
      <div data-choose>
        <div class="pair-title">Order ahead</div>
        <div class="pair-meals" role="group" aria-label="Choose an item"></div>
        <label class="pair-field">Pick up <select aria-label="Pickup time"></select></label>
        <button class="pair-action" type="button" data-place></button>
      </div>
      <div data-receipt hidden>
        <div class="pair-title" data-person></div>
        <div data-your-items></div>
        <div data-total-line></div>
        <div class="pair-progress" aria-label="Pickup progress"><span>Sent</span><span>Being made</span><span>Ready</span></div>
        <div role="status" data-status></div>
        <button type="button" class="pair-again">Try another order</button>
      </div>
    `, `
      <div class="pair-head"><b>Kitchen orders</b><a target="_blank" rel="noopener" href="/demos/cafe/orders/">Full queue</a></div>
      <div class="pair-queue">
        <div class="pair-ticket" hidden>
          <div class="pair-line"><strong data-k-name></strong><b data-number></b></div>
          <div data-pickup></div>
          <ul data-food></ul>
          <button type="button" class="pair-action" data-progress></button>
        </div>
        <div data-previous></div>
      </div>
    `);
  const get = (selector) => root.querySelector(selector);
  const progress = get("[data-progress]");
  const again = get(".pair-again");
  let mine;
  const samples = sampleTickets();
  function queue() {
    const tickets = [...orders().reverse().filter(o => o.at !== mine?.at), ...samples];
    get("[data-previous]").replaceChildren(...tickets.slice(0, mine ? 1 : 3).map(order => {
      const row = document.createElement("div");
      row.className = "pair-row";
      row.innerHTML = `<b></b><span></span><i></i><div></div>`;
      const [name, time, status, items] = row.children;
      name.textContent = "#" + order.no + "  " + order.name;
      time.textContent = order.time;
      status.textContent = ["New", "Preparing", "Ready"][order.step];
      items.textContent = order.items.join("  ·  ");
      return row;
    }));
  }
  queue();
  function update() {
    const step = mine.step;
    if (caption) caption.textContent = [
      `The kitchen has a ${money(mine.total)} order for ${mine.time}. Start making it on the tablet to update the customer’s phone.`,
      "The customer can see the kitchen has started. Mark it ready on the tablet to tell them when to collect it.",
      `The customer knows their order is ready. They’ll pay ${money(mine.total)} at pickup, and the kitchen didn’t have to take a call.`,
    ][step];
    get("[data-number]").textContent = "#" + mine.no;
    get("[data-k-name]").textContent = mine.name;
    get("[data-pickup]").textContent = "Pickup " + mine.time;
    get("[data-food]").replaceChildren(...mine.items.map(textContent => Object.assign(document.createElement("li"), { textContent })));
    get("[data-person]").textContent = "Order #" + mine.no;
    get("[data-your-items]").textContent = mine.items.join(" · ");
    get("[data-total-line]").textContent = mine.time + " · " + money(mine.total) + " at the counter";
    get("[data-status]").textContent = ["Your order is with the kitchen.", "The kitchen is making your order.", "Ready for pickup. Show your order number at the counter."][step];
    root.querySelectorAll(".pair-progress span").forEach((s, i) => s.classList.toggle("reached", i <= step));
    get(".pair-ticket").hidden = false;
    get(".pair-owner").setAttribute("aria-label", "Kitchen tablet, order #" + mine.no);
    queue();
    progress.textContent = ["Start making it", "Mark ready", "Ready for pickup ✓"][step];
    progress.disabled = step === 2;
  }
  function place(name, time, items, total) {
    window.visits?.finished("cafe");
    const past = orders();
    mine = { no: (past.at(-1)?.no ?? 47) + 1, name, time, items, total, step: 0, at: Date.now() };
    get(".pair-head a").hidden = !keep([...past, mine]);
    get("[data-choose]").hidden = true;
    get("[data-receipt]").hidden = false;
    again.hidden = !walkthrough;
    root.classList.add("arrived");
    update();
    follow(true, walkthrough && progress);
  }
  progress.addEventListener("click", () => {
    mine.step++;
    keep(orders().map(o => o.at === mine.at ? mine : o));
    update();
    if (mine.step === 2) follow(false, walkthrough && again);
  });
  addEventListener("storage", e => {
    if (e.key !== KEY) return;
    if (!mine) return queue();
    const latest = orders().find(o => o.at === mine.at);
    if (latest) {
      mine = latest;
      update();
    }
  });
  if (walkthrough) {
    const meals = [
      ["/Assets/previews/cafe-avo-280-b74e9901f5.webp", "Avo and eggs", 23],
      ["/Assets/previews/cafe-pancakes-280-7dca2659a3.webp", "Berry pancakes", 22],
      ["/Assets/previews/cafe-iced-280-e4038d703f.webp", "Iced latte", 7.5],
    ];
    let meal;
    const select = get("select");
    function pickup() {
      const next = service();
      select.replaceChildren();
      for (let t = next.first; t < CLOSE && select.length < 12; t += 10 - t % 10)
        select.add(new Option(clock(t) + ", " + next.label));
    }
    pickup();
    function chooseMeal(item) {
      meal = item;
      get("[data-place]").textContent = "Place order · " + money(item[2]);
      [...get(".pair-meals").children].forEach((button, i) => button.setAttribute("aria-pressed", item === meals[i]));
    }
    for (const item of meals) {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `<img src="${item[0]}" alt="" loading="lazy"><span>${item[1]}</span>`;
      button.addEventListener("click", () => chooseMeal(item));
      get(".pair-meals").append(button);
    }
    // Initial selection isn't a visit to this example. Don't fire a synthetic click.
    chooseMeal(meals[0]);
    get("[data-place]").onclick = () => {
      const names = ["Alex", "Jo", "Charlie", "Kim", "Sam"];
      const next = (orders().at(-1)?.no ?? 47) - 47;
      place(names[next % names.length], select.value, ["1 × " + meal[1]], meal[2]);
    };
    again.onclick = () => {
      caption.textContent = prompt;
      mine = null;
      root.classList.remove("arrived");
      get("[data-choose]").hidden = false;
      get("[data-receipt]").hidden = true;
      get(".pair-ticket").hidden = true;
      get(".pair-owner").setAttribute("aria-label", "Kitchen tablet");
      queue();
      pickup();
      follow(false, get(".pair-meals button"));
    };
    walkthrough.hidden = false;
  }
  return { place };
})();
