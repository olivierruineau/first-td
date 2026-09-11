#!/usr/bin/env python3
"""Generate layout guide images: path + tower-spot positions overlaid on a
transparent canvas, at the exact same size/framing as each background.

These are NOT game assets. They're reference images to feed an image
generator (e.g. Nano Banana) alongside the background prompt, so the
generated terrain actually lines up with where the path and tower spots
really are in the level. See doc/assets-graphiques.md.

Usage:
    python3 tools/generate_layout_guides.py

Reads scene layout straight from the .tscn files (Curve2D points, TowerSpot /
LevelNode positions, Camera2D position) so it stays in sync if a level's
layout changes later.
"""
import re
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


def _vec_pairs(raw: str) -> list[tuple[float, float]]:
    nums = [float(n) for n in raw.split(",")]
    return [(nums[i], nums[i + 1]) for i in range(0, len(nums), 2)]


def parse_camera(text: str) -> tuple[float, float]:
    m = re.search(r'\[node name="Camera2D"[^\]]*\]\s*\nposition = Vector2\(([^,]+), ([^)]+)\)', text)
    return (float(m.group(1)), float(m.group(2)))


def parse_background_size(text: str) -> tuple[int, int]:
    """Levels tile a small ground texture over an explicit region_rect — read
    that rect's size instead of a background image's pixel size."""
    m = re.search(r'region_rect = Rect2\([^,]+,\s*[^,]+,\s*([^,]+),\s*([^)]+)\)', text)
    return (int(float(m.group(1))), int(float(m.group(2))))


def parse_level_scene(text: str) -> dict:
    curve_raw = re.search(r'"points":\s*PackedVector2Array\(([^)]*)\)', text).group(1)
    triples = _vec_pairs(curve_raw)
    # Curve2D serializes 3 Vector2 per point: (in, out, position) — keep every 3rd.
    path_points = [triples[i] for i in range(2, len(triples), 3)]

    spots = []
    for m in re.finditer(r'\[node name="Spot\d+" parent="TowerSpots"[^\]]*\]\s*\nposition = Vector2\(([^,]+), ([^)]+)\)', text):
        spots.append((float(m.group(1)), float(m.group(2))))

    return {"path": path_points, "spots": spots, "camera": parse_camera(text)}


def parse_world_map_scene(text: str) -> dict:
    line_raw = re.search(r'\[node name="PathLine"[^\]]*\][^\[]*?points = PackedVector2Array\(([^)]*)\)', text).group(1)
    path_points = _vec_pairs(line_raw)

    nodes = []
    for m in re.finditer(r'\[node name="Level\d+" parent="LevelNodes"[^\]]*\]\s*\nposition = Vector2\(([^,]+), ([^)]+)\)', text):
        nodes.append((float(m.group(1)), float(m.group(2))))

    return {"path": path_points, "spots": nodes, "camera": parse_camera(text)}


def draw_guide(layout: dict, canvas_size: tuple[int, int], title: str, spot_label: str) -> Image.Image:
    w, h = canvas_size
    cam_x, cam_y = layout["camera"]
    origin_x = cam_x - w / 2
    origin_y = cam_y - h / 2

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

    level_scenes = sorted(
        (ROOT / "scenes").glob("Level[0-9]*.tscn"),
        key=lambda p: int(re.search(r'\d+', p.stem).group()),
    )
    for scene_path in level_scenes:
        n = int(re.search(r'\d+', scene_path.stem).group())
        text = scene_path.read_text()
        layout = parse_level_scene(text)
        size = parse_background_size(text)
        img = draw_guide(layout, size, f"Level {n} — layout guide", "Spot")
        out = OUT_DIR / f"level{n}_guide.png"
        img.save(out)
        print(f"  {out.relative_to(ROOT)} ({size[0]}x{size[1]}, {len(layout['path'])} path pts, {len(layout['spots'])} spots)")

    scene_path = ROOT / "scenes/WorldMap.tscn"
    bg_path = ROOT / "assets/sprites/backgrounds/world_map.png"
    layout = parse_world_map_scene(scene_path.read_text())
    size = Image.open(bg_path).size
    img = draw_guide(layout, size, "World map — layout guide", "Lvl")
    out = OUT_DIR / "world_map_guide.png"
    img.save(out)
    print(f"  {out.relative_to(ROOT)} ({size[0]}x{size[1]}, {len(layout['path'])} path pts, {len(layout['spots'])} nodes)")


if __name__ == "__main__":
    main()
