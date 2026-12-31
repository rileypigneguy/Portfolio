#!/usr/bin/env python3
"""Gives every picture on the site the sizes it needs. Run after adding or changing one:

    python3 tools/images.py            make missing sizes and update the pages
    python3 tools/images.py --check    only say what is wrong (exit code 1 if anything is)

Write a new picture as <img src="/Assets/demo-images/name.webp" sizes="..."> and run this. It saves
smaller copies as Assets/previews/<name>-<width>-<hash>.webp and fills in src and srcset. The hash
comes from the picture itself, so browsers can keep a copy for a year and still notice a change.
Anywhere else (CSS, JavaScript, <source>, preload), /Assets/demo-images/name.webp becomes the full
size, and /Assets/previews/name-280-new.webp becomes a copy 280 wide. Needs Pillow.
"""
import hashlib
import io
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MASTERS = ROOT / "Assets/demo-images"
OUT = ROOT / "Assets/previews"
WIDTHS = (280, 400, 640, 960, 1280, 1600, 2000)
QUALITY = 86
CHECK = "--check" in sys.argv

SIZED = re.compile(r"/Assets/previews/([\w-]+?)-(\d+)-(\w+)\.webp")
MASTER = re.compile(r"/Assets/demo-images/([\w-]+)\.webp")
IMG = re.compile(r"<img\b[^>]*>")
wrong = []
made = []
cache = {}


def save(stem, width, data):
    name = f"{stem}-{width}-{hashlib.sha256(data).hexdigest()[:10]}.webp"
    path = OUT / name
    if not path.exists():
        made.append(name)
        if not CHECK:
            path.write_bytes(data)
    return f"/Assets/previews/{name}"


def existing(stem, width, master):
    """A size made earlier from this same master, so nothing is encoded twice."""
    note = hashlib.sha256(master.read_bytes() + f"{width} {QUALITY}".encode()).hexdigest()[:10]
    return OUT / f"{stem}-{width}-{note}.webp"


def sized(stem, width, master):
    """The address of `master` at `width`, made if it isn't there yet."""
    key = (master, width)
    if key in cache:
        return cache[key]
    image = Image.open(master)
    if width >= image.width:
        if master.parent == OUT:
            cache[key] = f"/Assets/previews/{master.name}"
        else:
            cache[key] = save(stem, image.width, master.read_bytes())
        return cache[key]
    path = existing(stem, width, master)
    if not path.exists():
        made.append(path.name)
        if not CHECK:
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
            image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
            data = io.BytesIO()
            image.save(data, "WEBP", quality=QUALITY, method=6)
            path.write_bytes(data.getvalue())
    cache[key] = f"/Assets/previews/{path.name}"
    return cache[key]


def ladder(stem, master):
    """Every size worth having: each at least 15% lighter than the next one up."""
    full = Image.open(master).width
    rungs = [(sized(stem, full, master), full)]
    last = master.stat().st_size
    for width in reversed([w for w in WIDTHS if w < full * 0.9]):
        url = sized(stem, width, master)
        path = ROOT / url[1:]
        if not path.exists():  # only when checking
            continue
        if path.stat().st_size > last * 0.85:
            if path.name in made:
                made.remove(path.name)
                path.unlink()
            continue
        last = path.stat().st_size
        rungs.append((url, width))
    return rungs[::-1]


def attribute(tag, name, value):
    if re.search(rf'\s{name}="', tag):
        return re.sub(rf'(\s{name}=")[^"]*"', lambda m: f'{m[1]}{value}"', tag)
    return tag.replace(' src="', f' {name}="{value}" src="', 1) if name != "srcset" else re.sub(
        r'(\ssrc="[^"]*")', lambda m: f'{m[1]} srcset="{value}"', tag, count=1)


def picture(tag, where):
    src = re.search(r'\ssrc="([^"]*)"', tag)
    if not src or "${" in src[1]:
        return tag
    found = MASTER.search(src[1])
    if found:
        stem, master = found[1], MASTERS / f"{found[1]}.webp"
    else:
        found = SIZED.search(src[1])
        if not found:
            return tag
        stem, master = found[1], MASTERS / f"{found[1]}.webp"
        # Screenshots are shown at exactly their own size (see CLAUDE.md), so they stay as they are.
        if stem.startswith("own-"):
            return tag
        if not master.exists():
            files = [(int(m[2]), m[0]) for m in SIZED.finditer(tag) if m[1] == stem]
            master = ROOT / max(files)[1][1:]
    if not master.exists():
        wrong.append(f"{where}: {src[1]} doesn't exist")
        return tag
    full = Image.open(master).width
    if full < 500:  # small enough already
        return attribute(tag, "src", sized(stem, full, master))
    if ' sizes="' not in tag:
        wrong.append(f'{where}: {stem} needs sizes="...", the width it is shown at')
        return tag
    rungs = ladder(stem, master)
    tag = attribute(tag, "src", rungs[-1][0])
    if len(rungs) == 1:
        return tag
    return attribute(tag, "srcset", ", ".join(f"{url} {width}w" for url, width in rungs))


def elsewhere(text):
    def refresh(m):
        master = MASTERS / f"{m[1]}.webp"
        return sized(m[1], int(m[2]), master) if master.exists() else m[0]

    def full(m):
        master = MASTERS / f"{m[1]}.webp"
        return sized(m[1], 10**6, master) if master.exists() else m[0]

    return MASTER.sub(full, SIZED.sub(refresh, text))


def main():
    pages = [p for kind in ("html", "css", "js") for p in ROOT.rglob(f"*.{kind}")]
    skip = {"blender", "node_modules", "contact-worker", "tools", ".git"}
    for path in sorted(pages):
        where = path.relative_to(ROOT)
        if where.parts[0] in skip:
            continue
        before = path.read_text()
        after = IMG.sub(lambda m: picture(m[0], where), before)
        # The tags are done; what is left is preloads, CSS and scripts.
        parts = re.split(r"(<img\b[^>]*>)", after)
        after = "".join(p if i % 2 and "${" not in p else elsewhere(p) for i, p in enumerate(parts))
        for m in list(SIZED.finditer(after)) + list(MASTER.finditer(after)):
            if not (ROOT / m[0][1:]).exists() and not (CHECK and Path(m[0]).name in made):
                wrong.append(f"{where}: {m[0]} doesn't exist")
        if after != before:
            if CHECK:
                wrong.append(f"{where}: out of date, run python3 tools/images.py")
            else:
                path.write_text(after)
                print("updated", where)
    print(f"{len(made)} new files" if not CHECK else "checked")
    print("\n".join(sorted(set(wrong))))
    return bool(wrong)


sys.exit(main())
