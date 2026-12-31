#!/usr/bin/env python3
"""Draws the sprites as SVG, in assets/sprites/: one folder per world, plus the shared shots.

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

# Walk sheets: one row per heading (rightwards ones, the game mirrors them for the left), one
# column per pose. The drawings read VIEW and STEP; "still" is the single picture.
VIEWS = ("front", "frontside", "side", "backside", "back")
STEPS = (1, 0, -1)
BOB = {1: 0, 0: -4, -1: 0}
VIEW, STEP = "still", 0
# Slant of a creature drawn from the side, when it heads diagonally.
TILT = 0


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
    # While a creature is lifted by its step, its shadow stays on the ground.
    cy += -BOB[STEP] if VIEW != "still" else 0
    flat_ = f' transform="rotate({-TILT} 64 80)"' if TILT else ""
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000000" opacity="0.22"{flat_}/>'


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


# Set by main() for the world being drawn.
ACCENT = moss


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
    return deck + posts + ACCENT(42), crossbow


def tower_lvl1():
    mount = circle(64, 64, 21, "#8a5a33") + circle(64, 64, 9, "#5b3a24", width=4)
    return parapet(44, 8) + ACCENT(44), barrel(64, 18, 20) + mount


def tower_lvl2():
    ring = circle(64, 64, 34, "none", width=10) + ellipse(64, 64, 34, 34, "none", stroke="#e0ab2f", width=4.5)
    mount = circle(64, 64, 23, "#6d5a63") + circle(64, 64, 10, "#e0ab2f", width=4)
    studs = "".join(circle(*(float(v) for v in polar(a, 34).split()), 5, "#ffd84a", width=3) for a in (90, 180, 270))
    return parapet(48, 10) + ring + studs + ACCENT(48), barrel(51, 16, 17) + barrel(77, 16, 17) + mount


def facet(angle, length, half, color, light):
    tip, a, b = polar(angle, length), polar(angle - half, length * 0.55), polar(angle + half, length * 0.55)
    return path(f"M64 64 L{a} L{tip} L{b} Z", color, width=4) + flat(f"M64 64 L{a} L{tip} Z", light, 0.9)


def ground():
    return dot(70, 72, 46, "#000000", 0.2)


def shaped(points, fill, width=5):
    """A closed outline through (angle, radius) points around the centre."""
    d = "M" + " L".join(polar(a, r) for a, r in points) + " Z"
    return path(d, fill, width=width)


def turned(svg, angle):
    return f'<g transform="rotate({angle} 64 64)">{svg}</g>'


def tower_ice():
    """Six crystals jutting out of a hexagonal stone."""
    spikes = "".join(
        shaped(((a - 16, 30), (a, 62), (a + 16, 30)), "#7cc8f5", width=4) + flat(f"M{polar(a - 16, 30)} L{polar(a, 58)} L{polar(a, 30)} Z", "#d4f2ff")
        for a in range(0, 360, 60)
    )
    stone = shaped([(a + 30, 44) for a in range(0, 360, 60)], STONE) + shaped([(a + 30, 33) for a in range(0, 360, 60)], "#e8f8ff", width=3.5)
    heart = "".join(facet(a, 30, 34, "#9adcff", "#ffffff") for a in (0, 90, 180, 270)) + circle(64, 64, 8, "#ffffff", width=3.5)
    return ground() + circle(64, 64, 48, "#2f86b5") + spikes + stone + ACCENT(40), heart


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
    """A brazier ringed with flames."""
    tongues = "".join(
        path(f"M{polar(a - 18, 36)} Q{polar(a - 10, 52)} {polar(a + 10, 62)} Q{polar(a + 4, 50)} {polar(a + 18, 36)} Z", "#ff7a1f", width=4)
        + flat(f"M{polar(a - 8, 38)} Q{polar(a - 2, 48)} {polar(a + 7, 54)} Q{polar(a + 4, 44)} {polar(a + 9, 38)} Z", "#ffc23d")
        for a in range(0, 360, 45)
    )
    bowl = circle(64, 64, 40, "#3d3438") + circle(64, 64, 31, "#c7803a", width=4) + circle(64, 64, 23, "#5a2a18", width=4)
    fire = flame(6, 27, 14, 0, "#ff6a1f", 4) + flame(5, 17, 9, 25, "#ffb02e", 0) + dot(64, 64, 6, "#fff0a0")
    return ground() + circle(64, 64, 48, "#c2571f") + tongues + bowl + ACCENT(38), fire


def tower_electric():
    """A square plate with a copper ball on each corner."""
    plate = path("M28 28 h72 q6 0 6 6 v60 q0 6 -6 6 h-72 q-6 0 -6 -6 v-60 q0 -6 6 -6 Z", "#5d6478") + path("M34 34 h60 v60 h-60 Z", "#767e94", width=3.5)
    rods = "".join(path(f"M64 64 L{polar(a, 56)}", width=11) + path(f"M64 64 L{polar(a, 56)}", stroke="#e08a3c", width=4) for a in (45, 135, 225, 315))
    balls = "".join(circle(*(float(v) for v in polar(a, 56).split()), 11, "#ffe23d", width=4) + dot(*(float(v) for v in polar(a, 58).split()), 3, "#fffbe0") for a in (45, 135, 225, 315))
    coil = "".join(circle(64, 64, r, fill, width=4) for r, fill in ((24, "#e08a3c"), (17, "#5d6478")))
    bolt = path("M70 44 L54 66 h10 l-6 18 L76 60 h-10 Z", "#fff27a", width=3.5)
    return ground() + circle(64, 64, 48, "#d9b21a") + plate + rods + ACCENT(40) + balls, coil + bolt


# --- enemies (128) ---------------------------------------------------------


def group(svg, transform):
    return f'<g transform="{transform}">{svg}</g>' if transform else svg


def face(svg, cx=64, size=1.0):
    """Eyes and mouth: they turn with the creature, and are gone once it walks away."""
    if VIEW == "back":
        return ""
    turn = {"frontside": (10, 0.86), "side": (19, 0.68), "backside": (27, 0.38)}.get(VIEW)
    if not turn:
        return svg
    shift, squeeze = turn
    return group(svg, f"translate({cx + shift * size:.1f} 0) scale({squeeze} 1) translate({-cx} 0)")


def limb(svg, side, reach=8, lift=8):
    """A leg or a fist: one side steps while the other stands."""
    phase = STEP * side
    if not phase:
        return svg
    dx = reach * phase if VIEW not in ("front", "back") else 0
    return group(svg, f"translate({dx} {-lift if phase > 0 else 0})")


def swing(svg, x, y, side=1, angle=20):
    """A wing, a neck or a flame turning around (x, y) with the steps."""
    return group(svg, f"rotate({angle * STEP * side} {x} {y})" if STEP else "")


def squash(svg, y=104, amount=0.08):
    """For those without legs: they stretch and gather themselves."""
    if not STEP:
        return svg
    wide = 1 + amount * STEP
    return group(svg, f"translate(64 {y}) scale({wide:.3f} {2 - wide:.3f}) translate(-64 {-y})")


def profile(front):
    """For creatures drawn from the side: `front` draws them coming or going."""

    def decorate(side):
        def build():
            global TILT
            if VIEW in ("front", "back"):
                return front()
            TILT = {"frontside": 20, "backside": -20}.get(VIEW, 0)
            drawing = group(side(), f"rotate({TILT} 64 80)" if TILT else "")
            TILT = 0
            return drawing

        build.__name__ = side.__name__
        build.profile = True
        return build

    return decorate


def paws(color, y=102, spread=20, rx=10):
    """Two feet seen from the front or the back."""
    return "".join(limb(ellipse(64 + side * spread, y, rx, 8, color, width=4), side) for side in (-1, 1))


def feet(x1, x2, y, color):
    return limb(ellipse(x1, y, 14, 8, color, width=4), 1) + limb(ellipse(x2, y, 14, 8, color, width=4), -1)


def thick(d, color, width=13, inner=6):
    """A limb: a coloured line with the dark outline."""
    return path(d, width=width) + path(d, stroke=color, width=inner)


def shrink(svg, k):
    """Keeps a big creature inside its cell."""
    return group(svg, f"translate(64 115) scale({k}) translate(-64 -115)")


def enemy_a():
    """A green goblin with its club."""
    skin, shade = "#a6cf45", "#7ba02c"
    ears = (
        path("M42 38 L4 24 Q14 50 42 56 Z", skin, width=4.5) + path("M86 38 L124 24 Q114 50 86 56 Z", skin, width=4.5)
        + flat("M36 41 L12 31 Q20 45 36 49 Z", "#e88f9a") + flat("M92 41 L116 31 Q108 45 92 49 Z", "#e88f9a")
    )
    legs = "".join(
        limb(thick(f"M{x} 92 L{x + dx} 108", skin) + ellipse(x + dx * 2, 111, 11, 6, "#6b4527", width=4), side)
        for x, dx, side in ((54, -4, -1), (74, 4, 1))
    )
    club = path("M96 92 L112 46 Q122 36 126 46 Q126 56 118 60 L104 96 Z", "#a8743f", width=4.5) + dot(116, 49, 3, INK)
    arm_left = limb(thick("M48 72 Q32 76 30 92", skin) + circle(30, 93, 7, skin, width=4), 1, reach=5, lift=5)
    arm_right = limb(thick("M80 72 Q94 78 98 88", skin) + circle(99, 89, 7, skin, width=4) + club, -1, reach=5, lift=5)
    tunic = "M48 62 L80 62 L92 98 L80 93 L72 100 L64 93 L54 100 L48 93 L36 98 Z"
    head = "M38 36 C40 18 52 12 64 12 C76 12 88 18 90 36 C92 52 76 68 64 68 C52 68 36 52 38 36 Z"
    tuft = path("M56 14 Q60 0 70 4 Q66 8 70 14", "#6b4527", width=4)
    nose = path("M60 46 L64 56 L70 48", shade, width=3.5)
    mouth = path("M50 57 Q64 66 78 57", width=4) + path("M54 59 l3 7 l5 -5 Z M70 61 l4 5 l3 -8 Z", "#ffffff", width=2.5)
    body = (
        legs + arm_left + path(tunic, "#d9402f") + path("M45 80 L83 80", stroke="#5d3a1f", width=6) + circle(64, 80, 4, "#ffd84a", width=2.5)
        + tuft + ears + path(head, skin) + face(eyes(52, 76, 36, r=8, look=1.5) + nose + mouth, size=0.7) + arm_right
    )
    return shadow(64, 115, 34, 7) + shrink(body, 0.9)


def enemy_b():
    """A grumpy mushroom."""
    cap = "M8 56 C10 24 36 6 64 6 C92 6 118 24 120 56 Q112 66 96 60 Q80 68 64 62 Q48 68 32 60 Q16 66 8 56 Z"
    spots = "".join(
        ellipse(x, y, rx, ry, "#fff6e0", width=3)
        for x, y, rx, ry in ((38, 30, 10, 8), (74, 20, 9, 7), (96, 40, 9, 8), (22, 48, 5, 5), (62, 44, 6, 5))
    )
    stem = "M46 60 L82 60 Q80 80 90 98 Q64 110 38 98 Q48 80 46 60 Z"
    arms = limb(thick("M46 82 Q28 82 26 68", "#f0dcb4"), 1, reach=3, lift=7) + limb(thick("M82 82 Q100 82 102 68", "#f0dcb4"), -1, reach=3, lift=7)
    feet_ = limb(ellipse(48, 108, 13, 8, "#c9a877", width=4), -1) + limb(ellipse(80, 108, 13, 8, "#c9a877", width=4), 1)
    mouth = path("M52 93 Q64 86 76 93", width=4.5)
    body = (
        feet_ + arms + path(stem, "#f7e8c6") + flat("M76 62 Q76 82 90 98 Q82 102 74 103 Q78 80 70 62 Z", "#d9c296") + path(stem)
        + face(eyes(55, 73, 78, r=7.5, look=1) + mouth, size=0.55) + path(cap, "#e8622a")
        + flat("M94 18 C112 30 118 44 120 56 Q112 66 96 60 C104 44 102 30 94 18 Z", "#b8431a") + path(cap) + spots
    )
    return shadow(64, 115, 36, 7) + shrink(body, 0.96)


def enemy_c():
    """A little hooded sorcerer."""
    cloth, shade = "#b93663", "#8a2348"
    robe = "M72 4 Q66 20 82 36 C96 52 100 80 108 104 L94 100 L84 110 L72 102 L60 110 L48 102 L34 110 L24 102 C34 78 32 52 46 36 C56 24 62 12 72 4 Z"
    opening = "M46 56 C46 42 54 36 66 36 C78 36 84 44 84 56 C84 70 76 76 65 76 C54 76 46 70 46 56 Z"
    stick = thick("M104 112 L110 34", "#a8743f", width=10, inner=4) + circle(110, 30, 9, "#7fe07a", width=4) + dot(107, 27, 3, "#e8ffe0")
    staff = limb(thick("M78 86 L100 78", cloth, width=12, inner=5) + stick + circle(104, 78, 8, "#e8b98a", width=4), 1, reach=5, lift=6)
    boots = limb(ellipse(48, 111, 11, 6, "#5d3a1f", width=4), -1) + limb(ellipse(80, 111, 11, 6, "#5d3a1f", width=4), 1)
    visage = (
        path(opening, "#e8b98a", width=4.5) + flat("M46 56 C46 42 54 36 66 36 C78 36 84 44 84 56 C72 46 58 46 46 56 Z", "#3d1526")
        + eyes(57, 74, 57, r=6.5, look=1.5) + path("M57 68 Q66 72 75 66", width=3.5)
    )
    gown = path(robe, cloth) + flat("M82 36 C96 52 100 80 108 104 L94 100 L88 106 C86 76 84 56 70 34 Z", shade) + path(robe)
    body = boots + swing(gown, 64, 36, angle=3) + face(visage, size=0.5) + staff
    return shadow(66, 115, 40, 7) + shrink(body, 0.96)


def fast_front():
    ears = path("M50 44 L32 10 L62 36 Z", "#f2b32b", width=4.5) + path("M78 44 L96 10 L66 36 Z", "#f2b32b", width=4.5)
    body = ellipse(64, 68, 26, 31, "#ffd438")
    tail = path("M64 90 q10 10 0 22", width=10) + path("M64 90 q10 10 0 22", stroke="#e6a21c", width=4) if VIEW == "back" else ""
    return (
        shadow(64, 107, 30, 8) + paws("#d98e1f", spread=17) + ears + body
        + flat("M80 46 C90 60 90 84 76 96 C84 80 86 62 80 46 Z", "#e6a21c")
        + face(eyes(54, 74, 60, r=7.5, look=0) + path("M56 80 Q64 86 72 80", width=4)) + tail
    )


def fox_front():
    fur, white = "#f28c28", "#fdf1dc"
    tail = "M70 92 C104 98 122 74 108 44 C100 60 86 66 72 76 Z"
    brush = path(tail, fur, width=4.5) + flat("M108 44 C112 56 110 64 102 68 C96 62 100 52 108 44 Z", white)
    legs = "".join(limb(thick(f"M{x} 90 L{x} 108", "#7a3b14", width=12, inner=5), side) for x, side in ((52, -1), (76, 1)))
    body = "M42 98 C38 66 50 56 64 56 C78 56 90 66 86 98 Q64 108 42 98 Z"
    ears = path("M36 42 L28 4 L58 26 Z", fur, width=4.5) + path("M92 42 L100 4 L70 26 Z", fur, width=4.5) + flat("M39 34 L34 14 L50 27 Z", INK) + flat("M89 34 L94 14 L78 27 Z", INK)
    head = "M30 44 C36 24 50 20 64 20 C78 20 92 24 98 44 L84 56 Q74 74 64 74 Q54 74 44 56 Z"
    muzzle = (
        flat("M42 52 Q52 50 64 58 Q76 50 86 52 Q74 74 64 74 Q54 74 42 52 Z", white) + eyes(52, 76, 42, r=6.5, look=0)
        + circle(64, 66, 4.5, INK, width=2)
    )
    drawing = ears + path(head, fur) + face(muzzle, size=0.75)
    if VIEW == "back":
        # Walking away: the brush is in front of everything.
        return shadow(64, 110, 34, 8) + legs + path(body, fur) + drawing + group(brush, "translate(-30 6)")
    return shadow(64, 110, 34, 8) + swing(brush, 72, 84, angle=8) + legs + path(body, fur) + flat("M52 68 Q64 60 76 68 Q76 96 64 100 Q52 96 52 68 Z", white) + drawing


@profile(fox_front)
def enemy_fast():
    """A fox at full speed."""
    fur, white = "#f28c28", "#fdf1dc"
    lines = path("M4 60 h16 M2 78 h14", stroke="#ffffff", width=5, extra='opacity="0.8"')
    tail = path("M42 72 C20 76 4 60 8 34 C22 44 40 46 50 62 Z", fur, width=4.5) + flat("M8 34 C10 46 14 52 22 54 C24 46 18 40 8 34 Z", white)
    legs = "".join(
        limb(thick(d, "#7a3b14", width=11, inner=4), side)
        for d, side in (("M48 82 L34 100 L22 100", 1), ("M62 86 L58 106 L48 108", -1), ("M82 84 L94 104 L106 104", 1), ("M92 78 L108 92 L120 88", -1))
    )
    body = "M38 72 C42 56 68 58 86 56 C100 58 102 78 90 86 C70 92 46 92 38 72 Z"
    ears = path("M78 40 L76 8 L96 32 Z", fur, width=4.5) + path("M94 34 L112 10 L112 44 Z", fur, width=4.5) + flat("M82 32 L81 18 L90 30 Z", INK)
    head = "M72 50 C74 32 90 28 102 36 L126 58 Q122 68 108 66 C100 74 80 72 72 50 Z"
    return (
        shadow(66, 110, 48, 7) + lines + legs + swing(tail, 46, 68, angle=9) + path(body, fur)
        + flat("M46 80 C60 92 80 90 92 82 C80 82 60 82 46 80 Z", white)
        + ears + path(head, fur) + flat("M84 62 C94 72 110 66 124 60 Q118 68 108 66 C100 74 90 72 84 62 Z", white) + path(head)
        + eyes(88, 102, 47, r=6, look=2) + circle(124, 59, 4.5, INK, width=2) + path("M106 64 l3 6 l4 -5 Z", "#ffffff", width=2)
    )


def enemy_armored():
    """A stag beetle under a faceted shell."""
    steel, shade, dark = "#b7c3d1", "#8290a3", "#4d5568"
    legs = "".join(
        limb(thick(d, dark, width=9, inner=3), side, reach=5, lift=5)
        for d, side in (
            ("M34 46 L14 36 L6 46", 1), ("M30 66 L10 66 L4 80", -1), ("M38 82 L22 96 L22 108", 1),
            ("M94 46 L114 36 L122 46", -1), ("M98 66 L118 66 L124 80", 1), ("M90 82 L106 96 L106 108", -1),
        )
    )
    pincers = (
        path("M46 90 C24 94 16 108 30 124 L36 114 L44 118 L40 108 C40 102 46 102 54 100 Z", "#e8edf3", width=4.5)
        + path("M82 90 C104 94 112 108 98 124 L92 114 L84 118 L88 108 C88 102 82 102 74 100 Z", "#e8edf3", width=4.5)
    )
    shell = "M64 6 L94 18 L104 50 L94 76 L64 84 L34 76 L24 50 L34 18 Z"
    plate = (
        path(shell, steel) + flat("M94 18 L104 50 L94 76 L64 84 L64 74 L84 66 L92 48 L84 16 Z", shade) + path(shell)
        + path("M64 8 L64 82 M36 30 L64 40 L92 30 M28 54 L64 62 L100 54", width=3.5) + path("M40 22 L58 14", stroke="#ffffff", width=6)
        + "".join(dot(x, y, 4, "#5c677a") for x, y in ((40, 40), (88, 40), (40, 66), (88, 66)))
    )
    head = path("M42 76 L64 68 L86 76 L84 98 L64 108 L44 98 Z", dark) + pincers + eyes(54, 74, 88, r=7.5, look=1)
    # Seen from above, the whole beetle turns its head where it goes.
    angle = {"frontside": -45, "side": -90, "backside": -135, "back": 180}.get(VIEW, 0)
    beetle = group(legs + plate + head, f"rotate({angle} 64 62)" if angle else "")
    return shadow(64, 112, 46, 9) + shrink(beetle, 0.92)


enemy_armored.profile = True


def enemy_swarm():
    """A wasp: thin waist, pointed tail, four wings."""

    def wing(d, side):
        return swing(path(d, "#e9f7ff", width=4, extra='opacity="0.92"'), 64, 50, side, 13)

    wings = (
        wing("M54 46 C30 40 4 22 6 8 C24 4 50 22 58 40 Z", 1) + wing("M74 46 C98 40 124 22 122 8 C104 4 78 22 70 40 Z", -1)
        + wing("M52 54 C34 58 14 58 8 48 C22 38 44 42 54 50 Z", 1) + wing("M76 54 C94 58 114 58 120 48 C106 38 84 42 74 50 Z", -1)
    )
    abdomen = "M64 64 C86 64 90 82 82 96 Q74 108 64 124 Q54 108 46 96 C38 82 42 64 64 64 Z"
    stripes = flat("M44 80 Q64 90 84 80 L84 90 Q64 100 44 90 Z", INK) + flat("M52 102 Q64 108 76 102 L70 112 Q64 114 58 112 Z", INK)
    legs = path("M54 62 L36 72 L34 86 M74 62 L92 72 L94 86", width=5)
    head = "M40 34 C40 20 50 16 64 16 C78 16 88 20 88 34 C88 48 74 58 64 58 C54 58 40 48 40 34 Z"
    antennae = path("M52 20 Q46 4 32 8 M76 20 Q82 4 96 8", width=4.5) + circle(32, 8, 4, INK) + circle(96, 8, 4, INK)
    body = (
        wings + legs + ellipse(64, 60, 13, 10, "#e0a800") + path(abdomen, "#ffcc2e") + stripes + path(abdomen)
        + antennae + path(head, "#ffcc2e") + face(eyes(53, 75, 36, r=8.5, look=1) + path("M56 50 Q64 45 72 50", width=4), size=0.65)
    )
    return shadow(64, 124, 22, 4) + shrink(body, 0.94)


def enemy_boss():
    """A purple ogre and its log."""
    skin, shade = "#9a54cc", "#72389f"
    log = path("M92 52 L104 4 Q116 -2 124 8 L116 58 Z", "#8a5c35", width=4.5) + ellipse(114, 6, 10, 6, "#c9a26b", width=3.5) + path("M106 24 l-10 -6 M112 40 l10 -6", width=5)
    legs = limb(path("M40 94 h20 v20 h-24 Z", "#5e2b86"), 1, reach=6) + limb(path("M68 94 h20 l4 20 h-24 Z", "#5e2b86"), -1, reach=6)
    torso = "M20 46 Q34 28 64 28 Q94 28 108 46 C108 68 92 84 90 100 Q64 108 38 100 C36 84 20 68 20 46 Z"
    arm_left = limb(thick("M26 52 Q6 68 12 94", skin, width=23, inner=14) + circle(13, 98, 13, skin), -1, reach=6, lift=7)
    arm_right = limb(log + thick("M102 52 Q116 62 104 72", skin, width=23, inner=14) + circle(101, 66, 12, skin), 1, reach=4, lift=5)
    loin = path("M36 92 L92 92 L96 106 L80 100 L72 110 L64 100 L54 110 L46 100 L32 106 Z", "#8a5c35", width=4.5)
    head = "M42 30 C42 14 52 8 64 8 C76 8 86 14 86 30 C86 46 76 54 64 54 C52 54 42 46 42 30 Z"
    horns = path("M46 18 C34 16 28 8 30 0 C36 8 46 8 52 12 Z", "#f1e3c2", width=4) + path("M82 18 C94 16 100 8 98 0 C92 8 82 8 76 12 Z", "#f1e3c2", width=4)
    jaw = path("M48 40 Q64 36 80 40 Q76 52 64 52 Q52 52 48 40 Z", "#3d1a52", width=4) + path("M50 41 L54 30 L59 40 Z M78 41 L74 30 L69 40 Z", "#fff6dc", width=2.5)
    lines = "M64 40 V92" if VIEW == "back" else "M64 62 v26 M46 66 Q54 72 62 66 M66 66 Q74 72 82 66"
    body = (
        legs + arm_left + path(torso, skin) + flat("M94 34 Q108 46 108 46 C108 68 92 84 90 100 Q80 103 72 104 C90 82 98 62 94 34 Z", shade) + path(torso)
        + path(lines, width=3.5, extra='opacity="0.55"') + loin + horns + path(head, skin) + face(eyes(54, 74, 26, r=7, look=1) + jaw, size=0.6) + arm_right
    )
    return shadow(64, 115, 52, 10) + shrink(body, 0.93)


def enemy_final():
    """The forest's final boss: an old stump come alive."""

    def bark(d, width, inner, color):
        return path(d, width=width) + path(d, stroke=color, width=inner)

    roots = (
        limb(bark("M30 96 C18 98 14 108 4 112 M44 104 C40 110 36 116 28 120", 15, 8, "#6b4527"), 1, reach=5, lift=7)
        + limb(bark("M84 104 C88 110 92 116 100 120 M98 96 C110 98 114 108 124 112", 15, 8, "#6b4527"), -1, reach=5, lift=7)
    )
    arms = (
        swing(bark("M26 66 C10 62 8 46 10 36 M14 52 L2 48", 14, 7, "#7d5330"), 26, 66, angle=10)
        + swing(bark("M102 66 C118 62 120 46 118 36 M114 52 L126 48", 14, 7, "#7d5330"), 102, 66, angle=10)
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
        + face(glow + brows + mouth)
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


def puff():
    """The cloud left where a creature falls."""
    blobs = ((64, 66, 30), (38, 74, 20), (92, 72, 22), (50, 44, 22), (82, 46, 20), (64, 90, 20))
    outline = "".join(circle(x, y, r, "#f4f1ea", width=9) for x, y, r in blobs)
    fill = "".join(dot(x, y, r - 1, "#f4f1ea") for x, y, r in blobs)
    shade = dot(84, 82, 12, "#d6d1c6") + dot(48, 82, 9, "#d6d1c6")
    return outline + fill + shade + dot(52, 40, 8, "#ffffff")


# --- effects (128) -----------------------------------------------------------


def burst_shape(points, outer, inner, turn=0):
    d = " L".join(
        f"{64 + (outer if i % 2 == 0 else inner) * math.cos(math.radians(i * 180 / points + turn)):.1f} "
        f"{64 + (outer if i % 2 == 0 else inner) * math.sin(math.radians(i * 180 / points + turn)):.1f}"
        for i in range(points * 2)
    )
    return f"M{d} Z"


def fx_boom():
    return path(burst_shape(10, 58, 34, 9), "#ff7a1f", width=6) + path(burst_shape(8, 36, 20), "#ffd84a", width=0) + dot(60, 60, 12, "#fff6c8")


def fx_shard():
    return path("M64 10 L82 64 L64 118 L46 64 Z", "#bfeaff", width=9) + flat("M64 20 L76 64 L64 64 Z", "#ffffff")


def fx_star():
    return path(burst_shape(5, 58, 26, -90), "#ffd84a", width=8) + dot(54, 50, 8, "#fff6c8")


def status_flame():
    return (
        path("M64 8 C84 34 102 54 98 82 C96 104 80 114 64 114 C48 114 32 104 30 82 C28 64 40 54 48 40 C52 56 58 60 62 62 C60 44 56 28 64 8 Z", "#ff6a1f", width=8)
        + flat("M64 54 C76 70 84 80 82 94 C80 104 72 108 64 108 C56 108 48 102 48 92 C48 80 58 74 64 54 Z", "#ffd84a")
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


# --- mountain: enemies (128) -----------------------------------------------


def mountain_a():
    """A gnome: tall pointed hat and a long white beard."""
    coat, shade = "#4f86bd", "#38648f"
    boots = limb(ellipse(48, 111, 12, 7, "#5d3a1f", width=4), -1) + limb(ellipse(80, 111, 12, 7, "#5d3a1f", width=4), 1)
    body = "M42 62 L86 62 L96 104 Q64 112 32 104 Z"
    arm_left = limb(thick("M46 72 Q30 80 28 94", coat) + circle(28, 95, 7, "#e8b98a", width=4), 1, reach=5, lift=5)
    pick = thick("M102 100 L106 52", "#a8743f", width=10, inner=4) + path("M88 56 Q106 40 124 58 Q106 52 88 56 Z", "#b7c3d1", width=4.5)
    arm_right = limb(thick("M82 72 Q98 76 102 80", coat) + pick + circle(103, 81, 7, "#e8b98a", width=4), -1, reach=5, lift=5)
    head = circle(64, 50, 21, "#e8b98a")
    beard = path("M42 54 Q52 62 64 56 Q76 62 86 54 C88 74 76 82 64 98 C52 82 40 74 42 54 Z", "#ffffff", width=4.5)
    visage = eyes(55, 73, 47, r=6.5, look=1) + beard + ellipse(64, 58, 8, 6, "#e07a62", width=3.5)
    # From behind, the white hair shows under the hat.
    hair = circle(64, 52, 21, "#ffffff") + path("M52 58 q2 8 8 12 M76 58 q-2 8 -8 12", width=3, extra='opacity="0.45"') if VIEW == "back" else ""
    hat = path("M38 42 Q56 30 58 4 Q74 8 90 42 Q64 32 38 42 Z", "#d94a4a", width=4.5) + path("M38 42 Q64 30 90 42", stroke="#ffffff", width=8) + circle(58, 6, 6, "#ffffff", width=3.5)
    return (
        shadow(64, 115, 36, 7) + boots + arm_left + path(body, coat) + flat("M74 62 L86 62 L96 104 Q86 108 78 108 Z", shade) + path(body)
        + head + hair + face(visage, size=0.55) + hat + arm_right
    )


def mountain_b():
    """A snowman come to life."""
    snow_, shade = "#f4f8fc", "#c6d6e8"
    twig = "#7a5230"
    arm_left = limb(thick("M42 72 L14 56 M24 62 L14 68", twig, width=9, inner=3), 1, reach=3, lift=8)
    arm_right = limb(thick("M86 72 L114 56 M104 62 L114 68", twig, width=9, inner=3), -1, reach=3, lift=8)
    feet_ = limb(ellipse(48, 110, 14, 8, shade, width=4), -1) + limb(ellipse(80, 110, 14, 8, shade, width=4), 1)
    belly = circle(64, 82, 29, snow_) + flat("M80 58 C96 70 96 96 78 106 C86 90 88 72 80 58 Z", shade)
    head = circle(64, 40, 22, snow_)
    visage = eyes(55, 73, 36, r=6, look=1) + path("M62 44 L92 50 L62 53 Z", "#f28c28", width=3.5) + "".join(dot(x, y, 2.6, INK) for x, y in ((52, 52), (58, 56), (66, 57), (74, 54)))
    scarf = path("M42 56 Q64 66 86 56 L86 64 Q64 76 42 64 Z", "#d94a4a", width=4) + limb(path("M76 66 L84 88 L72 88 L70 68 Z", "#d94a4a", width=4), 1, reach=3, lift=3)
    buttons = "" if VIEW == "back" else face(dot(64, 80, 4, INK) + dot(64, 92, 4, INK), size=0.7)
    hat = path("M46 24 h36 v7 h-36 Z", "#2f3448", width=4) + path("M52 4 h24 v20 h-24 Z", "#2f3448", width=4) + path("M52 18 h24", stroke="#d94a4a", width=5)
    return (
        shadow(64, 115, 36, 7) + feet_ + arm_left + arm_right + belly + buttons + head + scarf + face(visage, size=0.6) + hat
    )


def mountain_c():
    """A penguin with a woolly scarf."""
    coat, shade = "#34456b", "#24324f"
    feet_ = limb(ellipse(48, 110, 14, 8, "#f2a22b", width=4), -1) + limb(ellipse(80, 110, 14, 8, "#f2a22b", width=4), 1)
    flippers = (
        swing(path("M34 56 Q10 72 16 96 Q28 90 40 76 Z", coat, width=4.5), 36, 60, angle=14)
        + swing(path("M94 56 Q118 72 112 96 Q100 90 88 76 Z", coat, width=4.5), 92, 60, angle=14)
    )
    body = "M64 8 C88 8 96 30 96 58 C98 90 86 110 64 110 C42 110 30 90 32 58 C32 30 40 8 64 8 Z"
    front_ = (
        path("M64 34 C76 22 90 34 84 56 C92 76 86 100 64 102 C42 100 36 76 44 56 C38 34 52 22 64 34 Z", "#f4f8fc", width=3.5)
        + eyes(54, 74, 40, r=6.5, look=1) + path("M54 50 L74 50 L64 64 Z", "#f2a22b", width=3.5)
    )
    scarf = path("M34 66 Q64 78 94 66 L94 76 Q64 90 34 76 Z", "#4fb8a8", width=4) + limb(path("M76 78 L86 100 L74 102 L68 82 Z", "#4fb8a8", width=4), 1, reach=3, lift=3)
    tail = path("M52 102 L64 118 L76 102 Z", coat, width=4) if VIEW == "back" else ""
    return (
        shadow(64, 115, 36, 7) + feet_ + flippers + path(body, coat) + flat("M84 18 C96 30 96 44 96 58 C98 90 86 110 72 109 C88 88 90 44 84 18 Z", shade)
        + path(body) + face(front_, size=0.75) + tail + scarf
    )


def ibex_front():
    horns = "M50 42 C42 14 16 14 14 40 M78 42 C86 14 112 14 114 40"
    legs = "".join(
        limb(path(f"M{x} 84 v24", width=12) + path(f"M{x} 84 v22", stroke="#7a5a40", width=5), side)
        for x, side in ((50, -1), (78, 1))
    )
    tail = ellipse(64, 92, 9, 7, "#e8d8c0", width=4) if VIEW == "back" else ""
    return (
        shadow(64, 110, 34, 8) + legs + ellipse(64, 76, 30, 26, "#a98663") + path(horns, width=13) + path(horns, stroke="#e8dcc0", width=6)
        + circle(64, 52, 21, "#a98663") + face(eyes(55, 73, 49, r=7, look=0) + ellipse(64, 63, 8, 5, "#4a3526", width=2) + path("M58 72 L64 84 L70 72 Z", "#e8d8c0", width=4))
        + tail
    )


@profile(ibex_front)
def mountain_fast():
    """An ibex at full gallop."""
    legs = "".join(
        limb(path(d, width=12) + path(d, stroke="#7a5a40", width=5), side)
        for d, side in (("M44 82 L30 104 L20 102", 1), ("M58 86 L54 108 L44 108", -1), ("M84 86 L96 106 L108 104", 1), ("M96 78 L112 96 L122 92", -1))
    )
    horns = "M80 40 C74 14 46 10 34 30 M92 40 C92 16 74 4 58 8"
    return (
        shadow(66, 108, 44, 8) + path("M4 66 h18 M2 80 h20", stroke="#ffffff", width=5) + legs
        + path("M28 70 L14 56", width=9) + ellipse(62, 72, 38, 24, "#a98663")
        + flat("M30 80 Q62 104 96 80 Q88 96 62 96 Q40 96 30 80 Z", "#e8d8c0")
        + path(horns, width=13) + path(horns, stroke="#e8dcc0", width=6)
        + circle(92, 54, 21, "#a98663") + path("M104 66 L108 84 L96 72 Z", "#e8d8c0", width=4)
        + eyes(86, 103, 51, r=7, look=2.5) + ellipse(110, 64, 6, 4, "#4a3526", width=2)
    )


def mountain_armored():
    """A golem of stacked stones."""
    stone_fill, lit = "#8c8f9c", "#b7bbc8"
    fists = limb(path("M6 70 L24 60 L34 76 L28 94 L10 90 Z", stone_fill), -1) + limb(path("M122 70 L104 60 L94 76 L100 94 L118 90 Z", stone_fill), 1)
    legs = limb(path("M34 90 h24 l2 20 h-28 Z", "#6f7280"), 1, reach=6) + limb(path("M70 90 h24 l4 20 h-28 Z", "#6f7280"), -1, reach=6)
    torso = path("M26 48 L46 30 L86 32 L104 52 L98 92 L66 102 L32 92 Z", stone_fill)
    head = path("M42 24 L62 14 L86 22 L90 46 L66 56 L40 46 Z", lit)
    cracks = path("M46 66 L58 74 L52 88 M84 60 L74 76 L84 90", width=3.5)
    glow = "".join(dot(x, 36, 10, "#5ee0ff", 0.4) + circle(x, 36, 6, "#7fe9ff", width=3) for x in (55, 77))
    snow_top = path("M40 26 Q52 8 66 12 Q82 8 88 24 Q76 18 70 24 Q62 16 54 26 Q48 20 40 26 Z", "#ffffff", width=4)
    return shadow(64, 111, 48, 10) + legs + fists + torso + cracks + head + snow_top + face(glow + path("M54 47 h24", width=4.5))


def mountain_swarm():
    """A bat, one of many."""
    wing_left = "M50 60 L2 18 Q10 38 4 52 Q16 46 22 66 Q30 58 38 76 Q42 68 52 76 Z"
    wing_right = "M78 60 L126 18 Q118 38 124 52 Q112 46 106 66 Q98 58 90 76 Q86 68 76 76 Z"
    body = "M64 40 L88 62 L76 90 L64 100 L52 90 L40 62 Z"
    ears = path("M46 52 L32 8 L62 42 Z", "#5b4a7a", width=4.5) + path("M82 52 L96 8 L66 42 Z", "#5b4a7a", width=4.5) + flat("M46 42 L40 22 L54 40 Z", "#c58ae8") + flat("M82 42 L88 22 L74 40 Z", "#c58ae8")
    fangs = path("M55 78 l4 10 l5 -9 Z M66 79 l5 9 l4 -10 Z", "#ffffff", width=2.5)
    feet_ = path("M56 96 l-4 12 M72 96 l4 12", width=5)
    return (
        shadow(64, 118, 24, 5) + swing(path(wing_left, "#6c5690"), 52, 68, 1, 22) + swing(path(wing_right, "#6c5690"), 76, 68, -1, 22)
        + feet_ + ears + path(body, "#5b4a7a") + face(eyes(54, 74, 61, r=8, look=1) + path("M52 76 Q64 84 76 76", width=4) + fangs, size=0.6)
    )


def mountain_eagle():
    """Flies straight to the exit: its shadow stays on the ground, far below."""
    left = "M50 58 C30 26 14 24 2 28 L12 40 L2 44 L16 54 L8 60 C26 74 40 72 52 76 Z"
    right = "M78 58 C98 26 114 24 126 28 L116 40 L126 44 L112 54 L120 60 C102 74 88 72 76 76 Z"
    tail = path("M52 86 L46 106 L58 98 L64 108 L70 98 L82 106 L76 86 Z", "#f4efe4")
    return (
        shadow(64, 121, 26, 5) + swing(path(left, "#7a5232"), 52, 66, 1) + swing(path(right, "#7a5232"), 76, 66, -1) + tail
        + ellipse(64, 70, 20, 26, "#8d6240") + circle(64, 44, 20, "#f4efe4")
        + face(eyes(55, 73, 41, r=6.5, look=0) + path("M57 50 Q64 46 71 50 L64 66 Z", "#ffc62e", width=3.5))
    )


def mountain_boss():
    """A yeti: huge shoulders, small head, arms to the ground."""
    fur, shade, skin = "#eef4fa", "#c3d3e4", "#8fbfe0"
    legs = limb(path("M38 92 h22 v22 h-28 Z", fur), 1, reach=6) + limb(path("M68 92 h22 l6 22 h-28 Z", fur), -1, reach=6)
    torso = "M16 48 L26 38 L36 40 L44 28 L64 32 L84 28 L92 40 L102 38 L112 48 L104 62 L108 72 L94 76 L92 96 L80 92 L72 104 L64 94 L56 104 L48 92 L36 96 L34 76 L20 72 L24 62 Z"
    arm_left = limb(thick("M26 52 Q8 68 14 90", fur, width=25, inner=16) + circle(16, 98, 14, skin), -1, reach=6, lift=7)
    arm_right = limb(thick("M102 52 Q120 68 114 90", fur, width=25, inner=16) + circle(112, 98, 14, skin), 1, reach=6, lift=7)
    head = circle(64, 34, 23, fur)
    mug = ellipse(64, 38, 18, 17, skin, width=4) + eyes(56, 72, 33, r=6, look=1) + path("M52 44 Q64 40 76 44 Q72 54 64 54 Q56 54 52 44 Z", "#22384f", width=3.5) + path("M55 44 l3 6 l4 -7 Z M67 43 l4 7 l3 -6 Z", "#ffffff", width=2)
    horns = path("M46 20 C32 18 26 8 30 0 C36 8 46 8 54 12 Z", "#d9cdb4", width=4) + path("M82 20 C96 18 102 8 98 0 C92 8 82 8 74 12 Z", "#d9cdb4", width=4)
    body = (
        legs + path(torso, fur) + flat("M92 40 L112 48 L104 62 L108 72 L94 76 L92 96 L80 92 L74 100 C90 82 98 60 92 40 Z", shade) + path(torso)
        + path("M50 64 l6 8 l8 -6 l8 6 l6 -8", width=3.5, extra='opacity="0.55"') + arm_left + arm_right + horns + head + face(mug, size=0.6)
    )
    return shadow(64, 115, 54, 10) + shrink(body, 0.93)


def mountain_final():
    """The mountain's final boss: a colossus of rock with a frozen heart."""
    stone_fill, dark, lit = "#7d8294", "#5f6375", "#a8adbf"
    arms = (
        limb(path("M30 46 L8 52 L2 84 L14 100 L30 94 L26 70 L40 62 Z", stone_fill), -1, reach=6)
        + limb(path("M98 46 L120 52 L126 84 L114 100 L98 94 L102 70 L88 62 Z", stone_fill), 1, reach=6)
    )
    legs = limb(path("M32 92 L56 92 L58 118 L26 118 Z", dark), 1, reach=6) + limb(path("M72 92 L96 92 L102 118 L70 118 Z", dark), -1, reach=6)
    torso = path("M28 40 L50 26 L80 26 L102 42 L94 94 L64 106 L34 94 Z", stone_fill)
    head = path("M44 24 L54 8 L74 8 L86 24 L80 44 L64 50 L48 44 Z", lit)
    crystals = "".join(path(d, "#9fdcff", width=4) for d in ("M30 42 L20 14 L38 26 L40 40 Z", "M98 42 L110 12 L92 24 L88 40 Z", "M52 12 L56 0 L64 10 Z"))
    heart = dot(64, 70, 22, "#5ee0ff", 0.4) + path("M64 54 L78 70 L64 88 L50 70 Z", "#8ff0ff", width=4) + flat("M64 58 L73 70 L64 70 Z", "#ffffff")
    glow = "".join(dot(x, 28, 9, "#5ee0ff", 0.45) + circle(x, 28, 5.5, "#c8fbff", width=3) for x in (55, 73))
    snow_caps = "".join(path(d, "#ffffff", width=4) for d in ("M28 44 Q36 28 50 30 Q48 40 40 38 Q38 48 28 44 Z", "M100 44 Q92 28 78 30 Q80 40 88 38 Q90 48 100 44 Z"))
    cracks = path("M40 62 L48 76 L42 88 M90 58 L82 74 L90 84", width=3.5)
    return (
        shadow(64, 118, 56, 9) + legs + arms + torso + cracks + crystals + snow_caps + head
        + face(glow + path("M50 39 Q64 34 78 39", width=5) + path("M46 20 L60 26 M82 20 L68 26", width=5) + heart)
    )


# --- mountain: scenery (160) -----------------------------------------------


def snow_pine(dark, mid):
    def tier(y, half, height):
        d = f"M80 {y - height} L{80 + half} {y} Q{80 + half * 0.5} {y - 6} {80 + half * 0.35} {y + 6} Q80 {y - 4} {80 - half * 0.35} {y + 6} Q{80 - half * 0.5} {y - 6} {80 - half} {y} Z"
        cap = f"M80 {y - height} L{80 + half * 0.55} {y - height * 0.45} Q{80 + half * 0.25} {y - height * 0.3} 80 {y - height * 0.45} Q{80 - half * 0.25} {y - height * 0.3} {80 - half * 0.55} {y - height * 0.45} Z"
        return flat(d, mid) + flat(f"M80 {y - height} L{80 + half} {y} L86 {y - 8} Z", dark) + path(d) + path(cap, "#ffffff", width=3.5)

    return shadow(80, 142, 44, 12) + trunk(80, 110, 138, 9) + tier(118, 52, 48) + tier(90, 43, 46) + tier(62, 32, 50)


def pine_snow():
    return snow_pine("#1f4f4a", "#2f6b62")


def pine_snow_b():
    return snow_pine("#2a4a5e", "#3d6a80")


def peak():
    body = "M6 140 L52 52 L68 68 L84 24 L154 140 Q80 154 6 140 Z"
    return (
        shadow(82, 142, 76, 12) + flat(body, "#8e93a8") + flat("M84 24 L154 140 L96 146 Z", "#6d7288") + path(body)
        + path("M84 24 L108 64 L96 60 L88 74 L80 60 L70 68 Z", "#ffffff", width=4)
        + path("M52 52 L64 76 L52 72 L42 72 Z", "#ffffff", width=4)
    )


def peak_b():
    body = "M20 140 L76 44 L140 140 Q80 152 20 140 Z"
    return (
        shadow(82, 142, 62, 11) + flat(body, "#9a9db0") + flat("M76 44 L140 140 L88 144 Z", "#777b90") + path(body)
        + path("M76 44 L102 84 L90 80 L82 94 L72 80 L58 82 Z", "#ffffff", width=4)
    )


def boulder_snow():
    cap = path("M38 76 Q52 54 68 56 Q92 50 108 64 Q100 76 90 68 Q80 82 68 70 Q56 82 38 76 Z", "#ffffff", width=4)
    return shadow(82, 128, 58, 13) + stone(((26, 116), (38, 74), (66, 54), (106, 60), (134, 92), (130, 120), (80, 130)), ((38, 74), (66, 54), (106, 60), (96, 82), (58, 88))) + cap


def rocks_snow():
    return rock_b() + path("M34 90 Q52 70 70 82 Q60 90 52 86 Q44 96 34 90 Z M88 100 Q108 86 128 104 Q114 108 108 102 Q98 110 88 100 Z", "#ffffff", width=3.5)


def crystal():
    shards = (
        path("M62 130 L44 74 L60 62 L78 128 Z", "#8ad2f5") + path("M94 130 L120 80 L104 66 L80 126 Z", "#6fbbe8")
        + path("M70 132 L66 58 L82 32 L98 58 L94 132 Z", "#b9ecff") + flat("M82 36 L96 59 L92 130 L82 130 Z", "#73c2ee")
        + path("M74 62 L76 108", stroke="#ffffff", width=6)
    )
    return shadow(82, 132, 46, 10) + shards


def dead_tree():
    d = "M80 138 L78 92 L52 68 L36 70 M78 92 L80 58 L66 34 M80 58 L98 40 L102 22 M79 108 L108 86 L126 90"
    return shadow(80, 138, 34, 8) + path(d, width=17) + path(d, stroke="#8a6f62", width=8) + path("M54 66 q8 -6 16 0 M98 36 q8 -4 12 4", stroke="#ffffff", width=6)


def snowdrift():
    d = "M16 126 Q28 98 58 104 Q76 82 104 100 Q138 98 146 126 Q80 144 16 126 Z"
    return shadow(82, 130, 66, 10) + path(d, "#ffffff") + flat("M104 100 Q138 98 146 126 Q120 134 100 134 Q122 120 104 100 Z", "#cfe0f0")


def cabin():
    walls = path("M36 76 L124 76 L124 136 L36 136 Z", "#8a5a33") + path("M36 96 h88 M36 116 h88", width=3.5)
    door = path("M68 136 v-32 a12 12 0 0 1 24 0 v32 Z", "#4a2c18", width=4) + path("M46 92 h16 v18 h-16 Z", "#ffd84a", width=4)
    roof = path("M22 82 L80 28 L138 82 L124 88 L80 48 L36 88 Z", "#a84435")
    cap = path("M40 66 L80 28 L120 66 Q108 70 104 60 Q94 72 86 56 Q80 66 72 56 Q64 72 56 60 Q52 70 40 66 Z", "#ffffff", width=4)
    return shadow(82, 138, 62, 11) + walls + door + roof + cap


# --- mountain: tower accent and world map ----------------------------------


def snow(r):
    """The mountain touch: a little snow on the rim."""

    def tuft(angle, size):
        x, y = (float(v) for v in polar(angle, r - 3).split())
        blobs = ((0, 0, 7), (8, 3, 5), (-7, 4, 4.5), (3, -5, 4))
        outline = "".join(circle(x + dx * size, y + dy * size, br * size, "#ffffff", width=4) for dx, dy, br in blobs)
        return outline + "".join(dot(x + dx * size, y + dy * size, br * size - 0.5, "#ffffff") for dx, dy, br in blobs)

    return tuft(305, 0.85) + tuft(140, 0.65)


# Where the monsters strolling on a map cannot go, as ellipses (x, y, rx, ry). Filled by the map
# being drawn.
SOLID = []
# Low enough to be walked through.
PASSABLE = {"flowers", "mushroom_a", "fern_a", "snowdrift", "wheat", "wheat_b", "sunflowers", "flowers_p", "cattails", "lilypads", "bubbles", "ash_pile"}


def footprint(build, x, y, scale):
    """Notes that a piece of scenery drawn at (x, y) is in the way."""
    if build.__name__ not in PASSABLE:
        SOLID.append((round(x), round(y + 8 * scale), round(62 * scale + 12), round(56 * scale + 10)))


def pool_of(x, y, rx, ry):
    SOLID.append((round(x), round(y), round(rx + 22), round(ry + 16)))


def river(start, *curves):
    """Circles along a chain of Bézier curves, each given by its two controls and its end."""
    at = start
    for c1, c2, end in curves:
        for i in range(25):
            t, u = i / 24, 1 - i / 24
            x, y = (u**3 * at[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t**3 * end[k] for k in (0, 1))
            SOLID.append((round(x), round(y), 40, 34))
        at = end


def map_mountain():
    data = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][1]
    boss = data["mapBoss"]
    route = [(data["mapNodes"][0][0] - 120, data["mapNodes"][0][1] + 40), *data["mapNodes"], boss]
    rng = random.Random(4)
    lake = (520, 160, 112, 50)

    def free(x, y, gap):
        px, py, prx, pry = lake
        return (
            distance_to_route(x, y, route) >= gap
            and math.hypot(x - boss[0], y - boss[1]) >= 135 + gap / 3
            and ((x - px) / (prx + 45)) ** 2 + ((y - py) / (pry + 45)) ** 2 >= 1
        )

    pieces = []

    def plant(build, x, y, scale, spacing, gap):
        if not free(x, y, gap) or any(math.hypot(x - px, y - py) < spacing for px, py, _ in pieces):
            return False
        flip = -scale if rng.random() < 0.5 else scale
        footprint(build, x, y, scale)
        pieces.append((x, y, f'<g transform="translate({x:.0f} {y:.0f}) scale({flip:.2f} {scale:.2f}) translate(-80 -80)">{build()}</g>'))
        return True

    # Ranges of peaks first, pine woods below them.
    for x in range(20, 1281, 70):
        plant(rng.choice((peak, peak_b)), x + rng.uniform(-14, 14), rng.uniform(18, 60), rng.uniform(0.85, 1.15), 48, 90)
    centres = []
    for _ in range(2000):
        x, y = rng.uniform(0, 1280), rng.uniform(100, 720)
        if len(centres) < 11 and free(x, y, 105) and all(math.hypot(x - cx, y - cy) > 185 for cx, cy in centres):
            centres.append((x, y))
    for i, (cx, cy) in enumerate(centres):
        builds = (peak, peak_b, boulder_snow) if i % 2 else (pine_snow, pine_snow_b)
        count = 4 if i % 2 else 11
        planted = 0
        for _ in range(120):
            angle, reach = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * 80
            scale = rng.uniform(0.6, 0.9) if i % 2 else rng.uniform(0.5, 0.7)
            planted += plant(rng.choice(builds), cx + math.cos(angle) * reach, cy + math.sin(angle) * reach * 0.7, scale, 44 if i % 2 else 30, 82)
            if planted == count:
                break
    for x in range(0, 1281, 46):
        plant(rng.choice((pine_snow, pine_snow_b)), x + rng.uniform(-12, 12), 710 + rng.uniform(-12, 8), rng.uniform(0.55, 0.75), 30, 78)
    for build in (crystal, rocks_snow, snowdrift, dead_tree, boulder_snow, snowdrift, rocks_snow):
        for _ in range(6):
            plant(build, rng.uniform(40, 1240), rng.uniform(120, 670), rng.uniform(0.3, 0.45), 62, 64)
    plant(cabin, 300, 560, 0.75, 60, 80) or plant(cabin, 760, 590, 0.75, 60, 80)
    pieces.sort(key=lambda piece: piece[1])

    patches = "".join(
        f'<ellipse cx="{rng.uniform(0, 1280):.0f}" cy="{rng.uniform(0, 720):.0f}" rx="{rng.uniform(40, 120):.0f}" ry="{rng.uniform(20, 55):.0f}" fill="{rng.choice(["#ffffff", "#e8f1f8", "#97a0ad"])}" opacity="0.75"/>'
        for _ in range(55)
    )
    px, py, prx, pry = lake
    pool_of(px, py, prx, pry)
    water = (
        ellipse(px, py, prx + 9, pry + 9, "#ffffff", stroke="none") + ellipse(px, py, prx, pry, "#a9ddf2")
        + path(f"M{px - 70} {py - 8} L{px - 30} {py + 6} L{px - 6} {py - 6} M{px + 24} {py + 14} L{px + 60} {py - 4}", stroke="#ffffff", width=4)
    )
    lair = ellipse(boss[0], boss[1] + 18, 128, 100, "#777d8e", stroke="none", extra='opacity="0.8"') + ellipse(
        boss[0], boss[1] + 26, 96, 72, "#565b6c", stroke="none", extra='opacity="0.75"'
    )
    return f'<rect width="1280" height="720" fill="#c2cbd4"/>{patches}{lair}{water}' + "".join(p[2] for p in pieces)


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
    data = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][0]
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
        footprint(build, x, y, scale)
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
    pool_of(px, py, prx, pry)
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


# --- specialised towers added with the plains (128) --------------------------


def tower_sniper():
    """A long gun on a tripod."""
    legs = "".join(
        path(f"M64 64 L{polar(a, 54)}", width=15) + path(f"M64 64 L{polar(a, 54)}", stroke="#7d9b55", width=7)
        + circle(*(float(v) for v in polar(a, 54).split()), 9, "#4d5568", width=4)
        for a in (180, 60, 300)
    )
    deck = circle(64, 64, 26, STONE) + circle(64, 64, 17, FLOOR, width=3.5)
    gun = (
        path("M60 70 L61 2 h6 L68 70 Z", "#4d5568", width=4) + path("M56 2 h16 v9 h-16 Z", "#2f3646", width=3.5)
        + path("M52 58 h24 l5 34 h-34 Z", "#5d7a3f", width=4.5) + circle(64, 46, 10, "#9fdcff", width=4) + dot(61, 43, 3, "#ffffff")
    )
    return ground() + circle(64, 64, 48, "#4d6b3a") + legs + deck + ACCENT(26), gun


def tower_bomb():
    """A fat mortar behind its sandbags."""
    bags = "".join(
        turned(ellipse(64, 15, 19, 12, "#d8b77a", width=4) + path("M54 13 h20", stroke="#a8844d", width=3), a) for a in range(0, 360, 40)
    )
    pit = circle(64, 64, 42, "#8a6a45")
    mortar = (
        path("M38 76 L42 30 h44 L90 76 Z", "#4d5568", width=5) + ellipse(64, 30, 24, 13, "#1d1b26", width=5) + ellipse(64, 30, 14, 7, "#3a3340", width=0)
        + path("M42 50 h44", stroke="#e0ab2f", width=7) + circle(64, 74, 20, "#c1452f") + circle(64, 74, 8, "#ffd84a", width=4)
    )
    return ground() + circle(64, 64, 48, "#8a3f3f") + pit + bags + ACCENT(40), mortar


def shot_sniper():
    tail = path("M2 64 h50", stroke="#ffffff", width=9, extra='opacity="0.7"')
    return tail + path("M46 50 H92 Q122 56 124 64 Q122 72 92 78 H46 Z", "#e0ab2f", width=8) + path("M62 52 v24", stroke=INK, width=5)


def shot_bomb():
    fuse = path("M62 40 Q54 14 30 22", width=7) + star_spark(28, 22)
    return circle(74, 70, 38, "#3a3f4d", width=10) + dot(60, 56, 11, "#8b93a8") + fuse


def star_spark(x, y):
    return dot(x, y, 13, "#ffb02e") + dot(x, y, 6, "#fff0a0")


# --- plains: enemies (128) ---------------------------------------------------


def plains_a():
    """A rooster, always ready for a fight."""
    white, shade, red = "#f7f1e4", "#d9ccb0", "#e0402f"
    legs = "".join(
        limb(thick(f"M{x} 90 L{x} 108 L{x - 8} 114 M{x} 108 L{x + 8} 114", "#f2a22b", width=9, inner=3), side)
        for x, side in ((54, -1), (74, 1))
    )
    plume = "".join(
        path(d, color, width=4)
        for d, color in (
            ("M50 74 C20 76 6 52 14 28 C24 48 42 52 58 60 Z", "#2f8a78"),
            ("M78 74 C108 76 122 52 114 28 C104 48 86 52 70 60 Z", "#2f8a78"),
            ("M58 66 C36 52 30 32 40 16 C46 36 60 44 68 56 Z", "#3fae96"),
        )
    )
    body = "M64 34 C84 34 96 56 92 76 C90 94 78 100 64 100 C50 100 38 94 36 76 C32 56 44 34 64 34 Z"
    wings = (
        swing(path("M42 62 Q22 70 26 92 Q42 88 50 76 Z", shade, width=4), 44, 64, angle=14)
        + swing(path("M86 62 Q106 70 102 92 Q86 88 78 76 Z", shade, width=4), 84, 64, angle=14)
    )
    comb = path("M50 22 Q46 6 58 10 Q62 -2 70 8 Q82 4 78 22 Z", red, width=4)
    head = circle(64, 34, 21, white)
    visage = eyes(56, 72, 30, r=6.5, look=1) + path("M54 40 L74 40 L64 56 Z", "#f2a22b", width=3.5) + path("M58 50 Q54 66 62 64 Q66 70 70 62 Q72 52 66 50 Z", red, width=3)
    drawing = legs + path(body, white) + flat("M84 44 C96 56 96 70 92 76 C90 94 78 100 68 100 C84 84 90 64 84 44 Z", shade) + path(body) + wings + comb + head + face(visage, size=0.6)
    # The tail shows behind it when it comes, in front when it leaves.
    return shadow(64, 116, 32, 6) + shrink(drawing + plume if VIEW == "back" else plume + drawing, 0.94)


def plains_b():
    """An ear of corn in its husk."""
    cob, grain, leaf = "#ffd23d", "#d99a16", "#7fb53a"
    feet_ = limb(ellipse(50, 112, 12, 7, "#8a5a33", width=4), -1) + limb(ellipse(78, 112, 12, 7, "#8a5a33", width=4), 1)
    body = "M64 6 C84 8 90 36 88 66 C88 96 78 108 64 108 C50 108 40 96 40 66 C38 36 44 8 64 6 Z"
    kernels = path("M52 16 Q48 60 52 104 M76 16 Q80 60 76 104 M64 8 V30 M44 40 H84 M41 56 H87 M41 84 H87", stroke=grain, width=3)
    husk = (
        swing(path("M46 108 C16 102 8 70 16 46 C24 70 38 76 52 90 Z", leaf, width=4.5), 48, 100, angle=12)
        + swing(path("M82 108 C112 102 120 70 112 46 C104 70 90 76 76 90 Z", leaf, width=4.5), 80, 100, angle=12)
        + path("M40 84 Q52 100 64 100 Q76 100 88 84 Q92 108 64 114 Q36 108 40 84 Z", "#6a9a2e", width=4.5)
    )
    silk = path("M64 8 Q56 -2 48 6 M64 8 Q66 -4 76 2", stroke="#b0723c", width=5)
    visage = eyes(54, 74, 48, r=7.5, look=1) + path("M52 72 Q64 62 76 72", width=4.5)
    return shadow(64, 116, 34, 7) + shrink(feet_ + silk + path(body, cob) + kernels + path(body) + face(visage, size=0.55) + husk, 0.96)


def plains_c():
    """A little farmer with a wide straw hat and a fork."""
    skin, denim, shirt = "#e8b98a", "#4a6fb5", "#c1452f"
    legs = "".join(limb(thick(f"M{x} 90 L{x} 106", denim, width=15, inner=8) + ellipse(x + dx, 111, 12, 7, "#6b4527", width=4), side) for x, dx, side in ((52, -3, -1), (74, 3, 1)))
    torso = "M46 60 L82 60 L88 94 L40 94 Z"
    bib = path("M52 74 H76 L80 94 H48 Z", denim, width=3.5) + path("M52 74 L48 60 M76 74 L80 60", stroke=denim, width=6)
    prongs = "M98 40 Q100 52 112 48 Q124 46 120 28 M110 48 L108 24 M98 40 L96 26"
    fork = thick("M102 108 L110 44", "#a8743f", width=10, inner=4) + path(prongs, width=9) + path(prongs, stroke="#d7dce5", width=4)
    arm_left = limb(thick("M48 68 Q32 74 30 88", shirt) + circle(30, 90, 7, skin, width=4), 1, reach=5, lift=5)
    arm_right = limb(thick("M80 68 Q96 74 102 78", shirt) + fork + circle(105, 79, 7, skin, width=4), -1, reach=5, lift=5)
    head = circle(64, 44, 20, skin)
    visage = eyes(56, 72, 49, r=6, look=1) + ellipse(64, 56, 6, 5, "#e07a62", width=3) + path("M54 63 Q64 60 74 63", width=4)
    if VIEW == "back":
        head += path("M44 40 Q42 66 64 66 Q86 66 84 40 Z", "#8a5a33", width=4)
    hat = path("M16 34 Q64 14 112 34 Q64 46 16 34 Z", "#f2c94c", width=4.5) + path("M46 30 Q48 6 64 6 Q80 6 82 30 Q64 36 46 30 Z", "#f2c94c", width=4.5) + path("M47 26 Q64 32 81 26", stroke=shirt, width=6)
    return shadow(64, 115, 36, 7) + shrink(legs + arm_left + path(torso, shirt) + bib + head + face(visage, size=0.55) + hat + arm_right, 0.95)


def hare_front():
    ears = path("M52 44 C36 26 36 6 46 4 C58 8 62 28 62 40 Z", "#c9a27a", width=4.5) + path("M76 44 C92 26 92 6 82 4 C70 8 66 28 66 40 Z", "#c9a27a", width=4.5)
    tail = circle(64, 88, 12, "#f7f1e4", width=4) if VIEW == "back" else ""
    return (
        shadow(64, 108, 34, 8) + paws("#a47c55", spread=20, rx=12) + ears + ellipse(64, 76, 27, 25, "#c9a27a")
        + circle(64, 56, 22, "#c9a27a") + face(eyes(55, 73, 53, r=7, look=0) + ellipse(64, 66, 5, 4, "#e07a8a", width=2.5) + path("M58 73 Q64 77 70 73", width=3.5))
        + tail
    )


@profile(hare_front)
def plains_fast():
    """A hare at full speed."""
    legs = "".join(
        limb(path(d, width=13) + path(d, stroke="#a47c55", width=6), side)
        for d, side in (("M40 84 Q24 90 14 108 L28 108", 1), ("M82 90 L94 106 L108 104", -1))
    )
    ears = path("M76 46 C58 26 34 16 22 22 C34 38 56 46 70 54 Z", "#c9a27a", width=4.5) + path("M88 40 C80 14 62 2 50 8 C56 26 72 38 80 48 Z", "#c9a27a", width=4.5)
    return (
        shadow(64, 108, 44, 8) + path("M4 62 h18 M2 78 h16", stroke="#ffffff", width=5) + legs
        + circle(24, 72, 11, "#f7f1e4", width=4) + ears + ellipse(58, 76, 36, 25, "#c9a27a")
        + flat("M30 86 Q58 106 90 86 Q80 98 58 99 Q40 98 30 86 Z", "#f0e2cc")
        + circle(90, 62, 23, "#c9a27a") + eyes(84, 101, 58, r=7, look=2.5) + ellipse(111, 70, 5, 4, "#e07a8a", width=2.5)
    )


def tortoise_front():
    legs = "".join(limb(ellipse(x, 98, 13, 12, "#8fae5a", width=4.5), side) for x, side in ((30, -1), (98, 1)))
    shell = "M20 82 C18 40 40 24 64 24 C88 24 110 40 108 82 Q64 102 20 82 Z"
    plates = path("M46 40 L82 40 L90 62 L64 74 L38 62 Z M46 40 L32 32 M82 40 L96 32 M90 62 L106 66 M38 62 L22 66 M64 74 V90", width=4)
    head = "" if VIEW == "back" else circle(64, 88, 20, "#9fc46a") + face(eyes(56, 72, 84, r=7, look=0) + path("M56 96 Q64 101 72 96", width=4))
    tail = path("M64 90 L64 108", width=12) + path("M64 90 L64 106", stroke="#8fae5a", width=5) if VIEW == "back" else ""
    return shadow(64, 110, 48, 10) + legs + tail + flat(shell, "#7a5c3a") + path(shell) + plates + path("M30 56 Q38 40 52 34", stroke="#c9a875", width=6) + head


@profile(tortoise_front)
def plains_armored():
    """A tortoise."""
    legs = "".join(limb(ellipse(x, y, 13, 10, "#8fae5a", width=4.5), side, reach=6, lift=5) for x, y, side in ((28, 98, 1), (56, 106, -1), (88, 104, 1)))
    head = circle(100, 70, 21, "#9fc46a") + eyes(94, 110, 66, r=7, look=2.5) + path("M94 80 Q102 84 110 79", width=4)
    shell = "M12 88 C10 46 34 28 58 28 C84 28 100 52 100 88 Q56 104 12 88 Z"
    plates = path("M36 46 L60 40 L76 56 L70 76 L46 78 L32 64 Z M36 46 L22 40 M76 56 L92 52 M70 76 L80 94 M46 78 L36 96 M32 64 L14 68", width=4)
    return (
        shadow(64, 110, 50, 10) + legs + flat(shell, "#7a5c3a") + flat("M68 30 C90 40 100 62 100 88 Q84 93 72 95 C90 70 86 48 68 30 Z", "#5c432a")
        + path(shell) + plates + path("M26 56 Q34 40 48 35", stroke="#c9a875", width=6) + head
    )


def locust_front():
    wings = (
        swing(ellipse(30, 56, 28, 11, "#eaf6c8", width=4, extra='transform="rotate(28 30 56)"'), 52, 70, 1)
        + swing(ellipse(98, 56, 28, 11, "#eaf6c8", width=4, extra='transform="rotate(-28 98 56)"'), 76, 70, -1)
    )
    legs = "".join(limb(path(d, width=10) + path(d, stroke="#7f9e2e", width=4), side) for d, side in (("M46 84 L28 74 L24 106", -1), ("M82 84 L100 74 L104 106", 1)))
    return (
        shadow(64, 112, 30, 6) + wings + legs + ellipse(64, 80, 22, 27, "#a8c93c") + circle(64, 60, 23, "#b9d94a")
        + path("M54 42 Q46 20 30 20 M74 42 Q82 20 98 20", width=4.5) + face(eyes(55, 73, 58, r=8, look=0) + path("M56 74 Q64 78 72 74", width=4))
    )


@profile(locust_front)
def plains_swarm():
    """A locust, one of a cloud."""
    wings = swing(
        ellipse(40, 50, 30, 11, "#eaf6c8", width=4, extra='transform="rotate(20 40 50)"') + ellipse(50, 40, 30, 11, "#eaf6c8", width=4, extra='transform="rotate(38 50 40)"'),
        66, 66, 1, 16,
    )
    legs = "".join(
        limb(path(d, width=10) + path(d, stroke="#7f9e2e", width=4), side)
        for d, side in (("M50 82 L30 62 L18 104", 1), ("M66 86 L60 106", -1), ("M80 84 L90 106", 1))
    )
    return (
        shadow(64, 112, 34, 6) + legs + wings
        + ellipse(58, 76, 34, 19, "#a8c93c") + path("M44 62 v28 M60 58 v36", width=4, extra='opacity="0.6"')
        + circle(92, 68, 22, "#b9d94a") + path("M92 48 Q94 30 112 24 M102 52 Q112 40 122 40", width=4.5) + eyes(86, 103, 64, r=7.5, look=2.5)
        + path("M88 82 Q96 85 103 80", width=4)
    )


def plains_mole():
    mound = path("M10 108 Q22 76 46 82 Q64 70 84 82 Q108 76 118 108 Q64 122 10 108 Z", "#9a6b3c")
    claws = "".join(
        limb("".join(path(f"M{x} 94 l{dx} 10 M{x + 7} 92 l{dx} 13 M{x + 14} 94 l{dx} 10", stroke="#f1e3c2", width=5)), side, reach=4, lift=10)
        for x, dx, side in ((24, -4, -1), (88, 4, 1))
    )
    body = path("M32 94 C28 46 44 28 64 28 C84 28 100 46 96 94 Q64 104 32 94 Z", "#6b5368")
    features = (
        ellipse(64, 72, 17, 12, "#f0a7b4") + dot(58, 71, 3.5, INK) + dot(70, 71, 3.5, INK) + eyes(50, 78, 52, r=7, look=1)
        + path("M36 72 h-18 M38 80 l-17 6 M92 72 h18 M90 80 l17 6", width=3.5)
    )
    return (
        shadow(64, 112, 54, 9) + body + flat("M80 34 C96 48 100 70 96 94 Q84 98 74 99 C88 76 90 54 80 34 Z", "#523f50")
        + face(features) + mound + claws
    )


def plains_mound():
    """What shows of a mole that is digging."""
    clods = "".join(circle(x, y, r, "#9a6b3c", width=4) for x, y, r in ((24, 100, 8), (106, 98, 9), (88, 76, 6), (38, 78, 5)))
    heap = path("M18 108 Q30 66 52 74 Q66 56 82 74 Q104 68 110 108 Q64 122 18 108 Z", "#9a6b3c")
    return shadow(64, 112, 50, 9) + clods + heap + flat("M82 74 Q104 68 110 108 Q92 116 74 116 Q96 100 82 74 Z", "#6f4a28") + path("M44 94 q10 -8 20 0 q10 8 20 0", width=4)


def plains_boss():
    """A bull standing up, all shoulders."""
    hide, shade = "#8a4f38", "#6a3a28"
    legs = "".join(
        limb(path(f"M{x} 90 h20 l{dx} 20 h-22 Z", shade) + path(f"M{x + dx - 2} 108 h22 v8 h-22 Z", "#3a3340", width=4), side, reach=6)
        for x, dx, side in ((40, -2, 1), (68, 2, -1))
    )
    torso = "M14 50 Q30 30 64 34 Q98 30 114 50 C110 70 94 80 88 98 Q64 106 40 98 C34 80 18 70 14 50 Z"
    arm_left = limb(thick("M24 54 Q8 70 16 86", hide, width=24, inner=15) + circle(18, 92, 13, "#5a3a2a"), -1, reach=6, lift=7)
    arm_right = limb(thick("M104 54 Q120 70 112 86", hide, width=24, inner=15) + circle(110, 92, 13, "#5a3a2a"), 1, reach=6, lift=7)
    belt = path("M40 90 Q64 98 88 90 L86 100 Q64 108 42 100 Z", "#e0ab2f", width=4)
    horns = path("M48 24 C24 30 4 22 4 4 C14 16 30 14 50 12 Z", "#f1e3c2", width=4) + path("M80 24 C104 30 124 22 124 4 C114 16 98 14 78 12 Z", "#f1e3c2", width=4)
    head = "M44 16 C50 8 78 8 84 16 L88 40 Q80 58 64 58 Q48 58 40 40 Z"
    mug = eyes(53, 75, 25, r=6.5, look=1) + ellipse(64, 45, 18, 12, "#e3b394", width=4) + dot(57, 43, 3.5, INK) + dot(71, 43, 3.5, INK) + ellipse(64, 57, 8, 7, "none", stroke="#e0ab2f", width=4)
    back_ = path("M64 40 V88", width=3.5, extra='opacity="0.55"') + path("M64 92 q10 10 2 24", width=8) + path("M64 92 q10 10 2 24", stroke=shade, width=3) if VIEW == "back" else ""
    body = (
        legs + arm_left + arm_right + path(torso, hide) + flat("M98 40 L114 50 C110 70 94 80 88 98 Q80 102 72 103 C90 84 102 62 98 40 Z", shade) + path(torso)
        + belt + back_ + horns + path(head, hide) + face(mug, size=0.55)
    )
    return shadow(64, 116, 52, 9) + shrink(body, 0.88)


def plains_final():
    """The giant scarecrow of the harvest."""
    post = path("M58 100 h12 v22 h-12 Z", "#7d5330")
    arms = path("M8 62 L120 62", width=17) + path("M8 62 L120 62", stroke="#8a5a33", width=8)
    straw = "".join(path(f"M{x} 62 l{dx} 16 M{x} 62 l{dx * 2} 10 M{x} 62 l0 18", stroke="#f2c94c", width=4.5) for x, dx in ((10, -6), (118, 6)))
    coat = path("M38 52 L90 52 L108 108 L86 100 L72 112 L58 100 L40 110 L20 106 Z", "#c1452f")
    patches = path("M46 78 h16 v16 h-16 Z", "#4a7fd4", width=3.5) + path("M74 66 h14 v14 h-14 Z", "#f2c94c", width=3.5)
    head = circle(64, 40, 27, "#f0d79a")
    features = (
        dot(52, 38, 9, "#ff8a1f", 0.45) + dot(76, 38, 9, "#ff8a1f", 0.45)
        + circle(52, 38, 6, "#ffd23d", width=3.5) + circle(76, 38, 6, "#ffd23d", width=3.5) + path("M42 26 L58 33 M86 26 L70 33", width=5)
        + path("M46 52 l6 -5 l6 6 l6 -6 l6 6 l6 -6 l6 5", width=4.5)
    )
    hat = path("M24 24 Q64 4 104 24 Q64 34 24 24 Z", "#6b4527", width=4.5) + path("M42 20 L50 0 L80 2 L86 20 Q64 26 42 20 Z", "#6b4527", width=4.5)
    # It hops on its post, swaying from side to side.
    body = post + swing(straw + arms, 64, 62, angle=9) + coat + patches + head + face(features) + hat
    return shadow(64, 118, 50, 9) + swing(body, 64, 118, angle=6)


# --- plains: scenery (160) ---------------------------------------------------


def wheat_patch(color, dark):
    stalks = "".join(
        path(f"M{x} {y} q{dx} -22 {dx * 1.6} -40", stroke=dark, width=6)
        + ellipse(x + dx * 1.6, y - 46, 7, 13, color, width=3.5, extra=f'transform="rotate({dx * 3} {x + dx * 1.6} {y - 46})"')
        for x, y, dx in ((34, 108, -4), (58, 104, -2), (84, 102, 1), (108, 106, 3), (130, 112, 5), (46, 132, -3), (72, 134, 0), (98, 132, 2), (120, 136, 4))
    )
    return shadow(82, 136, 62, 11) + stalks


def wheat():
    return wheat_patch("#f2c94c", "#c79a2b")


def wheat_b():
    return wheat_patch("#e8b23c", "#b5812a")


def haystack():
    body = "M22 128 Q24 50 80 46 Q136 50 138 128 Q80 144 22 128 Z"
    return (
        shadow(84, 134, 64, 12) + flat(body, "#f2c94c") + flat("M104 54 Q138 74 138 128 Q122 134 104 137 Q124 96 104 54 Z", "#d3a62f") + path(body)
        + path("M44 74 q8 20 4 46 M66 58 q6 30 0 74 M92 60 q-4 30 4 70 M38 100 q30 10 84 2", width=3, extra='opacity="0.5"')
        + path("M80 46 l-8 -18 M80 46 l6 -20 M80 46 l18 -12", stroke="#c79a2b", width=6)
    )


def windmill():
    tower = path("M56 142 L64 66 H98 L106 142 Z", "#e8dcc0") + path("M72 142 v-22 a9 9 0 0 1 18 0 v22 Z", "#6b4527", width=4)
    roof = path("M58 68 L81 40 L104 68 Z", "#c1452f")
    sails = "".join(
        f'<g transform="rotate({a} 81 68)">' + path("M81 68 L81 16", width=8) + path("M84 20 h16 v36 h-16 Z", "#f7f1e4", width=4) + "</g>"
        for a in (30, 120, 210, 300)
    )
    return shadow(84, 142, 46, 11) + tower + roof + sails + circle(81, 68, 8, "#e0ab2f", width=4)


def apple_tree():
    apples = "".join(circle(x, y, 8, "#e2483a", width=3.5) + dot(x - 2, y - 2, 2.5, "#ffffff") for x, y in ((54, 66), (96, 46), (108, 82), (72, 88), (78, 44)))
    return canopy("#4f8a32", "#6fae3a", "#a8d868") + apples


def fence():
    posts = "".join(path(f"M{x} 128 V88 l7 -9 l7 9 V128 Z", "#b98a5a") for x in (22, 62, 102, 140 - 8))
    rails = path("M26 98 H140 M26 116 H140", width=13) + path("M26 98 H140 M26 116 H140", stroke="#d3a875", width=6)
    return shadow(82, 130, 64, 7) + rails + posts


def sunflowers():
    def flower(x, y, r):
        petals = "".join(ellipse(x, y - r, r * 0.42, r * 0.62, "#ffcf33", width=3, extra=f'transform="rotate({a} {x} {y})"') for a in range(0, 360, 45))
        return path(f"M{x} {y} q-4 28 2 {132 - y}", stroke="#4f8a32", width=8) + petals + circle(x, y, r * 0.55, "#7a4a22", width=3.5)

    return shadow(80, 134, 50, 9) + flower(50, 78, 19) + flower(108, 68, 22) + flower(82, 108, 16)


def bush_flower():
    blooms = "".join(circle(x, y, 7, "#ffffff", width=3) + dot(x, y, 3, "#ffcf33") for x, y in ((56, 104), (92, 86), (110, 112), (76, 118), (66, 82)))
    blobs = ((52, 108, 28), (108, 108, 28), (80, 92, 34))
    outline = "".join(circle(x, y, r, "#7fae3a", width=10) for x, y, r in blobs)
    fill = "".join(dot(x, y, r - 0.5, "#7fae3a") for x, y, r in blobs)
    return shadow(80, 134, 56, 11) + outline + fill + ellipse(70, 76, 16, 8, "#b4de6a", stroke="none") + blooms


def cart():
    wheels = "".join(circle(x, 122, 20, "#8a5a33") + circle(x, 122, 6, "#e8dcc0", width=4) + path(f"M{x - 16} 122 h32 M{x} 106 v32", width=3.5) for x in (48, 112))
    load = path("M34 86 Q50 52 80 66 Q106 48 130 86 Z", "#f2c94c")
    bed = path("M24 84 H140 L130 114 H34 Z", "#b0723c") + path("M54 86 v26 M80 86 v26 M106 86 v26", width=3.5)
    return shadow(82, 138, 66, 9) + load + bed + wheels


def rock_p():
    return rock_b()


def flowers_p():
    return flowers()


def bloom(r):
    """The plains touch: a few daisies on the rim."""

    def daisy(angle, size):
        x, y = (float(v) for v in polar(angle, r - 3).split())
        petals = "".join(
            circle(x + 6 * size * math.cos(math.radians(a)), y + 6 * size * math.sin(math.radians(a)), 4.5 * size, "#ffffff", width=3)
            for a in range(0, 360, 72)
        )
        return petals + circle(x, y, 3.5 * size, "#ffcf33", width=2.5)

    return daisy(305, 0.95) + daisy(140, 0.75)


def map_plains():
    data = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][2]
    fields = "".join(
        f'<g transform="rotate({a} {x} {y})"><rect x="{x - w / 2}" y="{y - h / 2}" width="{w}" height="{h}" rx="14" fill="{c}" stroke="#8a7a3a" stroke-width="5"/>'
        + "".join(f'<path d="M{x - w / 2 + 12} {y - h / 2 + 18 + 22 * k} h{w - 24}" stroke="#000000" stroke-width="4" opacity="0.14"/>' for k in range(int(h // 24)))
        + "</g>"
        for x, y, w, h, c, a in (
            (170, 180, 260, 140, "#e8c95a", -6), (520, 130, 230, 120, "#c9dd6a", 4), (840, 190, 200, 130, "#e8c95a", 8),
            (330, 620, 250, 120, "#c9dd6a", 5), (690, 600, 240, 130, "#e8c95a", -7), (1100, 500, 210, 180, "#d9b84a", 3),
        )
    )
    return landscape(
        data, seed=7, ground="#aebd62", patches=("#c3cf76", "#98a84e"), lair="#8a7a3a", extra=fields,
        big=(apple_tree, apple_tree, haystack), medium=(wheat, wheat_b), small=(sunflowers, fence, bush_flower, cart, flowers),
        landmarks=((windmill, 620, 180), (windmill, 1100, 520)),
    )


def landscape(data, seed, ground, patches, lair, big, medium, small, extra="", water=None, landmarks=()):
    """A world map: scattered groves of the world's scenery, clear of the trail and the lair."""
    boss = data["mapBoss"]
    route = [(data["mapNodes"][0][0] - 120, data["mapNodes"][0][1] + 40), *data["mapNodes"], boss]
    rng = random.Random(seed)

    def free(x, y, gap):
        if water and ((x - water[0]) / (water[2] + 45)) ** 2 + ((y - water[1]) / (water[3] + 45)) ** 2 < 1:
            return False
        return distance_to_route(x, y, route) >= gap and math.hypot(x - boss[0], y - boss[1]) >= 135 + gap / 3

    pieces = []

    def plant(build, x, y, scale, spacing, gap):
        if not free(x, y, gap) or any(math.hypot(x - px, y - py) < spacing for px, py, _ in pieces):
            return False
        flip = -scale if rng.random() < 0.5 and build not in (cart, windmill) else scale
        footprint(build, x, y, scale)
        pieces.append((x, y, f'<g transform="translate({x:.0f} {y:.0f}) scale({flip:.2f} {scale:.2f}) translate(-80 -80)">{build()}</g>'))
        return True

    for build, x, y in landmarks:
        footprint(build, x, y, 0.95)
        pieces.append((x, y, f'<g transform="translate({x} {y}) scale(0.95) translate(-80 -80)">{build()}</g>'))
    centres = []
    for _ in range(2500):
        x, y = rng.uniform(0, 1280), rng.uniform(0, 720)
        if len(centres) < 12 and free(x, y, 105) and all(math.hypot(x - cx, y - cy) > 180 for cx, cy in centres):
            centres.append((x, y))
    for i, (cx, cy) in enumerate(centres):
        builds, count = (big, 4) if i % 2 else (medium, 9)
        planted = 0
        for _ in range(120):
            angle, reach = rng.uniform(0, 2 * math.pi), math.sqrt(rng.random()) * 80
            scale = rng.uniform(0.65, 0.95) if i % 2 else rng.uniform(0.5, 0.7)
            planted += plant(rng.choice(builds), cx + math.cos(angle) * reach, cy + math.sin(angle) * reach * 0.7, scale, 48 if i % 2 else 32, 82)
            if planted == count:
                break
    for x in range(0, 1281, 52):
        for y in (20, 708):
            plant(rng.choice(medium), x + rng.uniform(-12, 12), y + rng.uniform(-10, 8), rng.uniform(0.55, 0.75), 30, 78)
    for build in small:
        for _ in range(7):
            plant(build, rng.uniform(40, 1240), rng.uniform(70, 670), rng.uniform(0.3, 0.46), 62, 64)
    pieces.sort(key=lambda piece: piece[1])

    spots = "".join(
        f'<ellipse cx="{rng.uniform(0, 1280):.0f}" cy="{rng.uniform(0, 720):.0f}" rx="{rng.uniform(30, 100):.0f}" ry="{rng.uniform(18, 45):.0f}" fill="{rng.choice(patches)}" opacity="0.65"/>'
        for _ in range(55)
    )
    pool = ""
    if water:
        px, py, prx, pry, fill, rim = water
        pool_of(px, py, prx, pry)
        pool = ellipse(px, py, prx + 9, pry + 9, rim, stroke="none") + ellipse(px, py, prx, pry, fill) + ellipse(px - prx * 0.3, py - pry * 0.3, prx * 0.3, pry * 0.18, "#ffffff", stroke="none", extra='opacity="0.45"')
    den = ellipse(boss[0], boss[1] + 18, 128, 100, lair, stroke="none", extra='opacity="0.8"') + ellipse(boss[0], boss[1] + 26, 96, 72, "#000000", stroke="none", extra='opacity="0.22"')
    return f'<rect width="1280" height="720" fill="{ground}"/>{spots}{extra}{den}{pool}' + "".join(p[2] for p in pieces)


PLAINS_ENEMIES = [plains_a, plains_b, plains_c, plains_fast, plains_armored, plains_swarm, plains_mole, plains_mound, plains_boss, plains_final]
PLAINS_DECOR = [wheat, wheat_b, haystack, windmill, apple_tree, fence, sunflowers, bush_flower, cart, rock_p, flowers_p]


# --- swamp: towers, shots, enemies, scenery ----------------------------------


def tower_teleport():
    """A gate between four pointed stones."""
    stones = "".join(
        shaped(((a - 17, 36), (a, 62), (a + 17, 36)), "#4b2a6b") + flat(f"M{polar(a - 8, 38)} L{polar(a, 54)} L{polar(a, 38)} Z", "#8a5fb5")
        for a in (45, 135, 225, 315)
    )
    swirl = "".join(turned(path("M64 64 Q84 52 82 36 Q74 22 58 30", stroke="#d9a0ff", width=8), a) for a in (0, 120, 240))
    gate = circle(64, 64, 38, "#6b3f96") + circle(64, 64, 29, "#2a1440", width=4)
    return ground() + circle(64, 64, 48, "#6b3f96") + stones + gate + ACCENT(40), dot(64, 64, 22, "#7b46a8") + swirl + circle(64, 64, 9, "#f3dcff", width=4)


def tower_magic():
    """A crystal ball on a five pointed star."""
    star = shaped([(a, 62 if i % 2 == 0 else 32) for i, a in enumerate(range(0, 360, 36))], "#2e8f7a")
    inner = shaped([(a, 46 if i % 2 == 0 else 25) for i, a in enumerate(range(0, 360, 36))], "#3fb89a", width=3)
    tips = "".join(circle(*(float(v) for v in polar(a, 56).split()), 6, "#ffe66d", width=3) for a in range(0, 360, 72))
    orb = dot(64, 64, 27, "#8fffd8", 0.45) + circle(64, 64, 20, "#3fd9b0") + dot(57, 57, 6, "#e6fff6") + dot(72, 70, 3, "#e6fff6")
    return ground() + circle(64, 64, 48, "#22836f") + star + inner + tips + ACCENT(30), orb


def shot_teleport():
    return dot(70, 64, 44, "#d9a0ff", 0.4) + circle(74, 64, 28, "#7b46a8", width=9) + path("M62 64 Q76 46 88 62 Q80 78 70 68", stroke="#f3dcff", width=8) + path("M6 52 h30 M2 78 h34", stroke="#d9a0ff", width=8)


def shot_magic():
    star = "M80 24 L90 52 L120 54 L96 72 L104 102 L80 84 L56 102 L64 72 L40 54 L70 52 Z"
    return path("M4 64 h34 M14 44 l22 8 M14 84 l22 -8", stroke="#8fffd8", width=8) + path(star, "#3fd9b0", width=8) + dot(80, 66, 10, "#e6fff6")


def swamp_a():
    """A frog up on its long legs."""
    green, shade, belly = "#5fae4a", "#3f8033", "#cdeb9a"
    legs = "".join(
        limb(thick(d, green, width=14, inner=7) + path(web, shade, width=3.5), side, reach=7, lift=9)
        for d, web, side in (
            ("M54 82 L22 78 L40 108", "M40 104 L24 116 L52 116 Z", -1),
            ("M74 82 L106 78 L88 108", "M88 104 L76 116 L104 116 Z", 1),
        )
    )
    arms = limb(thick("M50 68 Q34 76 34 92", green, width=11, inner=5), 1, reach=4, lift=5) + limb(thick("M78 68 Q94 76 94 92", green, width=11, inner=5), -1, reach=4, lift=5)
    body = "M50 50 L78 50 Q92 70 82 88 Q64 98 46 88 Q36 70 50 50 Z"
    pops = circle(46, 22, 14, green) + circle(82, 22, 14, green)
    head = "M30 40 Q32 24 46 24 Q64 30 82 24 Q96 24 98 40 Q96 60 64 62 Q32 60 30 40 Z"
    mouth = path("M40 46 Q64 62 88 46", width=4.5)
    belly_ = "" if VIEW == "back" else face(ellipse(64, 76, 13, 14, belly, stroke="none"), size=0.6)
    top = face(eyes(46, 82, 21, r=9, look=1) + mouth, size=0.75)
    return shadow(64, 116, 40, 7) + shrink(legs + arms + path(body, green) + belly_ + pops + path(head, green) + top, 0.95)


def swamp_b():
    """A young crocodile walking upright."""
    skin, shade, belly = "#2f8f9f", "#1f6270", "#e3d98a"
    legs = "".join(limb(thick(f"M{x} 88 L{x + dx} 108", skin, width=15, inner=8) + ellipse(x + dx * 2, 111, 12, 7, shade, width=4), side) for x, dx, side in ((52, -4, -1), (76, 4, 1)))
    arms = limb(thick("M46 70 Q28 76 30 90", skin, width=12, inner=6), 1, reach=4, lift=5) + limb(thick("M82 70 Q100 76 98 90", skin, width=12, inner=6), -1, reach=4, lift=5)
    tail = path("M78 90 Q112 108 124 80 Q112 92 90 74 Z", skin, width=4.5)
    body = "M46 52 L82 52 Q94 76 86 94 Q64 106 42 94 Q34 76 46 52 Z"
    spikes = "".join(path(f"M{x - 8} {y} L{x} {y - 14} L{x + 8} {y} Z", "#e0803a", width=3.5) for x, y in ((46, 24), (64, 18), (82, 24)))
    skull = "M38 36 Q40 16 64 16 Q88 16 90 36 Q92 52 64 54 Q36 52 38 36 Z"
    snout = path("M48 42 Q64 36 80 42 L76 70 Q64 80 52 70 Z", skin, width=4.5) + dot(58, 68, 3, INK) + dot(70, 68, 3, INK) + path("M52 70 l3 9 l6 -5 l3 8 l3 -8 l6 5 l3 -9", "#ffffff", width=2.5)
    visage = eyes(50, 78, 33, r=7, look=1) + snout
    if VIEW == "back":
        spikes += "".join(path(f"M56 {y} L64 {y - 12} L72 {y} Z", "#e0803a", width=3.5) for y in (66, 82, 98))
    drawing = legs + arms + path(body, skin) + ("" if VIEW == "back" else face(ellipse(64, 80, 14, 18, belly, stroke="none"), size=0.6)) + path(skull, skin) + face(visage, size=0.65) + spikes
    wag = swing(tail, 80, 86, angle=10)
    return shadow(64, 116, 40, 7) + shrink(drawing + wag if VIEW == "back" else wag + drawing, 0.95)


def swamp_c():
    """A snake rearing up from its coil."""
    skin, shade, belly = "#9aa83a", "#6d7826", "#e3ea9a"
    coil = ellipse(64, 100, 44, 15, skin) + ellipse(64, 90, 30, 11, skin) + path("M34 102 Q64 112 94 102", stroke=shade, width=5)
    tip = path("M102 102 Q124 98 120 78", width=13) + path("M102 102 Q124 98 120 78", stroke=skin, width=6)
    neck = "M60 90 C34 76 92 66 66 46"
    hood = "M28 30 Q34 6 64 8 Q94 6 100 30 Q96 50 76 56 L64 62 L52 56 Q32 50 28 30 Z"
    marks = "".join(dot(x, y, 4.5, shade) for x, y in ((40, 24), (88, 24), (46, 40), (82, 40)))
    head = circle(64, 32, 20, skin)
    tongue = path("M64 46 v12 m0 0 l-6 8 m6 -8 l6 8", stroke="#e0402f", width=4)
    visage = eyes(55, 73, 28, r=7, look=1) + path("M52 42 Q64 50 76 42", width=4) + tongue
    upper = path(neck, width=25) + path(neck, stroke=skin, width=15) + path(hood, skin) + (marks if VIEW == "back" else path("M52 30 Q64 66 76 30", belly, width=0)) + head + face(visage, size=0.55)
    return shadow(64, 114, 48, 8) + swing(tip, 102, 102, angle=12) + coil + swing(upper, 62, 92, angle=8)


def dragonfly_front():
    wings = "".join(
        swing(ellipse(64 + side * 34, y, 30, 10, "#dff6ff", width=4, extra=f'transform="rotate({side * a} {64 + side * 34} {y})" opacity="0.92"'), 64, 66, side, 14)
        for side in (-1, 1)
        for y, a in ((50, 18), (78, -14))
    )
    return (
        shadow(64, 116, 34, 6) + wings + ellipse(64, 80, 13, 22, "#2f9ec4") + circle(64, 58, 22, "#3fc0e0")
        + face(eyes(55, 73, 54, r=9, look=0) + path("M56 70 Q64 75 72 70", width=4))
    )


@profile(dragonfly_front)
def swamp_fast():
    """A dragonfly."""

    def pane(x, y, a):
        return ellipse(x, y, 32, 10, "#dff6ff", width=4, extra=f'transform="rotate({a} {x} {y})" opacity="0.92"')

    wings = swing(pane(44, 40, 40) + pane(70, 36, 65), 70, 62, 1, 12) + swing(pane(44, 90, -40) + pane(70, 94, -65), 70, 68, -1, 12)
    tail = path("M54 66 L8 70", width=17) + path("M54 66 L8 70", stroke="#2f9ec4", width=8) + path("M40 60 v14 M26 61 v14", width=4)
    return (
        shadow(64, 116, 40, 6) + wings + tail + ellipse(68, 66, 22, 15, "#3fc0e0") + circle(94, 62, 21, "#3fc0e0")
        + eyes(88, 104, 58, r=8, look=2.5) + path("M90 76 Q98 80 106 73", width=4)
    )


def snail_front():
    foot = ellipse(64, 100, 32, 13, "#b8d67a")
    shell = circle(64, 58, 36, "#a86b4a")
    spiral = path("M64 58 m-4 0 a6 6 0 1 1 8 6 a14 14 0 1 1 -2 -24 a24 24 0 1 1 -24 26", width=5) + path("M40 38 Q52 24 70 25", stroke="#d99b74", width=6)
    horns = "M52 78 L38 46 M76 78 L90 46"
    stalks = path(horns, width=9) + path(horns, stroke="#b8d67a", width=4)
    head = stalks + ellipse(64, 88, 24, 20, "#b8d67a") + face(eyes(38, 90, 42, r=8, look=0) + path("M54 92 Q64 99 74 92", width=4))
    # From behind, the shell hides all but the tips of its eyes.
    parts = stalks + circle(38, 44, 7, "#b8d67a") + circle(90, 44, 7, "#b8d67a") + foot + shell + spiral if VIEW == "back" else shell + spiral + foot + head
    return shadow(64, 110, 40, 9) + squash(parts, 108)


@profile(snail_front)
def swamp_armored():
    """A giant snail."""
    foot = path("M8 104 Q20 88 46 92 L96 88 Q92 56 108 56 Q124 56 118 92 Q114 108 90 108 Z", "#b8d67a")
    horns = path("M100 58 L94 34 M114 60 L122 36", width=8) + path("M100 58 L94 34 M114 60 L122 36", stroke="#b8d67a", width=3)
    shell = circle(52, 62, 39, "#a86b4a")
    spiral = path("M52 62 m-4 0 a6 6 0 1 1 8 6 a14 14 0 1 1 -2 -24 a24 24 0 1 1 -24 26", width=5) + path("M28 40 Q40 26 58 27", stroke="#d99b74", width=6)
    body = foot + shell + spiral + horns + eyes(98, 114, 68, r=7, look=1.5) + path("M100 82 Q108 86 114 80", width=4)
    return shadow(64, 110, 56, 9) + squash(body, 108)


def mosquito_front():
    wings = (
        swing(ellipse(32, 46, 28, 11, "#e9f7ff", width=4, extra='transform="rotate(32 32 46)" opacity="0.9"'), 54, 62, 1)
        + swing(ellipse(96, 46, 28, 11, "#e9f7ff", width=4, extra='transform="rotate(-32 96 46)" opacity="0.9"'), 74, 62, -1)
    )
    legs = path("M50 84 L34 108 M64 90 V112 M78 84 L94 108", width=8)
    return (
        shadow(64, 116, 28, 5) + legs + wings + ellipse(64, 78, 17, 24, "#8b7ba8") + circle(64, 60, 22, "#6f608e")
        + face(path("M64 72 V100", width=7) + eyes(55, 73, 56, r=8.5, look=0))
    )


@profile(mosquito_front)
def swamp_swarm():
    """A mosquito."""
    wings = swing(
        ellipse(38, 42, 28, 11, "#e9f7ff", width=4, extra='transform="rotate(30 38 42)" opacity="0.9"')
        + ellipse(62, 34, 28, 11, "#e9f7ff", width=4, extra='transform="rotate(62 62 34)" opacity="0.9"'),
        62, 68, 1, 18,
    )
    legs = "M48 82 L34 108 M62 86 L62 110 M74 82 L90 106"
    return (
        shadow(64, 116, 30, 5) + path(legs, width=8) + wings + ellipse(48, 72, 30, 16, "#8b7ba8", extra='transform="rotate(-10 48 72)"')
        + path("M32 66 l6 20 M48 60 l5 22", width=4, extra='opacity="0.6"') + circle(84, 62, 21, "#6f608e") + path("M100 72 L124 92", width=7) + eyes(78, 95, 58, r=8, look=2.5)
    )


def swamp_regen():
    """A lanky swamp troll that heals."""
    skin, shade = "#9aa88c", "#74836a"
    legs = "".join(limb(thick(f"M{x} 82 L{x + dx} 106", skin, width=13, inner=6) + ellipse(x + dx * 2, 111, 13, 7, "#4f7a40", width=4), side) for x, dx, side in ((54, -4, -1), (74, 4, 1)))

    def arm(d, hand, side):
        return limb(thick(d, skin, width=14, inner=7) + circle(*hand, 10, skin, width=4), side, reach=6, lift=7)

    arms = arm("M48 54 Q14 60 16 94", (17, 98), 1) + arm("M80 54 Q114 60 112 94", (111, 98), -1)
    body = "M44 46 Q64 38 84 46 L76 88 Q64 94 52 88 Z"
    head = "M42 26 C42 12 52 8 64 8 C76 8 86 12 86 26 C88 44 76 52 64 52 C52 52 40 44 42 26 Z"
    ears = path("M44 24 L22 16 L42 40 Z", skin, width=4) + path("M84 24 L106 16 L86 40 Z", skin, width=4)
    hair = "".join(circle(x, y, r, "#3f7a3a", width=4) for x, y, r in ((50, 11, 8), (64, 7, 9), (78, 11, 8)))
    heart = path("M64 80 C52 72 53 62 58 62 C62 62 64 66 64 68 C64 66 66 62 70 62 C75 62 76 72 64 80 Z", "#ff6b7a", width=3.5)
    visage = eyes(54, 74, 24, r=7, look=1) + path("M58 30 Q56 48 64 48 Q72 48 70 30", shade, width=3.5) + path("M50 44 Q55 40 57 44 M71 44 Q73 40 78 44", width=3.5)
    chest = "" if VIEW == "back" else face(heart, size=0.6)
    spine = path("M64 50 V86", width=3.5, extra='opacity="0.55"') if VIEW == "back" else ""
    drawing = legs + arms + path(body, skin) + chest + spine + ears + path(head, skin) + face(visage, size=0.6) + hair
    return shadow(64, 116, 44, 8) + shrink(drawing, 0.93)


def swamp_boss():
    """A giant toad, knees up, crowned."""
    skin, shade, throat = "#9a9a3a", "#76762a", "#e3d98a"
    legs = "".join(
        limb(path(d, shade) + path(foot, shade, width=4), side, reach=6, lift=7)
        for d, foot, side in (
            ("M34 84 L2 50 L10 100 L30 108 Z", "M14 98 L2 116 L40 116 Z", 1),
            ("M94 84 L126 50 L118 100 L98 108 Z", "M114 98 L126 116 L88 116 Z", -1),
        )
    )
    arms = limb(thick("M40 82 L34 106", skin, width=15, inner=8), -1, reach=4, lift=5) + limb(thick("M88 82 L94 106", skin, width=15, inner=8), 1, reach=4, lift=5)
    body = "M22 66 L34 44 L56 38 L72 38 L94 44 L106 66 Q104 96 64 100 Q24 96 22 66 Z"
    pops = circle(40, 34, 18, skin) + circle(88, 34, 18, skin)
    warts = "".join(circle(x, y, r, "#6a6a26", width=3) for x, y, r in ((32, 70, 5), (98, 68, 6), (44, 88, 4), (84, 90, 5)))
    crown = path("M46 26 L46 4 L56 16 L64 2 L72 16 L82 4 L82 26 Z", "#e0ab2f", width=4.5)
    mouth = path("M28 62 L44 72 L64 66 L84 72 L100 62", width=6)
    lower = "" if VIEW == "back" else face(ellipse(64, 84, 26, 12, throat, width=4) + mouth, size=0.7)
    eyes_ = "" if VIEW == "back" else face(eyes(40, 88, 33, r=11, look=1), size=0.75)
    drawing = legs + arms + path(body, skin) + flat("M94 44 L106 66 Q104 96 72 100 C94 88 100 68 94 44 Z", shade) + path(body) + warts + pops + eyes_ + lower + crown
    return shadow(64, 116, 56, 9) + shrink(drawing, 0.93)


def swamp_final():
    """The hydra of the bog: three heads, one temper."""

    def neck(d):
        return path(d, width=23) + path(d, stroke="#2f8a78", width=13)

    def head(x, y, r):
        jaw = path(f"M{x - r * 0.6} {y + r * 0.45} L{x} {y + r * 0.9} L{x + r * 0.6} {y + r * 0.45}", width=4)
        fangs = path(f"M{x - r * 0.35} {y + r * 0.45} l3 7 l4 -6 Z M{x + r * 0.15} {y + r * 0.45} l3 6 l4 -7 Z", "#ffffff", width=2)
        frill = path(f"M{x - r * 0.6} {y - r * 0.6} L{x - r * 0.3} {y - r * 1.45} L{x} {y - r * 0.9} L{x + r * 0.3} {y - r * 1.45} L{x + r * 0.6} {y - r * 0.6} Z", "#e0803a", width=3.5)
        features = eyes(x - r * 0.4, x + r * 0.4, y - r * 0.15, r=r * 0.29, look=1) + jaw + fangs
        return frill + circle(x, y, r, "#3fae96") + face(features, x, r / 40)

    body = ellipse(64, 94, 40, 24, "#3fae96") + ellipse(64, 100, 24, 12, "#cdeb9a", stroke="none")
    return (
        shadow(64, 118, 56, 9) + path("M96 100 Q124 104 122 80", width=17) + path("M96 100 Q124 104 122 80", stroke="#2f8a78", width=8)
        + swing(neck("M46 86 Q14 80 22 48") + head(22, 46, 17), 46, 86, 1, 8)
        + swing(neck("M82 86 Q114 80 106 48") + head(106, 46, 17), 82, 86, 1, 8)
        + swing(neck("M64 82 L64 40"), 64, 82, -1, 7) + body + swing(head(64, 34, 21), 64, 82, -1, 7)
    )


def willow():
    def strand(x, top, length, color):
        d = f"M{x} {top} q-7 {length * 0.5} 0 {length}"
        return path(d, width=13) + path(d, stroke=color, width=6)

    strands = "".join(strand(x, top, length, "#5f9a5a") for x, top, length in ((28, 58, 52), (46, 64, 46), (114, 64, 46), (132, 58, 52)))
    crown = "M14 70 C10 34 42 10 80 10 C118 10 150 34 146 70 Q132 58 122 76 Q108 62 96 80 Q80 64 64 80 Q52 62 38 76 Q28 58 14 70 Z"
    front = "".join(strand(x, 62, length, "#86bd74") for x, length in ((62, 34), (100, 30)))
    shine = ellipse(58, 32, 20, 10, "#a4d48e", stroke="none") + ellipse(104, 42, 10, 6, "#a4d48e", stroke="none")
    return (
        shadow(80, 142, 56, 12) + trunk(80, 66, 140, 12) + strands + flat(crown, "#6fab64")
        + flat("M96 14 C128 20 150 40 146 70 Q132 58 122 76 Q112 66 104 70 C124 52 118 28 96 14 Z", "#4f8a55") + path(crown) + shine + front
    )


def cattails():
    def one(x, top, lean):
        return path(f"M{x} 130 Q{x + lean} 90 {x + lean} {top}", stroke="#3f7a3a", width=7) + ellipse(x + lean, top + 12, 8, 19, "#7a4a2a", width=4)

    blades = "".join(path(f"M{x} 132 q{dx} -30 {dx * 2.4} -52", stroke="#5c9a4a", width=8) for x, dx in ((56, -12), (80, 6), (102, 13)))
    return shadow(82, 134, 48, 9) + blades + one(58, 48, -8) + one(80, 32, 4) + one(104, 54, 12)


def lilypads():
    def pad(x, y, rx):
        return ellipse(x, y, rx, rx * 0.55, "#5fae4a") + path(f"M{x} {y} L{x + rx * 0.9} {y - rx * 0.25}", width=4)

    bloom_ = "".join(ellipse(96 + 10 * math.cos(math.radians(a)), 84 + 6 * math.sin(math.radians(a)), 7, 10, "#f3a3d0", width=3) for a in range(0, 360, 60))
    return ellipse(80, 104, 66, 34, "#5f93a0", width=4) + pad(56, 100, 28) + pad(104, 120, 24) + pad(96, 86, 18) + bloom_ + circle(96, 84, 6, "#ffcf33", width=3)


def bog_tree():
    d = "M78 138 L76 96 L54 74 L34 76 M76 96 L80 62 L64 40 M80 62 L102 46 L104 26 M80 110 L108 92 L128 98"
    vines = path("M54 74 q-4 20 2 34 M102 46 q8 18 2 36", stroke="#5c9a4a", width=5)
    return shadow(80, 138, 38, 8) + path(d, width=18) + path(d, stroke="#5f5348", width=9) + vines


def toadstool():
    return shadow(82, 130, 50, 10) + mushroom(62, 128, 34, "#8a5aa8", "#66407e") + mushroom(112, 132, 23, "#8a5aa8", "#66407e")


def bubbles():
    pool = ellipse(80, 108, 56, 26, "#57634a", width=4)
    bubble = "".join(circle(x, y, r, "#8a9a62", width=4) + dot(x - r * 0.35, y - r * 0.35, r * 0.22, "#dfe8b8") for x, y, r in ((62, 102, 15), (96, 112, 11), (92, 82, 8), (68, 74, 5)))
    return pool + bubble


def stilt_hut():
    stilts = path("M46 140 V104 M80 142 V108 M114 140 V104", width=12) + path("M46 140 V104 M80 142 V108 M114 140 V104", stroke="#6b4a2e", width=5)
    walls = path("M36 62 H124 V108 H36 Z", "#8a6a45") + path("M36 78 h88 M36 94 h88", width=3.5)
    door = path("M68 108 V86 a12 12 0 0 1 24 0 v22 Z", "#3f2a1a", width=4) + circle(108, 80, 9, "#ffd84a", width=4)
    roof = path("M22 68 L80 20 L138 68 L126 74 L80 38 L34 74 Z", "#5c7a3a")
    return shadow(80, 142, 56, 9) + stilts + walls + door + roof


def lantern():
    post = path("M76 140 V60 q0 -18 26 -14", width=13) + path("M76 140 V60 q0 -18 26 -14", stroke="#6b4a2e", width=6)
    glow = dot(104, 72, 30, "#ffe27a", 0.35) + path("M92 56 h24 l-4 30 h-16 Z", "#ffd84a", width=4.5) + path("M94 52 h20", width=7)
    return shadow(78, 140, 24, 6) + post + glow


def bog_rock():
    return stone(((30, 118), (42, 82), (70, 66), (108, 74), (130, 100), (124, 122), (80, 132)), ((42, 82), (70, 66), (108, 74), (96, 92), (60, 96))) + path("M48 84 Q64 66 86 74 Q82 88 70 86 Q66 98 56 88 Z", "#5c9a4a", width=3.5)


def lily(r):
    """The swamp touch: little lily leaves on the rim."""

    def leaf(angle, size):
        x, y = (float(v) for v in polar(angle, r - 3).split())
        return ellipse(x, y, 11 * size, 8 * size, "#5fae4a", width=3.5) + path(f"M{x} {y} L{x + 10 * size} {y - 3 * size}", width=2.5) + dot(x - 3 * size, y - 3 * size, 3 * size, "#f3a3d0")

    return leaf(305, 0.95) + leaf(140, 0.75)


def map_swamp():
    data = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][3]
    spots = ((220, 170, 130, 62), (540, 610, 150, 58), (800, 150, 120, 56), (1110, 540, 130, 80), (100, 640, 90, 44), (420, 130, 80, 38))
    for spot in spots:
        pool_of(*spot)
    pools = "".join(
        ellipse(x, y, rx, ry, "#4f8490", stroke="#3f5a44", width=8) + ellipse(x - rx * 0.3, y - ry * 0.3, rx * 0.3, ry * 0.18, "#a9d6dc", stroke="none", extra='opacity="0.6"')
        for x, y, rx, ry in spots
    )
    return landscape(
        data, seed=11, ground="#728560", patches=("#849a6c", "#5e6f4e"), lair="#4a5a3c", extra=pools,
        big=(willow, willow, bog_tree), medium=(cattails, cattails, toadstool), small=(lilypads, bubbles, bog_rock, lantern, cattails),
        landmarks=((stilt_hut, 250, 560), (stilt_hut, 1000, 570)),
    )


SWAMP_ENEMIES = [swamp_a, swamp_b, swamp_c, swamp_fast, swamp_armored, swamp_swarm, swamp_regen, swamp_boss, swamp_final]
SWAMP_DECOR = [willow, cattails, lilypads, bog_tree, toadstool, bubbles, stilt_hut, lantern, bog_rock]


# --- volcano: enemies, scenery ------------------------------------------------


def volcano_a():
    """A lanky imp with bat wings and a trident."""
    red, shade = "#d4452f", "#9c2a1c"
    wings = (
        swing(path("M48 62 L4 36 Q14 52 8 66 Q22 60 26 76 Q38 68 48 80 Z", shade, width=4.5), 48, 70, angle=16)
        + swing(path("M80 62 L124 36 Q114 52 120 66 Q106 60 102 76 Q90 68 80 80 Z", shade, width=4.5), 80, 70, angle=-16)
    )
    legs = "".join(limb(thick(f"M{x} 86 L{x + dx} 108", red, width=11, inner=5) + ellipse(x + dx * 2, 111, 9, 6, "#3a2226", width=4), side) for x, dx, side in ((56, -4, -1), (72, 4, 1)))
    tail = path("M70 88 Q108 116 112 84", width=9) + path("M70 88 Q108 116 112 84", stroke=red, width=4) + path("M112 90 l-8 -2 l10 -18 l8 20 Z", red, width=4)
    body = "M52 58 L76 58 L80 90 Q64 98 48 90 Z"
    prongs = "M96 30 Q98 46 108 44 Q118 46 120 30 M108 44 V20"
    trident = thick("M102 108 L108 44", "#3d3548", width=10, inner=4) + path(prongs, width=9) + path(prongs, stroke="#ffb02e", width=4)
    arm_left = limb(thick("M54 66 Q38 72 34 86", red, width=11, inner=5), 1, reach=4, lift=5)
    arm_right = limb(thick("M74 66 Q90 74 100 76", red, width=11, inner=5) + trident + circle(104, 77, 7, red, width=4), -1, reach=4, lift=5)
    horns = path("M48 28 C26 30 16 18 20 2 C26 16 40 14 52 18 Z", "#f1e3c2", width=4) + path("M80 28 C102 30 112 18 108 2 C102 16 88 14 76 18 Z", "#f1e3c2", width=4)
    head = "M42 30 C42 16 52 12 64 12 C76 12 86 16 86 30 C86 46 74 62 64 62 C54 62 42 46 42 30 Z"
    visage = eyes(54, 74, 32, r=7, look=1) + path("M52 46 Q64 56 76 46", width=4) + path("M55 48 l3 7 l4 -5 Z M70 50 l3 5 l3 -7 Z", "#ffffff", width=2)
    drawing = legs + arm_left + path(body, red) + horns + path(head, red) + face(visage, size=0.6) + arm_right
    wag = swing(tail, 72, 90, angle=8)
    return shadow(64, 115, 34, 7) + shrink(wings + drawing + wag if VIEW == "back" else wings + wag + drawing, 0.94)


def volcano_b():
    """A fire scorpion, its sting raised over its head."""
    shell, shade = "#54406b", "#382a4a"
    legs = "".join(
        limb(thick(d, shade, width=9, inner=3), side, reach=5, lift=5)
        for d, side in (
            ("M44 82 L20 74 L10 96", 1), ("M46 92 L26 94 L24 112", -1), ("M84 82 L108 74 L118 96", -1), ("M82 92 L102 94 L104 112", 1),
        )
    )

    def pincer(x, side):
        claw = f"M{x} 70 C{x - 18} 62 {x - 16} 40 {x - 2} 36 L{x} 52 L{x + 8} 38 C{x + 20} 48 {x + 16} 68 {x} 70 Z"
        return limb(thick(f"M{x} 68 L{64 + (x - 64) * 0.5:.0f} 84", shade, width=12, inner=5) + path(claw, shell, width=4.5), side, reach=4, lift=6)

    claws = pincer(22, -1) + pincer(106, 1)
    tail = "".join(circle(x, y, r, shell, width=4.5) for x, y, r in ((80, 70, 13), (90, 52, 12), (90, 34, 11), (80, 20, 10))) + path("M74 24 Q52 16 54 40 Q58 26 74 30 Z", "#ffd23d", width=4)
    body = ellipse(64, 88, 27, 22, shell)
    visage = eyes(54, 74, 86, r=7.5, look=1) + path("M54 100 Q64 94 74 100", width=4)
    drawing = legs + claws + body + face(visage, size=0.7)
    stinger = swing(tail, 76, 84, angle=7)
    # Walking away, the tail is nearest to us.
    return shadow(64, 115, 46, 8) + shrink(drawing + stinger if VIEW == "back" else stinger + drawing, 0.95)


def volcano_c():
    """A young firebird on long legs."""
    gold, orange, red = "#ffc23d", "#ff7a1f", "#e0402f"
    legs = "".join(limb(thick(f"M{x} 82 L{x} 108 L{x - 9} 114 M{x} 108 L{x + 9} 114", "#8a3b45", width=9, inner=3), side) for x, side in ((54, -1), (74, 1)))
    plume = "".join(
        path(d, color, width=4)
        for d, color in (
            ("M56 76 C28 90 8 78 4 54 C18 66 26 56 24 44 C36 60 50 58 60 64 Z", orange),
            ("M72 76 C100 90 120 78 124 54 C110 66 102 56 104 44 C92 60 78 58 68 64 Z", orange),
        )
    )
    crest = path("M50 28 C40 14 54 12 52 2 C66 8 66 14 66 18 C72 14 70 8 78 2 C80 16 92 18 78 32 Z", red, width=4)
    body = "M64 46 C82 46 92 62 88 76 C84 90 74 94 64 94 C54 94 44 90 40 76 C36 62 46 46 64 46 Z"
    wings = (
        swing(path("M46 62 Q16 56 10 34 Q26 46 34 40 Q36 52 52 56 Z", gold, width=4), 48, 62, angle=18)
        + swing(path("M82 62 Q112 56 118 34 Q102 46 94 40 Q92 52 76 56 Z", gold, width=4), 80, 62, angle=-18)
    )
    head = circle(64, 40, 21, orange)
    visage = eyes(55, 73, 37, r=7, look=1) + path("M55 48 L73 48 L64 62 Z", gold, width=3.5)
    drawing = legs + wings + path(body, orange) + ("" if VIEW == "back" else face(ellipse(64, 74, 15, 14, gold, stroke="none"), size=0.6)) + crest + head + face(visage, size=0.6)
    return shadow(64, 116, 32, 6) + shrink(drawing + plume if VIEW == "back" else plume + drawing, 0.94)


def salamander_front():
    tail = path("M64 66 Q84 40 66 12", width=20) + path("M64 66 Q84 40 66 12", stroke="#f2c230", width=10)
    legs = "".join(
        limb(path(d, width=12) + path(d, stroke="#a87f14", width=5), side)
        for d, side in (("M50 74 L30 66 L22 80", 1), ("M78 74 L98 66 L106 80", -1), ("M50 92 L32 96 L28 108", -1), ("M78 92 L96 96 L100 108", 1))
    )
    spots = "".join(circle(x, y, r, "#2f2830", width=2.5) for x, y, r in ((56, 70, 5), (72, 80, 5)))
    head = circle(64, 88, 22, "#f2c230") + face(eyes(55, 73, 84, r=8, look=0) + path("M54 98 Q64 104 74 98", width=4))
    body = ellipse(64, 72, 22, 27, "#f2c230")
    if VIEW == "back":
        # Walking away: the head is at the top and the tail trails behind.
        parts = legs + circle(64, 48, 22, "#f2c230") + body + spots + group(tail, "rotate(180 64 66)")
    else:
        parts = tail + legs + body + spots + head
    return shadow(64, 110, 38, 7) + parts


@profile(salamander_front)
def volcano_fast():
    """A salamander."""
    legs = "".join(
        limb(path(d, width=12) + path(d, stroke="#a87f14", width=5), side)
        for d, side in (("M44 80 L30 98 L18 96", 1), ("M62 86 L58 104 L46 106", -1), ("M86 82 L96 102 L108 100", 1), ("M92 68 L112 82", -1))
    )
    tail = swing(path("M38 68 Q10 66 8 40", width=22) + path("M38 68 Q10 66 8 40", stroke="#f2c230", width=12), 38, 68, 1, 10)
    spots = "".join(circle(x, y, r, "#2f2830", width=2.5) for x, y, r in ((48, 68, 5), (64, 76, 6), (74, 62, 4)))
    return (
        shadow(64, 108, 48, 7) + legs + tail + ellipse(62, 70, 34, 19, "#f2c230")
        + spots + circle(96, 62, 22, "#f2c230") + eyes(90, 107, 56, r=7.5, look=2.5) + path("M94 74 Q104 80 114 71", width=4)
    )


def volcano_armored():
    """A golem of obsidian, veined with lava."""
    rock, lit = "#3d3548", "#6a5f7a"
    fists = limb(path("M4 66 L26 58 L36 76 L28 96 L8 90 Z", rock), -1) + limb(path("M124 66 L102 58 L92 76 L100 96 L120 90 Z", rock), 1)
    legs = limb(path("M34 90 h24 l2 20 h-28 Z", rock), 1, reach=6) + limb(path("M70 90 h24 l4 20 h-28 Z", rock), -1, reach=6)
    torso = path("M24 46 L46 28 L86 30 L106 52 L98 94 L66 104 L32 94 Z", rock)
    head = path("M42 22 L64 10 L86 20 L90 46 L66 58 L40 46 Z", lit)
    veins = path("M38 62 L52 72 L46 90 M92 58 L78 74 L86 92 M62 62 L68 80 L60 98", stroke="#ff7a1f", width=5)
    glow = "".join(dot(x, 34, 10, "#ffb02e", 0.45) + circle(x, 34, 6, "#ffd23d", width=3) for x in (55, 77))
    return shadow(64, 111, 50, 10) + legs + fists + torso + veins + head + face(glow + path("M52 46 h26", stroke="#ff7a1f", width=4.5))


def volcano_swarm():
    """An ember sprite."""
    flame_ = "M64 6 C72 28 100 36 100 68 C100 92 84 106 64 106 C44 106 28 92 28 68 C28 52 40 46 44 34 C50 44 52 48 56 46 C50 30 58 18 64 6 Z"
    core = "M64 46 C70 58 84 64 84 78 C84 90 75 98 64 98 C53 98 44 90 44 78 C44 66 58 60 64 46 Z"
    sparks = dot(20, 40, 5, "#ffb02e") + dot(108, 30, 4, "#ffd23d") + dot(112, 82, 5, "#ffb02e")
    return (
        shadow(64, 116, 28, 6) + swing(sparks, 64, 64, 1, 14)
        + swing(path(flame_, "#ff6a1f") + flat(core, "#ffc23d") + face(eyes(52, 76, 72, r=8.5) + path("M56 88 Q64 94 72 88", width=4)), 64, 106, 1, 9)
    )


def volcano_split():
    """A blob of magma, about to become two."""
    body = "M14 100 C10 74 28 42 64 42 C100 42 118 74 114 100 Q104 110 94 104 Q84 114 72 106 Q60 116 48 106 Q36 114 28 106 Q18 110 14 100 Z"
    crust = "".join(path(d, "#5a2a22", width=3.5) for d in ("M30 66 l14 -10 l8 12 l-12 8 Z", "M82 54 l14 8 l-6 12 l-12 -6 Z", "M92 86 l12 2 l-4 12 l-10 -4 Z"))
    blob = (
        path(body, "#f2601c") + flat("M86 48 C108 58 118 80 114 100 Q104 110 94 104 Q88 108 82 106 C100 88 100 66 86 48 Z", "#c43e10")
        + crust + ellipse(46, 60, 11, 6, "#ffc23d", stroke="none") + face(eyes(50, 78, 74, r=10) + path("M50 94 Q64 100 78 94", width=4.5))
        + path("M64 42 v12", width=4, extra='opacity="0.5"')
    )
    return shadow(64, 112, 54, 8) + squash(blob, 110, 0.1)


def volcano_splitlet():
    body = "M30 100 C26 80 40 58 64 58 C88 58 102 80 98 100 Q88 110 76 104 Q64 114 52 104 Q40 110 30 100 Z"
    blob = path(body, "#ff7a2e") + ellipse(52, 70, 9, 5, "#ffd23d", stroke="none") + face(eyes(53, 75, 82, r=8) + path("M56 96 Q64 101 72 96", width=4))
    return shadow(64, 110, 36, 6) + squash(blob, 108, 0.12)


def volcano_boss():
    """A lava ogre: boulders for fists."""
    rock, shade, lava = "#c4452a", "#9c3420", "#ffc23d"
    legs = limb(path("M38 92 h22 v22 h-28 Z", shade), 1, reach=6) + limb(path("M68 92 h22 l6 22 h-28 Z", shade), -1, reach=6)
    torso = "M14 44 L40 28 L64 34 L88 28 L114 44 L100 66 L90 98 L64 106 L38 98 L28 66 Z"

    def arm(d, stone, side):
        return limb(thick(d, rock, width=23, inner=14) + path(stone, "#5a3a3a"), side, reach=6, lift=7)

    arms = arm("M24 48 Q6 64 14 84", "M2 84 L20 76 L34 90 L26 108 L6 104 Z", -1) + arm("M104 48 Q122 64 114 84", "M126 84 L108 76 L94 90 L102 108 L122 104 Z", 1)
    cracks = path("M42 50 L54 62 L46 82 M86 50 L74 66 L84 86 M62 60 L68 76 L62 96", stroke=lava, width=5)
    horns = path("M48 22 C30 22 20 12 24 0 C30 10 42 10 54 12 Z", "#3d3548", width=4) + path("M80 22 C98 22 108 12 104 0 C98 10 86 10 74 12 Z", "#3d3548", width=4)
    head = "M44 16 L54 8 L74 8 L84 16 L86 40 L72 52 L56 52 L42 40 Z"
    visage = eyes(54, 74, 24, r=7, look=1) + path("M50 38 Q64 34 78 38 Q74 50 64 50 Q54 50 50 38 Z", lava, width=3.5) + path("M53 39 l4 6 l4 -6 l3 6 l4 -6 l4 6 l3 -6", width=2.5)
    drawing = legs + arms + path(torso, rock) + flat("M88 28 L114 44 L100 66 L90 98 L76 102 C92 80 96 52 88 28 Z", shade) + path(torso) + cracks + horns + path(head, rock) + face(visage, size=0.6)
    return shadow(64, 115, 54, 10) + shrink(drawing, 0.9)


def volcano_final():
    """The dragon of the mountain of fire."""
    wing = "M40 64 L2 20 L16 48 L2 52 L18 68 L6 80 L44 86 Z"
    right = "M88 64 L126 20 L112 48 L126 52 L110 68 L122 80 L84 86 Z"
    tail = path("M82 104 Q116 118 120 92", width=19) + path("M82 104 Q116 118 120 92", stroke="#a82a1c", width=9) + path("M120 96 l-10 -4 l12 -18 l8 20 Z", "#ffb02e", width=4)
    body = ellipse(64, 90, 34, 27, "#c43224") + face(ellipse(64, 96, 20, 17, "#ffc23d", stroke="none") + path("M48 90 h32 M50 100 h28", stroke="#d98a1f", width=3))
    head = "M36 38 C38 18 52 12 64 12 C76 12 90 18 92 38 C94 56 82 68 64 68 C46 68 34 56 36 38 Z"
    horns = path("M46 22 L32 2 L56 14 Z", "#f1e3c2", width=4) + path("M82 22 L96 2 L72 14 Z", "#f1e3c2", width=4)
    snout = ellipse(64, 54, 20, 13, "#e0503a") + dot(57, 52, 3.5, INK) + dot(71, 52, 3.5, INK) + path("M50 62 l4 8 l5 -6 l5 8 l5 -8 l5 6 l4 -8", "#ffffff", width=2.5)
    spine = "".join(path(f"M56 {y} L64 {y - 12} L72 {y} Z", "#ffb02e", width=3.5) for y in (46, 76, 92, 108)) if VIEW == "back" else ""
    return (
        shadow(64, 118, 56, 9) + swing(path(wing, "#8a1f16"), 42, 76, 1, 16) + swing(path(right, "#8a1f16"), 86, 76, -1, 16)
        + tail + body + feet(44, 84, 116, "#8a1f16") + horns + path(head, "#c43224") + face(eyes(51, 77, 34, r=8.5, look=0) + snout) + spine
    )


def cone():
    body = "M6 142 L56 46 Q80 58 104 46 L154 142 Q80 156 6 142 Z"
    lava = path("M56 46 Q80 58 104 46 Q96 36 80 38 Q64 36 56 46 Z", "#ff8a1f", width=4.5) + path("M70 50 q-6 26 -16 44 M92 50 q2 20 14 34", stroke="#ff7a1f", width=8)
    smoke = dot(78, 24, 14, "#cfc4c4", 0.8) + dot(94, 12, 11, "#cfc4c4", 0.65) + dot(64, 12, 9, "#cfc4c4", 0.55)
    return shadow(82, 142, 76, 12) + flat(body, "#6b4a4a") + flat("M104 46 L154 142 L98 148 Z", "#4f3438") + path(body) + lava + smoke


def lava_pool():
    pool = "M16 108 Q24 80 62 88 Q90 70 122 90 Q150 96 142 116 Q112 138 74 130 Q30 138 16 108 Z"
    return path(pool, "#f2601c", width=6) + flat("M34 108 Q52 94 76 102 Q104 90 124 104 Q112 122 76 118 Q48 124 34 108 Z", "#ffb02e") + dot(62, 108, 7, "#fff0a0") + dot(104, 112, 5, "#fff0a0")


def basalt():
    columns = "".join(
        path(f"M{x} {top} l14 -8 l14 8 V136 h-28 Z", "#565066") + path(f"M{x} {top} l14 8 l14 -8 M{x + 14} {top + 8} V136", width=3.5)
        for x, top in ((28, 82), (56, 50), (84, 68), (108, 96))
    )
    return shadow(84, 138, 62, 9) + columns


def charred_tree():
    d = "M80 138 L78 92 L54 70 L40 72 M78 92 L80 56 L64 36 M80 56 L98 40 L100 20 M79 108 L108 86 L126 90"
    embers = dot(40, 70, 7, "#ff8a1f") + dot(100, 18, 8, "#ffb02e") + dot(64, 36, 5, "#ff8a1f")
    return shadow(80, 138, 34, 8) + path(d, width=18) + path(d, stroke="#2f2830", width=9) + embers


def vent():
    mound = path("M38 136 L60 96 Q80 106 100 96 L122 136 Q80 146 38 136 Z", "#5a4248")
    smoke = dot(80, 76, 17, "#d8cccc", 0.8) + dot(96, 52, 14, "#d8cccc", 0.65) + dot(70, 40, 11, "#d8cccc", 0.5)
    return shadow(82, 138, 48, 9) + mound + ellipse(80, 98, 20, 8, "#ff8a1f", width=4) + smoke


def obsidian():
    shards = path("M30 130 L46 68 L66 54 L74 128 Z", "#3d3548") + path("M66 132 L82 36 L104 58 L106 130 Z", "#4a4058") + path("M100 130 L124 80 L136 98 L130 130 Z", "#3d3548")
    return shadow(84, 132, 58, 10) + shards + path("M84 46 L86 112 M50 74 L48 112", stroke="#8f84a8", width=5)


def ember_crystal():
    shards = path("M62 130 L44 74 L60 62 L78 128 Z", "#ff6a3a") + path("M94 130 L120 80 L104 66 L80 126 Z", "#e0462a") + path("M70 132 L66 58 L82 32 L98 58 L94 132 Z", "#ff9a5a")
    return shadow(82, 132, 46, 10) + shards + flat("M82 36 L96 59 L92 130 L82 130 Z", "#e8602a") + path("M74 62 L76 108", stroke="#ffd9b0", width=6)


def ash_pile():
    d = "M16 128 Q34 92 62 104 Q84 80 108 102 Q136 100 146 128 Q80 144 16 128 Z"
    return shadow(82, 132, 66, 10) + path(d, "#8d8288") + flat("M108 102 Q136 100 146 128 Q122 134 100 136 Q124 122 108 102 Z", "#6d636a") + dot(58, 116, 5, "#ff8a1f") + dot(92, 112, 4, "#ffb02e")


def ember(r):
    """The volcano touch: glowing embers on the rim."""

    def spark(angle, size):
        x, y = (float(v) for v in polar(angle, r - 3).split())
        return dot(x, y, 11 * size, "#ff8a1f", 0.45) + circle(x, y, 6.5 * size, "#ffb02e", width=3.5) + dot(x + 9 * size, y + 5 * size, 3 * size, "#ff6a1f") + dot(x - 8 * size, y + 4 * size, 2.5 * size, "#ffd23d")

    return spark(305, 0.95) + spark(140, 0.75)


def map_volcano():
    data = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][4]
    rivers = "".join(
        path(d, stroke="#3a2226", width=46) + path(d, stroke="#f2601c", width=32) + path(d, stroke="#ffb02e", width=12)
        for d in ("M-20 190 C140 230 200 120 360 160 S560 60 620 -20", "M520 740 C560 620 720 640 780 560 S1020 620 1100 520 S1220 500 1300 430")
    )
    # The same curves: an S command mirrors the control point before it.
    river((-20, 190), ((140, 230), (200, 120), (360, 160)), ((520, 200), (560, 60), (620, -20)))
    river((520, 740), ((560, 620), (720, 640), (780, 560)), ((840, 480), (1020, 620), (1100, 520)), ((1180, 420), (1220, 500), (1300, 430)))
    return landscape(
        data, seed=13, ground="#64505a", patches=("#76606a", "#4d3c46"), lair="#3a2830", extra=rivers,
        big=(basalt, obsidian, cone), medium=(charred_tree, charred_tree, vent), small=(ash_pile, ember_crystal, lava_pool, obsidian, ash_pile),
        landmarks=((cone, 190, 590), (cone, 990, 590)),
    )


VOLCANO_ENEMIES = [volcano_a, volcano_b, volcano_c, volcano_fast, volcano_armored, volcano_swarm, volcano_split, volcano_splitlet, volcano_boss, volcano_final]
VOLCANO_DECOR = [cone, lava_pool, basalt, charred_tree, vent, obsidian, ember_crystal, ash_pile]


MOUNTAIN_ENEMIES = [
    mountain_a, mountain_b, mountain_c, mountain_fast, mountain_armored,
    mountain_swarm, mountain_eagle, mountain_boss, mountain_final,
]
MOUNTAIN_DECOR = [pine_snow, pine_snow_b, peak, peak_b, boulder_snow, rocks_snow, crystal, dead_tree, snowdrift, cabin]


def write(folder, name, size, build):
    """Writes one sprite, or its two pieces for a tower."""
    folder.mkdir(parents=True, exist_ok=True)
    drawing = build()
    pieces = zip(("_base", "_top"), drawing) if isinstance(drawing, tuple) else [("", drawing)]
    for suffix, body in pieces:
        (folder / f"{name}{suffix}.svg").write_text(document(size, body))


def walk_sheet(build, size):
    """Every heading and pose of a creature, `size` pixels per cell."""
    global VIEW, STEP
    cells = []
    for row, view in enumerate(VIEWS):
        for column, step in enumerate(STEPS):
            VIEW, STEP = view, step
            lean = 0 if getattr(build, "profile", False) else {"frontside": 4, "side": 8, "backside": 4}.get(view, 0)
            turn = f"translate(0 {BOB[step]}) rotate({lean} 64 100)"
            cells.append(
                f'<svg x="{column * 128}" y="{row * 128}" width="128" height="128" viewBox="0 0 128 128">'
                f'<g transform="{turn}">{build()}</g></svg>'
            )
    VIEW, STEP = "still", 0
    width, height = 128 * len(STEPS), 128 * len(VIEWS)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size * len(STEPS)}" height="{size * len(VIEWS)}" '
        f'viewBox="0 0 {width} {height}">{"".join(cells)}</svg>\n'
    )


