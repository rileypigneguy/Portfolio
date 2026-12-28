"use strict";
const EMAIL = "riley.pigneguy@gmail.com";

document
  .querySelectorAll("[data-year]")
  .forEach((el) => (el.textContent = new Date().getFullYear()));

const header = document.querySelector(".site-header");
const updateHeader = () => header.classList.toggle("at-top", scrollY < 8);
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

// On the homepage, mark the section you are in on the menu: the last one to have passed a line
// a little above the middle of the window.
const places = [...header.querySelectorAll('nav a[href^="#"]')]
  .map((link) => [link, document.querySelector(link.hash)])
  .filter(([, section]) => section);
if (places.length > 1) {
  const mark = () => {
    const [here] = places.findLast(([, el]) => el.getBoundingClientRect().top < innerHeight * 0.4) ?? [];
    for (const [link] of places)
      if (link === here) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
  };
  mark();
  addEventListener("scroll", mark, { passive: true });
  addEventListener("resize", mark);
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Swell: stripes that start hair-thin and thicken as they come closer. They move with time,
// with scrolling, and rise around the pointer. With reduced motion they are drawn once.
// `fill` says how much of its lane each stripe covers, from the far edge (0) to the near one (1).
// The canvas can reach above and below its host; there the swell climbs and falls on the right,
// so it runs into its neighbours in a curve instead of being cut off straight.
const swell = (host, fill) => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  host.classList.add("drawn");
  const ctx = canvas.getContext("2d");
  const colours = getComputedStyle(document.documentElement);
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, force: 0, until: 0 };
  let width = 0,
    height = 0,
    lanes = 0,
    climb = 0,
    bleed = 0,
    paint,
    visible = false,
    frame = 0;

  const draw = (now) => {
    const t = now / 1000 + scrollY / 500;
    const size = Math.min(36, 20 + width / 70);
    const narrow = Math.max(1, 700 / width);
    const floor = bleed ? height - bleed - 90 : height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = paint;
    // Where the edge of a lane sits at x. Neighbouring lanes are slightly out of step, which
    // is what bunches the stripes together and opens them out again.
    const edge = (lane, x) => {
      const near = lane / lanes;
      const across = Math.min(Math.max((x / width - 0.52) / 0.48, 0), 1);
      const far = size * 1.5 + climb * (1 - across * across * (3 - 2 * across));
      const close = floor + bleed * across * across * (3 - 2 * across);
      const flat = far + (close - far) * near ** 1.45;
      let y =
        flat +
        (0.35 + near * 0.65) *
          size *
          (Math.sin(x * 0.0052 * narrow + lane * 0.34 - t * 0.5) +
            0.45 * Math.sin(x * 0.0113 * narrow - lane * 0.21 + t * 0.33));
      if (pointer.force > 0.01) {
        const away = Math.hypot(x - pointer.x, (flat - pointer.y) * 1.3);
        y -= pointer.force * 52 * Math.exp(-((away / 170) ** 2));
      }
      return y;
    };
    for (let lane = 0; lane < lanes + (bleed ? 0 : 4); lane++) {
      const thick = fill(Math.min(lane / lanes, 1));
      ctx.beginPath();
      for (let x = 0; x <= width + 10; x += 10) ctx.lineTo(x, edge(lane, x));
      for (let x = width + 10; x >= -10; x -= 10) {
        const top = edge(lane, x);
        ctx.lineTo(x, top + Math.max(1, (edge(lane + 1, x) - top) * thick));
      }
      ctx.fill();
    }
  };
  const tick = (now) => {
    pointer.x += (pointer.toX - pointer.x) * 0.12;
    pointer.y += (pointer.toY - pointer.y) * 0.12;
    pointer.force += ((now < pointer.until ? 1 : 0) - pointer.force) * 0.05;
    draw(now);
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (calm.matches) draw(0);
    else if (visible) frame = requestAnimationFrame(tick);
  };

  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    climb = -canvas.offsetTop;
    bleed = Math.max(height - climb - host.clientHeight - 60, 0);
    lanes = Math.round((height - climb - bleed) / 21);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paint = ctx.createLinearGradient(0, 0, 0, height);
    paint.addColorStop(0, colours.getPropertyValue("--glow"));
    paint.addColorStop(0.85, colours.getPropertyValue("--ember"));
    draw(calm.matches ? 0 : performance.now());
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  calm.addEventListener("change", run);
  addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - box.left;
    pointer.toY =
      host.matches(".ebb") ? box.bottom - event.clientY : event.clientY - box.top;
    if (pointer.force < 0.02) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.until = performance.now() + 900;
  });
};
swell(document.querySelector("[data-swell]"), (near) =>
  near < 0.7 ? 0.1 + near * 0.7 : 0.59 - ((near - 0.7) / 0.3) * 0.5,
);
// The stripes thicken into solid colour under the demos and the form. After the demos the same
// drawing is turned upside down in the CSS, so the colour thins back out.
for (const host of document.querySelectorAll(".demos, .ebb, .contact"))
  swell(host, (near) => 0.06 + near ** 1.3 * 1.25);

