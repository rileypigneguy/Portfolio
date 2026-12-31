#!/usr/bin/env python3
"""Fails if any underline on the site could come out thick, broken or touching its letters.

    python3 tools/underlines.py

One rule, the same in styles.css and demos/shared.css, draws every underline. This checks that the rule
is intact, that every page loads it, and that nothing else tries to draw underlines its own way.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASES = ("styles.css", "demos/shared.css")
SKIP = {".git", "node_modules", "blender", "contact-worker"}
RULE = re.compile(
    r"\*,\s*::before,\s*::after\s*\{\s*"
    r"text-decoration-thickness: var\(--strike, clamp\(1px, 0\.06em, 2px\)\) !important;\s*"
    r"text-decoration-skip-ink: none !important;\s*"
    r"text-underline-offset: var\(--underline-drop, 0\.32em\) !important;\s*\}"
)
# Setting any of these outside the rule, in CSS or from JavaScript.
OWN = re.compile(
    r"text-decoration-thickness|text-decoration-skip|text-underline-(?:offset|position)"
    r"|textDecoration(?:Thickness|Skip\w*)|textUnderline\w+"
)
SHORTHAND = re.compile(r"text-decoration\s*:[^;}]*(?:\d|from-font|!important)")
DROP = re.compile(r"--underline-drop\s*:\s*([^;}]+)")
BLOCK = re.compile(r"([^{}]+)\{([^{}]*)\}")
# A border under a piece of text is an underline in disguise. For a real ruled line, say so in the CSS
# with the comment /* not an underline: ... */ beside it.
INLINE = re.compile(r"(?:^|[\s>+~])(?:a|b|i|em|strong|span|small|u|button)(?:[.:\[][^\s>+~]*)?$")
BORDER = re.compile(r"border-(?:bottom|block-end)(?:-width)?\s*:\s*(?!0|none)")

problems = []


def blank(match):
    """Removes a match but keeps its line breaks, so line numbers stay right."""
    return re.sub(r"[^\n]", " ", match[0])


def files(*endings):
    for path in sorted(ROOT.rglob("*")):
        if path.suffix in endings and not SKIP & set(path.relative_to(ROOT).parts):
            yield path, path.relative_to(ROOT).as_posix()


for path, name in files(".css", ".html", ".js"):
    text = path.read_text(encoding="utf-8")

    def report(at, why):
        problems.append(f"{name}:{text.count(chr(10), 0, at) + 1}: {why}")

    if name in BASES:
        if len(RULE.findall(text)) != 1:
            problems.append(f"{name}: the shared underline rule is missing or changed")
    if path.suffix == ".html" and "<body" in text:
        sheets = re.findall(r"<link\b[^>]*\bhref=\"/?([^\"?]+)", text)
        if not set(BASES) & set(sheets):
            problems.append(f"{name}: loads neither {' nor '.join(BASES)}, so its underlines are the browser's")

    code = re.sub(r"/\*.*?\*/", blank, text, flags=re.S)
    if name in BASES:
        code = RULE.sub(blank, code)
    for found in OWN.finditer(code):
        report(found.start(), f"{found[0]} belongs only in the shared rule; delete it")
    for found in SHORTHAND.finditer(code):
        report(found.start(), "write only 'text-decoration: underline', with no thickness or !important")
    for found in DROP.finditer(code):
        size = re.fullmatch(r"(0?\.\d+)em", found[1].strip())
        if not size or not 0.3 <= float(size[1]) <= 0.5:
            report(found.start(), "--underline-drop must be between 0.3em and 0.5em, to clear p and y")
    if path.suffix == ".js":
        continue
    for found in BLOCK.finditer(code):
        selectors, body = found[1], found[2]
        if "--strike" in body and "line-through" not in body:
            report(found.start(2), "--strike is only for crossed-out text")
        if "not an underline" in text[found.start(2):found.end(2)]:
            continue
        if BORDER.search(body) and any(INLINE.search(one.strip()) for one in selectors.split(",")):
            report(found.start(2), "a border used as an underline; write 'text-decoration: underline'")

if problems:
    print("\n".join(problems))
    sys.exit(f"\n{len(problems)} underline problem(s). The rules are under Conventions in CLAUDE.md.")
print("Underlines are fine.")
