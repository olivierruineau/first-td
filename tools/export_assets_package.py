#!/usr/bin/env python3
"""Package the graphic assets (PNG + SVG sources) and their prompt doc into a
zip you can hand off / work on outside the project.

Usage:
    python3 tools/export_assets_package.py
    python3 tools/export_assets_package.py --out dist/my-assets.zip
    python3 tools/export_assets_package.py --timestamped

Bundles, relative to the project root:
    assets/sprites/       (PNG files actually used by the game)
    assets/sprites_src/    (editable SVG sources)
    doc/layout_guides/    (path/tower-spot reference images per level)
    doc/assets-graphiques.md  (style guide + per-asset prompts)
    tools/                (this script + generate_layout_guides.py, for reference)
"""
import argparse
import datetime
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDED_DIRS = ["assets/sprites", "assets/sprites_src", "doc/layout_guides", "tools"]
INCLUDED_FILES = ["doc/assets-graphiques.md"]
SKIP_NAMES = {".gitkeep", ".gdignore"}
SKIP_SUFFIXES = {".import", ".pyc"}


def collect_files() -> list[Path]:
    files = []
    for rel_dir in INCLUDED_DIRS:
        base = ROOT / rel_dir
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if path.is_file() and path.name not in SKIP_NAMES and path.suffix not in SKIP_SUFFIXES:
                files.append(path)
    for rel_file in INCLUDED_FILES:
        path = ROOT / rel_file
        if path.is_file():
            files.append(path)
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=str, default=None, help="Output zip path (default: dist/first-td-assets.zip)")
    parser.add_argument("--timestamped", action="store_true", help="Append a date to the default output filename")
    args = parser.parse_args()

    if args.out:
        out_path = Path(args.out)
    else:
        name = "first-td-assets.zip"
        if args.timestamped:
            name = f"first-td-assets-{datetime.date.today().isoformat()}.zip"
        out_path = ROOT / "dist" / name

    out_path.parent.mkdir(parents=True, exist_ok=True)

    files = collect_files()
    if not files:
        raise SystemExit("Nothing to package: assets/sprites, assets/sprites_src and the doc are all missing.")

    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in files:
            zf.write(path, arcname=path.relative_to(ROOT))

    print(f"Packaged {len(files)} files into {out_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