def placed(body, x, y, size, canvas=128):
    """A drawing put in a larger picture, its top left corner at (x, y)."""
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 {canvas} {canvas}" overflow="visible">{body}</svg>'


def title_scene():
    """Behind the first screen: the road and the towers waiting. The game adds the monsters."""
    global ACCENT
    ACCENT = moss
    grass = '<rect width="1280" height="720" fill="#86ad55"/>'
    patches = "".join(
        ellipse(x, y, rx, ry, "#97bd63", stroke="none")
        for x, y, rx, ry in ((200, 130, 190, 80), (1050, 160, 220, 95), (640, 330, 330, 190), (130, 450, 150, 90), (1180, 420, 160, 100))
    )
    road = "M-60 620 C200 560 330 690 560 640 S920 560 1340 630"
    track = path(road, stroke="#6b4a32", width=104) + path(road, stroke="#c9a26b", width=86)
    random.seed(4)
    trees = []
    for x, y in [(x, y) for y in (-40, 30, 110) for x in range(-40, 1280, 92)] + [(x, y) for y in (190, 290, 390) for x in (-50, 40, 1150, 1240)]:
        # The middle stays calm, for the logo and the buttons.
        if 260 < x < 900 and y > 20:
            continue
        build = random.choice((tree_pine, tree_pine_b, tree_oak, tree_oak_b))
        trees.append((y + random.randint(-18, 18), x + random.randint(-24, 24), build))
    forest = "".join(placed(build(), x, y, 150, 160) for y, x, build in sorted(trees, key=lambda t: t[0]))

    def tower(build, x, y, size, turn=0):
        base, top = build()
        return placed(base, x, y, size) + placed(f'<g transform="rotate({turn} 64 64)">{top}</g>', x, y, size)

    towers = tower(tower_lvl2, 110, 330, 190, 140) + tower(tower_ice, 1000, 320, 180) + tower(tower_fire, 250, 440, 150) + tower(tower_lvl1, 910, 448, 150, 215)
    scenery = placed(bush(), 30, 640, 110, 160) + placed(rock_a(), 1160, 650, 100, 160) + placed(flowers(), 640, 650, 90, 160) + placed(mushroom_a(), 360, 640, 80, 160)
    return grass + patches + forest + track + towers + scenery


