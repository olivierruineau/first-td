#!/usr/bin/env python3
"""Draws the forest sprites as SVG, in assets/sprites/.

Shared style: thick dark outline, flat colours with one shade and one highlight, light from the
top left, a soft shadow on the ground. Towers, enemies and shots use a 128 canvas, scenery 160.
Each tower is two pieces, `_base` and `_top`: the game turns the top of the weapons towards
their target.

Usage: python3 tools/generate_sprites.py
"""
import json
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "sprites"
INK = "#1d1b26"


def path(d, fill="none", stroke=INK, width=5, extra=""):
    return (
        f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" '
        f'stroke-linejoin="round" stroke-linecap="round" {extra}/>'
    )


def flat(d, fill, opacity=1):
    return f'<path d="{d}" fill="{fill}" opacity="{opacity}"/>'


def ellipse(cx, cy, rx, ry, fill, stroke=INK, width=5, extra=""):
    return (
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" '
        f'stroke="{stroke}" stroke-width="{width}" {extra}/>'
    )


def dot(cx, cy, r, fill, opacity=1):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" opacity="{opacity}"/>'


def circle(cx, cy, r, fill, width=5):
    return ellipse(cx, cy, r, r, fill, width=width)


def shadow(cx, cy, rx, ry):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000000" opacity="0.22"/>'


def eyes(x1, x2, y, r=8, look=2, brow=True):
    """Two eyes looking down the road, with frowning brows."""
    parts = []
    for x in (x1, x2):
        parts.append(circle(x, y, r, "#ffffff", width=3))
        parts.append(dot(x + look, y + 1, r * 0.48, INK))
        parts.append(dot(x + look + 1.5, y - 1.5, r * 0.17, "#ffffff"))
    if brow:
        parts.append(path(f"M{x1 - r - 1} {y - r - 4} L{x1 + r} {y - r + 1}", width=4.5))
        parts.append(path(f"M{x2 + r + 1} {y - r - 4} L{x2 - r} {y - r + 1}", width=4.5))
    return "".join(parts)


# --- towers (128), seen from straight above --------------------------------
# The stonework and weapons are the same in every world; only a light touch says where we are
# (moss in the forest).

STONE, STONE_SHADE, FLOOR = "#c3c6cc", "#989ca8", "#dcdee3"


def polar(angle, radius):
    a = math.radians(angle - 90)  # 0 degrees points up
    return f"{64 + radius * math.cos(a):.1f} {64 + radius * math.sin(a):.1f}"


def crescent(r, color):
    """Shade along the lower right edge of a disc."""
    return flat(f"M{polar(60, r)} A{r} {r} 0 0 1 {polar(240, r)} A{r * 1.25} {r * 1.25} 0 0 0 {polar(60, r)} Z", color)


def parapet(r, merlons):
    """A round stone tower: shadow, merlons, wall and floor."""
    teeth = "".join(
        f'<g transform="rotate({360 / merlons * i + 180 / merlons:.1f} 64 64)">'
        + path(f"M55 {64 - r - 7} h18 v16 h-18 Z", STONE, width=4)
        + "</g>"
        for i in range(merlons)
    )
    joints = "".join(
        path(f"M{polar(360 / merlons * i, r - 12)} L{polar(360 / merlons * i, r - 2)}", width=2.5, extra='opacity="0.55"')
        for i in range(merlons)
    )
    return (
        dot(70, 72, r + 4, "#000000", 0.22) + teeth + circle(64, 64, r, STONE) + crescent(r - 2.5, STONE_SHADE)
        + joints + circle(64, 64, r - 13, FLOOR, width=4)
    )


def moss(r):
    """The forest touch: a few tufts on the rim."""

    def tuft(angle, size):
        x, y = (float(v) for v in polar(angle, r - 3).split())
        blobs = ((0, 0, 7), (8, 3, 5), (-7, 4, 4.5), (3, -5, 4))
        outline = "".join(circle(x + dx * size, y + dy * size, br * size, "#6ca636", width=4) for dx, dy, br in blobs)
        fill = "".join(dot(x + dx * size, y + dy * size, br * size - 0.5, "#6ca636") for dx, dy, br in blobs)
        return outline + fill + dot(x - 2 * size, y - 2 * size, 2.5 * size, "#9fd166")

    return tuft(305, 0.75) + tuft(140, 0.55)


