# Riley Pigneguy, portfolio

My personal portfolio site, with websites I've built, three demo sites, a bit about me and a way to get in touch.

**Live:** [riley-pigneguy-portfolio.vercel.app](https://riley-pigneguy-portfolio.vercel.app/)

![Portfolio screenshot](Assets/site-preview.jpg)

## How it's built

- Plain HTML, CSS and JavaScript, with no framework and no build step
- Large serif headings on a neutral background, with three demo sites in `demos/` for made-up businesses: a cafe, a barber and a painter
- Respects reduced-motion settings, and the content reads fine without JavaScript
- The contact form has validation, a spam honeypot and loading and error states. It posts to a Vercel Function that sends the email through Resend. The key is a Vercel setting, so it isn't in this repo
- Visits and demo use are counted without names or IP addresses, in a small Supabase table, with a summary by email every Monday

## Run it locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. The contact form only works when deployed to Vercel.
