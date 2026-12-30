The homepage's opening film (branch film-first). Everything expects to run in /tmp/op with the site served on port 4173.
1. sets.py: the two Blender rooms, `night` and `shop`. PLAN=1 writes only where the screen is in every frame (f/*.json). chain.sh shows which frames were rendered.
2. finish.sh n, finish.sh s, then even.py: the in-between frames.
3. shoot3.js with film3.html: the real demo pages laid on the screens, frame by frame, into a1 a2 b1 b2.mp4.
4. ffmpeg joins them: 1600 wide, and an 810 square for phones (crop x 787 at night, 740 in the shop).
The words are in index.html, not in the film.
