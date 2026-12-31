// Browsers fetch a picture only as it is about to be scrolled to, so a quick scroll can arrive before
// the picture does. Once the page itself has loaded, this fetches the rest from the top down, a few at
// a time. New pictures need nothing special: loading="lazy" is enough.
(() => {
  const { saveData, effectiveType } = navigator.connection ?? {};
  // Not for someone saving data or on a slow connection, or in the little screens on the homepage.
  if (saveData || /2g|3g/.test(effectiveType) || window.top !== window) return;
  const fetchNow = (image) =>
    new Promise((done) => {
      if (image.complete && image.currentSrc) return done();
      image.addEventListener("load", done, { once: true });
      image.addEventListener("error", done, { once: true });
      setTimeout(done, 8000); // so one stuck picture doesn't hold up the others
      image.loading = "eager";
    });
  const next = async () => {
    for (;;) {
      // Pictures in a closed row wait until someone goes to open it.
      const image = [...document.querySelectorAll('img[loading="lazy"]')].find(
        (image) => !image.closest("details:not([open])"),
      );
      if (!image) {
        // Then the ones a script will ask for later.
        const url = window.early?.shift();
        if (!url) return;
        await fetchNow(Object.assign(new Image(), { fetchPriority: "low", src: url }));
        continue;
      }
      image.fetchPriority = "low";
      await fetchNow(image);
      image.loading = "eager";
    }
  };
  const start = () => {
    for (let i = 0; i < 4; i++) next();
  };
  const idle = window.requestIdleCallback ?? ((run) => setTimeout(run, 200));
  if (document.readyState === "complete") idle(start);
  else addEventListener("load", () => idle(start), { once: true });
  for (const kind of ["pointerover", "focusin", "touchstart"])
    document.addEventListener(
      kind,
      (event) => {
        const row = event.target.closest?.("summary")?.parentElement;
        for (const image of row?.querySelectorAll('img[loading="lazy"]') ?? []) image.loading = "eager";
      },
      { passive: true },
    );
})();
