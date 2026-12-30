# Interactive counters

Run from the repository root with Blender 4.3 and Cycles. Use an empty output directory to keep existing files safe.

```sh
blender -b -P blender/counter-source/scene.py -- cafe 2160 16 /tmp/counters
blender -b -P blender/counter-source/scene.py -- barber 2160 14 /tmp/counters
```

The last three arguments set pixel width, samples and output directory. The script writes an editable Blender file and a PNG per shop. All models, lights and materials are local to the scene. Blender builds without Open Image Denoise need the environment variable `EXTERNAL_DENOISE=1` and a separate denoising pass. The original renders used OIDN 2.3.3 in sRGB mode on the PNGs.

Keep the full 2:1 frame. Convert each finished render to WebP at quality 90, append the first ten characters of its SHA-256 to the filename in `Assets/previews/` and update the URLs in `demos/pair.css`.

The dark displays are intentional. The website adds interactive HTML to the glass. Each device faces the camera straight on. If you move one, copy the logged SCREEN corners (top left, bottom right, percentages) to the corresponding CSS rectangle. Check the close-up crops at narrow widths too.
