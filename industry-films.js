"use strict";

// Review links expose the switcher. Ordinary visitors see just the film.
(() => {
  const frames = { editorial: "Editorial", cinematic: "Cinematic", branded: "Branded" };
  const initial = new URLSearchParams(location.search).get("frame");
  if (!Object.hasOwn(frames, initial)) return;

  const films = [
    ["Three Chairs", "/barbers/", "three-chairs-film"],
    ["Averley", "/cafes/", "averley-film"],
    ["Early Tern", "/cafes/", "early-tern-film"],
    ["Second Coat", "/tradies/", "second-coat-film"],
  ];
  const stages = document.querySelectorAll(".film-stage");
  const buttons = [];
  const show = frame => {
    document.documentElement.dataset.frame = frame;
    for (const button of buttons) button.setAttribute("aria-pressed", button.value === frame);
  };

  for (const stage of stages) {
    const controls = document.createElement("div");
    controls.className = "wrap film-review";
    const choices = document.createElement("div");
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", "Compare video styles");
    for (const [value, name] of Object.entries(frames)) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.value = value;
      button.addEventListener("click", () => {
        const top = controls.getBoundingClientRect().top;
        show(value);
        // Keep the chosen café in place if the first film changed height.
        const shift = controls.getBoundingClientRect().top - top;
        if (shift) window.scrollBy({ top: shift, behavior: "instant" });
        const url = new URL(location.href);
        url.searchParams.set("frame", value);
        url.hash = stage.id;
        history.replaceState(history.state, "", url);
      });
      buttons.push(button);
      choices.append(button);
    }
    const pick = document.createElement("select");
    pick.setAttribute("aria-label", "Preview another film");
    for (const [name, , id] of films) pick.add(new Option(name, id, id === stage.id, id === stage.id));
    pick.addEventListener("change", () => {
      const [, path, id] = films.find(f => f[2] === pick.value);
      const url = new URL(path, location.origin);
      url.searchParams.set("frame", document.documentElement.dataset.frame);
      url.hash = id;
      pick.value = stage.id;
      location.assign(url);
    });
    controls.append(choices, pick);
    stage.prepend(controls);

    // The cinema player can scrub the same video without changing playback state.
    const film = stage.querySelector("video");
    const seek = document.createElement("input");
    const elapsed = document.createElement("span");
    seek.type = "range";
    seek.min = 0;
    seek.step = 0.1;
    seek.value = 0;
    seek.className = "film-seek";
    seek.setAttribute("aria-label", "Film position");
    const length = stage.querySelector(".film-length");
    elapsed.className = "film-elapsed";
    const clock = seconds => "0:" + String(Math.floor(seconds)).padStart(2, "0");
    function updateTime() {
      if (!Number.isFinite(film.duration)) return;
      seek.max = film.duration;
      seek.value = film.currentTime;
      seek.style.setProperty("--played", 100 * film.currentTime / film.duration + "%");
      elapsed.textContent = clock(film.currentTime) + " / " + clock(film.duration);
      seek.setAttribute("aria-valuetext", elapsed.textContent);
    }
    film.addEventListener("loadedmetadata", updateTime);
    film.addEventListener("timeupdate", updateTime);
    seek.addEventListener("input", () => {
      film.currentTime = Number(seek.value);
      updateTime();
    });
    if (!film.controls) {
      length.before(seek, elapsed);
      updateTime();
    }
  }
  show(initial);
})();