# --- where the monsters come from, what is defended, and the ground of the boards -----------

#          rock,      shade,     light
LAIRS = {
    "forest": ("#8d9488", "#6c7266", "#b4baae"),
    "mountain": ("#a9b6c6", "#7f8ea3", "#dfe7f0"),
    "plains": ("#c9a76e", "#a3824e", "#e6cb98"),
    "swamp": ("#6f7b5e", "#525d44", "#94a07f"),
    "volcano": ("#4b3e48", "#33292f", "#6d5d68"),
}


def faded(cx, cy, rx, ry, fill, opacity):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" opacity="{opacity}"/>'


def lair(world):
    """The cave the monsters come out of."""
    rock, shade, light = LAIRS[world]
    outer = "M14 130 C10 104 22 84 36 74 C40 52 62 40 80 44 C100 38 122 52 126 72 C142 82 150 106 146 130 Z"
    mouth = "M50 130 C48 96 62 80 80 80 C98 80 112 96 110 130 Z"
    body = faded(80, 132, 70, 10, "#000000", 0.22) + path(outer, rock, width=6)
    body += flat("M126 72 C142 82 150 106 146 130 L118 130 C124 110 122 90 112 78 Z", shade)
    body += flat("M40 70 C46 56 60 48 74 48 C62 54 52 62 48 74 Z", light)
    body += path("M30 104 L40 98 M120 100 L130 108 M64 58 L72 62", width=3.5, extra='opacity="0.5"')
    body += path(mouth, "#2a2433", width=6)
    body += flat("M56 130 C56 104 66 90 80 90 C94 90 104 104 104 130 Z", "#ff8a2a" if world == "volcano" else "#3b3346", 0.55 if world == "volcano" else 0.9)
    # Eyes in the dark: the monsters are waiting inside.
    for x, y, r in ((70, 108, 5.5), (88, 108, 5.5), (96, 122, 3.5), (104, 122, 3.5)):
        body += dot(x, y, r, "#ffd84a") + dot(x + 1, y + 0.5, r * 0.45, INK)
    body += path("M64 101 L75 104 M94 101 L83 104", stroke="#ffd84a", width=3)
    if world == "forest":
        for x, y, s in ((40, 74, 1), (112, 62, 0.8), (130, 92, 0.7)):
            body += circle(x, y, 8 * s, "#6ca636", width=4) + circle(x + 8 * s, y + 3 * s, 6 * s, "#6ca636", width=4) + dot(x - 2, y - 2, 3 * s, "#9fd166")
        body += path("M50 130 C44 122 40 126 34 120 M110 130 C116 124 122 128 128 122", stroke="#6b4225", width=5)
    if world == "mountain":
        body += path("M36 76 C40 54 62 42 80 46 C100 40 120 52 126 72 C118 70 112 76 104 70 C96 76 88 66 80 72 C70 64 62 74 54 68 C48 76 42 72 36 76 Z", "#ffffff", width=5)
        body += path("M60 80 L62 90 M80 80 L80 94 M98 82 L96 90", stroke="#bfeaff", width=4)
    if world == "plains":
        body += path("M48 132 L52 84 M112 132 L108 84 M44 86 L116 86", width=13)
        body += path("M48 132 L52 84 M112 132 L108 84 M44 86 L116 86", stroke="#9b6a3c", width=7)
        body += circle(124, 122, 6, "#ffd84a", width=3)
    if world == "swamp":
        for x, drop in ((58, 20), (70, 28), (88, 16), (100, 26)):
            body += path(f"M{x} 82 C{x - 3} {82 + drop / 2} {x + 3} {82 + drop / 2} {x} {82 + drop}", stroke="#4f8a3a", width=4.5)
            body += dot(x, 82 + drop, 3.5, "#6ca636")
        body += circle(130, 118, 8, "#9b59c9", width=4) + path("M124 118 h12", stroke="#ffffff", width=2.5)
    if world == "volcano":
        body += path("M58 130 C64 124 72 128 80 124 C88 128 96 124 102 130", stroke="#ffd84a", width=4)
        body += path("M118 60 L124 74 L116 86", stroke="#ff8a2a", width=3.5) + path("M30 100 L40 108", stroke="#ff8a2a", width=3.5)
    return body


