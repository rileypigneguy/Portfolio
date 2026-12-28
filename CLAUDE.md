# Portfolio

Riley Pigneguy's personal portfolio site. Live at https://riley-pigneguy-portfolio.vercel.app/

## Stack

- Plain HTML, CSS and JavaScript: `index.html`, `styles.css`, `script.js`. No framework and no build step; keep it that way.
- Hosted on Vercel. Redirects and cache headers are in `vercel.json`; files kept out of the deployment are in `.vercelignore`.
- Contact form: `api/contact.mjs` (Vercel Function) forwards to `contact-worker/` (Cloudflare Worker), which sends the email through Resend.

## Conventions

- The homepage is a person's portfolio first and sells quietly, in one "Working with me" section. Direct selling to a trade lives on `/cafes/`, `/barbers/` and `/tradies/`, which Riley links to from emails. `/about/` is for employers. `/work/<name>/` tells the story first and the technical part last.
- Plain words, for people who don't build websites.
- Design of everything except the demos: big Libre Caslon Condensed headings that slip into italics (`<em>`), Mona Sans text, neutral paper and one sea blue, set in `:root` in `styles.css`. Riley found an earlier version too youthful and a later one clean but dull, so keep it calm and grown-up but alive: the moving swell lines, projects that slide over each other in tints taken from their own pictures (`.tint-*`), the label that follows the mouse, and warm first-person wording. No extra bright colours, cartoon drawings or jokey headings. All pages share `styles.css` and `script.js`, but the header, contact form and footer are repeated in each page's HTML, so change them everywhere.
- The Sound Sculptor: never name the person behind it or mention family, in text, image descriptions or screenshots. Its homepage shows the name, so don't use a screenshot of that.
- `Assets/riley-pigneguy-cv.pdf` is Riley's CV, linked from `/about/` only. It is exported from the Google Doc "Riley Pigneguy CV - Dec 2026" with the phone number taken out. Never publish the phone number.
- The header is sticky; `--bar` in `styles.css` is its height.
- Fonts are self-hosted in `Assets/fonts/`.
- Riley's photo is on `/about/` only, never the homepage.
- Respect reduced-motion settings (handled in both `styles.css` and `script.js`), and keep content readable without JavaScript.
- Gallery images are served from `Assets/previews/` as 640 and 1200 wide WebP, named `<name>-<width>-<hash>.webp`. They are cached as immutable, so a changed image needs a new hash in its filename and updated references in the pages that use it.

## Demos

- `demos/cafe`, `demos/barber` and `demos/painter` are made-up businesses. Each is one HTML file with its own styles and script, plus `demos/shared.css` for the reset and the demo bar.
- They exist to show range, so they must not look like each other or like the rest of the site. Cafe: quiet, serif, led by pictures. Barber: black, blackletter, a timetable. Painter: plain, practical, a quote form.
- The pictures in `Assets/demo-images/` are computer-made 3D renders, not photos.
- Keep the bar at the top that says it is a demo, the `noindex` tag, reserved phone numbers (08 5550 xxxx) and forms that send nothing.
- The bar links to the homepage, to the demo's story in `work/<business>/`, and to the trade page with `?demo=<name>#contact`, which starts the visitor's message (`demoMessages` in `script.js`).
- The homepage shows one demo picture at a time on wide screens (`data-demos` in `script.js`), because the three side by side clash.
- After changing how a demo looks, replace its screenshots in `Assets/previews/`: `demo-<name>-wide` (16:10) and the two details used on its story page.

## Adding or removing a live site

Add a card in `index.html` and a page in `work/`, keep the "Next project" links in a loop (demo stories have their own "Next demo" loop), and update "Two websites live" in `about/index.html` and `sitemap.xml`.

## Contact form

- Never commit keys. The Resend key is a Cloudflare secret, set with `npx wrangler secret put RESEND_API_KEY`.
- `api/contact.mjs` deliberately sends the old `https://rileypigneguy.github.io` origin, because the Worker's allowlist expects it. Change both sides together.
- The Worker is deployed separately, with `npx wrangler deploy` from `contact-worker/`.

## Checking changes

Run `python3 -m http.server 4173`, then check http://localhost:4173 and the other pages at desktop and mobile widths. The contact form only works when deployed to Vercel.
