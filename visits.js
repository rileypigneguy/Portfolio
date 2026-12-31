// Counts visits, demo use and enquiries, so Riley can see what works. No names, messages or IP
// addresses: only a random id that ties one visit's steps together and lapses after 30 minutes.
// Loaded by every page and demo. The steps are stored by `contact-worker/` and emailed weekly.
(() => {
  const KEY = "visit";
  const OFF = "visits-off";
  const LAPSE = 30 * 60 * 1000;
  const HOSTS = ["rileypigneguy.com", "riley-pigneguy-portfolio.vercel.app"];
  const url = new URL(location.href);
  // Storage can be blocked. Then each page counts as its own visit.
  const read = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };

  // Riley opens /?visits=off once on each device and browser, so those visits are left out.
  const setting = url.searchParams.get("visits");
  if (setting === "off" || setting === "on") {
    const saved = write(OFF, setting === "off");
    url.searchParams.delete("visits");
    history.replaceState(history.state, "", url);
    alert(
      !saved
        ? "This browser blocks storage, so the choice couldn't be saved."
        : setting === "off"
          ? "Visits from this browser won't be counted."
          : "Visits from this browser will be counted.",
    );
  }

  // The privacy page can save the same preference without a reload or a dialog.
  const preference = document.querySelector("[data-visit-preference]");
  if (preference) {
    const status = preference.querySelector('[role="status"]');
    const button = preference.querySelector("button");
    const showPreference = () => {
      const off = read(OFF) === true;
      status.textContent = off
        ? "You’ve opted out of visit counting in this browser."
        : "You can opt out of visit counting in this browser.";
      button.textContent = off ? "Allow visit counting" : "Opt out";
    };
    button.addEventListener("click", () => {
      if (write(OFF, read(OFF) !== true)) showPreference();
      else status.textContent = "This browser blocks storage, so your choice couldn’t be saved.";
    });
    showPreference();
    preference.hidden = false;
    addEventListener("pageshow", showPreference);
    addEventListener("storage", showPreference);
  }

  // Emails link to pages with ?from=<batch>, like /tradies/?from=painters-jan.
  const tag = (url.searchParams.get("from") ?? "").toLowerCase();
  const from = /^[a-z0-9-]{1,40}$/.test(tag) ? tag : "";
  if (url.searchParams.has("from")) {
    // Taken off the address, so a link that is copied and shared doesn't carry it along.
    url.searchParams.delete("from");
    history.replaceState(history.state, "", url);
  }

  const counted = HOSTS.includes(location.hostname) && !navigator.webdriver && read(OFF) !== true;
  let visit = null;
  if (counted) {
    const last = read(KEY);
    const going = last?.id && Date.now() - last.at < LAPSE && (!from || from === last.from);
    visit = going ? last : { id: crypto.randomUUID(), from };
  }
  const touch = () => write(KEY, { ...visit, at: Date.now() });
  if (visit) touch();

  const sent = new Set();
  const count = (step, detail) => {
    if (!visit || sent.has(step + detail)) return;
    sent.add(step + detail);
    touch();
    fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visit: visit.id, from: visit.from, step, detail }),
      keepalive: true,
    }).catch(() => {});
  };

  const [first, second] = location.pathname.split("/").filter((part) => part && part !== "index.html");
  const demo = first === "demos" ? second : "";
  const page = first === "work" ? second : first || "home";
  // `demo` is given by the walkthroughs on the trade pages, which aren't inside a demo.
  window.visits = {
    finished: (name = demo) => count("finish", name),
    // Goes with an enquiry, which the Worker counts once its email is accepted. Null: don't count it.
    enquiry: () => {
      if (!visit) return null;
      touch();
      return { id: visit.id, from: visit.from, page };
    },
  };
  // The privacy and terms pages aren't counted.
  if (!visit || page === "privacy" || page === "terms") return;

  // A demo is tried once something in it is used. Only real clicks count, not the ones scripts make.
  // This also works on the homepage's screens, where the demos run in iframes.
  const use = (event) => {
    const control = event.isTrusted && event.target.closest?.("a, button, input, select, textarea, label, summary");
    if (!control || control.closest(".demo-bar")) return;
    const walkthrough = control.closest("[data-walkthrough]");
    if (demo) count("try", demo);
    else if (walkthrough) count("try", page === "cafes" ? "cafe" : "barber");
  };
  addEventListener("click", use, true);
  addEventListener("change", use, true);
  if (demo) {
    // Averley has nothing to order or book, so its menu is the thing to get to.
    if (demo === "averley" && url.pathname.includes("/menu") && top === self) {
      count("try", demo);
      count("finish", demo);
    }
    return;
  }

  // Programs that check the links in emails open pages too, so a page counts only after five
  // seconds in view, or once someone does something on it.
  const signs = ["pointerdown", "keydown", "wheel", "touchmove"];
  let timer;
  const seen = () => {
    clearInterval(timer);
    for (const sign of signs) removeEventListener(sign, seen);
    count("page", page);
  };
  for (const sign of signs) addEventListener(sign, seen, { passive: true });
  let seconds = 0;
  timer = setInterval(() => {
    if (!document.hidden && ++seconds >= 5) seen();
  }, 1000);

  addEventListener("input", (event) => {
    if (event.isTrusted && event.target.closest?.(".contact-form")) count("start", page);
  });
})();
