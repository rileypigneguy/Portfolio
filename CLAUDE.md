# Portfolio

Riley Pigneguy's personal portfolio site. Live at https://riley-pigneguy-portfolio.vercel.app/

## Stack

- Plain HTML, CSS and JavaScript: `index.html`, `styles.css`, `script.js`. No framework and no build step; keep it that way.
- Hosted on Vercel. Redirects and cache headers are in `vercel.json`; files kept out of the deployment are in `.vercelignore`.
- Contact form: `api/contact.mjs` (Vercel Function) forwards to `contact-worker/` (Cloudflare Worker), which sends the email through Resend.

## Conventions

- The homepage is a person's portfolio first and sells quietly, in one "Working with me" section. Direct selling to a trade lives on `/cafes/`, `/barbers/` and `/tradies/`, which Riley links to from emails. `/about/` is for employers. `/work/<name>/` tells the story first and the technical part last.
- Plain words, for people who don't build websites.
- Design of everything except the demos: one idea, carried through every page. Swell (stripes drawn by `swell` in `script.js`) opens each page in the `[data-swell]` strip, with the page's main picture floating on it, and returns above the contact section (above the demos on the homepage), where the stripes thicken into solid colour. On the homepage it also climbs beside the heading. Everything between is quiet and the same everywhere: neutral paper, thin rules, the two-column grid in `--cols`, and big Libre Caslon Condensed headings that slip into italics (`<em>`).
- The one colour is `--ember` (with `--glow` for the far edge of the swell), a sunset red-orange. Riley found the first version too youthful, the second clean but dull, the third lively but not cohesive, and the old sea blue dull. So strengthen the swell rather than adding new effects, colours or layouts, and compare full-page screenshots of all pages side by side before finishing. No cartoon drawings or jokey headings.
- All pages share `styles.css` and `script.js`, but the header, contact form and footer are repeated in each page's HTML, so change them everywhere.
- The Sound Sculptor: never name the person behind it or mention family, in text, image descriptions or screenshots. Its homepage shows the name, so don't use a screenshot of that.
- `Assets/riley-pigneguy-cv.pdf` is Riley's CV, linked from `/about/` only. It is exported from the Google Doc "Riley Pigneguy CV - Dec 2026" with the phone number taken out. Never publish the phone number.
- The header is sticky; `--bar` in `styles.css` is its height.
- The favicon is the swell on paper: `favicon.svg`, `favicon.ico` and `apple-touch-icon.png`. After a change, raise the `?v=` number in every page.
- Fonts are self-hosted in `Assets/fonts/`.
- Riley's photo is on `/about/` and, small, under the heading of the homepage's About section (Riley asked for that after first keeping it off). Not overly prominent in either. The homepage tells the personal side in its own About section (`#about`); the full experience, skills and CV are on `/about/`.
- Riley's own projects (`.own`, on the homepage and `/about/`, so change both) show their words, and each opens on a click to show its picture. Riley asked for the pictures to be hidden like that, and for Grade Tracker to be left out because it looked poor.
- Each real site and demo is shown on a screen in a realistic scene (`scene-<name>` in `Assets/previews/`), each on its own device and in its own room: monitor for The Sound Sculptor, laptop for Danielle Thompson, a tablet from above for Early Tern, one phone for Three Chairs, two phones for Second Coat. Riley asked for realism like kynejang.com, rejected drawn outlines, and found four laptops too samey and the first set too dim. So keep the rooms bright and the screenshots in their true colours. Screens lean back, facing up at the viewer, never forward. The laptop's display has rounded corners inside its black edge, like the tablet's (`radius` in `screens` and in `scene.py`), at Riley's request. They are Blender renders (a round table, a wall carved with the swell, window light) with real screenshots laid onto the screens. The scripts are in the project's shared files, `redesign/scene-source/`.
- On windows 901px and wider, the screens in the scenes work (`screens` in `script.js`): moving the mouse onto any part of the picture wakes the screen (the nearest, if there are two) at once (no click, no wait), and the whole picture turns until the site is face-on and the whole device fits the picture, bottom edge included (only the phones in the homepage's tall tiles run off the bottom, to stay readable). Riley found an enlarged but still tilted screen, and any delay, unfinished. The zoom takes 420 ms (Riley first found half a second too slow, but once it worked mid-scroll asked twice for a little slower than 260, then 340) and is handed to the browser as one ready-made animation (`room.animate`), with the swell holding still meanwhile, because Riley saw a low framerate; don't go back to moving it frame by frame. The scene blurs when enlarged, so a second render of the same room, seen square to that screen (`face-*` in `Assets/previews/`, from `scene.py` with `FACE=0`), fades in as it moves, along with a sharp picture of its address bar or clock (`bar-*`, cut from the screenshots in `scene-source/`). Riley rejected a drawn black border: the edge must look like the rendered device. Leaving the picture puts it back. Riley wants it zoomed whenever the mouse is over a picture, even in the middle of scrolling, without having to stop. Riley also doesn't want scrolling to get stuck, so while the page is scrolling a cover stays over the screen (`held`) and the page keeps the scroll; the site on the screen only gets it once the scrolling has paused and the mouse has then moved 12px. Demos are the real pages in iframes. The Sound Sculptor (which blocks iframes) and Danielle Thompson are long pictures, `long-*` in `Assets/previews/`, made from their own repositories with `long.js`; the Sound Sculptor one leaves out every section that names a person. The menu on Danielle's works through links laid over the picture of her header (`menu` in `screens`, measured by `dan-nav.js`); "CV download" is Riley's wording for here only, not her site (`dan-head.js`); Contact opens a picture of that page, so visitors can't send her real messages from here. The buy and audio buttons on The Sound Sculptor's screen open a small question offering the real site (`presses` in `screens`, `ask`, measured by `sound-nav.js`). If a scene is rendered again, copy its new screen corners into `screens`.
- Every button has the same hover: colour spreads from the mouse and the letters ride a small wave (`.button` in `styles.css`, "Buttons" in `script.js`). A new button colour only needs `--fill` and `--over`.
- A label follows the mouse over pictures that open a demo ("Open the demo"). Riley asked for it back after it was removed, so keep it, but didn't want it flashing up as a screen zooms, so it waits 150 ms and screens only have their own ("Scroll it here" or "Try it here") with reduced motion, where they need a click.
- Respect reduced-motion settings (handled in both `styles.css` and `script.js`), and keep content readable without JavaScript.
- Gallery images are served from `Assets/previews/` as 640 and 1200 wide WebP, named `<name>-<width>-<hash>.webp`. They are cached as immutable, so a changed image needs a new hash in its filename and updated references in the pages that use it.

## Demos

- `demos/cafe`, `demos/barber` and `demos/painter` are made-up businesses. Each is one HTML file with its own styles and script, plus `demos/shared.css` for the reset and the demo bar.
- They exist to show range, so they must not look like each other or like the rest of the site. Cafe: quiet, serif, led by pictures. Barber (Three Chairs Barbers; Riley wanted a name that says barber at once, after Cowlick and Nightjar): black, red and cream, blackletter, a pole that turns, and a picture of three chairs with each barber's times underneath. Painter: plain, practical, a quote form.
- The pictures in `Assets/demo-images/` are computer-made 3D renders, not photos. The turning pole is two of them: stripes sliding (`pole-stripes`) behind the light on the glass (`pole-light`), made by `redesign/barber-source/` in the project's shared files.
- Keep the bar at the top that says it is a demo, the `noindex` tag, reserved phone numbers (08 5550 xxxx) and forms that send nothing.
- The bar links to the homepage, to the demo's story in `work/<business>/`, and to the trade page with `?demo=<name>#contact`, which starts the visitor's message (`demoMessages` in `script.js`).
- The homepage's sections (`.side`) share one layout: the heading stays still in a narrow left column and everything else scrolls past on the right, and the menu marks the section you are in (`aria-current`, in `script.js`). Riley found edge-to-edge pictures with text laid over them too crowded and couldn't tell which section was which, so keep the empty space, keep text off the pictures, and let each picture and its words fit in one laptop window.
- On the homepage, real work and demos must never look like one list. The two real projects are wide pictures on paper. Straight after them (Riley doesn't want the demos further down) the swell rises into solid colour, where the three demos stand in a row as tall tiles (`.tiles`). In `.ebb` the colour thins back out to paper for About. Scrolling must never be held or stepped: Riley found that clunky, but does want the "Demo websites" heading to stay in view.
- Every story page, demos and real sites alike, has a film (`[data-film]`), about 20 seconds, silent and looping: the real site being used on a phone (and a tablet, except for Three Chairs) on a table set for that trade, seen from above, with the camera moving over one still render. They are filmed frame by frame from a web page; the scripts are in the project's shared files, `redesign/film-source/`. They play only while on screen and need their Pause button. Riley finds them the best part and felt they were tucked away, so each one opens its story page and the matching trade page, as large as the window can show (`#film`), and the homepage links to them ("Watch the film"). On the story pages nothing is written under the film: Riley found a lone line there awkward. The interactive mockup comes further down those pages. The two real sites are filmed from their own repositories, not the live sites. The Sound Sculptor's leaves out every line that names a person, and its checkout is never really opened.
- "How I built it" on each story page is for employers and closed by default, so customers can skip it. Closed, it is one small row at the end of the story (Riley found a big empty section odd), with a line saying what's inside. It covers the problem, what was chosen and the tricky part, not just a list of tools, and says only what the code really does. If a site's code changes, check its words.
- After changing how a demo looks, redo its scene, its film, and any details used on its story page, all in `Assets/previews/`.

## Adding or removing a live site

Add a card in `index.html` and a page in `work/`, keep the "Next project" links in a loop (demo stories have their own "Next demo" loop), and update "Two websites live" in `about/index.html` and `sitemap.xml`.

## Contact form

- Never commit keys. The Resend key is a Cloudflare secret, set with `npx wrangler secret put RESEND_API_KEY`.
- `api/contact.mjs` deliberately sends the old `https://rileypigneguy.github.io` origin, because the Worker's allowlist expects it. Change both sides together.
- The Worker is deployed separately, with `npx wrangler deploy` from `contact-worker/`.

## Versions

Each design version Riley is shown is kept on its own branch, `redesign-v1` onwards. Don't change those branches. When a new version is ready to show, push it to the next number as well as the working branch.

## Checking changes

Run `python3 -m http.server 4173`, then check http://localhost:4173 and the other pages at desktop and mobile widths. The contact form only works when deployed to Vercel.
