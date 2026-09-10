#!/usr/bin/env python3
"""Generate placeholder decor "sheets" (one image per prop family, several
variants side by side) plus the neutral tileable ground texture.

A sheet stands in for what you'd get back from an image generator (Nano
Banana or similar) when you ask it for "N variants of X, same style, in one
image" — generating a family together like this keeps the variants visually
consistent. The sheet itself is never used directly by Godot: run
tools/import_sheet.py afterwards to slice it into the individual per-prop
PNGs actually referenced by the game (assets/sprites/decor/).

Usage:
    python3 tools/generate_decor_sheets.py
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
DECOR_OUT = ROOT / "assets/sprites/decor"

OUTLINE = "#1A1A22"
CELL = 160


def _svg(width, height, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">\n{body}\n</svg>'


def _save_sheet(name, cells_svg, columns, rows):
    width, height = columns * CELL, rows * CELL
    svg = _svg(width, height, "\n".join(cells_svg))
    SHEETS_SRC.mkdir(parents=True, exist_ok=True)
    svg_path = SHEETS_SRC / f"{name}_sheet.svg"
    png_path = SHEETS_SRC / f"{name}_sheet.png"
    svg_path.write_text(svg)
    cairosvg.svg2png(url=str(svg_path), write_to=str(png_path), output_width=width, output_height=height)
    print(f"  sheets/{name}_sheet: {width}x{height} ({columns}x{rows} cells)")


def _cell_origin(index, columns):
    col = index % columns
    row = index // columns
    return col * CELL, row * CELL


# --- trees ---------------------------------------------------------------

def tree_round(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL * 0.62
    return f'''
<rect x="{cx-10}" y="{cy-6}" width="20" height="52" fill="#6B4A2E" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx}" cy="{cy-46}" r="46" fill="#3E8E4A" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx-16}" cy="{cy-58}" r="16" fill="#4FA85B" opacity="0.7"/>
'''


def tree_pine(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL * 0.62
    tiers = []
    for i, (w, y_top) in enumerate([(70, cy - 96), (58, cy - 70), (44, cy - 46)]):
        y_base = y_top + 40
        tiers.append(f'<polygon points="{cx},{y_top} {cx+w/2},{y_base} {cx-w/2},{y_base}" fill="#2E6B46" stroke="{OUTLINE}" stroke-width="4"/>')
    return f'''
<rect x="{cx-9}" y="{cy-6}" width="18" height="30" fill="#6B4A2E" stroke="{OUTLINE}" stroke-width="4"/>
{''.join(tiers)}
'''


def tree_dead(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL * 0.68
    return f'''
<rect x="{cx-8}" y="{cy-70}" width="16" height="76" fill="#7A6350" stroke="{OUTLINE}" stroke-width="4"/>
<path d="M {cx} {cy-50} L {cx-32} {cy-74} M {cx} {cy-50} L {cx+30} {cy-70} M {cx} {cy-28} L {cx-26} {cy-46} M {cx} {cy-28} L {cx+28} {cy-40}" stroke="#7A6350" stroke-width="6" stroke-linecap="round" fill="none"/>
'''


# --- rocks -----------------------------------------------------------------

def rock_single(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL / 2 + 10
    return f'''
<ellipse cx="{cx}" cy="{cy}" rx="52" ry="38" fill="#8C8C94" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx-14}" cy="{cy-12}" rx="20" ry="12" fill="#A6A6AE" opacity="0.7"/>
'''


def rock_pair(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL / 2 + 12
    return f'''
<ellipse cx="{cx-18}" cy="{cy+6}" rx="42" ry="30" fill="#84848C" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+30}" cy="{cy-6}" rx="26" ry="20" fill="#96969E" stroke="{OUTLINE}" stroke-width="4"/>
'''


def rock_cluster(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL / 2 + 14
    return f'''
<ellipse cx="{cx-30}" cy="{cy+8}" rx="24" ry="18" fill="#84848C" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+2}" cy="{cy+2}" rx="30" ry="22" fill="#8C8C94" stroke="{OUTLINE}" stroke-width="4"/>
<ellipse cx="{cx+34}" cy="{cy+10}" rx="20" ry="16" fill="#96969E" stroke="{OUTLINE}" stroke-width="4"/>
'''


# --- ruins -------------------------------------------------------------

def ruin_pillar(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL / 2
    pts = f"{cx-20},{cy+60} {cx-20},{cy-30} {cx-8},{cy-58} {cx+6},{cy-34} {cx+20},{cy-46} {cx+20},{cy+60}"
    return f'''
<polygon points="{pts}" fill="#B7A98C" stroke="{OUTLINE}" stroke-width="4"/>
<rect x="{cx-26}" y="{cy+52}" width="52" height="14" fill="#9C8F74" stroke="{OUTLINE}" stroke-width="4"/>
'''


def ruin_wall(ox, oy):
    cx, cy = ox + CELL / 2, oy + CELL / 2 + 6
    pts = f"{cx-58},{cy+26} {cx-58},{cy-14} {cx-30},{cy-34} {cx-8},{cy-10} {cx+14,}{cy-30} {cx+40},{cy-8} {cx+58},{cy-20} {cx+58},{cy+26}"
    pts = f"{cx-58},{cy+26} {cx-58},{cy-14} {cx-30},{cy-34} {cx-8},{cy-10} {cx+14},{cy-30} {cx+40},{cy-8} {cx+58},{cy-20} {cx+58},{cy+26}"
    return f'''
<polygon points="{pts}" fill="#B7A98C" stroke="{OUTLINE}" stroke-width="4"/>
<circle cx="{cx-6}" cy="{cy+2}" r="10" fill="#7A6E58"/>
'''


FAMILIES = {
    "trees": {
        "builders": [tree_round, tree_pine, tree_dead],
        "names": ["tree_a", "tree_b", "tree_c"],
        "columns": 3,
    },
    "rocks": {
        "builders": [rock_single, rock_pair, rock_cluster],
        "names": ["rock_a", "rock_b", "rock_c"],
        "columns": 3,
    },
    "ruins": {
        "builders": [ruin_pillar, ruin_wall],
        "names": ["ruin_a", "ruin_b"],
        "columns": 2,
    },
}


def build_sheets() -> dict:
    manifest = {}
    for family, cfg in FAMILIES.items():
        columns = cfg["columns"]
        rows = math.ceil(len(cfg["builders"]) / columns)
        cells_svg = []
        for i, builder in enumerate(cfg["builders"]):
            ox, oy = _cell_origin(i, columns)
            cells_svg.append(builder(ox, oy))
        _save_sheet(family, cells_svg, columns, rows)
        manifest[f"{family}_sheet"] = {
            "sheet": f"assets/sprites_src/sheets/{family}_sheet.png",
            "cell_size": [CELL, CELL],
            "columns": columns,
            "cells": cfg["names"],
            "out_dir": "assets/sprites/decor",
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


def main():
    print("Decor sheets")
    manifest = build_sheets()
    SHEETS_SRC.mkdir(parents=True, exist_ok=True)
    (SHEETS_SRC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print("Ground tile")
    build_ground_tile()
    print("Manifest written to assets/sprites_src/sheets/manifest.json")
    print("Run tools/import_sheet.py next to slice the sheets into assets/sprites/decor/.")


if __name__ == "__main__":
    main()
