// The short walkthrough and the full checkout use the same ticket and kitchen queue.
const cafePair = (() => {
  const root = document.querySelector("[data-pair]");
  const walkthrough = root.closest("[data-walkthrough]");
  root.innerHTML = `
    <div class="pair-customer">
      <div class="pair-head"><b>Customer</b><span>Early Tern</span></div>
      <div data-choose>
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
    </div>
    <div class="pair-owner">
      <div class="pair-head"><b>Kitchen</b><a target="_blank" rel="noopener" href="/demos/cafe/orders/">Full queue</a></div>
      <div class="pair-ticket">
        <div class="pair-line"><strong data-k-name>Next order</strong><b data-number></b></div>
        <div data-pickup>Waiting for a customer</div>
        <ul data-food><li>Place an order to see the items and pickup time here.</li></ul>
        <button type="button" class="pair-action" data-progress hidden></button>
      </div>
    </div>`;
  const get = (selector) => root.querySelector(selector);
  const progress = get("[data-progress]");
  const again = get(".pair-again");
  let mine;
  function update() {
    const step = mine.step;
    get("[data-number]").textContent = "#" + mine.no;
    get("[data-k-name]").textContent = mine.name;
    get("[data-pickup]").textContent = "Pickup " + mine.time;
    get("[data-food]").replaceChildren(...mine.items.map(textContent => Object.assign(document.createElement("li"), { textContent })));
    get("[data-person]").textContent = "Order #" + mine.no;
    get("[data-your-items]").textContent = mine.items.join(" · ");
    get("[data-total-line]").textContent = mine.time + " · " + money(mine.total) + " at the counter";
    get("[data-status]").textContent = ["Your order is with the kitchen.", "The kitchen is making your order.", "Ready for pickup. Show your order number at the counter."][step];
    root.querySelectorAll(".pair-progress span").forEach((s, i) => s.classList.toggle("reached", i <= step));
    progress.hidden = false;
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
    if (walkthrough) {
      progress.focus({ preventScroll: true });
      root.scrollIntoView({ block: "nearest" });
    }
  }
  progress.addEventListener("click", () => {
    mine.step++;
    keep(orders().map(o => o.at === mine.at ? mine : o));
    update();
  });
  addEventListener("storage", e => {
    if (!mine || e.key !== KEY) return;
    const latest = orders().find(o => o.at === mine.at);
    if (latest) {
      mine = latest;
      update();
    }
  });
  if (walkthrough) {
    const meals = [
      ["avo", "Avo and eggs", 23],
      ["pancakes", "Berry pancakes", 22],
      ["iced", "Iced latte", 7.5],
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
      button.innerHTML = `<img src="/Assets/demo-images/cafe-${item[0]}.webp" alt="" loading="lazy"><span>${item[1]}</span>`;
      button.addEventListener("click", () => chooseMeal(item));
      get(".pair-meals").append(button);
    }
    // Initial selection isn't a visit to this example. Don't fire a synthetic click.
    chooseMeal(meals[0]);
    get("[data-place]").onclick = () => place("Alex", select.value, ["1 × " + meal[1]], meal[2]);
    again.onclick = () => {
      mine = null;
      root.classList.remove("arrived");
      get("[data-choose]").hidden = false;
      get("[data-receipt]").hidden = true;
      get("[data-k-name]").textContent = "Next order";
      get("[data-number]").textContent = "";
      get("[data-pickup]").textContent = "Waiting for a customer";
      const hint = document.createElement("li");
      hint.textContent = "Place another order to see the next ticket here.";
      get("[data-food]").replaceChildren(hint);
      progress.hidden = true;
      pickup();
      get(".pair-meals button").focus();
    };
    walkthrough.hidden = false;
  }
  return { place };
})();
