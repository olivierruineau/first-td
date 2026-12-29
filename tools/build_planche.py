#!/usr/bin/env python3
"""Builds public/planche/index.html: the proposal for the mountain world.

A temporary page to approve before the game uses any of it.
"""
import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPRITES = ROOT / "assets" / "sprites"
MOUNTAIN = SPRITES / "mountain"
DRAFT = json.loads((ROOT / "tools/drafts/mountain.json").read_text())


def data_uri(path):
    return f"data:image/svg+xml;base64,{base64.b64encode(path.read_bytes()).decode()}"


def game_code():
    """Framing, scenery and map trail computed by the game's own code."""
    script = """
import levels from './src/data/levels.json' with { type: 'json' };
import draft from './tools/drafts/mountain.json' with { type: 'json' };
import { growForest, MOUNTAIN } from './src/view/forest.js';
import { frameLevel } from './src/view/layout.js';
import { trailLegs } from './src/view/trail.js';
const legs = (map) => trailLegs([[map.mapNodes[0][0] - 190, map.mapNodes[0][1] + 70], ...map.mapNodes, map.mapBoss]);
console.log(JSON.stringify({
  levels: draft.levels.map((level) => {
    const view = frameLevel(level);
    return { view, scenery: growForest(level, view, MOUNTAIN) };
  }),
  forest: { nodes: levels.mapNodes, boss: levels.mapBoss, legs: legs(levels) },
  mountain: { nodes: draft.mapNodes, boss: draft.mapBoss, legs: legs(draft) },
}));
"""
    result = subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


GAME = game_code()


def library():
    """Each sprite once; scenes reuse them by reference."""
    images = []
    for family, size in (("decor", 160), ("enemies", 128)):
        for f in sorted((MOUNTAIN / family).glob("*.svg")):
            images.append(f'<image id="{f.stem}" href="{data_uri(f)}" x="{-size / 2}" y="{-size / 2}" width="{size}" height="{size}"/>')
    for name in ("tower_lvl0", "tower_lvl1", "tower_lvl2", "tower_ice", "tower_fire", "tower_electric"):
        parts = "".join(
            f'<image href="{data_uri(MOUNTAIN / "towers" / f"{name}_{piece}.svg")}" x="-64" y="-64" width="128" height="128"/>'
            for piece in ("base", "top")
        )
        images.append(f'<g id="{name}">{parts}</g>')
    return f'<svg width="0" height="0" style="position:absolute"><defs>{"".join(images)}</defs></svg>'


def use(name, x, y, size, canvas=128, flip=False):
    scale = size / canvas
    return f'<use href="#{name}" transform="translate({x:.1f} {y:.1f}) scale({-scale if flip else scale:.3f} {scale:.3f})"/>'


def along(points, distance):
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        length = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
        if distance <= length:
            return ax + (bx - ax) * distance / length, ay + (by - ay) * distance / length
        distance -= length
    return points[-1]


# Who walks on each preview, as (sprite, size).
CAST = [
    [("enemy_a", 52), ("enemy_b", 52), ("enemy_fast", 56), ("enemy_fast", 56)],
    [("enemy_c", 52), ("enemy_fast", 56), ("enemy_boss", 82), ("enemy_a", 52)],
    [("enemy_armored", 66), ("enemy_armored", 66), ("enemy_b", 52), ("enemy_a", 52)],
    [("enemy_c", 52), ("enemy_fast", 56), ("enemy_armored", 66), ("enemy_a", 52)],
    [("enemy_swarm", 40), ("enemy_swarm", 40), ("enemy_swarm", 40), ("enemy_boss", 82)],
    [("enemy_swarm", 40), ("enemy_armored", 66), ("enemy_fast", 56), ("enemy_final", 112)],
]