def home(world):
    """The house to defend, with the flag of its hearts."""
    body = faded(84, 136, 66, 9, "#000000", 0.22)
    for i, x in enumerate(range(22, 146, 12)):
        h = 30 + (i % 2) * 4
        body += path(f"M{x} 136 V{136 - h} L{x + 5} {130 - h} L{x + 10} {136 - h} V136 Z", "#b98a55", width=4)
    body += path("M18 118 H150", width=8) + path("M18 118 H150", stroke="#8a5a33", width=3)
    body += path("M46 128 V82 H118 V128 Z", "#f3ead2", width=6) + flat("M100 84 H116 V126 H100 Z", "#ddd0ae")
    body += path("M36 86 L82 46 L128 86 Z", "#d6453d", width=6) + flat("M82 52 L122 86 L110 86 L82 62 Z", "#a8322c")
    body += flat("M48 82 L80 54 L74 54 L44 80 Z", "#ff8a7a", 0.8) + path("M98 58 V40 H110 V68", "#8d9488", width=5)
    body += path("M70 128 V104 C70 96 94 96 94 104 V128 Z", "#8a5a33", width=5) + dot(89, 116, 2.5, "#ffd84a")
    body += path("M102 96 H114 V110 H102 Z", "#ffd84a", width=4)
    body += path("M134 116 V26", width=6) + path("M134 116 V26", stroke="#d7dce5", width=2.5)
    body += path("M134 28 C146 24 154 34 166 28 L160 44 L166 58 C154 64 146 54 134 58 Z", "#ffffff", width=5, extra='transform="translate(-8 0)"')
    body += path("M141 51 C129 43 133 33 141 39 C149 33 153 43 141 51 Z", "#e2483a", width=3.5)
    if world == "mountain":
        body += path("M38 84 L82 48 L126 84 C116 80 108 88 98 80 C90 88 80 78 72 84 C62 78 54 88 38 84 Z", "#ffffff", width=4)
    return body


