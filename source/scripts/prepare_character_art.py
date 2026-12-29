"""Rebuild character atlases from the supplied art; originals are never overwritten.

The landmarks below are body/ground landmarks, in a 512 x 288 source-sheet
coordinate system. Effects must never determine a fighter's display scale.
Requires Pillow. Run from any directory: python3 scripts/prepare_character_art.py
"""
from pathlib import Path
from collections import deque
import json
from PIL import Image, ImageEnhance, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
OUT = ASSETS / "polished"
OUT.mkdir(exist_ok=True)
SIZE = (192, 160)
ANCHOR = (80, 148)
NEAREST = Image.Resampling.NEAREST


def keyed(image):
    image = image.convert("RGBA")
    pixels = list(image.getdata())
    # JPEG chroma ringing also occurs in the enclosed gaps between limbs.
    pixels = [(0, 0, 0, 0) if r > g+25 and b > g+25 and r > b*0.80 and b > r*0.62
              else (r, g, b, 255) for r, g, b, _ in pixels]
    image.putdata(pixels)
    # Remove detached JPEG speckles, but preserve small legitimate orbs.
    w, h = image.size
    visited = set()
    for i, p in enumerate(pixels):
        if not p[3] or i in visited:
            continue
        queue = deque([i])
        visited.add(i)
        component = []
        while queue:
            q = queue.popleft()
            component.append(q)
            x, y = q % w, q // w
            for nx, ny in ((x-1,y), (x+1,y), (x,y-1), (x,y+1)):
                n = ny*w+nx
                if 0 <= nx < w and 0 <= ny < h and n not in visited and pixels[n][3]:
                    visited.add(n)
                    queue.append(n)
        if len(component) < 5:
            for q in component:
                pixels[q] = (0, 0, 0, 0)
    image.putdata(pixels)
    return image


def extract(name, landmarks):
    image = Image.open(ASSETS / name)
    w, h = image.size
    frames = []
    for i, (cx, top, foot, body_h) in enumerate(landmarks):
        col, row = i % 5, i // 5
        x0, y0 = round(col*w/5), round(row*h/2)
        cell = keyed(image.crop((x0, y0, round((col+1)*w/5), round((row+1)*h/2))))
        scale = body_h / ((foot-top)*h/288)
        resized = cell.resize((round(cell.width*scale), round(cell.height*scale)), NEAREST)
        canvas = Image.new("RGBA", SIZE)
        canvas.alpha_composite(resized, (round(ANCHOR[0]-cx*w/512*scale),
                                        round(ANCHOR[1]-foot*h/288*scale)))
        frames.append(canvas)
    return frames


def repeated(cx, top, foot, height=104):
    return [(cx, top, foot, height)]*5


def lean(frame, angle, pivot=(80, 102)):
    """Separate torso articulation, keeping planted legs and the foot anchor intact."""
    split = pivot[1]
    upper = Image.new("RGBA", SIZE)
    upper.paste(frame.crop((0, 0, SIZE[0], split+3)), (0, 0))
    upper = upper.rotate(angle, resample=NEAREST, center=pivot)
    result = Image.new("RGBA", SIZE)
    result.paste(frame.crop((0, split, SIZE[0], SIZE[1])), (0, split))
    result.alpha_composite(upper)
    return result


def crouch(frame, depth=16):
    """A folded-leg transition: translate the torso, keep the boots on the floor."""
    result = Image.new("RGBA", SIZE)
    hip, boot = 109, 139
    result.alpha_composite(frame.crop((0, 0, SIZE[0], hip)), (0, depth))
    legs = frame.crop((0, hip, SIZE[0], boot)).resize((SIZE[0], boot-hip-depth), NEAREST)
    result.alpha_composite(legs, (0, hip+depth))
    result.alpha_composite(frame.crop((0, boot, SIZE[0], SIZE[1])), (0, boot))
    return result


def recovery(down, idle):
    return [down, crouch(lean(idle, -16), 23), crouch(lean(idle, -8), 16),
            crouch(idle, 7), idle]


def save_atlas(char, clips):
    atlas = Image.new("RGBA", (SIZE[0]*5, SIZE[1]*len(clips)))
    manifest = {"version": 1, "cellWidth": SIZE[0], "cellHeight": SIZE[1],
                "anchorX": ANCHOR[0], "anchorY": ANCHOR[1], "bodyHeight": 104,
                "clips": {}}
    contact = Image.new("RGB", (SIZE[0]*5, (SIZE[1]+20)*len(clips)), "#131b2c")
    draw = ImageDraw.Draw(contact)
    for row, (name, frames) in enumerate(clips.items()):
        assert len(frames) == 5, name
        manifest["clips"][name] = row
        for col, frame in enumerate(frames):
            atlas.alpha_composite(frame, (col*SIZE[0], row*SIZE[1]))
            contact.paste(frame, (col*SIZE[0], row*(SIZE[1]+20)+20), frame)
        draw.text((8, row*(SIZE[1]+20)+4), name, fill="#e1e9ff")
    atlas.save(OUT / f"{char}_atlas.png", optimize=True)
    (OUT / f"{char}_atlas.json").write_text(json.dumps(manifest, indent=2)+"\n")
    (ROOT / "output").mkdir(exist_ok=True)
    contact.save(ROOT / f"output/{char}-animation-sheet.png")