def barrel(x, top, width=18):
    """A cannon barrel pointing up."""
    left = x - width / 2
    return (
        path(f"M{left} 62 L{left + 2} {top} h{width - 4} L{left + width} 62 Z", "#4d5568", width=4.5)
        + path(f"M{left - 2} {top} h{width + 4} v9 h{-width - 4} Z", "#687188", width=4)
        + path(f"M{left + 5} {top + 14} L{left + 5} 50", stroke="#9aa3b8", width=3.5)
    )


# Each tower returns (base, top). Weapons point up and turn around the centre.


def tower_lvl0():
    planks = "".join(path(f"M{x} {64 - h} L{x} {64 + h}", width=2.5, extra='opacity="0.5"') for x, h in ((44, 31), (64, 37), (84, 31)))
    posts = "".join(circle(*(float(v) for v in polar(a, 39).split()), 8, "#8a5a33", width=4) for a in (45, 135, 225, 315))
    crossbow = (
        path("M32 56 Q64 22 96 56", stroke=INK, width=13) + path("M32 56 Q64 22 96 56", stroke="#b0723c", width=6)
        + path("M32 56 L64 70 L96 56", stroke="#f3ead2", width=3)
        + path("M58 36 h12 v50 h-12 Z", "#8a5a33", width=4) + path("M64 18 L72 34 h-16 Z", "#d7dce5", width=4)
    )
    deck = dot(69, 71, 45, "#000000", 0.22) + circle(64, 64, 42, "#c78d54") + crescent(39.5, "#a3703f") + planks
    return deck + posts + moss(42), crossbow


def tower_lvl1():
    mount = circle(64, 64, 21, "#8a5a33") + circle(64, 64, 9, "#5b3a24", width=4)
    return parapet(44, 8) + moss(44), barrel(64, 18, 20) + mount


def tower_lvl2():
    ring = circle(64, 64, 34, "none", width=10) + ellipse(64, 64, 34, 34, "none", stroke="#e0ab2f", width=4.5)
    mount = circle(64, 64, 23, "#6d5a63") + circle(64, 64, 10, "#e0ab2f", width=4)
    studs = "".join(circle(*(float(v) for v in polar(a, 34).split()), 5, "#ffd84a", width=3) for a in (90, 180, 270))
    return parapet(48, 10) + ring + studs + moss(48), barrel(51, 16, 17) + barrel(77, 16, 17) + mount


def facet(angle, length, half, color, light):
    tip, a, b = polar(angle, length), polar(angle - half, length * 0.55), polar(angle + half, length * 0.55)
    return path(f"M64 64 L{a} L{tip} L{b} Z", color, width=4) + flat(f"M64 64 L{a} L{tip} Z", light, 0.9)


def tower_ice():
    frost = circle(64, 64, 31, "#e8f8ff", width=4)
    spikes = "".join(facet(a, 46, 24, "#7cc8f5", "#b9ecff") for a in (0, 60, 120, 180, 240, 300))
    heart = "".join(facet(a, 27, 36, "#b9ecff", "#ffffff") for a in (30, 120, 210, 300)) + circle(64, 64, 8, "#ffffff", width=3.5)
    return parapet(44, 8) + moss(44), frost + spikes + heart


def flame(points, outer, inner, twist, color, width):
    """A swirl of tongues seen from above."""
    step = 360 / points
    d = f"M{polar(twist, inner)}"
    for i in range(points):
        a = twist + step * i
        d += f" Q{polar(a + step * 0.15, outer * 0.95)} {polar(a + step * 0.75, outer)}"
        d += f" Q{polar(a + step * 0.6, inner * 1.15)} {polar(a + step, inner)}"
    return path(d + " Z", color, width=width) if width else flat(d + " Z", color)


def tower_fire():
    bowl = circle(64, 64, 33, "#c7803a") + circle(64, 64, 25, "#5a2a18", width=4)
    fire = flame(7, 34, 18, 0, "#ff6a1f", 4.5) + flame(6, 23, 12, 25, "#ffb02e", 0) + dot(64, 64, 8, "#fff0a0")
    return parapet(44, 8) + moss(44), bowl + fire