def spot(world):
    """Where a tower can be built, made of what the world offers."""
    body = dot(68, 70, 50, "#000000", 0.22)
    if world == "forest":
        body += circle(64, 64, 50, "#8a5a33") + circle(64, 64, 41, "#c9a26b", width=4)
        body += circle(64, 64, 32, "none", width=2.5).replace('fill="none"', 'fill="none" opacity="0.5"') + path("M64 14 l4 12 M108 84 l-11 -5 M22 88 l10 -7", width=4)
    elif world == "mountain":
        body += path("M24 34 L58 14 L96 22 L114 58 L102 100 L62 114 L26 98 L14 64 Z", "#9aa3b5", width=6)
        body += path("M24 34 L58 14 L96 22 L104 40 C86 36 76 46 58 36 C44 46 34 38 24 34 Z", "#ffffff", width=4)
    elif world == "plains":
        body += circle(64, 64, 50, "#e8c95a") + "".join(
            path(f"M{polar(a, 50)} L{polar(a + 8, 36)}", stroke="#a8842d", width=4) for a in range(0, 360, 30)
        ) + circle(64, 64, 34, "#f2d978", width=4)
    elif world == "swamp":
        body += path("M64 64 L100 28 C112 40 118 52 116 70 C112 100 90 116 64 116 C34 116 12 94 12 64 C12 34 34 12 64 12 C72 12 78 13 84 16 Z", "#4f9b47", width=6)
        body += path("M64 64 L30 40 M64 64 L28 84 M64 64 L60 104 M64 64 L98 88", stroke="#8fd166", width=4)
    else:
        hexagon = "M" + " L".join(polar(a, 52) for a in range(30, 390, 60)) + " Z"
        body += path(hexagon, "#453842", width=6) + circle(64, 64, 38, "none", width=8) + circle(64, 64, 38, "none", width=3.5).replace(f'stroke="{INK}"', 'stroke="#ff8a2a"')
    return body + circle(64, 64, 24, "#f3ead2", width=4)