n_idle = extract("naruto_sheet_idle_run.jpg", repeated(52, 37, 130) + repeated(54, 34, 126, 96))
s_idle = extract("sasuke_sheet_idle_run.jpg", repeated(50, 26, 135) + repeated(53, 30, 124, 96))
s_attack = extract("sasuke_sheet_attack.jpg", [
    (46,57,129,98), (47,57,129,98), (45,59,129,98), (47,57,129,98), (48,57,129,98),
    (46,44,116,98), (49,46,116,98), (53,33,116,104), (48,44,116,98), (49,94,116,30),
])
n12 = extract("frames/naruto_a1_a2.jpg", [
    (48,52,125,100), (50,49,125,100), (49,49,125,100), (49,49,125,100), (50,51,125,100),
    (49,49,128,100), (49,43,128,100), (49,44,126,102), (49,47,127,100), (50,51,128,100),
])
n34 = extract("frames/naruto_a3_a4.jpg", [
    (50,56,133,100), (50,55,133,100), (51,55,133,100), (51,55,133,100), (50,56,133,100),
    (49,61,129,94), (50,45,129,102), (50,41,127,104), (50,43,127,104), (50,80,128,67),
])
n5s1 = extract("frames/naruto_a5_s1.jpg", [
    (51,37,124,104), (51,32,124,104), (49,78,135,70), (50,78,135,70), (50,57,133,100),
    (51,50,134,104), (51,50,134,104), (51,57,134,100), (51,61,134,100), (51,61,134,100),
])
ns2 = extract("frames/naruto_s2_sub.jpg", [
    (51,56,127,94), (51,48,127,94), (51,50,127,94), (51,50,127,94), (51,49,127,94),
    (51,48,130,104), (51,48,130,104), (51,50,130,104), (51,50,130,104), (51,50,130,104),
])
nult = extract("frames/naruto_ult_hit.jpg", [
    (51,49,139,104), (51,51,139,104), (51,51,139,104), (51,57,139,104), (51,49,139,104),
    (51,42,125,104), (51,50,103,74), (51,37,116,100), (51,94,120,30), (51,50,125,94),
])

save_atlas("naruto", {
    "idle": n_idle[:5], "move": n_idle[5:],
    "a1": n12[:5], "a2": n12[5:], "a3": n34[:5], "a4": n34[5:], "a5": n5s1[:5],
    "skill1": n5s1[5:], "skill2": ns2[:5], "subskill": ns2[5:], "ultimate": nult[:5],
    "hitstun": [nult[5]]*5, "launched": [nult[5], nult[6], nult[6], nult[7], nult[7]],
    "knockdown": [nult[8]]*5, "wakeup": recovery(nult[8], n_idle[0]),
})

# Build distinct ready/contact/follow-through poses from the supplied sword poses.
# Torso articulation supplies the in-betweens; no blended ghost silhouettes.
s_ready = lean(crouch(s_idle[0], 6), 9)
s_clips = {"idle": s_idle[:5], "move": s_idle[5:]}
for step in range(5):
    contact = s_attack[step]
    s_clips[f"a{step+1}"] = [s_ready, lean(s_ready, -6), contact, lean(contact, -7), s_idle[0]]
s_clips.update({
    "skill1": [s_ready, s_attack[1], s_attack[5], lean(s_attack[5], -5), s_idle[0]],
    "skill2": [s_ready, s_attack[6], s_attack[6], s_attack[7], s_idle[0]],
    "subskill": [s_idle[0], crouch(s_idle[0], 8), s_attack[6], s_attack[5], s_idle[0]],
    "ultimate": [s_ready, s_attack[6], s_attack[7], s_attack[7], s_idle[0]],
    "hitstun": [s_attack[8]]*5,
    "launched": [s_attack[8], lean(s_attack[8], 12), lean(s_attack[8], 22), s_attack[8], s_attack[8]],
    "knockdown": [s_attack[9]]*5, "wakeup": recovery(s_attack[9], s_idle[0]),
})
save_atlas("sasuke", s_clips)

# Crisp, coordinated portrait/cut-in images derived from the supplied paintings.
# Keep their original compositions and facial detail; remove JPEG grain and
# enforce an intentional, shared pixel grid instead of browser interpolation.
for char in ("naruto", "sasuke"):
    for kind in ("portrait", "ult_cutin"):
        source = Image.open(ASSETS / f"{char}_{kind}.jpg").convert("RGB")
        target = (256, 256) if kind == "portrait" else (640, 360)
        source = source.resize(target, Image.Resampling.BOX)
        source = ImageEnhance.Contrast(source).enhance(1.06)
        source = ImageEnhance.Color(source).enhance(1.04)
        source = source.quantize(colors=128, dither=Image.Dither.NONE).convert("RGB")
        # Sasuke's anatomical right eye is Sharingan, left eye Rinnegan.
        if char == "sasuke" and kind == "ult_cutin":
            px = source.load()
            for y in range(202, 211):
                for x in range(169, 180):
                    r, g, b = px[x, y]
                    if b > r*0.94 and b > g*1.15 and r > 85:
                        px[x, y] = (min(255, int(r*1.28)), int(g*0.43), int(b*0.43))
        source.save(OUT / f"{char}_{kind}.png", optimize=True)

print("Built 150 anchored animation cells, 2 atlases and 4 portrait/cut-in images.")