def tower_electric():
    coil = "".join(
        circle(64, 64, r, fill, width=4) for r, fill in ((32, "#e08a3c"), (25, "#5d6478"), (21, "#e08a3c"), (15, "#5d6478"))
    )
    arcs = "".join(
        f'<g transform="rotate({a} 64 64)">'
        + path("M64 50 L57 39 L69 33 L61 18", stroke=INK, width=9) + path("M64 50 L57 39 L69 33 L61 18", stroke="#fff27a", width=4)
        + circle(61, 16, 5, "#ffe23d", width=3)
        + "</g>"
        for a in (45, 135, 225, 315)
    )
    orb = dot(64, 64, 19, "#fff27a", 0.4) + circle(64, 64, 12, "#ffe23d") + dot(60, 60, 4, "#fffbe0")
    return parapet(44, 8) + moss(44), coil + arcs + orb


# --- enemies (128) ---------------------------------------------------------


def feet(x1, x2, y, color):
    return ellipse(x1, y, 14, 8, color, width=4) + ellipse(x2, y, 14, 8, color, width=4)


def goblin(body, shade, light):
    """The standard critter: a horned blob with a grumpy face."""
    horns = path("M40 42 L30 20 L54 34 Z", "#f1e3c2", width=4) + path("M88 42 L98 20 L74 34 Z", "#f1e3c2", width=4)
    shape = "M28 74 C26 44 44 30 64 30 C84 30 102 44 100 74 C99 94 84 102 64 102 C44 102 29 94 28 74 Z"
    mouth = path("M50 84 Q64 92 78 84", width=4) + path("M55 86 l4 8 l5 -6 Z", "#ffffff", width=2.5)
    return (
        shadow(64, 104, 36, 9) + feet(46, 82, 101, shade) + horns + flat(shape, body)
        + flat("M84 40 C98 52 100 66 98 78 C94 94 82 99 70 101 C86 88 92 70 84 40 Z", shade)
        + ellipse(48, 46, 11, 7, light, stroke="none", extra='opacity="0.8"')
        + path(shape) + eyes(50, 78, 64) + mouth
    )


def enemy_a():
    return goblin("#d9402f", "#a92a22", "#ff8a6a")


def enemy_b():
    return goblin("#e8722d", "#b8531c", "#ffb06a")


def enemy_c():
    return goblin("#b93663", "#8a2348", "#ee7ea4")


def enemy_fast():
    """A lean yellow runner, leaning forward, ears swept back."""
    lines = path("M6 58 h18 M2 74 h22 M10 90 h16", stroke="#ffffff", width=5, extra='opacity="0.8"')
    legs = path("M54 88 L40 106 L30 104 M82 88 L90 106 L104 104", width=12) + path("M54 88 L40 106 L30 104 M82 88 L90 106 L104 104", stroke="#d98e1f", width=5)
    ears = path("M58 44 L22 26 L52 62 Z", "#f2b32b", width=4.5) + path("M76 40 L48 12 L66 46 Z", "#f2b32b", width=4.5)
    shape = "M44 66 C46 44 66 36 84 40 C104 46 110 66 100 80 C90 96 66 98 54 90 C46 84 43 76 44 66 Z"
    return (
        shadow(66, 107, 36, 8) + lines + legs + ears + flat(shape, "#ffd438")
        + flat("M100 78 C90 95 66 97 55 90 C76 90 90 80 96 62 C104 66 104 72 100 78 Z", "#e6a21c")
        + path(shape) + eyes(72, 93, 62, r=7.5, look=3) + path("M76 80 Q86 84 95 77", width=4)
    )


def enemy_armored():
    """A beetle under a steel shell."""
    legs = path("M34 86 L18 98 M42 96 L34 110 M94 86 L110 98 M86 96 L94 110", width=9) + path("M34 86 L18 98 M42 96 L34 110 M94 86 L110 98 M86 96 L94 110", stroke="#4d5568", width=3)
    face = ellipse(64, 84, 30, 22, "#4d5568")
    shell = "M22 74 C20 36 42 20 64 20 C86 20 108 36 106 74 C92 66 78 64 64 68 C50 64 36 66 22 74 Z"
    horn = path("M56 26 C52 12 60 4 70 2 C66 10 72 14 72 24 Z", "#e8edf3", width=4)
    return (
        shadow(64, 107, 42, 10) + legs + face + flat(shell, "#b7c3d1")
        + flat("M78 23 C100 34 108 52 106 74 C98 68 90 66 82 66 C94 50 90 34 78 23 Z", "#8290a3")
        + path("M38 38 Q46 28 56 26", stroke="#ffffff", width=6)
        + path(shell) + path("M64 24 L64 66", width=4)
        + "".join(dot(x, y, 4, "#5c677a") for x, y in ((34, 58), (48, 46), (80, 46), (94, 58)))
        + horn + eyes(52, 76, 84, r=8)
    )