def ground_tile(world):
    """A tile of 256: the colour of the world and quiet details, none across an edge."""
    base = {"mountain": "#c2cbd4", "plains": "#aebd62", "swamp": "#728560", "volcano": "#64505a"}[world]
    rng = random.Random(world)
    body = f'<rect width="256" height="256" fill="{base}"/>'
    at = lambda margin: (rng.uniform(margin, 256 - margin), rng.uniform(margin, 256 - margin))
    for _ in range(9):
        x, y = at(34)
        tone = {"mountain": "#d5dde6", "plains": "#b8c76c", "swamp": "#7b8f68", "volcano": "#6c5761"}[world]
        body += faded(round(x), round(y), rng.randint(14, 32), rng.randint(8, 18), tone, 0.7)
    for _ in range(16):
        x, y = (round(v) for v in at(14))
        if world == "mountain":
            body += f'<path d="M{x - 6} {y} q6 -5 12 0" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>' + dot(x + 8, y + 9, 1.8, "#97a5b8")
        elif world == "plains":
            body += f'<path d="M{x - 5} {y - 6} L{x} {y} L{x + 1} {y - 8} M{x} {y} L{x + 6} {y - 5}" fill="none" stroke="#8a9c46" stroke-width="2.5" stroke-linecap="round"/>'
        elif world == "swamp":
            body += faded(x, y, 7, 4, "#5f7d70", 0.8) + dot(x - 2, y - 1, 1.5, "#a9c8b8") if rng.random() < 0.5 else f'<path d="M{x} {y} v-8 M{x + 4} {y} l3 -6" fill="none" stroke="#5e7348" stroke-width="2.5" stroke-linecap="round"/>'
        else:
            body += f'<path d="M{x - 9} {y} l6 3 l5 -5 l7 2" fill="none" stroke="#4a3a44" stroke-width="2.5" stroke-linecap="round"/>' + (dot(x + 9, y + 6, 1.8, "#d9713a") if rng.random() < 0.35 else "")
    return body