// A label that follows the mouse: over pictures that open a demo, and over screens you can use.
const label = document.createElement("div");
label.className = "pointer";
label.setAttribute("aria-hidden", "true");
const hideLabel = () => label.classList.remove("on");
const labelled = (el, text) => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (!label.isConnected) document.body.append(label);
  el.addEventListener("pointermove", (event) => {
    if (el.classList.contains("live")) return;
    label.textContent = text;
    label.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
    label.classList.add("on");
  });
  el.addEventListener("pointerleave", hideLabel);
};
addEventListener("scroll", hideLabel, { passive: true });
for (const shot of document.querySelectorAll('.shot[href^="/demos/"]'))
  labelled(shot, "Open the demo");

// The screens in the pictures work. Resting the mouse on one, or clicking it, wakes it up and leaving
// the picture puts it back to sleep, so scrolling down the page doesn't get caught in one. The demos
// are the real pages. The two clients' sites are long pictures: The Sound Sculptor doesn't allow being
// shown inside another site, and Danielle's has a contact form that would really send.
// `corners` are the screen's corners in the picture, in percent, clockwise from the top left.
// `bar` is the part of the screen above the page, which stays as it is in the picture.
const screens = {
  sound: [
    {
      size: [1400, 814],
      bar: 44,
      corners: [[21.78, 17.79], [76.72, 15.89], [76.4, 77.47], [21.49, 74.34]],
      pictures: ["long-sound-2100-42e3275510.webp"],
    },
  ],
  danielle: [
    {
      size: [1400, 848],
      bar: 44,
      corners: [[18.8, 21.92], [59.02, 19.55], [64.31, 66.93], [24.16, 77.3]],
      header: "long-danielle-head-2800-e7c23f0721.webp",
      pictures: [
        "long-danielle1-1400-6d1f859a73.webp",
        "long-danielle2-1400-af326f52f5.webp",
        "long-danielle3-1400-736dcef421.webp",
        "long-danielle4-1400-95729c6364.webp",
        "long-danielle5-1400-32d7f70e4a.webp",
      ],
      // Her menu: where each link sits in the header (left, width) and how far down it leads,
      // or the page it opens. dan-nav.js, next to long.js, measures these.
      menu: [
        ["Work", 40, 35, 1326],
        ["About", 95, 40, 7323],
        ["Archive", 155, 49, 8762],
        ["CV", 224, 19, "https://daniellethompson.au/documents/danielle-thompson-cv.pdf"],
        ["Danielle Thompson", 547, 305, 0],
        ["Contact", 1308, 52, "long-danielle-contact-1400-f42bc5480d.webp"],
      ],
    },
  ],
  cafe: [
    {
      size: [820, 1130],
      bar: 28,
      radius: 21,
      corners: [[32.29, 17.0], [62.51, 8.96], [70.26, 82.76], [38.22, 91.83]],
      demo: "/demos/cafe/",
    },
  ],
  barber: [
    {
      size: [390, 848],
      bar: 46,
      radius: 57,
      corners: [[36.31, 8.89], [56.34, 9.36], [59.25, 88.85], [38.7, 90.53]],
      demo: "/demos/barber/",
    },
  ],
  painter: [
    {
      size: [390, 848],
      bar: 46,
      radius: 57,
      corners: [[30.13, 17.33], [46.5, 16.53], [48.84, 80.57], [32.39, 82.81]],
      demo: "/demos/painter/",
    },
    {
      size: [390, 848],
      bar: 46,
      radius: 57,
      corners: [[53.17, 15.05], [69.23, 15.4], [68.33, 78.0], [52.18, 77.02]],
      demo: "/demos/painter/",
      start: ".guide h2",
    },
  ],
};
// The CSS transform that puts a flat w by h box onto four corners.
const onto = (w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) => {
  const [ax, ay, bx, by] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
  const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
  const det = ax * by - bx * ay;
  const g = (sx * by - bx * sy) / det;
  const k = (ax * sy - sx * ay) / det;
  const across = [x1 - x0 + g * x1, y1 - y0 + g * y1, 0, g].map((n) => n / w);
  const down = [x3 - x0 + k * x3, y3 - y0 + k * y3, 0, k].map((n) => n / h);
  return `matrix3d(${[...across, ...down, 0, 0, 1, 0, x0, y0, 0, 1]})`;
};
const demoPage = (screen, { demo, start }) => {
  const frame = document.createElement("iframe");
  frame.title = "Demo website";
  frame.tabIndex = -1;
  const choices = (of) =>
    of.contentDocument.querySelectorAll("button[aria-pressed], input[type=checkbox]");
  const chosen = (el) => el.checked ?? el.getAttribute("aria-pressed") === "true";
  frame.addEventListener("load", () => {
    const page = frame.contentDocument;
    const style = page.createElement("style");
    style.textContent = ".demo-bar{display:none!important}html{scrollbar-width:none}";
    page.head.append(style);
    if (start) {
      const { top } = page.querySelector(start).getBoundingClientRect();
      frame.contentWindow.scrollTo({ top: top - 150, behavior: "instant" });
    }
    // Links that leave the demo open in the whole window, not on the little screen.
    // Links within it are scrolled to by hand, or the browser would move the homepage as well.
    for (const link of page.links) {
      if (link.pathname !== demo) link.target = "_top";
      else if (link.hash.length > 1)
        link.addEventListener("click", (event) => {
          event.preventDefault();
          const { top } = page.querySelector(link.hash).getBoundingClientRect();
          frame.contentWindow.scrollBy({ top: top - 20 });
        });
    }
    page.addEventListener("keydown", (event) => event.key === "Escape" && sleep());
    // The painter's two phones show one visit, so what is tapped on one shows on the other.
    page.addEventListener("click", () => {
      for (const other of screen.parentElement.querySelectorAll("iframe"))
        if (other !== frame) {
          const theirs = choices(other);
          choices(frame).forEach((el, i) => {
            if (theirs[i] && chosen(el) !== chosen(theirs[i])) theirs[i].click();
          });
        }
    });
    screen.classList.add("ready");
  });
  frame.src = demo;
  return frame;
};
const longPicture = (screen, { header, pictures, menu = [] }) => {
  const page = document.createElement("div");
  const add = (name, to = page) => {
    const image = new Image();
    image.alt = "";
    image.src = "/Assets/previews/" + name;
    to.append(image);
    return image;
  };
  if (header) {
    const head = document.createElement("div");
    head.className = "head";
    add(header, head);
    page.append(head);
    // Links over the words in the picture of the header.
    for (const [name, left, width, to] of menu) {
      const outside = /^https/.test(to);
      const link = document.createElement(outside ? "a" : "button");
      link.style.cssText = `left:${left - 8}px;width:${width + 16}px`;
      link.setAttribute("aria-label", name);
      link.tabIndex = -1;
      if (outside) Object.assign(link, { href: to, target: "_blank", rel: "noreferrer" });
      else
        link.addEventListener("click", () => {
          const elsewhere = typeof to === "string";
          const moved = page.classList.contains("contact-page") !== elsewhere;
          if (elsewhere && !page.querySelector(".page")) add(to).className = "page";
          page.classList.toggle("contact-page", elsewhere);
          const smooth = !moved && !calm.matches;
          page.scrollTo({ top: elsewhere ? 0 : to, behavior: smooth ? "smooth" : "instant" });
        });
      head.append(link);
    }
  }
  const [first] = pictures.map((name) => add(name));
  first.decode().then(() => screen.classList.add("ready"));
  return page;
};
let scrolled = 0;
addEventListener("scroll", () => (scrolled = performance.now()), { passive: true });
const sleep = (except) => {
  for (const screen of document.querySelectorAll(".screen.live"))
    if (screen !== except) {
      screen.classList.remove("live", "waking");
      screen.closest(".has-screens").style.transform = "";
    }
};
// On phones the screens would be too small to use, so there the pictures stay plain links.
if (matchMedia("(min-width: 901px)").matches) {
  for (const shot of document.querySelectorAll(".shot")) {
    const picture = shot.querySelector("img");
    const name = picture.getAttribute("src").match(/scene-(\w+?)-/)?.[1];
    if (!screens[name]) continue;
    const layer = document.createElement("div");
    layer.className = "screens";
    layer.setAttribute("aria-hidden", "true");
    const view = document.createElement("div");
    const room = document.createElement("div");
    view.className = "view";
    room.className = "has-screens";
    shot.replaceWith(view);
    view.append(room);
    room.append(shot, layer);
    view.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") sleep();
    });
    const placed = screens[name].map((details) => {
      const screen = document.createElement("div");
      const [w, h] = details.size;
      screen.className = "screen";
      screen.style.cssText = `width:${w}px;height:${h}px;--bar-height:${details.bar}px;border-radius:${details.radius ?? 0}px`;
      const fill = () => {
        if (!screen.firstChild)
          screen.append((details.demo ? demoPage : longPicture)(screen, details));
      };
      room.addEventListener("pointerenter", fill);
      const wake = () => {
        if (screen.classList.contains("live")) return;
        fill();
        sleep(screen);
        screen.classList.add("live");
        hideLabel();
        // Move in, so the site is big enough to use, without leaving the edge of the picture.
        const { x, y, width: across, height: down } = screen.getBoundingClientRect();
        const box = view.getBoundingClientRect();
        const zoom = Math.min((box.width * 0.96) / across, (box.height * 0.96) / down, 1.8);
        if (zoom < 1.05) return;
        const move = (size, start, length) =>
          Math.min(0, Math.max(size - size * zoom, size / 2 - (start + length / 2) * zoom));
        room.style.transform = `translate(${move(box.width, x - box.x, across)}px, ${move(box.height, y - box.y, down)}px) scale(${zoom})`;
      };
      screen.addEventListener("click", wake);
      // Without a click, the mouse has to stop on the screen first, and the page must not be
      // scrolling. For a moment after that the cover stays on ("waking"), so someone who was only
      // passing can scroll on, which sends the screen back to sleep.
      let rest = 0;
      let woken = 0;
      screen.addEventListener("pointermove", (event) => {
        clearTimeout(rest);
        if (event.pointerType !== "mouse" || event.buttons || calm.matches) return;
        if (!(event.movementX || event.movementY) || screen.classList.contains("live")) return;
        if (performance.now() - scrolled < 400) return;
        rest = setTimeout(() => {
          screen.classList.add("waking");
          wake();
          clearTimeout(woken);
          woken = setTimeout(() => screen.classList.remove("waking"), 700);
        }, 220);
      });
      screen.addEventListener("pointerleave", () => clearTimeout(rest));
      screen.addEventListener("pointerdown", () => screen.classList.remove("waking"));
      screen.addEventListener(
        "wheel",
        () => {
          clearTimeout(rest);
          if (screen.classList.contains("waking")) sleep();
        },
        { passive: true },
      );
      labelled(screen, details.demo ? "Try it here" : "Scroll it here");
      layer.append(screen);
      return { screen, w, h, corners: details.corners };
    });
    // The picture is cropped to fit its box, so work out where the corners have ended up.
    const place = () => {
      const [boxW, boxH] = [picture.clientWidth, picture.clientHeight];
      const scale = Math.max(boxW / 16, boxH / 9);
      const [width, height] = [scale * 16, scale * 9];
      const [px, py] = getComputedStyle(picture).objectPosition.split(" ").map(parseFloat);
      const [left, top] = [((boxW - width) * px) / 100, ((boxH - height) * py) / 100];
      layer.style.cssText = `left:${shot.offsetLeft}px;top:${shot.offsetTop}px;width:${boxW}px;height:${boxH}px`;
      for (const { screen, w, h, corners } of placed)
        screen.style.transform = onto(
          w,
          h,
          corners.map(([x, y]) => [left + (x * width) / 100, top + (y * height) / 100]),
        );
    };
    new ResizeObserver(place).observe(picture);
  }
  addEventListener("keydown", (event) => event.key === "Escape" && sleep());
  addEventListener("pointerdown", (event) => sleep(event.target.closest(".screen")));
}

