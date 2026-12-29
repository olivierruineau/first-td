#!/usr/bin/env python3
"""Generate a layout guide image for the world map: path + level-node
positions overlaid on a transparent canvas, at the exact same size/framing
as world_map.png.

This is NOT a game asset. It's a reference/overlay image kept alongside the
background spec while hand-drawing world_map.png in SVG, so the result
actually lines up with where the path and level nodes really are. See
doc/assets-graphiques.md.

Only the world map needs this: it's still a single bespoke painted
background. The 5-6 levels dropped their painted backgrounds in favor of a
neutral tileable ground texture + decor placed by src/view/decor.js
(which already avoids the path/spots in code, no visual reference needed) —
so a per-level guide would have nothing left to compose against. If a
specific level ever goes back to a bespoke painted background instead of
neutral+decor, this script is a reasonable starting point to bring that
back for just that level.

Usage:
    python3 tools/generate_layout_guides.py

Reads the level node positions from src/data/levels.json so it stays in sync
automatically.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "doc" / "layout_guides"

PATH_COLOR = (140, 105, 70, 190)
PATH_CENTER_COLOR = (255, 255, 255, 220)
SPAWN_COLOR = (90, 230, 115, 255)
GOAL_COLOR = (240, 80, 65, 255)
SPOT_COLOR = (90, 200, 230, 220)
TEXT_COLOR = (20, 20, 30, 255)

PATH_WIDTH = 28
SPOT_RADIUS = 30


def _font(size=18):
    try:
        return ImageFont.truetype("DejaVuSans-Bold.ttf", size)
    except OSError:
        return ImageFont.load_default()


def draw_guide(layout: dict, canvas_size: tuple[int, int], title: str, spot_label: str) -> Image.Image:
    w, h = canvas_size
    # Same origin as the map screen (src/ui/menus.js).
    origin_x, origin_y = -50, -50

    def to_px(pt):
        return (pt[0] - origin_x, pt[1] - origin_y)

    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    path_px = [to_px(p) for p in layout["path"]]
    if len(path_px) >= 2:
        draw.line(path_px, fill=PATH_COLOR, width=PATH_WIDTH, joint="curve")
        draw.line(path_px, fill=PATH_CENTER_COLOR, width=2)
        for cap in (path_px[0], path_px[-1]):
            r = PATH_WIDTH / 2
            draw.ellipse([cap[0] - r, cap[1] - r, cap[0] + r, cap[1] + r], fill=PATH_COLOR)
        r = 16
        sx, sy = path_px[0]
        draw.ellipse([sx - r, sy - r, sx + r, sy + r], outline=SPAWN_COLOR, width=4)
        gx, gy = path_px[-1]
        draw.ellipse([gx - r, gy - r, gx + r, gy + r], outline=GOAL_COLOR, width=4)

    font = _font(16)
    for i, spot in enumerate(layout["spots"], start=1):
        sx, sy = to_px(spot)
        draw.ellipse(
            [sx - SPOT_RADIUS, sy - SPOT_RADIUS, sx + SPOT_RADIUS, sy + SPOT_RADIUS],
            outline=SPOT_COLOR, width=4,
        )
        label = f"{spot_label}{i}"
        bbox = draw.textbbox((0, 0), label, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((sx - tw / 2, sy - th / 2), label, fill=TEXT_COLOR, font=font)

    legend_font = _font(20)
    draw.text((16, 12), title, fill=(255, 255, 255, 230), font=legend_font, stroke_width=2, stroke_fill=(0, 0, 0, 200))
    return img


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    levels_path = ROOT / "src/data/levels.json"
    bg_path = ROOT / "assets/sprites/backgrounds/world_map.png"
    nodes = [tuple(n) for n in json.loads(levels_path.read_text())["mapNodes"]]
    layout = {"path": nodes, "spots": nodes}
    size = Image.open(bg_path).size
    img = draw_guide(layout, size, "World map — layout guide", "Lvl")
    out = OUT_DIR / "world_map_guide.png"
    img.save(out)
    print(f"  {out.relative_to(ROOT)} ({size[0]}x{size[1]}, {len(layout['path'])} path pts, {len(layout['spots'])} nodes)")


if __name__ == "__main__":
    main()
