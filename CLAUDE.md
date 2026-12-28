# Portfolio

Riley Pigneguy's personal portfolio site. Live at https://riley-pigneguy-portfolio.vercel.app/

## Stack

- Plain HTML, CSS and JavaScript: `index.html`, `styles.css`, `script.js`. No framework and no build step; keep it that way.
- Hosted on Vercel. Redirects and cache headers are in `vercel.json`; files kept out of the deployment are in `.vercelignore`.
- Contact form: `api/contact.mjs` (Vercel Function) forwards to `contact-worker/` (Cloudflare Worker), which sends the email through Resend.

## Conventions

- The site sells websites to non-technical small business owners. Keep it a person's portfolio, in plain words, not an agency's.
- Design: bold Mona Sans on flat colour. Pink is the base; the cafe (light blue), barber (blue) and painter (yellow) each own a colour, set in `:root` in `styles.css`.
- Fonts are self-hosted in `Assets/fonts/`. Drawings for the hero are in `Assets/art/` and match the ones in the demos.
- Respect reduced-motion settings (handled in both `styles.css` and `script.js`), and keep content readable without JavaScript.
- Gallery images are served from `Assets/previews/` as 640 and 1200 wide WebP, named `<name>-<width>-<hash>.webp`. They are cached as immutable, so a changed image needs a new hash in its filename and updated references in `index.html`.

## Demos

- `demos/cafe`, `demos/barber` and `demos/painter` are made-up businesses. Each is one HTML file with its own styles and script, plus `demos/shared.css`.
- Keep the bar at the top that says it is a demo, the `noindex` tag, reserved phone numbers (08 5550 xxxx) and forms that send nothing.
- "Want one like this?" links to `/?demo=<name>#contact`, which starts the visitor's message (`demoMessages` in `script.js`).
- After changing how a demo looks, replace its `demo-<name>` screenshots in `Assets/previews/`.

## Adding or removing a live site

In `index.html`, also update the "Three sites I’ve built" line.

## Contact form

- Never commit keys. The Resend key is a Cloudflare secret, set with `npx wrangler secret put RESEND_API_KEY`.
- `api/contact.mjs` deliberately sends the old `https://rileypigneguy.github.io` origin, because the Worker's allowlist expects it. Change both sides together.
- The Worker is deployed separately, with `npx wrangler deploy` from `contact-worker/`.

## Checking changes

Run `python3 -m http.server 4173`, then check http://localhost:4173 and the pages under `/demos/` at desktop and mobile widths. The contact form only works when deployed to Vercel.
