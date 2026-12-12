"""MEDIASAMPLER: makes every file sample from the one picture, on this PC, with no paid service.

  PYTHONPATH=<folder with python-docx openpyxl python-pptx reportlab pymupdf> \
  python src/features/samples/make/make.py <source picture> <ffmpeg.exe>

Writes public/samples/* and src/features/samples/data/made.json (what the page reads: colours, shares, block counts).
"""
import io, json, math, os, random, struct, subprocess, sys, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parents[1]
OUT = HERE.parents[2] / "public" / "samples"
OUT.mkdir(parents=True, exist_ok=True)
SRC, FFMPEG = sys.argv[1], sys.argv[2]
DOC = json.loads((HERE / "data" / "doc.json").read_text("utf-8"))
rng = np.random.default_rng(7); random.seed(7)
made = {}

# ---------- the picture ----------
full = Image.open(SRC).convert("RGB")
w, h = full.size
pic = full.crop((int(w * .185) + 6, int(h * .46) + 8, w - int(w * .01) - 14, h - 2))
pic = pic.resize((1100, round(1100 * pic.height / pic.width)), Image.LANCZOS)
W, H = pic.size
pic.save(OUT / "picture.webp", quality=88)
A = np.asarray(pic).astype(float) / 255
R, G, B = A[..., 0], A[..., 1], A[..., 2]
mx, mn = A.max(2), A.min(2)
sat = (mx - mn) / np.maximum(mx, 1e-6)
yy, xx = np.mgrid[0:H, 0:W]
made["size"] = [W, H]

# ---------- what each pixel is ----------
sky = (B > .8) & (B > R + .12)
leaf = (G > R * 1.12) & (G > B * 1.25) & ~sky
sand = (R > .5) & (R > B * 1.22) & (G > B * 1.1) & ~leaf & ~sky
dirt = (R > B * 1.45) & (R <= .5) & ~leaf & ~sky
water = (B > R * 1.25) & ~sky & ~leaf
stone = ~(sky | leaf | sand | dirt | water)
made["shares"] = [{"name": n, "share": round(float(m.mean()) * 100, 1), "colour": "#%02x%02x%02x" % tuple(int(c * 255) for c in A[m].mean(0))}
                  for n, m in [("Stone", stone), ("Sky", sky), ("Sand", sand), ("Leaves and grass", leaf), ("Dirt and wood", dirt), ("Water", water)]]
pal = pic.resize((220, 104)).quantize(40, method=Image.MEDIANCUT, kmeans=4)
p = pal.getpalette(); kept = []
for _, i in sorted(pal.getcolors(), reverse=True):  # the commonest colours that differ by eye
    c = p[i * 3:i * 3 + 3]
    if len(kept) < 8 and all(math.dist(c, k) > 38 for k in kept): kept.append(c)
made["palette"] = ["#%02x%02x%02x" % tuple(c) for c in kept]

# ---------- pictures changed from it ----------
LAMP = (.494 * W, .625 * H)
def glow(x, y, r): return np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / (2 * r * r)))[..., None]
def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))
stars = np.zeros((H, W))
for _ in range(170):
    x, y = rng.integers(0, W), rng.integers(0, int(H * .42))
    if sky[y, x]: stars[y:y + 2, x:x + 2] = rng.uniform(.4, 1)
def night(lamp=1.0):
    a = A * np.array([.20, .26, .44])
    a[sky] = (np.array([.02, .035, .10]) + (yy / H)[..., None] * np.array([.10, .10, .22]))[sky]
    a += stars[..., None] * np.array([.9, .95, 1])
    a += A * glow(*LAMP, 88) * np.array([1.5, .92, .42]) * lamp
    for fx, fy in [(.470, .437), (.638, .425), (.796, .430)]:
        a += A * glow(fx * W, fy * H, 20) * np.array([1.25, .8, .3]) * lamp
    return a
