// Runs inside DJ Gorse's page before its own scripts, when it is filmed (shoot2.js, FILM=dj).
// The page draws by its own clock and listens to its own sound. A film is made one frame at a time, so here
// the clock only moves when it is told to (`filmTo`), and the sound is worked out beforehand (blender/dj/listen.py).
if (location.pathname === "/demos/dj/") {
  const waiting = []; let now = 0, seed = 9;
  window.requestAnimationFrame = (f) => waiting.push(f);
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  Object.defineProperty(navigator, "connection", { value: { saveData: true } }); // so it doesn't build the sound
  Object.defineProperty(window, "devicePixelRatio", { value: 2 });
  window.IntersectionObserver = class { observe() {} disconnect() {} };
  window.filmReady = (heard) => {
    const { sound, stage } = window.deck, draw = stage.draw.bind(stage);
    Object.assign(sound, {
      ctx: { state: "running", get currentTime() { return now / 1000; } },
      prepare: async () => {}, wake() {}, load: async () => true, send() {},
      listen() {
        const { play } = window.deck.decks[0], on = play.needle && Math.abs(play.rate) > 0.2;
        const [level, ...bands] = (on && heard[Math.floor(play.pos * 60)]) || [0, 0, 0, 0, 0, 0, 0];
        this.levels = [level, 0]; this.bands = bands; this.kick = bands[0] ** 2;
      },
    });
    let last = false; stage.draw = (...a) => { if (last) draw(...a); else { stage.was = [...stage.turn]; stage.last = a[0]; } };
    window.filmTo = (s, show = true) => {
      const to = (s + 2) * 1000 - 1; // two seconds are over before the film starts, so everything is there
      while (now < to) {
        now += 1000 / 60; last = show && now >= to;
        for (const f of waiting.splice(0)) f(now);
      }
    };
    // Where a point on a record is in the window, for the finger.
    window.onRecord = (i, angle, far) => {
      const x = stage.deck[i].x + Math.cos(angle) * stage.R * far, y = stage.deck[i].y + Math.sin(angle) * stage.R * far;
      let p = [innerWidth / 4, innerHeight / 2];
      for (let k = 0; k < 30; k++) {
        const f = stage.flat(...p), a = stage.flat(p[0] + 1, p[1]), b = stage.flat(p[0], p[1] + 1);
        const [m, n, o, q] = [a[0] - f[0], b[0] - f[0], a[1] - f[1], b[1] - f[1]], d = m * q - n * o, [u, v] = [x - f[0], y - f[1]];
        p = [p[0] + (u * q - v * n) / d, p[1] + (v * m - u * o) / d];
      }
      return p;
    };
  };
}