def pond():
    """The landmark of the forest clearings."""
    water = "M20 96 C18 70 50 58 84 62 C120 60 146 78 142 100 C140 124 108 134 78 130 C46 132 22 120 20 96 Z"
    pads = "".join(ellipse(x, y, 13, 8, "#4f9b47", width=3) for x, y in ((60, 108), (108, 92), (88, 114)))
    return (
        path(water, "#c9b98a", width=12) + path(water, "#c9b98a", stroke="none") + path("M30 96 C30 78 52 68 84 72 C112 70 134 82 132 100 C130 116 106 122 80 120 C52 122 30 114 30 96 Z", "#62b4d8", width=4)
        + faded(62, 86, 20, 6, "#a4dcf0", 1) + pads + circle(112, 90, 5, "#f3a3d0", width=2.5)
    )


def gear(cx, cy, r, color):
    teeth = "".join(
        f'<g transform="rotate({a} {cx} {cy})">' + path(f"M{cx - r * 0.2} {cy - r - r * 0.25} h{r * 0.4} v{r * 0.4} h{-r * 0.4} Z", color, width=4) + "</g>"
        for a in range(0, 360, 40)
    )
    return teeth + circle(cx, cy, r, color) + circle(cx, cy, r * 0.35, "#4a3424", width=4)


