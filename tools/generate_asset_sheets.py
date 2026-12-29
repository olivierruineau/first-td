#!/usr/bin/env python3
"""Generate placeholder "sheets" — one image per asset family, several
variants side by side — plus the neutral tileable ground texture.

A sheet stands in for what you'd get back from an image generator (Nano
Banana or similar) when you ask it for "N variants of X, same style, in one
image": generating a family together like this keeps the variants visually
consistent, which matters more for some families (decor, enemies, UI icons,
towers) than others (a single tileable texture, or a one-off background —
those stay as standalone assets, not sheets).

The sheet itself is never used directly by Godot: run tools/import_sheet.py
afterwards to slice it into the individual per-item PNGs actually referenced
by the game.

Usage:
    python3 tools/generate_asset_sheets.py
    python3 tools/import_sheet.py

Writes:
    assets/sprites_src/sheets/<family>_sheet.svg + .png   (master sheets)
    assets/sprites_src/sheets/manifest.json                (slicing recipe)
    assets/sprites_src/backgrounds/ground_tile.svg + assets/sprites/backgrounds/ground_tile.png
"""
import json
import math
from pathlib import Path
import cairosvg

ROOT = Path(__file__).resolve().parent.parent
SHEETS_SRC = ROOT / "assets/sprites_src/sheets"
BG_SRC = ROOT / "assets/sprites_src/backgrounds"
BG_OUT = ROOT / "assets/sprites/backgrounds"

OUTLINE = "#1A1A22"