def sunset():
    a = A * np.array([1.12, .80, .74])
    t = np.clip(yy / (H * .45), 0, 1)[..., None]
    a[sky] = ((1 - t) * np.array([.30, .20, .48]) + t * np.array([1.0, .56, .30]))[sky]
    return a
def winter():
    g = A.mean(2, keepdims=True); a = A * .55 + g * .45
    a[leaf] = (np.clip(g * 1.5 + .38, 0, 1) * np.array([.93, .97, 1]))[leaf]
    a[sky] = np.array([.80, .86, .92])
    return a
def sandstorm():
    d = np.clip(1.05 - yy / H, 0, 1)[..., None] * .72
    return A * (1 - d) + np.array([.86, .66, .38]) * d
looks = {"night": night(), "sunset": sunset(), "winter": winter(), "storm": sandstorm()}
for n, a in looks.items(): img(a).save(OUT / f"{n}.webp", quality=84)

def font(name, size): return ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)
# poster
po = Image.new("RGB", (900, 1260), "#0b0f1e")
hero = img(looks["night"]).crop((int(W * .24), 0, int(W * .86), H)); hero = hero.resize((900, round(900 * hero.height / hero.width)), Image.LANCZOS)
po.paste(hero, (0, 330)); d = ImageDraw.Draw(po)
big = font("impact.ttf", 190)
d.text((46, 34), "BELOW", font=big, fill="#ffd58a"); d.text((46, 1022), "THE WELL", font=big, fill="#ffd58a")
d.text((52, 262), "Three towers. One thin roof.", font=font("georgiab.ttf", 38), fill="#f4ead6")
po.save(OUT / "poster.webp", quality=88)

# textures, 16 x 16, drawn in the picture's own colours
def tone(m): return A[m].mean(0)
def tex(name, base, spread, marks=None):
    t = np.clip(base + rng.normal(0, spread, (16, 16, 1)) + rng.normal(0, spread / 3, (16, 16, 3)), 0, 1)
    if marks: marks(t)
    img(t).save(OUT / f"tex-{name}.png")
def bricks(t):
    for r in (0, 5, 10, 15): t[r] *= .80
    for r, c in ((1, 4), (1, 12), (6, 8), (6, 0), (11, 4), (11, 12)): t[r:r + 4, c] *= .82
def rock(t):
    for _ in range(7):
        r, c = rng.integers(0, 14, 2); t[r, c:c + 3] *= .78
def blades(t):
    for c in range(16): t[rng.integers(0, 12):, c][:3] *= 1.18
def bark(t):
    for c in (1, 4, 5, 9, 13): t[:, c] *= .72
tex("sandstone", tone(sand), .025, bricks); tex("stone", tone(stone), .035, rock); tex("grass", tone(leaf), .05, blades); tex("acacia", np.array([.36, .30, .27]), .03, bark)

# ---------- moving pictures ----------
def spider_on(im, t, s=1.0):
    """a small blocky spider walking the dashed line, from the cave up to the middle tower"""
    x = (.494 + (.585 - .494) * t) * im.width; y = (.69 - (.69 - .47) * t) * im.height; u = 3.2 * s * im.width / 560
    dr = ImageDraw.Draw(im); step = math.sin(t * 60) * u
    for k in (-1, 1):
        for i in range(4):
            lx = x + k * (2 + i * 1.1) * u
            dr.line([(x + k * u, y), (lx, y - 2.4 * u), (lx + k * u, y + 2 * u + (step if i % 2 else -step) * .5)], fill="#120d0d", width=max(1, round(u * .6)))
    dr.rectangle([x - 1.8 * u, y - 1.4 * u, x + 1.8 * u, y + 1.1 * u], fill="#2a1616")
    dr.rectangle([x + .5 * u, y - .6 * u, x + 1.2 * u, y + .1 * u], fill="#ff4b3a")
    return im
frames = []
for i in range(28):
    f = img(night(.85 + .15 * math.sin(i * 1.9) + .06 * math.sin(i * 4.1))).resize((460, round(460 * H / W)), Image.LANCZOS)
    frames.append(spider_on(f, i / 27))