def enemy_swarm():
    """A wasp: small, striped, in numbers."""
    wings = (
        ellipse(36, 36, 27, 15, "#e9f7ff", width=4, extra='transform="rotate(32 36 36)" opacity="0.92"')
        + ellipse(92, 36, 27, 15, "#e9f7ff", width=4, extra='transform="rotate(-32 92 36)" opacity="0.92"')
    )
    sting = path("M54 100 L64 118 L74 100 Z", "#3a3340", width=4)
    body = ellipse(64, 72, 34, 32, "#ffcc2e")
    stripes = flat("M32 80 Q64 94 96 80 L93 90 Q64 104 35 90 Z", INK) + flat("M44 98 Q64 106 84 98 Q64 110 44 98 Z", INK)
    antennae = path("M52 44 Q46 26 34 24 M76 44 Q82 26 94 24", width=4.5) + circle(34, 24, 4, INK) + circle(94, 24, 4, INK)
    return shadow(64, 112, 26, 7) + wings + sting + body + stripes + ellipse(64, 72, 34, 32, "none") + antennae + eyes(52, 76, 66, r=9)


def enemy_boss():
    """A purple ogre."""
    shape = "M16 80 C12 46 36 24 64 24 C92 24 116 46 112 80 C110 104 90 110 64 110 C38 110 18 104 16 80 Z"
    horns = path("M32 42 C14 36 12 18 18 6 C22 20 34 24 46 30 Z", "#f1e3c2", width=4.5) + path("M96 42 C114 36 116 18 110 6 C106 20 94 24 82 30 Z", "#f1e3c2", width=4.5)
    arms = ellipse(16, 82, 13, 18, "#7d3fae") + ellipse(112, 82, 13, 18, "#7d3fae")
    jaw = path("M40 82 Q64 76 88 82 Q84 102 64 102 Q44 102 40 82 Z", "#3d1a52", width=4)
    tusks = path("M44 83 L49 68 L57 80 Z", "#fff6dc", width=3) + path("M84 83 L79 68 L71 80 Z", "#fff6dc", width=3)
    return (
        shadow(64, 112, 50, 11) + feet(42, 86, 108, "#5e2b86") + horns + arms + flat(shape, "#9a54cc")
        + flat("M90 32 C110 50 114 70 110 84 C106 102 90 108 72 109 C98 92 106 66 90 32 Z", "#72389f")
        + ellipse(44, 42, 14, 8, "#c58ae8", stroke="none")
        + path(shape) + eyes(48, 80, 58, r=10) + jaw + tusks
    )


def enemy_final():
    """The forest's final boss: an old stump come alive."""
    roots = path("M30 96 C18 98 14 108 4 112 M44 104 C40 110 36 116 28 120 M84 104 C88 110 92 116 100 120 M98 96 C110 98 114 108 124 112", width=15) + path(
        "M30 96 C18 98 14 108 4 112 M44 104 C40 110 36 116 28 120 M84 104 C88 110 92 116 100 120 M98 96 C110 98 114 108 124 112", stroke="#6b4527", width=8
    )
    arms = path("M26 66 C10 62 8 46 10 36 M14 52 L2 48 M102 66 C118 62 120 46 118 36 M114 52 L126 48", width=14) + path(
        "M26 66 C10 62 8 46 10 36 M14 52 L2 48 M102 66 C118 62 120 46 118 36 M114 52 L126 48", stroke="#7d5330", width=7
    )
    trunk = "M24 40 L34 28 L44 40 L54 24 L66 38 L78 22 L88 38 L100 28 L104 42 C112 78 108 100 96 108 Q64 116 32 108 C20 100 16 78 24 40 Z"
    leaves = "".join(circle(x, y, r, c, width=4) for x, y, r, c in ((34, 24, 14, "#4f9b47"), (92, 22, 15, "#4f9b47"), (64, 17, 13, "#67b853")))
    mouth = path("M40 84 L48 78 L56 86 L64 78 L72 86 L80 78 L88 84 Q82 102 64 102 Q46 102 40 84 Z", "#2a160c", width=4)
    glow = "".join(
        dot(x, 62, 15, "#ffb300", 0.35) + circle(x, 62, 10, "#ffd23d", width=4) + dot(x + 2, 63, 4, "#7a1f00")
        for x in (46, 82)
    )
    brows = path("M30 46 L60 58 M98 46 L68 58", width=8)
    return (
        shadow(64, 114, 56, 11) + roots + arms + leaves + flat(trunk, "#8a5c35")
        + flat("M90 40 L104 44 C112 78 108 100 96 108 Q82 112 72 112 C96 94 98 68 90 40 Z", "#63401f")
        + path(trunk) + path("M36 70 q4 16 2 30 M92 72 q-4 14 -2 28", width=3, extra='opacity="0.55"')
        + glow + brows + mouth
    )


