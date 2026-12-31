Story films. scene-film.py renders a set from above (`scene-film.py cafe|nightjar|coat 3840 96 <out>`, about 10 minutes each).
Early Tern: film.html + shoot.js. Three Chairs (first called Nightjar; its set is still room-nightjar) and Second Coat: film2.html (timeline of scrolls, taps and typing per film) + shoot2.js with FILM=chairs|coat.
`shoot2.js <room> stills <seconds...>` checks frames; `shoot2.js <room> film <from> <to> <out.mp4>` films 60 fps frames (run four parts at once), from a local server on port 4173. cut.sh joins the parts, fades the end into the start and encodes both sizes. Paths expect /tmp/film and /tmp/sc.

The two real sites (FILM=sound|danielle, sets fsound and fdan) also use film2.html and shoot2.js. Run them from their own repositories first: Danielle's with `npx next start -p 4180`, The Sound Sculptor's `public` folder on port 4181. `css` in film2.html hides every line of The Sound Sculptor that names a person; keep that, and look at the frames. real-screens.js makes the screens that light the two sets. Paths expect /tmp/f3 and /tmp/sc.

Early Tern and Averley are in film2.html too (FILM=cafe with room4k, FILM=averley with room-averley). A device can have several pages: 'pages', 'bars' and the 'page' act. averley.js in scene-source takes the screenshots that light Averley's sets. publish.py (opening-source) puts films and scenes in the site; a new page can name a picture with ten zeros and publish.py fills it in.

DJ Gorse is FILM=dj with room-fdj. Its page draws and plays by the clock, so dj-frame.js holds that clock still and moves it one frame at a time, and `../dj/listen.py` works out how loud each part of the music is beforehand (`/tmp/sc/dj-heard.json`). `../dj/screens.js` takes the pictures that light the set.
