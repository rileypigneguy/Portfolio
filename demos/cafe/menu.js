"use strict";
// What the customer's menu and the owner's page share (needs shop.js). The menu itself is written in the
// cafe's own page. Once the owner changes something, the changed copy is kept in this browser only.
const MENU_KEY = "early-tern-menu";

// The menu as written in the page. Read it before anything is redrawn.
const writtenMenu = (page) =>
  [...page.querySelectorAll(".lists h3")].map((title) => ({
    title: title.textContent,
    items: [...title.nextElementSibling.querySelectorAll("[data-item]")].map((li) => ({
      id: li.dataset.item,
      name: li.querySelector("[data-name]").textContent,
      about: li.querySelector("p")?.textContent ?? "",
      price: Number(li.dataset.price),
      diet: li.dataset.diet,
      milk: "milk" in li.dataset,
    })),
  }));

// The owner's version, unless there isn't one or the written menu has changed since it was saved.
const currentMenu = (written) => {
  try {
    const saved = JSON.parse(localStorage.getItem(MENU_KEY));
    if (saved?.written === JSON.stringify(written)) return saved.sections;
  } catch {}
  return structuredClone(written);
};
const keepMenu = (written, sections) => {
  try {
    if (!sections) localStorage.removeItem(MENU_KEY);
    else localStorage.setItem(MENU_KEY, JSON.stringify({ written: JSON.stringify(written), sections }));
    return true;
  } catch {
    return false;
  }
};

// Sold out lasts for the day being ordered for, so a dish comes back by itself and nobody has to
// remember. After closing time that day is the next one the cafe opens.
const serviceDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(Date.now() + service().ahead * 86400000);
const isOut = (item) => item.out === serviceDate();
const backOn = () => {
  const { ahead } = service();
  const day = (perth().day + ahead + 1) % 7;
  return ahead === 0 && day !== 1 ? "tomorrow" : `on ${DAYS[day === 1 ? 2 : day]}`;
};