# --- shots (128, pointing right) -------------------------------------------


def shot_bolt():
    """The crossbow's bolt."""
    shaft = path("M28 64 H86", width=20) + path("M28 64 H86", stroke="#b0723c", width=9)
    fletching = path("M34 64 L16 40 L44 56 Z", "#e2483a", width=6) + path("M34 64 L16 88 L44 72 Z", "#e2483a", width=6)
    head = path("M80 44 L122 64 L80 84 L90 64 Z", "#d7dce5", width=7)
    return path("M2 64 h18", stroke="#ffffff", width=8, extra='opacity="0.7"') + fletching + shaft + head


def shot_ball():
    """The cannons' iron ball, with its smoke."""
    smoke = dot(20, 64, 11, "#ffffff", 0.45) + dot(40, 62, 17, "#ffffff", 0.6)
    return smoke + circle(82, 64, 34, "#4d5568", width=10) + dot(72, 52, 10, "#aab3c6") + dot(68, 48, 4, "#ffffff")


def shot_ice():
    return (
        path("M6 46 L40 56 M4 74 L40 70", stroke="#cdf1ff", width=10, extra='opacity="0.8"')
        + path("M36 64 L68 34 L124 64 L68 94 Z", "#9fdcff", width=9)
        + flat("M68 40 L116 64 L68 64 Z", "#e3f7ff")
    )


def shot_fire():
    return (
        path("M4 64 C28 60 30 40 58 34 C90 24 120 40 120 64 C120 88 90 104 58 94 C30 88 28 68 4 64 Z", "#ff6a1f", width=9)
        + circle(86, 64, 22, "#ffb02e", width=0)
        + dot(92, 58, 10, "#fff0a0")
    )


def shot_electric():
    return (
        dot(72, 64, 46, "#fff27a", 0.35)
        + path("M10 70 L52 40 L58 58 L118 46 L74 92 L68 72 Z", "#ffe23d", width=9)
    )


# --- scenery (160) ---------------------------------------------------------


def trunk(x, top, bottom, half):
    d = f"M{x - half} {top} L{x - half - 3} {bottom} Q{x} {bottom + 7} {x + half + 3} {bottom} L{x + half} {top} Z"
    return path(d, "#8a5a33", width=5) + flat(f"M{x + 2} {top + 2} L{x + half - 2} {top + 2} L{x + half} {bottom} L{x + 3} {bottom + 2} Z", "#6b4225")


def pine(dark, mid, light):
    def tier(y, half, height):
        d = f"M80 {y - height} L{80 + half} {y} Q{80 + half * 0.5} {y - 6} {80 + half * 0.35} {y + 6} Q80 {y - 4} {80 - half * 0.35} {y + 6} Q{80 - half * 0.5} {y - 6} {80 - half} {y} Z"
        return (
            flat(d, mid)
            + flat(f"M80 {y - height} L{80 + half} {y} Q{80 + half * 0.5} {y - 6} {80 + half * 0.35} {y + 6} L86 {y - 8} Z", dark)
            + path(f"M{80 - half * 0.55} {y - 8} L{80 - 6} {y - height + 12}", stroke=light, width=5)
            + path(d)
        )

    return shadow(80, 142, 44, 12) + trunk(80, 110, 138, 9) + tier(118, 54, 48) + tier(90, 45, 46) + tier(62, 34, 50)


def tree_pine():
    return pine("#23603f", "#2f7d4f", "#5fae72")


def tree_pine_b():
    return pine("#2b6b33", "#3c8a3f", "#74bb5c")


