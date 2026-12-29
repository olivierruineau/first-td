#!/usr/bin/env python3
"""Builds public/planche/index.html: the new sprites in a game scene, next to the current ones.

A temporary page to approve the artwork before the game uses it.
"""
import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NEW = ROOT / "assets" / "sprites_v2"
OLD = ROOT / "assets" / "sprites"
level = json.loads((ROOT / "src/data/levels.json").read_text())["levels"][2]


def data_uri(path):
    kind = "image/svg+xml" if path.suffix == ".svg" else "image/png"
    return f"data:{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"


def frame():
    """Same framing as src/view/layout.js."""
    points = level["path"] + level["spots"]
    left = min(x for x, _ in points) - 50
    right = max(x for x, _ in points) + 50
    top = min(y for _, y in points) - 100
    bottom = max(y for _, y in points) + 50
    width = max(right - left, (bottom - top) * 16 / 9)
    height = width * 9 / 16
    return (left + right - width) / 2, (top + bottom - height) / 2, width, height


X, Y, W, H = frame()
SIZE = min(max(W / 800, 1), 1.35)


def along(distance):
    """Point of the path, `distance` pixels from its start."""
    for (ax, ay), (bx, by) in zip(level["path"], level["path"][1:]):
        length = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
        if distance <= length:
            return ax + (bx - ax) * distance / length, ay + (by - ay) * distance / length
        distance -= length
    return tuple(level["path"][-1])


def place(path, x, y, side, angle=0):
    turn = f' transform="rotate({angle} {x} {y})"' if angle else ""
    return f'<image href="{data_uri(path)}" x="{x - side / 2:.1f}" y="{y - side / 2:.1f}" width="{side:.1f}" height="{side:.1f}"{turn}/>'




def scenery():
    """Placement computed by the game's own code: src/view/forest.js (new), decor.js (current)."""
    script = """
import levels from './src/data/levels.json' with { type: 'json' };
import { scatterDecor } from './src/view/decor.js';
import { growForest } from './src/view/forest.js';
import { frameLevel } from './src/view/layout.js';
const level = levels.levels[2];
const view = frameLevel(level);
console.log(JSON.stringify({ forest: growForest(level, view), current: scatterDecor(level, view) }));
"""
    result = subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


SCENERY = scenery()


def sprite_library():
    """Each scenery sprite once; the forest reuses them by reference."""
    images = "".join(
        f'<image id="{f.stem}" href="{data_uri(f)}" x="-80" y="-80" width="160" height="160"/>'
        for f in sorted((NEW / "decor").glob("*.svg"))
    )
    return f'<svg width="0" height="0" style="position:absolute"><defs>{images}</defs></svg>'


def decor(new):
    if not new:
        parts = []
        for piece in SCENERY["current"]:
            sprite = place(OLD / "decor" / f"{piece['name']}.png", piece["x"], piece["y"], 160 * piece["scale"])
            parts.append(sprite)
        return "".join(parts)
    floor = "".join(
        f'<ellipse cx="{g["x"]:.1f}" cy="{g["y"]:.1f}" rx="{g["radius"] + 22:.1f}" ry="{g["radius"] * 0.75 + 20:.1f}" fill="#3f6b32" opacity="0.38"/>'
        for g in SCENERY["forest"]["groves"]
    )
    pieces = "".join(
        f'<use href="#{p["name"]}" transform="translate({p["x"]:.1f} {p["y"]:.1f}) scale({-p["scale"] if p["flip"] else p["scale"]:.3f} {p["scale"]:.3f})"/>'
        for p in SCENERY["forest"]["pieces"]
    )
    return floor + pieces


TOWERS = ["tower_lvl0", "tower_lvl1", "tower_lvl2", "tower_ice", "tower_fire", "tower_electric"]
# (new enemy, old enemy, distance along the path, scale of the new one, scale of the old one)
ENEMIES = [
    ("enemy_a", "enemy_a.png", 70, 0.36, 0.45), ("enemy_b", "enemy_b.png", 130, 0.36, 0.45),
    ("enemy_c", "enemy_c.png", 190, 0.36, 0.45), ("enemy_fast", "enemy_d.png", 290, 0.32, 0.37),
    ("enemy_armored", "enemy_armored.svg", 400, 0.42, 0.52), ("enemy_swarm", "enemy_swarm.svg", 500, 0.27, 0.34),
    ("enemy_swarm", "enemy_swarm.svg", 530, 0.27, 0.34), ("enemy_swarm", "enemy_swarm.svg", 560, 0.27, 0.34),
    ("enemy_boss", "enemy_e.png", 750, 0.56, 0.76), ("enemy_final", "enemy_f.png", 1000, 0.8, 1.03),
]
SHOTS = [("shot_bolt", 0, 0), ("shot_ball", 1, 100), ("shot_ice", 3, 120), ("shot_fire", 4, 200), ("shot_electric", 5, 160)]


# The game currently recolours these by multiplying, so "before" must too.
TINTS = {"enemy_fast": "yellow", "enemy_boss": "purple", "enemy_final": "purple"}
MULTIPLY = {"yellow": (1, 0.85, 0.2), "purple": (0.69, 0.3, 0.88)}


def tint_filters():
    return "".join(
        f'<filter id="{name}" color-interpolation-filters="sRGB"><feColorMatrix values="{r} 0 0 0 0 0 {g} 0 0 0 0 0 {b} 0 0 0 0 0 1 0"/></filter>'
        for name, (r, g, b) in MULTIPLY.items()
    )


