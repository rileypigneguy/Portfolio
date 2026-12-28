# Portfolio

Riley Pigneguy's personal portfolio site. Live at https://rileypigneguy.com/ (https://riley-pigneguy-portfolio.vercel.app/ also works and must stay up; it is on CVs)

## Stack

- Plain HTML, CSS and JavaScript: `index.html`, `styles.css`, `script.js`. No framework and no build step; keep it that way.
- Hosted on Vercel. Redirects and cache headers are in `vercel.json`; files kept out of the deployment are in `.vercelignore`.
- Contact form: `api/contact.mjs` (Vercel Function) forwards to `contact-worker/` (Cloudflare Worker), which sends the email through Resend.

## Conventions

- Keep the monochrome print, file-window and dot-texture design.
- Respect reduced-motion settings (handled in both `styles.css` and `script.js`), and keep content readable without JavaScript.
- Gallery images are served from `Assets/previews/` as 640 and 1200 wide WebP, named `<name>-<width>-<hash>.webp`. They are cached as immutable, so a changed image needs a new hash in its filename and updated references in `index.html`.

## Adding or removing a project

In `index.html`, also update:

- The numbers on every project after it: `project_NN.html` or `archive-number`, plus the number in `project-meta`
- The "MORE PROJECTS" count above the archive, if the archive changed
- The live sites count in the about section ("Three live sites shipped"), if it changed

## Contact form

- Never commit keys. The Resend key is a Cloudflare secret, set with `npx wrangler secret put RESEND_API_KEY`.
- `api/contact.mjs` deliberately sends the old `https://rileypigneguy.github.io` origin, because the Worker's allowlist expects it. Change both sides together.
- The Worker is deployed separately, with `npx wrangler deploy` from `contact-worker/`.

## Checking changes

Run `python3 -m http.server 4173`, then check http://localhost:4173 at desktop and mobile widths. The contact form only works when deployed to Vercel.
