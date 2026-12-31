The homepage's film: a camera moving over a wall of web pages (branch film-wall), modelled on Kyne Jang's Ervy video.
Put everything in /tmp/wall. Run serve.js (port 4174, serves the repository), Danielle's site with `npx next start -p 4180` and The Sound Sculptor's public folder on port 4181.
  node tiles.js            still pages for the wall (must print "names a person: false")
  node shoot.js wide stills 1 5 12    check frames ("tall" is the phone cut)
  bash run.sh              films and encodes both (about 6 minutes; needs mkdir /tmp/op for publish.py)
  python3 publish.py wall  puts them in the site under new hashes
Running it all again takes about 6 minutes. The still pages (w-*.png and t-*.png) are kept in the shared files, redesign/wall-source/tiles, so only redo tiles.js if a page on the wall has changed.
tour.js is the camera's route and what happens at each stop. If its times change, change data-from and data-to in index.html (tour time minus 0.5 s, because the end dissolves into the start).