// The films on the story pages play by themselves while they are on screen, and only load then.
// With reduced motion, or if the browser won't start them, they keep the normal video controls.
for (const figure of document.querySelectorAll("[data-film]")) {
  if (calm.matches) continue;
  const film = figure.querySelector("video");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "film-toggle";
  const show = () => {
    toggle.textContent = film.paused ? "Play" : "Pause";
    toggle.setAttribute("aria-label", `${toggle.textContent} the film`);
  };
  let stopped = false; // by the visitor, so scrolling back doesn't start it again
  const press = () => {
    stopped = !film.paused;
    if (stopped) film.pause();
    else film.play();
  };
  film.controls = false;
  film.addEventListener("play", show);
  film.addEventListener("pause", show);
  film.addEventListener("click", press);
  toggle.addEventListener("click", press);
  show();
  figure.querySelector("figcaption").append(toggle);
  new IntersectionObserver(
    ([{ isIntersecting }]) => {
      if (!isIntersecting) film.pause();
      else if (!stopped)
        film.play().catch((error) => {
          if (error.name !== "NotAllowedError") return;
          film.controls = true;
          film.removeEventListener("click", press);
          toggle.remove();
        });
    },
    { threshold: 0.35 },
  ).observe(film);
}

// Buttons answer the mouse: colour spreads from where it comes in, and the words ride a small wave.
for (const button of document.querySelectorAll(".button, .copy-button")) {
  const mark = (event) => {
    const box = button.getBoundingClientRect();
    button.style.setProperty("--x", `${event.clientX - box.left}px`);
    button.style.setProperty("--y", `${event.clientY - box.top}px`);
  };
  button.addEventListener("pointerleave", mark);
  button.addEventListener("pointerenter", (event) => {
    mark(event);
    if (event.pointerType !== "mouse" || calm.matches || button.disabled) return;
    if (button.querySelector(".wave")) return;
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    const words = [];
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (text.data.trim() && !text.parentElement.closest(".visually-hidden")) words.push(text);
    }
    let count = 0;
    for (const text of words) {
      const wave = document.createElement("span");
      wave.className = "wave";
      for (const letter of text.data.trim().replace(/\s+/g, " ")) {
        const span = document.createElement("span");
        span.textContent = letter;
        span.style.animationDelay = `${count++ * 22}ms`;
        wave.append(span);
      }
      text.replaceWith(wave);
      // Put the plain words back afterwards, unless the button has changed what it says.
      setTimeout(() => wave.isConnected && wave.replaceWith(text), count * 22 + 520);
    }
  });
}