def preview(index):
    level, computed = DRAFT["levels"][index], GAME["levels"][index]
    view, scenery = computed["view"], computed["scenery"]
    size = min(max(view["width"] / 800, 1), 1.35)
    body = [f'<rect x="{view["x"]}" y="{view["y"]}" width="{view["width"]}" height="{view["height"]}" fill="#c2cbd4"/>']
    for grove in scenery["groves"]:
        body.append(f'<ellipse cx="{grove["x"]:.0f}" cy="{grove["y"]:.0f}" rx="{grove["radius"] + 22:.0f}" ry="{grove["radius"] * 0.75 + 20:.0f}" fill="#ffffff" opacity="0.55"/>')
    points = " ".join(f"{x},{y}" for x, y in level["path"])
    for width, color in ((38 * size, "#5f6375"), (30 * size, "#b7ab97")):
        body.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>')
    body.extend(use(p["name"], p["x"], p["y"], 160 * p["scale"], 160, p["flip"]) for p in scenery["pieces"])
    for i, (x, y) in enumerate(level["spots"]):
        body.append(f'<circle cx="{x}" cy="{y}" r="{24 * size}" fill="#f3ead2" stroke="#4a3b2a" stroke-width="4"/>')
        if i % 3 == 0:
            tower = ("tower_lvl0", "tower_lvl1", "tower_lvl2", "tower_ice")[(i // 3 + index) % 4]
            body.append(use(tower, x, y, 60 * size))
    (sx, sy), (ex, ey) = level["path"][0], level["path"][-1]
    body.append(f'<circle cx="{sx}" cy="{sy}" r="{19 * size}" fill="#2fa84f" stroke="#fff" stroke-width="4"/>')
    body.append(f'<circle cx="{ex}" cy="{ey}" r="{19 * size}" fill="#d6453d" stroke="#fff" stroke-width="4"/>')
    for k, (name, side) in enumerate(CAST[index]):
        x, y = along(level["path"], 90 + k * 75)
        body.append(use(name, x, y - 8, side * size))
    if "flight" in level:
        (ax, ay), (bx, by) = level["flight"]
        body.append(f'<line x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}" stroke="#7d2a86" stroke-width="6" stroke-dasharray="4 16" stroke-linecap="round"/>')
        for share in (0.3, 0.62):
            body.append(use("enemy_eagle", ax + (bx - ax) * share, ay + (by - ay) * share, 70 * size))
    viewbox = f'{view["x"]} {view["y"]} {view["width"]} {view["height"]}'
    return (
        f'<section class="level"><h3>Niveau {level["id"]} — {level["name"]}</h3>'
        f'<p>{level["news"]}</p><svg class="scene" viewBox="{viewbox}">{"".join(body)}</svg></section>'
    )


def arrow(side, label):
    """Button on the edge of the screen leading to the neighbouring world, once unlocked."""
    x, tip = (1188, 1212) if side == "right" else (92, 68)
    back = 2 * x - tip
    return (
        f'<circle cx="{x}" cy="360" r="58" fill="#3d63a8" stroke="#14192a" stroke-width="8"/>'
        f'<path d="M{back} 328 L{tip} 360 L{back} 392" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<text x="{x}" y="452" text-anchor="middle" font-size="30" font-weight="700" fill="#fff" stroke="#14192a" stroke-width="7" paint-order="stroke">{label}</text>'
    )


def world_map(land, layout, first_id, state):
    """A map as the game would draw it: `state` is 'done' (all beaten) or 'start'."""
    body = [f'<image href="{data_uri(land)}" width="1280" height="720"/>']
    for width, color in ((34, "#5d432f"), (24, "#c9a26b")):
        body.extend(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>' for d in layout["legs"])
    bx, by = layout["boss"]
    boss = MOUNTAIN / "enemies/enemy_final.svg" if "mountain" in str(land) else SPRITES / "enemies/enemy_final.svg"
    beaten = ' style="filter:grayscale(1) brightness(.8)"' if state == "done" else ""
    body.append(f'<image href="{data_uri(boss)}" x="{bx - 108}" y="{by - 130}" width="216" height="216"{beaten}/>')
    for i, (x, y) in enumerate(layout["nodes"]):
        color = "#e0a512" if state == "done" else ("#2f9e4f" if i == 0 else "#7b8191")
        body.append(f'<circle cx="{x}" cy="{y}" r="48" fill="{color}" stroke="#1d1b26" stroke-width="7"/>')
        body.append(f'<text x="{x}" y="{y + 19}" text-anchor="middle" font-size="52" font-weight="700" fill="#fff">{first_id + i}</text>')
    body.append(arrow("right", "Montagne") if state == "done" else arrow("left", "Forêt"))
    return f'<svg viewBox="0 0 1280 720">{"".join(body)}</svg>'


ENEMIES = [
    ("enemy_a", "Lutins des neiges", "Les ennemis de base, en trois couleurs."),
    ("enemy_fast", "Bouquetin", "Rapide."),
    ("enemy_armored", "Golem", "Blindé : le feu le fait fondre."),
    ("enemy_swarm", "Chauves-souris", "En essaim : l'éclair rebondit."),
    ("enemy_eagle", "Aigle (nouveau)", "Vole tout droit, sans suivre le chemin."),
    ("enemy_boss", "Yéti", "Boss intermédiaire."),
    ("enemy_final", "Colosse de pierre", "Boss de fin de la montagne."),
]


def gallery():
    monsters = "".join(
        f'<figure><img src="{data_uri(MOUNTAIN / "enemies" / f"{name}.svg")}" alt=""><figcaption><b>{title}</b><br>{text}</figcaption></figure>'
        for name, title, text in ENEMIES
    )
    towers = "".join(
        f'<svg viewBox="-70 -70 140 140" class="tower"><use href="#{name}"/></svg>'
        for name in ("tower_lvl0", "tower_lvl1", "tower_lvl2", "tower_ice", "tower_fire", "tower_electric")
    )
    decor = "".join(f'<img src="{data_uri(f)}" alt="">' for f in sorted((MOUNTAIN / "decor").glob("*.svg")))
    return (
        f"<h2>Les monstres</h2><div class='grid'>{monsters}</div>"
        f"<h2>Les tours, avec un peu de neige</h2><div class='grid'>{towers}</div>"
        f"<h2>Les décors</h2><div class='grid'>{decor}</div>"
    )


CHOICES = """
<div class="text">
<h2>Passer d'un monde à l'autre</h2>
<ul>
  <li>Battre le Gardien de la forêt (niveau 6) affiche « La forêt est sauvée ! » et ouvre la montagne.</li>
  <li>Une fois la montagne débloquée, une flèche sur le côté de chaque carte mène à l'autre monde : on peut
  revenir en forêt à tout moment chercher des étoiles.</li>
  <li>Diamants, étoiles et améliorations suivent d'un monde à l'autre.</li>
</ul>
<h2>Nouveauté au marché à diamants</h2>
<p>En arrivant à la montagne, une amélioration <b>Portée</b> apparaît : 3 niveaux de +8 %, à 30, 60 puis 90 diamants.</p>
<h2>À vous de choisir</h2>
<ol>
  <li><b>La nouveauté de jeu</b> : l'aigle qui coupe tout droit (ma préférence, montré au niveau 10), un golem qui se
  brise en deux petits, ou un niveau à deux entrées.</li>
  <li><b>Le boss de fin</b> : le Colosse de pierre, ou plutôt un dragon de givre (au risque de ressembler au futur volcan) ?</li>
  <li><b>Les spécialisations</b> (sniper, bombes, téléport, magie) : je propose de les garder pour le monde des plaines,
  pour ne pas tout changer à la fois.</li>
</ol>
</div>
"""

PAGE = f"""<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>First TD — la montagne</title>
<link rel="icon" href="data:,">
<style>
  body {{ margin: 0; background: #1a1f2e; color: #fff; font-family: system-ui, sans-serif; text-align: center; }}
  .scene, .stage {{ display: block; width: min(100%, 160vh); margin: 0 auto; }}
  .stage {{ position: relative; aspect-ratio: 16 / 9; overflow: hidden; }}
  .stage > div {{ position: absolute; inset: 0; }}
  .stage svg {{ width: 100%; height: 100%; }}
  .from {{ animation: leave 9s ease-in-out infinite; }}
  .to {{ animation: enter 9s ease-in-out infinite; }}
  .stage p {{ position: absolute; top: 12%; left: 50%; translate: -50% 0; margin: 0; padding: .4em 1em; border-radius: 2em;
    background: #7d2a86; font-weight: 700; font-size: clamp(14px, 3vw, 30px); white-space: nowrap; }}
  .from p {{ animation: banner 9s linear infinite; }}
  @keyframes leave {{ 0%, 42% {{ translate: 0 0; }} 56%, 96% {{ translate: -100% 0; }} 100% {{ translate: 0 0; }} }}
  @keyframes enter {{ 0%, 42% {{ translate: 100% 0; }} 56%, 96% {{ translate: 0 0; }} 100% {{ translate: 100% 0; }} }}
  @keyframes banner {{ 0%, 12% {{ opacity: 0; scale: .6; }} 18%, 100% {{ opacity: 1; scale: 1; }} }}
  .level p {{ margin: 0 8px 8px; color: #cfd6ee; }}
  .grid {{ display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 0 8px; padding: 8px; background: #c2cbd4; border-radius: 12px; }}
  .grid img, .tower {{ width: 96px; height: 96px; }}
  figure {{ width: 150px; margin: 4px; color: #1d1b26; font-size: 13px; }}
  .text {{ max-width: 640px; margin: 0 auto; padding: 0 16px 32px; text-align: left; line-height: 1.45; }}
</style>
{library()}
<h2>Le passage de la forêt à la montagne</h2>
<div class="stage">
  <div class="from">{world_map(SPRITES / "maps/map_forest.svg", GAME["forest"], 1, "done")}<p>La forêt est sauvée !</p></div>
  <div class="to">{world_map(MOUNTAIN / "maps/map_mountain.svg", GAME["mountain"], 7, "start")}<p>Monde 2 — La montagne</p></div>
</div>
<h2>Les six niveaux</h2>
{"".join(preview(i) for i in range(len(DRAFT["levels"])))}
{gallery()}
{CHOICES}
</html>
"""

out = ROOT / "public" / "planche"
out.mkdir(parents=True, exist_ok=True)
(out / "index.html").write_text(PAGE)
print(f"{out.relative_to(ROOT)}/index.html: {len(PAGE) // 1024} Ko")
