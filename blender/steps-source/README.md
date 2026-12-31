Pictures for 'How it works' on the trade pages. tex.js draws the paper things and phone screens (needs the site on port 4173 and @fontsource/caveat), STEP=1|2|3 steps.py cafe|nightjar|coat 1200 64 <out> renders, comp.py <out> cafe|barber|painter lays the phone screen on, apply.py names the pictures and wrote the sections. Paths expect /tmp/hw.

The notebook, sketch, sticky note and cards are part of the 3D render: after changing them in tex.js, run three.sh (steps.py for each picture), not only comp.py. Only the phone is laid on afterwards. publish.py no longer deletes the pictures it replaces.

Step two shows a pencil sketch and a wireframe on the phone (`wire` in tex.js), never the finished site. To publish a picture, save it as `Assets/previews/step-<trade><1-3>-1200-<hash>.webp`, point the page's `src` at it without a `srcset`, and run `python3 tools/images.py`.