// Visitors who come from a demo get a head start on their message.
const demoMessages = {
  cafe: "Hi Riley, I had a look at the cafe demo and I’d like something similar for ",
  barber: "Hi Riley, I had a look at the barber demo and I’d like something similar for ",
  painter: "Hi Riley, I had a look at the painter demo and I’d like something similar for ",
};
const fromDemo = new URLSearchParams(location.search).get("demo");
if (Object.hasOwn(demoMessages, fromDemo ?? ""))
  document.querySelector("#contact-message").value = demoMessages[fromDemo];

const copy = document.querySelector("[data-copy]");
let copyTimer;
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(EMAIL);
    copy.textContent = "Copied";
    document.querySelector(".copy-status").textContent =
      "Email address copied to clipboard.";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copy.textContent = "Copy email address";
    }, 2600);
  } catch {
    window.location.href = "mailto:" + EMAIL;
  }
});

const form = document.querySelector(".contact-form");
const status = form.querySelector(".form-status");
const send = form.querySelector(".send-button");
const sendLabel = form.querySelector("[data-send-label]");
const fields = form.elements;
let startedAt = 0;
form.addEventListener("focusin", () => {
  if (!startedAt) startedAt = performance.now();
});
const say = (text, tone = "") => {
  status.textContent = text;
  status.dataset.tone = tone;
};
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  const message = fields.message.value.trim(),
    email = fields.email.value.trim(),
    name = fields.name.value.trim();
  fields.name.removeAttribute("aria-invalid");
  fields.email.removeAttribute("aria-invalid");
  fields.message.removeAttribute("aria-invalid");
  if (!name) {
    fields.name.setAttribute("aria-invalid", "true");
    say("Add your name first.", "error");
    fields.name.focus();
    return;
  }
  if (!message) {
    fields.message.setAttribute("aria-invalid", "true");
    say("Write a message first.", "error");
    fields.message.focus();
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fields.email.setAttribute("aria-invalid", "true");
    say("Add a valid email so I can reply.", "error");
    fields.email.focus();
    return;
  }
  send.disabled = true;
  sendLabel.textContent = "Sending…";
  form.setAttribute("aria-busy", "true");
  say("Delivering your note…");
  try {
    const waited = startedAt ? performance.now() - startedAt : 0;
    if (waited < 2600)
      await new Promise((resolve) => setTimeout(resolve, 2600 - waited));
    const response = await fetch(form.dataset.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        message,
        website: fields.website.value,
        elapsed: Math.max(
          2600,
          Math.round(performance.now() - (startedAt || 0)),
        ),
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok)
      throw new Error(
        result.error || "Your message could not be sent right now.",
      );
    form.reset();
    startedAt = 0;
    say(`Note received. I’ll get back to you at ${email}.`, "ok");
  } catch (error) {
    say(
      `${error instanceof TypeError || error.name === "TimeoutError" ? "Couldn’t reach the email service." : error.message} You can also email ${EMAIL} directly.`,
      "error",
    );
  } finally {
    send.disabled = false;
    sendLabel.textContent = "Send message";
    form.removeAttribute("aria-busy");
  }
});