def workshop():
    """Behind the market: the wall of a workshop, its tools and its bench."""
    rng = random.Random(5)
    body = '<rect width="1280" height="720" fill="#8a6242"/>'
    for row, y in enumerate(range(0, 620, 78)):
        body += f'<rect x="0" y="{y}" width="1280" height="78" fill="{("#8f6745", "#835c3d")[row % 2]}" stroke="#5a3d28" stroke-width="5"/>'
        x = rng.randint(80, 300)
        while x < 1280:
            body += path(f"M{x} {y} v78", stroke="#5a3d28", width=5) + dot(x - 12, y + 14, 4, "#4a3424") + dot(x + 12, y + 64, 4, "#4a3424")
            x += rng.randint(260, 420)
    # A shelf with jars and bombs.
    body += path("M40 170 h330 v18 h-330 Z", "#6b4527") + path("M70 188 l20 34 M340 188 l-20 34", width=9)
    for x, color in ((90, "#62b4d8"), (160, "#8fd166"), (225, "#d9a0ff")):
        body += path(f"M{x - 24} 104 h48 v66 h-48 Z", color, width=5) + path(f"M{x - 28} 94 h56 v14 h-56 Z", "#b98a55", width=4) + flat(f"M{x - 16} 112 h8 v48 h-8 Z", "#ffffff", 0.45)
    body += circle(300, 146, 25, "#3a3f4d") + path("M310 122 q10 -18 24 -14", stroke="#c9a26b", width=5) + dot(336, 106, 7, "#ffb02e")
    # Tools on the wall: a saw, a hammer, a wrench.
    body += path("M960 96 L1150 96 L1150 140 " + " ".join(f"L{x} 122 L{x - 12} 140" for x in range(1138, 960, -24)) + " Z", "#c3c6cc") + path("M1150 88 h44 v58 h-44 Z", "#8a5a33")
    body += path("M1010 190 v150", width=24) + path("M1010 190 v150", stroke="#a8743f", width=14) + path("M970 176 h80 v34 h-80 Z", "#8290a3")
    body += path("M1130 200 v140", width=22) + path("M1130 200 v140", stroke="#c3c6cc", width=12) + circle(1130, 190, 28, "#c3c6cc") + path("M1116 164 l14 24 l14 -24 Z", "#835c3d", width=4)
    # A blueprint of a tower, pinned.
    body += path("M520 40 h240 v170 h-240 Z", "#2f6f9f") + "".join(circle(640, 125, r, "none", width=3).replace(f'stroke="{INK}"', 'stroke="#cfe8ff"') for r in (58, 40, 14))
    body += path("M640 60 v36 M575 125 h25 M680 125 h25 M545 190 h60 M545 178 h90", stroke="#cfe8ff", width=4) + dot(532, 52, 8, "#d6453d") + dot(748, 52, 8, "#d6453d")
    body += gear(1205, 300, 40, "#8290a3") + gear(1148, 352, 26, "#b0723c") + gear(80, 320, 46, "#b0723c") + gear(148, 366, 24, "#8290a3")
    # The bench, with an anvil and a crate.
    body += path("M-20 590 h1320 v40 h-1320 Z", "#b98a55", width=6) + path("M-20 630 h1320 v110 h-1320 Z", "#6b4527", width=6)
    body += "".join(path(f"M{x} 640 v90", stroke="#4a3424", width=8) for x in range(90, 1280, 220))
    body += path("M120 590 l14 -40 h-50 q-30 -6 -30 -28 h170 l-10 26 h-40 l16 42 Z", "#5d6478", width=6) + flat("M62 526 h160 l-4 8 h-150 Z", "#9aa3b8")
    body += path("M1060 590 v-90 h120 v90 Z", "#a8743f", width=6) + path("M1060 500 l120 90 M1180 500 l-120 90", stroke="#6b4527", width=8)
    body += dot(640, 0, 250, "#ffd84a", 0.1) + dot(640, 0, 140, "#ffd84a", 0.12)
    return body


def write_map(folder, name, landscape):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{name}.svg").write_text(document(1280, landscape, 720))


def main():
    global ACCENT
    worlds = {
        "forest": (moss, SPRITES["enemies"][1], SPRITES["decor"][1], map_forest),
        "mountain": (snow, MOUNTAIN_ENEMIES, MOUNTAIN_DECOR, map_mountain),
        "plains": (bloom, PLAINS_ENEMIES, PLAINS_DECOR, map_plains),
        "swamp": (lily, SWAMP_ENEMIES, SWAMP_DECOR, map_swamp),
        "volcano": (ember, VOLCANO_ENEMIES, VOLCANO_DECOR, map_volcano),
    }
    solid = {}
    for world, (accent, enemies, decor, landscape) in worlds.items():
        folder = OUT / world
        ACCENT = accent
        for build in SPRITES["towers"][1] + [tower_sniper, tower_bomb, tower_teleport, tower_magic]:
            write(folder / "towers", build.__name__, 128, build)
        for build in enemies:
            name = "enemy_" + build.__name__.split("_", 1)[1]
            write(folder / "enemies", name, 128, build)
            # A heap of earth does not walk.
            if name != "enemy_mound":
                (folder / "walk").mkdir(exist_ok=True)
                (folder / "walk" / f"{name}.svg").write_text(walk_sheet(build, 224 if name == "enemy_final" else 160))
        for build in decor:
            write(folder / "decor", build.__name__, 160, build)
        for name, size, drawing in (("lair", 160, lair), ("home", 160, home), ("spot", 128, spot)):
            write(folder / "decor", name, size, lambda: drawing(world))
        if world == "forest":
            write(folder / "decor", "pond", 160, pond)
        else:
            (folder / "ground").mkdir(exist_ok=True)
            (folder / "ground" / "ground.svg").write_text(document(256, ground_tile(world)))
        SOLID.clear()
        write_map(folder / "maps", f"map_{world}", landscape())
        boss = json.loads((ROOT / "src/data/levels.json").read_text())["worlds"][list(worlds).index(world)]["mapBoss"]
        solid[world] = [*SOLID, (boss[0], boss[1] + 20, 130, 100)]
        print(f"{world}: {len(enemies)} enemies, {len(decor)} pieces of scenery")
    for build in SPRITES["shots"][1] + [shot_sniper, shot_bomb, shot_teleport, shot_magic, puff, fx_boom, fx_shard, fx_star, status_flame]:
        write(OUT / "shots", build.__name__, 128, build)
    (OUT / "ui" / "title.svg").write_text(document(1280, title_scene(), 720))
    (OUT / "ui" / "workshop.svg").write_text(document(1280, workshop(), 720))
    (ROOT / "src/data/scenery.json").write_text(json.dumps(solid, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
