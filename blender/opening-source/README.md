The opening film (second one: the websites fill the frame). v1-couch/ is the first, set in a living room.
shots.js is the timeline: which page is shown when, the camera, taps, scrolls and typing. film.html plays it at any second; shoot.js photographs it.
Run serve.js (port 4174, serves the repository), put everything in /tmp/cut, then:
  node shoot.js wide stills 1 5 12 && python3 sheet.py wide 3    (check frames)
  bash run.sh    (films all four shapes: laptop, wide, ultra, tall; about 5 minutes)
  bash encode.sh && python3 publish.py opening
CUTS in shots.js holds each shape's size and its "safe" height: nothing that matters goes below it, the caption sits there.
beh.js and chk.js check the finished page: captions fit, shrinking, the end of the film, every window shape.
publish.py (opening|scenes|films) puts results in Assets/previews with a new hash and updates the pages.
phone.py renders the empty phone in Blender; it reads v1-couch/sets.py from /tmp/op.