def _svg(width, height, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">\n{body}\n</svg>'


def _save_sheet(name, cells_svg, columns, rows, cw, ch):
    width, height = columns * cw, rows * ch
    svg = _svg(width, height, "\n".join(cells_svg))
    SHEETS_SRC.mkdir(parents=True, exist_ok=True)
    svg_path = SHEETS_SRC / f"{name}_sheet.svg"
    png_path = SHEETS_SRC / f"{name}_sheet.png"
    svg_path.write_text(svg)
    cairosvg.svg2png(url=str(svg_path), write_to=str(png_path), output_width=width, output_height=height)
    print(f"  sheets/{name}_sheet: {width}x{height} ({columns}x{rows} cells)")


def _cell_origin(index, columns, cw, ch):
    col = index % columns
    row = index // columns
    return col * cw, row * ch


# --- decor: trees (cell 160x160) -----------------------------------------

def tree_round(ox, oy):
    cx, cy = ox + 80, oy + 160 * 0.62
    return f'''
<rect x="{cx-10}" y="{cy-6}" width="20" height="52" fill="#6B4A2E" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx}" cy="{cy-46}" r="46" fill="#3E8E4A" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx-16}" cy="{cy-58}" r="16" fill="#4FA85B" opacity="0.7"/>
'''


def tree_pine(ox, oy):
    cx, cy = ox + 80, oy + 160 * 0.62
    tiers = []
    for w, y_top in [(70, cy - 96), (58, cy - 70), (44, cy - 46)]:
        y_base = y_top + 40
        tiers.append(f'<polygon points="{cx},{y_top} {cx+w/2},{y_base} {cx-w/2},{y_base}" fill="#2E6B46" stroke="{OUTLINE}" stroke-width="4"/>')
    return f'''
<rect x="{cx-9}" y="{cy-6}" width="18" height="30" fill="#6B4A2E" stroke="{OUTLINE}" stroke-width="4"/>
{''.join(tiers)}
'''


def tree_dead(ox, oy):
    cx, cy = ox + 80, oy + 160 * 0.68
    return f'''
<rect x="{cx-8}" y="{cy-70}" width="16" height="76" fill="#7A6350" stroke="{OUTLINE}" stroke-width="4"/>
<path d="M {cx} {cy-50} L {cx-32} {cy-74} M {cx} {cy-50} L {cx+30} {cy-70} M {cx} {cy-28} L {cx-26} {cy-46} M {cx} {cy-28} L {cx+28} {cy-40}" stroke="#7A6350" stroke-width="6" stroke-linecap="round" fill="none"/>
'''


# --- decor: rocks (cell 160x160) ------------------------------------------

def rock_single(ox, oy):
    cx, cy = ox + 80, oy + 90
    return f'''
<ellipse cx="{cx}" cy="{cy}" rx="52" ry="38" fill="#8C8C94" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx-14}" cy="{cy-12}" rx="20" ry="12" fill="#A6A6AE" opacity="0.7"/>
'''


def rock_pair(ox, oy):
    cx, cy = ox + 80, oy + 92
    return f'''
<ellipse cx="{cx-18}" cy="{cy+6}" rx="42" ry="30" fill="#84848C" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+30}" cy="{cy-6}" rx="26" ry="20" fill="#96969E" stroke="{OUTLINE}" stroke-width="4"/>
'''


def rock_cluster(ox, oy):
    cx, cy = ox + 80, oy + 94
    return f'''
<ellipse cx="{cx-30}" cy="{cy+8}" rx="24" ry="18" fill="#84848C" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+2}" cy="{cy+2}" rx="30" ry="22" fill="#8C8C94" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+34}" cy="{cy+10}" rx="20" ry="16" fill="#96969E" stroke="{OUTLINE}" stroke-width="4"/>
'''


# --- decor: ruins (cell 160x160) -------------------------------------------

def ruin_pillar(ox, oy):
    cx, cy = ox + 80, oy + 80
    pts = f"{cx-20},{cy+60} {cx-20},{cy-30} {cx-8},{cy-58} {cx+6},{cy-34} {cx+20},{cy-46} {cx+20},{cy+60}"
    return f'''
<polygon points="{pts}" fill="#B7A98C" stroke="{OUTLINE}" stroke-width="4"/>
<rect x="{cx-26}" y="{cy+52}" width="52" height="14" fill="#9C8F74" stroke="{OUTLINE}" stroke-width="4"/>
'''


def ruin_wall(ox, oy):
    cx, cy = ox + 80, oy + 86
    pts = f"{cx-58},{cy+26} {cx-58},{cy-14} {cx-30},{cy-34} {cx-8},{cy-10} {cx+14},{cy-30} {cx+40},{cy-8} {cx+58},{cy-20} {cx+58},{cy+26}"
    return f'''
<polygon points="{pts}" fill="#B7A98C" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx-6}" cy="{cy+2}" r="10" fill="#7A6E58"/>
'''


# --- decor: undergrowth (cell 160x160) — forest-floor theme, world 1 -------

def _frond(cx, cy, angle_deg, length, color):
    import math as _m
    a = _m.radians(angle_deg)
    tip_x, tip_y = cx + _m.sin(a) * length, cy - _m.cos(a) * length
    perp = _m.radians(angle_deg + 90)
    bulge = length * 0.16
    mid_x, mid_y = cx + _m.sin(a) * length * 0.55, cy - _m.cos(a) * length * 0.55
    c1x, c1y = mid_x + _m.sin(perp) * bulge, mid_y - _m.cos(perp) * bulge
    c2x, c2y = mid_x - _m.sin(perp) * bulge * 0.4, mid_y + _m.cos(perp) * bulge * 0.4
    return (
        f'<path d="M {cx} {cy} Q {c1x:.1f} {c1y:.1f} {tip_x:.1f} {tip_y:.1f} '
        f'Q {c2x:.1f} {c2y:.1f} {cx} {cy} Z" fill="{color}" stroke="{OUTLINE}" stroke-width="3"/>'
    )


def fern_a(ox, oy):
    cx, cy = ox + 80, oy + 138
    fronds = []
    angles_lengths = [(-55, 68, "#4FA24A"), (-25, 88, "#5CB255"), (0, 96, "#4FA24A"),
                       (25, 88, "#5CB255"), (55, 68, "#4FA24A")]
    for angle, length, color in angles_lengths:
        fronds.append(_frond(cx, cy, angle, length, color))
    return f'''
<ellipse cx="{cx}" cy="{cy+4}" rx="14" ry="8" fill="#3E7A3A" stroke="{OUTLINE}" stroke-width="3"/>
{''.join(fronds)}
'''


def mushroom_a(ox, oy):
    cx, cy = ox + 80, oy + 108

    def cap(x, y, r, cap_color, stem_h):
        base = y - stem_h
        dome_h = r * 1.15
        return f'''
<rect x="{x-r*0.28}" y="{base}" width="{r*0.56}" height="{stem_h+4}" rx="{r*0.2}" fill="#EDE0C4" stroke="{OUTLINE}" stroke-width="3"/>
<path d="M {x-r} {base} Q {x-r} {base-dome_h} {x} {base-dome_h} Q {x+r} {base-dome_h} {x+r} {base} Z" fill="{cap_color}" stroke="{OUTLINE}" stroke-width="3"/>
<circle cx="{x-r*0.35}" cy="{base-dome_h*0.55}" r="{r*0.16}" fill="#F2E9D6" opacity="0.85"/>
<circle cx="{x+r*0.3}" cy="{base-dome_h*0.4}" r="{r*0.12}" fill="#F2E9D6" opacity="0.85"/>
'''

    return f'''
{cap(cx-26, cy+18, 22, "#C97A3D", 30)}
{cap(cx+30, cy+22, 16, "#D98F4E", 22)}
{cap(cx+2, cy+30, 12, "#C97A3D", 16)}
'''


def log_a(ox, oy):
    cx, cy = ox + 80, oy + 80
    length, half_w = 118, 24
    a = math.radians(-28)
    dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
    x1, y1 = cx - dx, cy - dy
    x2, y2 = cx + dx, cy + dy
    return f'''
<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{OUTLINE}" stroke-width="{half_w*2+4}" stroke-linecap="round"/>
<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#8C6B47" stroke-width="{half_w*2}" stroke-linecap="round"/>
<line x1="{x1+(x2-x1)*0.12:.1f}" y1="{y1+(y2-y1)*0.12:.1f}" x2="{x1+(x2-x1)*0.88:.1f}" y2="{y1+(y2-y1)*0.88:.1f}" stroke="#A6835A" stroke-width="6" stroke-linecap="round" opacity="0.8"/>
<ellipse cx="{x1:.1f}" cy="{y1:.1f}" rx="{half_w}" ry="{half_w*0.7}" fill="#B79A73" stroke="{OUTLINE}" stroke-width="3"/>
<ellipse cx="{x2:.1f}" cy="{y2:.1f}" rx="{half_w}" ry="{half_w*0.7}" fill="#B79A73" stroke="{OUTLINE}" stroke-width="3"/>
<ellipse cx="{cx - dx*0.15:.1f}" cy="{cy - dy*0.15 - half_w*0.5:.1f}" rx="20" ry="10" fill="#5CA24F" opacity="0.75"/>
'''


# --- towers (cell 128x128, matches Tower.tscn Body scale=0.3) -------------

def _glow(cx, cy, r, color):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" opacity="0.22"/>'


def _square(cx, cy, half, color):
    x, y = cx - half, cy - half
    s = half * 2
    return f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{half*0.18}" fill="{color}" stroke="{OUTLINE}" stroke-width="4"/>'


def _barrel(cx, cy, r, color):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" stroke="{OUTLINE}" stroke-width="2.8"/>'


def _diamond_ring(cx, cy, r, color):
    pts = f"{cx},{cy-r} {cx+r},{cy} {cx},{cy+r} {cx-r},{cy}"
    return f'<polygon points="{pts}" fill="none" stroke="{color}" stroke-width="3.5" opacity="0.9"/>'


def _circle_ring(cx, cy, r, color):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{color}" stroke-width="3.5" opacity="0.9"/>'


def _tower(ox, oy, half, body_color, level, glow_color=None):
    cx, cy = ox + 64, oy + 64
    parts = []
    if glow_color:
        parts.append(_glow(cx, cy, half * 1.3, glow_color))
    parts.append(_square(cx, cy, half, body_color))
    parts.append(_barrel(cx, cy, half * 0.45, "#FFFFFF"))
    if level >= 1:
        parts.append(_diamond_ring(cx, cy, half * 1.35, "#FFFFFF"))
    if level >= 2:
        parts.append(_circle_ring(cx, cy, half * 1.7, "#FFFFFF"))
    return "\n".join(parts)


def tower_lvl0(ox, oy):
    return _tower(ox, oy, 40, "#1A4DE6", 0)


def tower_lvl1(ox, oy):
    return _tower(ox, oy, 46, "#408CF2", 1)


def tower_lvl2(ox, oy):
    return _tower(ox, oy, 52, "#D9DEF2", 2)


def tower_ice(ox, oy):
    return _tower(ox, oy, 52, "#66CCFF", 2, glow_color="#66CCFF")


def tower_fire(ox, oy):
    return _tower(ox, oy, 52, "#FF6626", 2, glow_color="#FF6626")


def tower_electric(ox, oy):
    return _tower(ox, oy, 52, "#FFE633", 2, glow_color="#FFE633")


# --- UI icons (cell 128x128) ------------------------------------------------

def _icon(ox, oy, color, symbol):
    cx, cy = ox + 64, oy + 64
    parts = [f'<circle cx="{cx}" cy="{cy}" r="52" fill="{color}" stroke="{OUTLINE}" stroke-width="5"/>']
    if symbol == "coin":
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="30" fill="none" stroke="#FFFFFF" stroke-width="4" opacity="0.8"/>')
        parts.append(f'<text x="{cx}" y="{cy+10}" font-size="34" font-family="sans-serif" font-weight="bold" fill="#FFFFFF" text-anchor="middle">$</text>')
    elif symbol == "heart":
        parts.append(f'<path d="M {cx} {cy+28} C {cx-40} {cy}, {cx-34} {cy-34}, {cx-8} {cy-34} C {cx-2} {cy-34}, {cx} {cy-28}, {cx} {cy-24} C {cx} {cy-28}, {cx+2} {cy-34}, {cx+8} {cy-34} C {cx+34} {cy-34}, {cx+40} {cy}, {cx} {cy+28} Z" fill="#FFFFFF"/>')
    elif symbol == "gem":
        pts = f"{cx},{cy-30} {cx+26},{cy-6} {cx+14},{cy+30} {cx-14},{cy+30} {cx-26},{cy-6}"
        parts.append(f'<polygon points="{pts}" fill="#FFFFFF" opacity="0.9"/>')
    return "\n".join(parts)


def icon_gold(ox, oy):
    return _icon(ox, oy, "#E6B800", "coin")


def icon_life(ox, oy):
    return _icon(ox, oy, "#CC1A1A", "heart")


def icon_diamond(ox, oy):
    return _icon(ox, oy, "#33B2CC", "gem")


# --- buttons (cell 200x72, 9-slice — keep this exact size, see doc) -------

def _button(ox, oy, top_color, bottom_color):
    w, h = 200, 72
    x0, y0 = ox + 4, oy + 4
    return f'''
<rect x="{x0}" y="{y0}" width="{w-8}" height="{h-8}" rx="16" fill="{top_color}" stroke="{OUTLINE}" stroke-width="4"/>
<rect x="{x0}" y="{oy+h/2}" width="{w-8}" height="{h/2-6}" rx="12" fill="{bottom_color}" opacity="0.5"/>
'''


def button_normal(ox, oy):
    return _button(ox, oy, "#3A5A8C", "#2A3F5C")


def button_hover(ox, oy):
    return _button(ox, oy, "#4A72AD", "#35548C")


def button_pressed(ox, oy):
    return _button(ox, oy, "#2A4266", "#1C2E47")


# --- map nodes (cell 192x192) ----------------------------------------------

def _map_node(ox, oy, ring_color, symbol):
    cx, cy = ox + 96, oy + 96
    parts = [
        f'<circle cx="{cx}" cy="{cy}" r="70" fill="{ring_color}" stroke="{OUTLINE}" stroke-width="6"/>',
        f'<circle cx="{cx}" cy="{cy}" r="70" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.5"/>',
    ]
    if symbol == "lock":
        parts.append(f'<rect x="{cx-18}" y="{cy-6}" width="36" height="30" rx="6" fill="#FFFFFF"/>')
        parts.append(f'<path d="M {cx-12} {cy-6} v-10 a12 12 0 0 1 24 0 v10" fill="none" stroke="#FFFFFF" stroke-width="6"/>')
    elif symbol == "star":
        pts = f"{cx},{cy-46} {cx+12},{cy-14} {cx+46},{cy-14} {cx+18},{cy+6} {cx+30},{cy+38} {cx},{cy+18} {cx-30},{cy+38} {cx-18},{cy+6} {cx-46},{cy-14} {cx-12},{cy-14}"
        parts.append(f'<polygon points="{pts}" fill="#FFFFFF"/>')
    elif symbol == "check":
        parts.append(f'<path d="M {cx-24} {cy} l16 18 l32 -38" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')
    return "\n".join(parts)


def node_locked(ox, oy):
    return _map_node(ox, oy, "#666666", "lock")


def node_available(ox, oy):
    return _map_node(ox, oy, "#33B24D", "star")


def node_done(ox, oy):
    return _map_node(ox, oy, "#E6B800", "check")


# --- enemies (cell 128x128, matches Enemy.tscn Body scale=0.125) ----------
# 6 clones of the same silhouette so the family reads as one set — real per-
# variant art (fast/tank/flying/...) comes later; only the tint changes here.

def _enemy(ox, oy, color):
    cx, cy = ox + 64, oy + 64 + 4
    return f'''
<ellipse cx="{cx}" cy="{cy}" rx="34" ry="30" fill="{color}" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx-12}" cy="{cy-10}" r="6" fill="#FFFFFF" stroke="{OUTLINE}" stroke-width="2"/>
<circle cx="{cx+12}" cy="{cy-10}" r="6" fill="#FFFFFF" stroke="{OUTLINE}" stroke-width="2"/>
<circle cx="{cx-12}" cy="{cy-10}" r="2.5" fill="{OUTLINE}"/>
<circle cx="{cx+12}" cy="{cy-10}" r="2.5" fill="{OUTLINE}"/>
'''


def enemy_a(ox, oy):
    return _enemy(ox, oy, "#CC1A1A")


def enemy_b(ox, oy):
    return _enemy(ox, oy, "#B8331F")


def enemy_c(ox, oy):
    return _enemy(ox, oy, "#D94F2B")


def enemy_d(ox, oy):
    return _enemy(ox, oy, "#A8264D")


def enemy_e(ox, oy):
    return _enemy(ox, oy, "#8C1F33")


def enemy_f(ox, oy):
    return _enemy(ox, oy, "#E0653D")


FAMILIES = {
    "trees": {
        "builders": [tree_round, tree_pine, tree_dead],
        "names": ["tree_a", "tree_b", "tree_c"],
        "columns": 3, "cell_size": (160, 160), "out_dir": "assets/sprites/decor",
    },
    "rocks": {
        "builders": [rock_single, rock_pair, rock_cluster],
        "names": ["rock_a", "rock_b", "rock_c"],
        "columns": 3, "cell_size": (160, 160), "out_dir": "assets/sprites/decor",
    },
    "ruins": {
        "builders": [ruin_pillar, ruin_wall],
        "names": ["ruin_a", "ruin_b"],
        "columns": 2, "cell_size": (160, 160), "out_dir": "assets/sprites/decor",
    },
    "undergrowth": {
        "builders": [fern_a, mushroom_a, log_a],
        "names": ["fern_a", "mushroom_a", "log_a"],
        "columns": 3, "cell_size": (160, 160), "out_dir": "assets/sprites/decor",
    },
    "towers": {
        "builders": [tower_lvl0, tower_lvl1, tower_lvl2, tower_ice, tower_fire, tower_electric],
        "names": ["tower_lvl0", "tower_lvl1", "tower_lvl2", "tower_ice", "tower_fire", "tower_electric"],
        "columns": 3, "cell_size": (128, 128), "out_dir": "assets/sprites/towers",
    },
    "icons": {
        "builders": [icon_gold, icon_life, icon_diamond],
        "names": ["icon_gold", "icon_life", "icon_diamond"],
        "columns": 3, "cell_size": (128, 128), "out_dir": "assets/sprites/ui",
    },
    "buttons": {
        "builders": [button_normal, button_hover, button_pressed],
        "names": ["button_normal", "button_hover", "button_pressed"],
        "columns": 3, "cell_size": (200, 72), "out_dir": "assets/sprites/ui",
    },
    "map_nodes": {
        "builders": [node_locked, node_available, node_done],
        "names": ["locked", "available", "done"],
        "columns": 3, "cell_size": (192, 192), "out_dir": "assets/sprites/map_nodes",
    },
    "enemies": {
        "builders": [enemy_a, enemy_b, enemy_c, enemy_d, enemy_e, enemy_f],
        "names": ["enemy_a", "enemy_b", "enemy_c", "enemy_d", "enemy_e", "enemy_f"],
        "columns": 3, "cell_size": (128, 128), "out_dir": "assets/sprites/enemies",
    },
}


def build_sheets() -> dict:
    manifest = {}
    for family, cfg in FAMILIES.items():
        columns = cfg["columns"]
        cw, ch = cfg["cell_size"]
        rows = math.ceil(len(cfg["builders"]) / columns)
        cells_svg = []
        for i, builder in enumerate(cfg["builders"]):
            ox, oy = _cell_origin(i, columns, cw, ch)
            cells_svg.append(builder(ox, oy))
        _save_sheet(family, cells_svg, columns, rows, cw, ch)
        manifest[f"{family}_sheet"] = {
            "sheet": f"assets/sprites_src/sheets/{family}_sheet.png",
            "cell_size": [cw, ch],
            "columns": columns,
            "cells": cfg["names"],
            "out_dir": cfg["out_dir"],
        }
    return manifest


def build_ground_tile():
    size = 256
    svg = _svg(size, size, f'''
<rect x="0" y="0" width="{size}" height="{size}" fill="#4A8C4F"/>
<ellipse cx="60" cy="70" rx="30" ry="16" fill="#549457" opacity="0.6"/>
<ellipse cx="180" cy="40" rx="24" ry="14" fill="#417C46" opacity="0.6"/>
<ellipse cx="210" cy="180" rx="34" ry="18" fill="#549457" opacity="0.6"/>
<ellipse cx="70" cy="200" rx="22" ry="12" fill="#417C46" opacity="0.6"/>
<ellipse cx="140" cy="130" rx="18" ry="10" fill="#3D7642" opacity="0.5"/>
''')
    BG_SRC.mkdir(parents=True, exist_ok=True)
    BG_OUT.mkdir(parents=True, exist_ok=True)
    svg_path = BG_SRC / "ground_tile.svg"
    png_path = BG_OUT / "ground_tile.png"
    svg_path.write_text(svg)
    cairosvg.svg2png(url=str(svg_path), write_to=str(png_path), output_width=size, output_height=size)
    print(f"  backgrounds/ground_tile: {size}x{size} (tileable)")


def build_ground_tile_forest():
    """Sous-bois floor for world 1 — warm sunlit forest floor, not a dark
    canopy: olive-green base, dappled light patches, leaf-litter specks."""
    size = 256
    svg = _svg(size, size, f'''
<rect x="0" y="0" width="{size}" height="{size}" fill="#8FA45C"/>
<ellipse cx="50" cy="60" rx="34" ry="18" fill="#A8BE74" opacity="0.55"/>
<ellipse cx="190" cy="35" rx="26" ry="15" fill="#7C9450" opacity="0.5"/>
<ellipse cx="215" cy="175" rx="36" ry="20" fill="#A8BE74" opacity="0.5"/>
<ellipse cx="65" cy="205" rx="24" ry="13" fill="#7C9450" opacity="0.5"/>
<ellipse cx="150" cy="120" rx="20" ry="11" fill="#A8BE74" opacity="0.45"/>
<ellipse cx="20" cy="150" rx="16" ry="9" fill="#6E8646" opacity="0.4"/>
<ellipse cx="120" cy="220" rx="8" ry="4" fill="#8C6B47" opacity="0.6"/>
<ellipse cx="230" cy="90" rx="7" ry="4" fill="#8C6B47" opacity="0.6"/>
<ellipse cx="95" cy="30" rx="6" ry="3" fill="#8C6B47" opacity="0.55"/>
<ellipse cx="170" cy="200" rx="9" ry="4" fill="#6E5636" opacity="0.5"/>
''')
    BG_SRC.mkdir(parents=True, exist_ok=True)
    BG_OUT.mkdir(parents=True, exist_ok=True)
    svg_path = BG_SRC / "ground_tile_forest.svg"
    png_path = BG_OUT / "ground_tile_forest.png"
    svg_path.write_text(svg)
    cairosvg.svg2png(url=str(svg_path), write_to=str(png_path), output_width=size, output_height=size)
    print(f"  backgrounds/ground_tile_forest: {size}x{size} (tileable)")


def main():
    print("Asset sheets")
    manifest = build_sheets()
    SHEETS_SRC.mkdir(parents=True, exist_ok=True)
    (SHEETS_SRC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print("Ground tile")
    build_ground_tile()
    build_ground_tile_forest()
    print("Manifest written to assets/sprites_src/sheets/manifest.json")
    print("Run tools/import_sheet.py next to slice the sheets into their game folders.")


if __name__ == "__main__":
    main()