def canopy(dark, mid, light):
    blobs = ((50, 72, 32), (110, 72, 32), (80, 46, 36), (58, 46, 26), (104, 48, 26), (80, 82, 34))
    outline = "".join(circle(x, y, r, mid, width=10) for x, y, r in blobs)
    fill = "".join(dot(x, y, r - 0.5, mid) for x, y, r in blobs)
    shade = flat("M108 56 C140 60 144 96 118 100 C110 112 90 116 74 112 C100 108 120 86 108 56 Z", dark)
    shine = "".join(ellipse(x, y, rx, ry, light, stroke="none", extra='opacity="0.85"') for x, y, rx, ry in ((66, 34, 16, 9), (44, 62, 10, 7), (96, 40, 7, 5)))
    return shadow(80, 144, 50, 12) + trunk(80, 96, 140, 11) + outline + fill + shade + shine


def tree_oak():
    return canopy("#35763a", "#4a9a45", "#7cc562")


def tree_oak_b():
    return canopy("#4f7f2c", "#6ca636", "#a0d25c")


def bush():
    blobs = ((52, 108, 28), (108, 108, 28), (80, 92, 34))
    outline = "".join(circle(x, y, r, "#4a9a45", width=10) for x, y, r in blobs)
    fill = "".join(dot(x, y, r - 0.5, "#4a9a45") for x, y, r in blobs)
    berries = "".join(circle(x, y, 7, "#e2483a", width=3.5) + dot(x - 2, y - 2, 2, "#ffffff") for x, y in ((56, 104), (92, 86), (110, 112), (76, 118)))
    return shadow(80, 134, 56, 11) + outline + fill + ellipse(70, 76, 16, 8, "#7cc562", stroke="none") + berries


def stone(points, light_points):
    d = "M" + " L".join(f"{x} {y}" for x, y in points) + " Z"
    lit = "M" + " L".join(f"{x} {y}" for x, y in light_points) + " Z"
    return flat(d, "#8f94a3") + flat(lit, "#b4b9c6") + path(d)


def rock_a():
    moss = path("M52 66 Q66 50 88 58 Q84 68 74 66 Q70 76 62 68 Z", "#6ca636", width=3.5)
    return shadow(82, 126, 58, 13) + stone(((26, 116), (38, 74), (66, 54), (106, 60), (134, 92), (130, 120), (80, 130)), ((38, 74), (66, 54), (106, 60), (96, 82), (58, 88))) + moss


def rock_b():
    return (
        shadow(82, 128, 62, 12)
        + stone(((20, 120), (30, 90), (56, 76), (84, 92), (88, 124), (50, 132)), ((30, 90), (56, 76), (84, 92), (54, 100)))
        + stone(((74, 122), (86, 100), (110, 92), (136, 108), (140, 126), (102, 134)), ((86, 100), (110, 92), (136, 108), (106, 112)))
    )


def mushroom(x, y, r, cap, shade):
    stem = path(f"M{x - r * 0.32} {y} L{x - r * 0.26} {y - r} L{x + r * 0.26} {y - r} L{x + r * 0.32} {y} Q{x} {y + 7} {x - r * 0.32} {y} Z", "#f3e6c8", width=4)
    top = f"M{x - r} {y - r * 0.8} C{x - r} {y - r * 2.5} {x + r} {y - r * 2.5} {x + r} {y - r * 0.8} Q{x} {y - r * 0.45} {x - r} {y - r * 0.8} Z"
    spots = dot(x - r * 0.4, y - r * 1.5, r * 0.17, "#fff6e0") + dot(x + r * 0.15, y - r * 1.8, r * 0.13, "#fff6e0") + dot(x + r * 0.45, y - r * 1.2, r * 0.15, "#fff6e0")
    return stem + flat(top, cap) + flat(f"M{x + r * 0.3} {y - r * 2} C{x + r * 0.9} {y - r * 1.8} {x + r} {y - r} {x + r} {y - r * 0.8} L{x + r * 0.4} {y - r * 0.65} Z", shade) + path(top) + spots


def mushroom_a():
    return shadow(82, 130, 50, 10) + mushroom(62, 128, 34, "#e2483a", "#b02f26") + mushroom(112, 132, 23, "#e2483a", "#b02f26")


def fern_a():
    def frond(tx, ty, cx, cy, color):
        d = f"M80 128 Q{cx - 12} {cy} {tx} {ty} Q{cx + 12} {cy + 8} 80 128 Z"
        return path(d, color, width=4) + path(f"M80 126 Q{cx} {cy + 4} {tx} {ty}", stroke="#2f6b33", width=3)

    return (
        shadow(80, 130, 46, 10)
        + frond(20, 96, 40, 74, "#4a9a45") + frond(140, 96, 120, 74, "#4a9a45")
        + frond(40, 58, 52, 68, "#5cb04e") + frond(120, 58, 108, 68, "#5cb04e")
        + frond(82, 34, 80, 78, "#72c25c")
    )