def scene(new):
    body = [f'<rect x="{X}" y="{Y}" width="{W}" height="{H}" fill="url(#ground-{int(new)})"/>']
    body.append(decor(new))
    points = " ".join(f"{x},{y}" for x, y in level["path"])
    for width, color in ((38 * SIZE, "#5d432f"), (30 * SIZE, "#c9a26b")):
        body.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>')
    for i, (x, y) in enumerate(level["spots"]):
        body.append(f'<circle cx="{x}" cy="{y}" r="{24 * SIZE}" fill="#f3ead2" stroke="#4a3b2a" stroke-width="4"/>')
        name = TOWERS[i % len(TOWERS)]
        source = NEW / "towers" / f"{name}.svg" if new else OLD / "towers" / f"{name}.png"
        side = 128 * (0.44 if new else 0.38) * SIZE
        body.append(place(source, x, y, side))
    for name, old, distance, new_scale, old_scale in ENEMIES:
        x, y = along(distance)
        if new:
            body.append(place(NEW / "enemies" / f"{name}.svg", x, y - 6, 128 * new_scale * SIZE))
        else:
            sprite = place(OLD / "enemies" / old, x, y, 128 * old_scale * SIZE)
            tint = TINTS.get(name)
            body.append(f'<g filter="url(#{tint})">{sprite}</g>' if tint else sprite)
    for name, spot, distance in SHOTS:
        sx, sy = level["spots"][spot]
        tx, ty = along(distance) if distance else along(70)
        x, y = sx + (tx - sx) * 0.55, sy - 20 + (ty - sy + 20) * 0.55
        angle = round(__import__("math").degrees(__import__("math").atan2(ty - sy, tx - sx)))
        if new:
            body.append(place(NEW / "shots" / f"{name}.svg", x, y, 34, angle))
        else:
            body.append(f'<circle cx="{x}" cy="{y}" r="6" fill="#fff1a8" stroke="#1a1f2e" stroke-width="2"/>')
    ground = data_uri(OLD / "backgrounds/ground_tile_forest.png")
    pattern = f'<defs><pattern id="ground-{int(new)}" width="256" height="256" patternUnits="userSpaceOnUse"><image href="{ground}" width="256" height="256"/></pattern>{"" if new else tint_filters()}</defs>'
    css = "new" if new else "old"
    return f'<svg class="{css}" viewBox="{X} {Y} {W} {H}">{pattern}{"".join(body)}</svg>'


LABELS = {"towers": "Tours", "enemies": "Monstres", "shots": "Projectiles", "decor": "Décors"}


def gallery():
    parts = []
    for family, title in LABELS.items():
        cells = "".join(f'<img src="{data_uri(f)}" alt="{f.stem}">' for f in sorted((NEW / family).glob("*.svg")))
        parts.append(f"<h2>{title}</h2><div class='grid'>{cells}</div>")
    return "".join(parts)


# Which shot each tower fires.
FIRES = [
    ("tower_lvl0", "shot_bolt", "Arbalète"), ("tower_lvl1", "shot_ball", "Canon"), ("tower_lvl2", "shot_ball", "Double canon"),
    ("tower_ice", "shot_ice", "Glace"), ("tower_fire", "shot_fire", "Feu"), ("tower_electric", "shot_electric", "Éclair"),
]


def firing_range():
    lanes = "".join(
        f'<figure><img class="shot" src="{data_uri(NEW / "shots" / f"{shot}.svg")}" alt="">'
        f'<img src="{data_uri(NEW / "towers" / f"{tower}.svg")}" alt=""><figcaption>{label}</figcaption></figure>'
        for tower, shot, label in FIRES
    )
    return f"<h2>Tirs</h2><div class='range'>{lanes}</div>"


PAGE = f"""<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>First TD — planche d'essai</title>
<link rel="icon" href="data:,">
<style>
  body {{ margin: 0; background: #1a1f2e; color: #fff; font-family: system-ui, sans-serif; text-align: center; }}
  svg {{ display: block; width: min(100%, 160vh); margin: 0 auto; }}
  .old, #before:checked ~ .new {{ display: none; }}
  #before:checked ~ .old {{ display: block; }}
  label {{ display: inline-block; margin: 10px; padding: 12px 20px; border-radius: 10px; background: #3d63a8; font-weight: 700; }}
  #before {{ position: absolute; opacity: 0; }}
  .grid {{ display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 0 8px; padding: 8px; background: #8fa45c; border-radius: 12px; }}
  img {{ width: 104px; height: 104px; }}
  .range {{ display: flex; flex-wrap: wrap; justify-content: center; margin: 0 8px; background: #8fa45c; border-radius: 12px; }}
  figure {{ position: relative; width: 104px; margin: 4px; padding-top: 120px; color: #1d1b26; font-weight: 700; }}
  .shot {{ position: absolute; left: 28px; top: 120px; width: 48px; height: 48px; animation: fly 1.1s linear infinite; }}
  @keyframes fly {{ from {{ transform: translateY(10px) rotate(-90deg); }} to {{ transform: translateY(-120px) rotate(-90deg); }} }}
</style>
<input type="checkbox" id="before">
<label for="before">Voir avant / après</label>
{sprite_library()}
{scene(True)}
{scene(False)}
{firing_range()}
{gallery()}
</html>
"""

out = ROOT / "public" / "planche"
out.mkdir(parents=True, exist_ok=True)
(out / "index.html").write_text(PAGE)
print(f"{out.relative_to(ROOT)}/index.html: {len(PAGE) // 1024} Ko")