master = frames[0].quantize(200, kmeans=3)
frames = [f.quantize(palette=master, dither=3) for f in frames]
frames[0].save(OUT / "crawl.gif", save_all=True, append_images=frames[1:], duration=90, loop=0, optimize=True)

VW, VH, FPS, N = 640, 360, 24, 24 * 6
day, dark = pic, img(looks["night"])
v = subprocess.Popen([FFMPEG, "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "pipe:0", "-c:v", "libvpx", "-b:v", "1400k", "-r", str(FPS), str(OUT / "descent.webm")], stdin=subprocess.PIPE)
for i in range(N):
    e = i / (N - 1); s = e * e * (3 - 2 * e)
    cw = W * (.90 - .56 * s); ch = cw * VH / VW
    cx = W * (.52 - .04 * s); cy = H * (.45 + .17 * s)
    x0 = min(max(cx - cw / 2, 0), W - cw); y0 = min(max(cy - ch / 2, 0), H - ch)
    f = Image.blend(day, dark, min(1, max(0, (e - .15) / .5)))
    f = f.transform((VW, VH), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch), Image.BICUBIC)
    b = io.BytesIO(); f.save(b, "JPEG", quality=94); v.stdin.write(b.getvalue())
v.stdin.close(); v.wait()
assert v.returncode == 0, "video"

# ---------- sound ----------
SR = 22050; T = np.arange(SR * 7) / SR
wind = np.convolve(rng.normal(0, 1, T.size), np.ones(60) / 60, "same") * (.55 + .45 * np.sin(T * 1.1) * np.sin(T * .37))
cave = wind * .9
def drip(at, hz):
    i = int(at * SR); t = np.arange(int(.35 * SR)) / SR
    s = np.sin(2 * np.pi * (hz + 500 * np.exp(-t * 60)) * t) * np.exp(-t * 18) * .4
    for k, g in ((0, 1), (.17, .4), (.34, .18)):
        j = i + int(k * SR); e = min(T.size, j + s.size); cave[j:e] += s[:e - j] * g
for at, hz in ((.6, 1250), (2.1, 980), (3.3, 1420), (5.6, 1100)): drip(at, hz)
for at in np.concatenate([np.arange(3.9, 4.7, .075), np.arange(4.95, 5.4, .06)]):
    i = int(at * SR); t = np.arange(int(.02 * SR)) / SR
    cave[i:i + t.size] += rng.normal(0, 1, t.size) * np.exp(-t * 260) * .5
fade = np.minimum(1, np.minimum(T, T[-1] - T) / .35); cave = cave * fade; cave /= np.abs(cave).max() * 1.1
with wave.open(str(OUT / "cave.wav"), "wb") as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((cave * 32767).astype("<i2").tobytes())

# ---------- the place as blocks, then a .glb with one part per thing ----------
X, Y, Z = 36, 8, 14
parts = {k: {} for k in ("ground", "towers", "trees", "light", "spider")}
for x in range(X):
    for z in range(Z):
        left = x < 8 + (z > 8) * 6
        for y in range(Y):
            if 6 <= x <= 17 and 3 <= y <= 5 - (x < 9) and z <= 5: continue
            if x >= 32 and z >= 4 and y == Y - 1:
                parts["ground"][x, y, z] = "water"; continue
            kind = "stone" if y < 6 else ("dirt" if left else "sand")
            if y == Y - 1 and (left or z > 9): kind = "grass"
            parts["ground"][x, y, z] = kind
def tower(x0, z0, tall):
    for x in range(5):
        for z in range(5):
            for y in range(tall + 1):
                wall = x in (0, 4) or z in (0, 4)
                if not wall: continue
                if y == tall and (x + z) % 2: continue
                if z == 0 and x == 2 and y in (0, 1): continue
                if z == 0 and x == 2 and y == 3: continue
                parts["towers"][x0 + x, Y + y, z0 + z] = "sandstone"
tower(12, 4, 6); tower(19, 6, 5); tower(26, 4, 6)
def tree(x, z, tall):
    for y in range(tall): parts["trees"][x + (1 if y > tall - 3 else 0), Y + y, z] = "log"
    for dx in range(-2, 4):
        for dz in range(-2, 3):
            if abs(dx - .5) + abs(dz) < 4.2: parts["trees"][x + dx, Y + tall, z + dz] = "leaves"
for t in ((2, 4, 5), (6, 10, 4), (9, 7, 4), (18, 12, 4), (24, 12, 6), (32, 12, 4)): tree(*t)
parts["light"][16, 5, 1] = "lamp"
COL = {"stone": (.42, .42, .42), "dirt": (.42, .27, .17), "sand": (.84, .77, .56), "sandstone": (.80, .71, .47), "grass": (.36, .58, .22), "water": (.20, .42, .72), "log": (.30, .25, .23), "leaves": (.25, .45, .13), "lamp": (1, .80, .42), "spider": (.14, .08, .08), "eye": (1, .2, .15)}
count = {}
for pt in parts.values():
    for k in pt.values(): count[k] = count.get(k, 0) + 1
made["blocks"] = [{"name": k, "count": c} for k, c in sorted(count.items(), key=lambda q: -q[1])]
FACES = [((1, 0, 0), [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]), ((-1, 0, 0), [(0, 0, 1), (0, 1, 1), (0, 1, 0), (0, 0, 0)]), ((0, 1, 0), [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)]),
         ((0, -1, 0), [(0, 0, 1), (0, 0, 0), (1, 0, 0), (1, 0, 1)]), ((0, 0, 1), [(1, 0, 1), (1, 1, 1), (0, 1, 1), (0, 0, 1)]), ((0, 0, -1), [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)])]