def log_a():
    body = "M34 82 L122 62 C140 60 146 96 130 102 L44 124 Z"
    rings = ellipse(40, 103, 17, 22, "#d8ae77", extra='transform="rotate(-13 40 103)"') + ellipse(40, 103, 8, 11, "none", stroke="#9a6b3c", width=3.5, extra='transform="rotate(-13 40 103)"')
    moss = path("M70 76 Q88 62 112 66 Q108 76 98 74 Q94 86 86 76 Q78 82 70 76 Z", "#6ca636", width=3.5)
    return shadow(86, 124, 62, 12) + flat(body, "#8a5a33") + flat("M44 112 L134 90 C134 98 132 101 130 102 L44 124 Z", "#6b4225") + path(body) + rings + moss


def stump():
    body = "M42 82 L38 122 Q26 126 22 134 Q46 130 56 136 Q66 130 80 134 Q96 130 104 136 Q114 130 138 134 Q134 126 122 122 L118 82 Z"
    return (
        shadow(80, 134, 56, 11) + flat(body, "#8a5a33") + flat("M98 86 L118 82 L122 122 L138 134 L104 134 Z", "#6b4225") + path(body)
        + ellipse(80, 82, 38, 17, "#d8ae77") + ellipse(80, 82, 23, 10, "none", stroke="#9a6b3c", width=3.5) + ellipse(80, 82, 9, 4, "none", stroke="#9a6b3c", width=3)
    )


def flowers():
    def flower(x, y, petal):
        petals = "".join(circle(x + dx, y + dy, 8, petal, width=3.5) for dx, dy in ((0, -10), (10, -2), (6, 10), (-6, 10), (-10, -2)))
        return path(f"M{x} {y + 6} q-3 16 2 24", stroke="#3f8a3c", width=5) + petals + circle(x, y, 6, "#ffcf33", width=3)

    return shadow(80, 134, 46, 9) + flower(52, 104, "#ffffff") + flower(104, 96, "#ffffff") + flower(82, 120, "#f3a3d0")


SPRITES = {
    "towers": (128, [tower_lvl0, tower_lvl1, tower_lvl2, tower_ice, tower_fire, tower_electric]),
    "enemies": (128, [enemy_a, enemy_b, enemy_c, enemy_fast, enemy_armored, enemy_swarm, enemy_boss, enemy_final]),
    "shots": (128, [shot_bolt, shot_ball, shot_ice, shot_fire, shot_electric]),
    "decor": (160, [tree_pine, tree_pine_b, tree_oak, tree_oak_b, bush, rock_a, rock_b, mushroom_a, fern_a, log_a, stump, flowers]),
}


# --- world maps (1280 x 720) -----------------------------------------------
# The trail, the level markers and the boss are drawn by the game on top of this landscape.


def distance_to_route(x, y, route):
    best = math.inf
    for (ax, ay), (bx, by) in zip(route, route[1:]):
        dx, dy = bx - ax, by - ay
        t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - ax - dx * t, y - ay - dy * t))
    return best


