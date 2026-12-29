#!/usr/bin/env python3
"""Slice sprite "sheets" (several variants of a prop family in one image)
into the individual per-prop PNGs Godot actually uses.

This is the generic counterpart to tools/generate_asset_sheets.py: it only
needs assets/sprites_src/sheets/manifest.json plus the sheet image each
entry points to, so it also works on any sheet that keeps the same grid
layout (same columns/cell_size/cell count) described in the manifest for
that entry. Update the manifest instead of this script if you change a
sheet's layout.

Usage:
    python3 tools/import_sheet.py                # slice every sheet in the manifest
    python3 tools/import_sheet.py --only trees_sheet
"""
import argparse
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "assets/sprites_src/sheets/manifest.json"


def slice_sheet(name: str, entry: dict) -> None:
    sheet_path = ROOT / entry["sheet"]
    if not sheet_path.is_file():
        print(f"  SKIP {name}: sheet not found at {entry['sheet']}")
        return

    cw, ch = entry["cell_size"]
    columns = entry["columns"]
    names = entry["cells"]
    out_dir = ROOT / entry["out_dir"]
    out_dir.mkdir(parents=True, exist_ok=True)

    sheet = Image.open(sheet_path)
    for i, cell_name in enumerate(names):
        col, row = i % columns, i // columns
        box = (col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)
        cell = sheet.crop(box)
        out_path = out_dir / f"{cell_name}.png"
        cell.save(out_path)
        print(f"  {name}[{i}] -> {out_path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", type=str, default=None, help="Slice a single manifest entry by name (e.g. trees_sheet)")
    args = parser.parse_args()

    if not MANIFEST_PATH.is_file():
        raise SystemExit(f"No manifest at {MANIFEST_PATH}. Run tools/generate_asset_sheets.py first (or write one by hand).")

    manifest = json.loads(MANIFEST_PATH.read_text())
    entries = {args.only: manifest[args.only]} if args.only else manifest

    for name, entry in entries.items():
        slice_sheet(name, entry)


if __name__ == "__main__":
    main()