solid = {c for p in parts.values() for c in p}
def lin(c): return tuple(v ** 2.2 for v in c)
def mesh_boxes(boxes, cull):
    P, N_, C, I = [], [], [], []
    for (x, y, z), (sx, sy, sz), kind in boxes:
        n = .92 + random.random() * .12
        for nrm, q in FACES:
            if cull and (x + nrm[0], y + nrm[1], z + nrm[2]) in solid: continue
            b = len(P)
            for a in q:
                # z is turned round so the cut faces the viewer (+z)
                P.append((x + a[0] * sx - X / 2, y + a[1] * sy, Z / 2 - (z + a[2] * sz))); N_.append((nrm[0], nrm[1], -nrm[2])); C.append(tuple(min(1, v * n) for v in lin(COL[kind])))
            I += [b, b + 2, b + 1, b, b + 3, b + 2]
    return P, N_, C, I
meshes = {k: mesh_boxes([(c, (1, 1, 1), kind) for c, kind in p.items()], True) for k, p in parts.items() if k != "spider"}
sp = [((13.1, 3.5, 1.2), (1.5, .9, 1.1), "spider"), ((14.5, 3.6, 1.35), (.8, .7, .8), "spider"), ((15.28, 3.9, 1.45), (.06, .18, .18), "eye"), ((15.28, 3.9, 1.85), (.06, .18, .18), "eye")]
for i in range(4):
    for s in (-1, 1):
        x = 13.5 + i * .42; z = 1.2 if s < 0 else 2.3
        sp += [((x, 3.9, z + (s * .9 if s < 0 else 0)), (.16, .16, .9), "spider"), ((x, 3.0, z + s * .9), (.16, 1.05, .16), "spider")]
meshes["spider"] = mesh_boxes(sp, False)
buf, views, acc, gm, nodes = b"", [], [], [], []
def put(data, target, **a):
    global buf
    buf += b"\0" * (-len(buf) % 4); views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(data), "target": target}); buf += data
    acc.append({"bufferView": len(views) - 1, **a}); return len(acc) - 1
