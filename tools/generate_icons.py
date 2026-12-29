#!/usr/bin/env python3
"""Draws the app icon from the game's own sprites, in public/icons/.

Usage: python3 tools/generate_icons.py                 writes the icons
       python3 tools/generate_icons.py --preview DIR   draws every candidate side by side in DIR
"""
import io
import sys
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate_sprites as art  # noqa: E402

ICONS = Path(__file__).resolve().parent.parent / "public" / "icons"
CHOICE = "duel"


def sprite(body, x, y, size, turn=0):
    """A 128 drawing placed with its top left corner at (x, y)."""
    if turn:
        body = f'<g transform="rotate({turn} 64 64)">{body}</g>'
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 128 128" overflow="visible">{body}</svg>'


def tower(build, x, y, size, turn):
    base, top = build()
    return sprite(base, x, y, size) + sprite(top, x, y, size, turn)


def rays(color, light):
    """A burst behind the hero, so the icon stands out on a phone screen."""
    beams = "".join(
        f'<path d="M256 256 L216 -140 L296 -140 Z" fill="{light}" transform="rotate({a} 256 256)"/>' for a in range(0, 360, 36)
    )
    return f'<rect x="-64" y="-64" width="640" height="640" fill="{color}"/>{beams}'


def road(d):
    return art.path(d, stroke="#5d432f", width=130) + art.path(d, stroke="#c9a26b", width=104)


def monster():
    """One big grumpy face."""
    return rays("#4a9a4e", "#63b35a") + sprite(art.enemy_a(), 36, 24, 440)


def duel():
    """A tower shooting at a monster."""
    return (
        rays("#4a9a4e", "#5cab55") + road("M-80 250 C140 250 150 120 330 150 S520 300 600 280")
        + sprite(art.enemy_a(), 222, 30, 260) + tower(art.tower_lvl2, 18, 226, 280, 48)
        + sprite(art.shot_ball(), 232, 186, 104, -45)
    )


def defence():
    """A tower surrounded."""
    return (
        rays("#3f7fb5", "#5596c9") + sprite(art.enemy_a(), 22, 34, 200) + sprite(art.enemy_swarm(), 292, 34, 196)
        + tower(art.tower_lvl2, 106, 176, 300, 0)
    )


CANDIDATES = {"monster": monster, "duel": duel, "defence": defence}


def render(name, size, inset=1.0):
    """`inset` shrinks the drawing inside its background, for phones that cut icons to a shape."""
    body = CANDIDATES[name]()
    margin = 256 * (1 / inset - 1)
    box = f"{-margin} {-margin} {512 + 2 * margin} {512 + 2 * margin}"
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="{box}">{body}</svg>'
    data = cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size)
    return Image.open(io.BytesIO(data)).convert("RGB")


def shaped(image, radius):
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *image.size), radius=radius, fill=255)
    out = Image.new("RGBA", image.size, (0, 0, 0, 0))
    out.paste(image, mask=mask)
    return out


def preview(folder):
    """Each candidate as a phone would show it: rounded square, circle and small."""
    folder.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGBA", (3 * 340, 520), (34, 38, 54, 255))
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(CANDIDATES):
        x = i * 340 + 20
        sheet.alpha_composite(shaped(render(name, 300), 66), (x, 20))
        sheet.alpha_composite(shaped(render(name, 120, 0.82), 60), (x + 20, 345))
        sheet.alpha_composite(shaped(render(name, 64), 14), (x + 185, 373))
        draw.text((x + 140, 490), str(i + 1), fill="white", font_size=26)
    sheet.save(folder / "icones.png")


def main():
    if "--preview" in sys.argv:
        return preview(Path(sys.argv[sys.argv.index("--preview") + 1]))
    render(CHOICE, 192).save(ICONS / "icon-192.png")
    render(CHOICE, 512).save(ICONS / "icon-512.png")
    render(CHOICE, 512, 0.82).save(ICONS / "icon-maskable-512.png")
    render(CHOICE, 180).save(ICONS / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
