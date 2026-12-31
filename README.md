# Riley Pigneguy, portfolio

My personal portfolio site, with websites I've built, three demo sites, a bit about me and a way to get in touch.

**Live:** [riley-pigneguy-portfolio.vercel.app](https://riley-pigneguy-portfolio.vercel.app/)

![Portfolio screenshot](Assets/site-preview.jpg)

## How it's built

- Plain HTML, CSS and JavaScript, with no framework and no build step
- Large serif headings on a neutral background, with five demo sites in `demos/` for made-up businesses: two cafes, a barber, a painter and a DJ
- Respects reduced-motion settings, and the content reads fine without JavaScript
- The contact form has validation, a spam honeypot and loading and error states. It posts to a Vercel Function that forwards to a Cloudflare Worker, which sends the email, so no email key lives in this repo

## Run it locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. The contact form only works when deployed to Vercel.