tris = 0
for name, (P, N_, C, I) in meshes.items():
    Pn = np.array(P, "<f4"); tris += len(I) // 3
    a = {"POSITION": put(Pn.tobytes(), 34962, componentType=5126, count=len(P), type="VEC3", min=Pn.min(0).tolist(), max=Pn.max(0).tolist()),
         "NORMAL": put(np.array(N_, "<f4").tobytes(), 34962, componentType=5126, count=len(P), type="VEC3"),
         "COLOR_0": put(np.array(C, "<f4").tobytes(), 34962, componentType=5126, count=len(P), type="VEC3")}
    gm.append({"name": name, "primitives": [{"attributes": a, "indices": put(np.array(I, "<u4").tobytes(), 34963, componentType=5125, count=len(I), type="SCALAR"), "material": 1 if name == "light" else 0}]})
    nodes.append({"name": name, "mesh": len(gm) - 1})
g = {"asset": {"version": "2.0", "generator": "Polio sampler"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": gm,
     "materials": [{"name": "blocks", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 1}}, {"name": "lamp", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 1}, "emissiveFactor": [1, .7, .3]}],
     "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}
js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); buf += b"\0" * (-len(buf) % 4)
(OUT / "village.glb").write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(buf), b"BIN\0") + buf)
made["model"] = {"parts": list(meshes), "triangles": tris}

# ---------- Minecraft commands for the three towers ----------
cmds = ["# Three towers from the picture. Stand where the first corner goes, then run this as a function."]
for x0, z0, tall in ((0, 0, 6), (7, 2, 5), (14, 0, 6)):
    cmds += [f"fill ~{x0} ~ ~{z0} ~{x0 + 4} ~{tall - 1} ~{z0 + 4} minecraft:sandstone hollow",
             *[f"setblock ~{x0 + x} ~{tall} ~{z0 + z} minecraft:sandstone" for x in range(5) for z in range(5) if (x in (0, 4) or z in (0, 4)) and (x + z) % 2 == 0],
             f"fill ~{x0 + 2} ~1 ~{z0} ~{x0 + 2} ~2 ~{z0} minecraft:air", f"setblock ~{x0 + 2} ~3 ~{z0 + 1} minecraft:lantern"]
(OUT / "towers.mcfunction").write_text("\n".join(cmds) + "\n", "utf-8", newline="\n")
made["commands"] = cmds

# ---------- documents ----------
png = io.BytesIO(); pic.save(png, "PNG"); ngt = io.BytesIO(); img(looks["night"]).save(ngt, "PNG")
from docx import Document
from docx.shared import Inches
dx = Document(); dx.add_heading(DOC["title"], 0); dx.add_paragraph(DOC["line"]); png.seek(0); dx.add_picture(png, width=Inches(6))
for s in DOC["sections"]: dx.add_heading(s["head"], 1); dx.add_paragraph(s["body"])
dx.save(OUT / "field-guide.docx")

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
wb = Workbook(); ws = wb.active; ws.title = "Blocks"
ws.append(["Block", "How many", "Stacks of 64", "Share"])
for b in made["blocks"]:
    r = ws.max_row + 1; ws.append([b["name"], b["count"], f"=ROUNDUP(B{r}/64,0)", f"=B{r}/SUM(B$2:B${len(made['blocks']) + 1})"]); ws[f"D{r}"].number_format = "0.0%"
