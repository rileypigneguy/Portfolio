# Portfolio

Riley Pigneguy's personal portfolio site. Live at https://riley-pigneguy-portfolio.vercel.app/

## Stack

- Plain HTML, CSS and JavaScript: `index.html`, `styles.css`, `script.js`. No framework and no build step; keep it that way.
- Hosted on Vercel. Redirects and cache headers are in `vercel.json`; files kept out of the deployment are in `.vercelignore`.
- Contact form: `api/contact.mjs` (Vercel Function) forwards to `contact-worker/` (Cloudflare Worker), which sends the email through Resend.

## Conventions

- The homepage is a person's portfolio first and sells quietly, in one "Working with me" section. Direct selling to a trade lives on `/cafes/`, `/barbers/` and `/tradies/`, which Riley links to from emails. `/about/` is for employers. `/work/<name>/` tells the story first and the technical part last.
- Plain words, for people who don't build websites.
- Design of everything except the demos: bold Mona Sans on flat pink, sky, blue and yellow, set in `:root` in `styles.css`. All pages share `styles.css` and `script.js`, but the header, contact form and footer are repeated in each page's HTML, so change them everywhere.
- The header is sticky and must sit directly before the page's coloured top section; `--bar` in `styles.css` is its height.
- Fonts are self-hosted in `Assets/fonts/`. Drawings for the hero are in `Assets/art/`.
- Respect reduced-motion settings (handled in both `styles.css` and `script.js`), and keep content readable without JavaScript.
- Gallery images are served from `Assets/previews/` as 640 and 1200 wide WebP, named `<name>-<width>-<hash>.webp`. They are cached as immutable, so a changed image needs a new hash in its filename and updated references in the pages that use it.

## Demos

- `demos/cafe`, `demos/barber` and `demos/painter` are made-up businesses. Each is one HTML file with its own styles and script, plus `demos/shared.css` for the reset and the demo bar.
- They exist to show range, so they must not look like each other or like the rest of the site. Cafe: quiet, serif, led by pictures. Barber: black, blackletter, a timetable. Painter: plain, practical, a quote form.
- The pictures in `Assets/demo-images/` are computer-made 3D renders, not photos.
- Keep the bar at the top that says it is a demo, the `noindex` tag, reserved phone numbers (08 5550 xxxx) and forms that send nothing.
- "Want one like this?" links to the trade page with `?demo=<name>#contact`, which starts the visitor's message (`demoMessages` in `script.js`).
- After changing how a demo looks, replace its `demo-<name>` (4:5) and `demo-<name>-wide` (16:10) screenshots in `Assets/previews/`.

## Adding or removing a live site

Add a card in `index.html` and a page in `work/`, keep the "Next" links in a loop, and update "Two websites live" in `about/index.html` and `sitemap.xml`.

## Contact form

- Never commit keys. The Resend key is a Cloudflare secret, set with `npx wrangler secret put RESEND_API_KEY`.
- `api/contact.mjs` deliberately sends the old `https://rileypigneguy.github.io` origin, because the Worker's allowlist expects it. Change both sides together.
- The Worker is deployed separately, with `npx wrangler deploy` from `contact-worker/`.

## Checking changes

Run `python3 -m http.server 4173`, then check http://localhost:4173 and the other pages at desktop and mobile widths. The contact form only works when deployed to Vercel.
