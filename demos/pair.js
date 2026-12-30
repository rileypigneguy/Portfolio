// One camera, two live displays. On narrow screens, follow the action across the counter.
function mountCounter(root, shop, destination, phone, tablet) {
  const cafe = root.classList.contains("cafe-pair");
  root.innerHTML = `
    <div class="pair-switch" role="group" aria-label="View a device">
      <button type="button" aria-pressed="true">Customer phone</button>
      <button type="button" aria-pressed="false">${destination}</button>
    </div>
    <div class="pair-frame">
      <div class="pair-scene">
        <section class="pair-customer" aria-label="Customer phone">
          <div class="phone-top" aria-hidden="true"><b>9:41</b><i></i><span></span></div>
          <div class="phone-app">
            <div class="pair-brand"><img src="/demos/${cafe ? 'cafe' : 'barber'}/icon.svg" alt="">${shop}</div>
            ${phone}
          </div>
        </section>
        <section class="pair-owner" aria-label="${destination}" tabindex="-1">${tablet}</section>
      </div>
    </div>`;
  const buttons = root.querySelectorAll(".pair-switch button");
  function show(owner) {
    root.classList.toggle("show-owner", owner);
    buttons[0].setAttribute("aria-pressed", !owner);
    buttons[1].setAttribute("aria-pressed", owner);
  }
  buttons[0].onclick = () => show(false);
  buttons[1].onclick = () => show(true);
  return (owner, focus) => {
    show(owner);
    if (focus) {
      focus.focus({ preventScroll: true });
      root.scrollIntoView({ block: "nearest" });
    }
  };
}
