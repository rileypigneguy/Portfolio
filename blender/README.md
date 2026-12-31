# Blender scenes and films

The scripts behind the site's scenes, films and rendered pictures. Nothing here is published with the site (`.vercelignore`); the finished pictures and videos are in `Assets/previews/`.

[Blender](https://www.blender.org) is a free 3D program. These scripts drive it from Python (the `bpy` package): they build a set, light it, place a camera and render a picture. The other scripts photograph the real websites in a browser (Playwright), lay them on the screens and join the frames into films (ffmpeg).

| Folder | What it makes |
| --- | --- |
| `scene-source/` | The rooms with each website on a laptop, monitor, tablet or phone (`v7/` is an older set) |
| `counter-source/` | Phone and tablet counters for the interactive café and barber demos |
| `film-source/` | The films of each site being used, seen from above |
| `wall-source/` | The homepage film: the camera moving over a wall of web pages |
| `opening-source/` | The earlier full-window opening film (`v1-couch/` is the first one) |
| `steps-source/` | The three "How it works" pictures |
| `quotes-source/` | Client quotes as cards, notes and phones |
| `barber-source/` | Three Chairs' shop and turning pole |
| `dj/` | The DJ demo's record sleeves and photos, the headphones and record in its scene and film (`props.py`), and the screens and sound levels its film needs |

Most folders have a README with the steps.

## Before running anything

- The scripts expect this repository at `/home/user/Portfolio` and work in folders under `/tmp`, named in each README or script. Copy a folder's files there first.
- Python: `bpy`, `numpy`, `Pillow`, and for the DJ photos `scipy`, `opencv-python` and `onnxruntime`. Node: `playwright`. Also `ffmpeg`.
- Finished renders, website screenshots and stock photos are too large for here. They are in the project's shared files, under `redesign/` and `dj/`.
- This repository is public. Never write the name of the person behind The Sound Sculptor here: `scene-source/sound-clean.js` reads it from the page and cuts it out.