def map_forest():
    data = json.loads((ROOT / "src/data/levels.json").read_text())
    boss = data["mapBoss"]
    route = [(data["mapNodes"][0][0] - 120, data["mapNodes"][0][1] + 40), *data["mapNodes"], boss]
    rng = random.Random(1)
    pond = (690, 588, 105, 46)

    def free(x, y, gap):
        px, py, prx, pry = pond
        return (
            distance_to_route(x, y, route) >= gap
            and math.hypot(x - boss[0], y - boss[1]) >= 135 + gap / 3
            and ((x - px) / (prx + 40)) ** 2 + ((y - py) / (pry + 40)) ** 2 >= 1
        )

    pieces = []

    def plant(build, x, y, scale, spacing, gap):
        if not free(x, y, gap) or any(math.hypot(x - px, y - py) < spacing for px, py, _ in pieces):
            return False
        flip = -scale if rng.random() < 0.5 else scale
        pieces.append((x, y, f'<g transform="translate({x:.0f} {y:.0f}) scale({flip:.2f} {scale:.2f}) translate(-80 -80)">{build()}</g>'))
        return True

    trees = [tree_pine, tree_pine_b, tree_oak, tree_oak_b]
    groves = []
    for _ in range(2000):
        x, y = rng.uniform(0, 1280), rng.uniform(0, 720)
        if len(groves) < 13 and free(x, y, 105) and all(math.hypot(x - gx, y - gy) > 185 for gx, gy, _ in groves):
            groves.append((x, y, rng.uniform(70, 110)))
    for gx, gy, radius in groves:
        main_tree = rng.choice(trees)
        planted = 0
        for _ in range(120):
            angle, reach = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * radius
            build = main_tree if rng.random() < 0.7 else rng.choice(trees)
            planted += plant(build, gx + math.cos(angle) * reach, gy + math.sin(angle) * reach * 0.7, rng.uniform(0.5, 0.72), 30, 78)
            if planted == 14:
                break
    # A dense edge all around.
    for x in range(0, 1281, 46):
        for y in (14, 708):
            plant(rng.choice(trees), x + rng.uniform(-12, 12), y + rng.uniform(-12, 12), rng.uniform(0.55, 0.75), 30, 78)
    for y in range(60, 690, 46):
        for x in (12, 1268):
            plant(rng.choice(trees), x + rng.uniform(-10, 10), y + rng.uniform(-12, 12), rng.uniform(0.55, 0.75), 30, 78)
    # The boss's lair is ringed with stumps and logs.
    for angle in range(0, 360, 40):
        a = math.radians(angle)
        x, y = boss[0] + math.cos(a) * 140, boss[1] + math.sin(a) * 108
        if distance_to_route(x, y, route) > 62:
            pieces.append((x, y, f'<g transform="translate({x:.0f} {y:.0f}) scale(0.42) translate(-80 -80)">{(stump if angle % 80 else log_a)()}</g>'))
    for build in (mushroom_a, rock_a, flowers, bush, rock_b, fern_a, flowers, mushroom_a):
        for _ in range(6):
            plant(build, rng.uniform(40, 1240), rng.uniform(60, 670), rng.uniform(0.28, 0.42), 62, 62)
    pieces.sort(key=lambda piece: piece[1])

    patches = "".join(
        f'<ellipse cx="{rng.uniform(0, 1280):.0f}" cy="{rng.uniform(0, 720):.0f}" rx="{rng.uniform(30, 90):.0f}" ry="{rng.uniform(16, 40):.0f}" fill="{rng.choice(["#9db46a", "#83984f"])}" opacity="0.6"/>'
        for _ in range(60)
    )
    floors = "".join(
        f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r + 34:.0f}" ry="{r * 0.7 + 30:.0f}" fill="#3f6b32" opacity="0.38"/>' for x, y, r in groves
    )
    px, py, prx, pry = pond
    water = (
        ellipse(px, py, prx + 9, pry + 9, "#c9b98a", stroke="none")
        + ellipse(px, py, prx, pry, "#62b4d8")
        + ellipse(px - 30, py - 12, 34, 9, "#a4dcf0", stroke="none")
        + "".join(ellipse(px + dx, py + dy, 17, 9, "#4f9b47", width=3) for dx, dy in ((36, 12), (58, -8), (-8, 20)))
        + circle(px + 40, py + 7, 6, "#f3a3d0", width=2.5)
    )
    lair = ellipse(boss[0], boss[1] + 18, 128, 100, "#6f5a3a", stroke="none", extra='opacity="0.75"') + ellipse(
        boss[0], boss[1] + 26, 96, 72, "#4a3a26", stroke="none", extra='opacity="0.7"'
    )
    return f'<rect width="1280" height="720" fill="#8fa45c"/>{patches}{floors}{lair}{water}' + "".join(p[2] for p in pieces)


def document(width, body, height=None):
    height = height or width
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">{body}</svg>\n'


def main():
    for family, (size, builders) in SPRITES.items():
        folder = OUT / family
        folder.mkdir(parents=True, exist_ok=True)
        for build in builders:
            drawing = build()
            pieces = zip(("_base", "_top"), drawing) if isinstance(drawing, tuple) else [("", drawing)]
            for suffix, body in pieces:
                (folder / f"{build.__name__}{suffix}.svg").write_text(document(size, body))
        print(f"{family}: {len(builders)} sprites")
    (OUT / "maps").mkdir(parents=True, exist_ok=True)
    (OUT / "maps" / "map_forest.svg").write_text(document(1280, map_forest(), 720))
    print("maps: 1 landscape")


if __name__ == "__main__":
    main()