r = ws.max_row + 1; ws.append(["Total", f"=SUM(B2:B{r - 1})", f"=SUM(C2:C{r - 1})", f"=SUM(D2:D{r - 1})"]); ws[f"D{r}"].number_format = "0.0%"
for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F3A5F")
for c in ws[r]: c.font = Font(bold=True)
for c, wd in zip("ABCD", (18, 12, 14, 10)): ws.column_dimensions[c].width = wd
ws.freeze_panes = "A2"; wb.save(OUT / "blocks.xlsx")
(OUT / "blocks.csv").write_text("block,count\n" + "".join(f"{b['name']},{b['count']}\n" for b in made["blocks"]), "utf-8", newline="\n")

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches as In, Pt
pr = Presentation(); pr.slide_width, pr.slide_height = In(13.333), In(7.5)
for i, s in enumerate(DOC["slides"]):
    sl = pr.slides.add_slide(pr.slide_layouts[6]); src = ngt if i in (0, 2) else png; src.seek(0)
    sl.background.fill.solid(); sl.background.fill.fore_color.rgb = RGBColor(0x0B, 0x0F, 0x1E)
    if i == 0: sl.shapes.add_picture(src, 0, 0, width=In(13.333))
    else: sl.shapes.add_picture(src, In(6.3), In(1.95), width=In(6.5))
    tf = sl.shapes.add_textbox(In(.6), In(6.35 if i == 0 else .7), In(12 if i == 0 else 12), In(1)).text_frame; tf.text = s["head"]
    q = tf.paragraphs[0].runs[0].font; q.size, q.bold, q.color.rgb = Pt(44), True, RGBColor(0xFF, 0xD5, 0x8A)
    if i:
        tf = sl.shapes.add_textbox(In(.6), In(2.1), In(5.4), In(4)).text_frame; tf.word_wrap = True
        for k, t in enumerate(s["points"]):
            q = tf.paragraphs[0] if k == 0 else tf.add_paragraph(); q.text = t; q.space_after = Pt(14); q.runs[0].font.size = Pt(28); q.runs[0].font.color.rgb = RGBColor(0xF4, 0xF0, 0xE6)
pr.save(OUT / "deck.pptx")

from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
c = canvas.Canvas(str(OUT / "build-plan.pdf"), pagesize=A4); pw, ph = A4
c.setTitle("Build plan: " + DOC["title"]); c.setFont("Helvetica-Bold", 25); c.drawString(50, ph - 70, "Build plan"); c.setFont("Helvetica", 13); c.drawString(50, ph - 92, DOC["title"])
png.seek(0); ih = (pw - 100) * H / W; c.drawImage(ImageReader(png), 50, ph - 112 - ih, pw - 100, ih); y = ph - 152 - ih
for i, t in enumerate(DOC["plan"], 1):
    c.setFillColorRGB(.12, .23, .37); c.circle(62, y + 4, 11, fill=1, stroke=0); c.setFillColorRGB(1, 1, 1); c.setFont("Helvetica-Bold", 12); c.drawCentredString(62, y, str(i))
    c.setFillColorRGB(0, 0, 0); c.setFont("Helvetica", 13); c.drawString(84, y, t); y -= 31
y -= 8; c.setFont("Helvetica-Bold", 13); c.drawString(50, y, "Blocks to bring"); y -= 21; c.setFont("Helvetica", 11)
for i, b in enumerate([b for b in made["blocks"] if b["name"] != "water"]): c.drawString(50 + (i % 3) * 165, y - (i // 3) * 18, f"{b['count']:,}  {b['name']}")
c.save()
import pymupdf as fitz
fitz.open(OUT / "build-plan.pdf")[0].get_pixmap(dpi=95).pil_save(OUT / "build-plan.webp", quality=86)
(OUT / "notes.md").write_text(f"# {DOC['title']}\n\n{DOC['line']}\n\n![The picture](picture.webp)\n\n" + "\n".join(f"## {s['head']}\n\n{s['body']}\n" for s in DOC["sections"]) + "\n## Build order\n\n" + "".join(f"{i}. {t}\n" for i, t in enumerate(DOC["plan"], 1)), "utf-8", newline="\n")

(HERE / "data" / "made.json").write_text(json.dumps(made, indent=1), "utf-8", newline="\n")
for f in sorted(OUT.iterdir()): print(f"{f.stat().st_size // 1024:5d} KB  {f.name}")
print(made["shares"], made["palette"], made["blocks"], made["model"], sep="\n")
