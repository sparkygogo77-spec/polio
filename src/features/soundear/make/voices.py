"""
SOUNDEAR: every creature's sounds, as layers. Each function below is one sound; `hit` is the second inside it where the
jaw shuts, the foot lands or the voice opens, so the sandbox can put that moment on the clip's own moment.

Eight have voices written for them alone (T-rex, kraken, megalodon, Godzilla, wasp, theropod, Bigfoot, Cthulhu). The
rest share one way of building a voice, each with its own throat, pitch, roughness and extra parts (`KIN`).
"""
import numpy as np
from dsp import (Mix, band, breath, bubbles, burst, clicks, cords, crunch, curve, debris, grains, ground, lay, lower, ring, roar,
                 sea, secs, shaped, throat, thump, unit, wander, wet, whoosh, wings)

ALL = []


def sound(thing, moment, dur, hit=0.0, want=-16.0):
    def wrap(fn):
        def build():
            m = Mix(f"{thing}/{moment}", dur, hit)
            fn(m, m.r)
            return m
        ALL.append((thing, moment, want, build))
        return fn
    return wrap


def jaws(m, r, at, big=1.0, gain=1.0):
    """Teeth meeting: the snap, the bone behind it, the skull's own thud."""
    m.add("teeth snapping shut", ring(r, 0.12, (820 / big, 1480 / big, 2700 / big), 0.016), at, 0.9 * gain)
    m.add(None, burst(r, 0.05, 900, 8000, 0.004), at, 0.8 * gain)
    m.add("the skull's thud behind them", thump(0.4, 170 / big ** 0.5, 48, 0.07), at, 0.9 * gain)


# ------------------------------------------------------------------------------------------------------------------ T-rex
@sound("trex", "idle", 3.6, want=-20)
def _(m, r):
    m.add("a closed-mouth boom, too low to place", roar(r, 2.6, [(0, 34), (0.4, 41), (1, 29)], 5.5, [(0, 0.1), (1, 0.15)], 0.35, 0.3, 0.12, [(0, 0), (0.3, 1), (0.7, 0.8), (1, 0)], 0.6), 0.2, 1)
    m.add("the throat rattling under it", clicks(r, 2.2, [(0, 15), (0.5, 21), (1, 11)], (190, 330, 610), 0.02, 0.15, [(0, 0), (0.4, 1), (1, 0)]), 0.35, 0.4)
    m.add("breath let out through the nose", breath(r, 1.3, [(0, 0), (0.25, 1), (1, 0)], 250, 2600), 2.2, 0.32)
    m.place(1.1, 0.12)


@sound("trex", "roar", 3.0, hit=0.1, want=-14)
def _(m, r):
    main = roar(r, 2.7, [(0, 62), (0.12, 128), (0.4, 112), (0.8, 74), (1, 44)], 2.6, rough=0.85, sub=0.6, air=0.5)
    m.add("the roar itself, torn at the edges", main, 0.05, 1)
    m.add("the same throat an octave down, for size", lower(roar(r, 1.5, [(0, 90), (0.2, 130), (1, 70)], 2.4, rough=0.6, sub=0.7), 1.9), 0.02, 0.75)
    m.add("a scream on top that breaks", roar(r, 1.7, [(0, 260), (0.2, 520), (0.6, 430), (1, 210)], 1.3, rough=0.95, sub=0.3, air=0.6, loud=[(0, 0), (0.12, 1), (0.5, 0.5), (1, 0)], jitter=0.06), 0.12, 0.34)
    m.add("the last breath rattling out", clicks(r, 0.9, [(0, 26), (1, 9)], (240, 420, 800), 0.014, loud=[(0, 1), (1, 0)]), 2.1, 0.22)
    m.drive(1.6).place(1.7, 0.2, 1.2)


@sound("trex", "attack", 1.7, hit=0.55)
def _(m, r):
    m.add("a growl that rises into the lunge", roar(r, 0.75, [(0, 48), (0.7, 96), (1, 70)], 3.2, [(0, 0.2), (0.8, 1), (1, 0.3)], 0.8, 0.6, 0.4, [(0, 0), (0.75, 1), (1, 0)]), 0, 0.75)
    jaws(m, r, 0.55, 1.7, 1.15)
    m.add("bone going", crunch(r, 0.38, 46, 1.5), 0.56, 0.7)
    m.add("flesh tearing wet", wet(r, 0.7), 0.62, 0.6)
    m.add("a huff through the nose after", breath(r, 0.5, [(0, 0), (0.2, 1), (1, 0)], 180, 2200), 1.1, 0.25)
    m.drive(1.5).place(0.7, 0.1)


@sound("trex", "hurt", 1.1, hit=0.02)
def _(m, r):
    m.add("a bark of pain, cracking upward", roar(r, 0.85, [(0, 120), (0.15, 240), (0.5, 170), (1, 82)], 2.2, rough=0.8, sub=0.4, air=0.5, loud=[(0, 0), (0.05, 1), (0.5, 0.7), (1, 0)], jitter=0.05), 0.02, 1)
    m.add("the chest under it", lower(roar(r, 0.5, [(0, 100), (1, 60)], 2.6, rough=0.5, loud=[(0, 0), (0.08, 1), (1, 0)]), 1.7), 0.0, 0.6)
    m.add("the blow landing on hide", burst(r, 0.14, 90, 1600, 0.03), 0, 0.4)
    m.drive(1.4).place(0.8, 0.1)


@sound("trex", "death", 5.0, hit=3.2)
def _(m, r):
    m.add("a long groan running out of air", roar(r, 3.3, [(0, 118), (0.15, 132), (0.5, 78), (1, 33)], 3.0, [(0, 0.7), (0.2, 1), (1, 0.15)], 0.75, 0.7, 0.45, [(0, 0), (0.06, 1), (0.45, 0.7), (1, 0)]), 0, 0.95)
    m.add("a whimper in the nose", roar(r, 1.3, [(0, 320), (0.4, 270), (1, 180)], 1.4, rough=0.3, sub=0.2, air=0.7, loud=[(0, 0), (0.3, 1), (1, 0)]), 1.2, 0.16)
    m.add("the body meeting the ground", ground(r, 14, 1.3), 3.2, 1.0)
    m.add("dust and stones settling", debris(r, 1.2, 60), 3.4, 0.16)
    m.add("the last breath", breath(r, 0.9, [(0, 0), (0.2, 1), (1, 0)], 150, 1500), 4.0, 0.2)
    m.drive(1.3).place(1.2, 0.14, 0.8)


@sound("trex", "step", 0.9, hit=0.01, want=-21)
def _(m, r):
    m.add("the weight going into the earth", ground(r, 11, 0.85), 0.01, 1)
    m.add("claws dragging as it lifts", burst(r, 0.25, 900, 5200, 0.07, 0.05), 0.3, 0.07)
    m.place(0.6, 0.08, 0.3)


@sound("trex", "eat", 1.9, hit=0.2, want=-19)
def _(m, r):
    m.add("teeth working through bone", crunch(r, 0.9, 60, 1.4), 0.15, 0.8)
    m.add("meat pulled loose", wet(r, 1.0, 34), 0.3, 0.8)
    m.add("a swallow going down", roar(r, 0.4, [(0, 90), (1, 45)], 3.5, [(0, 0.3), (1, 0.05)], 0.2, 0.2, 0.3), 1.35, 0.5)
    m.place(0.5, 0.06, 0.2)


# ----------------------------------------------------------------------------------------------------------------- kraken
def under(x, top=1500):
    return band(x, 20, top, 0.9)


@sound("kraken", "idle", 4.2, want=-20)
def _(m, r):
    m.add("a moan from a body full of water", under(roar(r, 3.4, [(0, 46), (0.35, 63), (0.7, 52), (1, 38)], 4.5, [(0, 0.2), (0.4, 0.7), (1, 0.1)], 0.25, 0.4, 0.2, [(0, 0), (0.35, 1), (1, 0)], 0.5), 900), 0.3, 1)
    m.add("the skin creaking like a ship's rope", grains(r, 3.0, 30, lambda q: roar(q, 0.16, [(0, q.uniform(140, 260)), (1, q.uniform(90, 150))], 2.2, rough=0.2, air=0.1, loud=[(0, 0), (0.3, 1), (1, 0)])), 0.6, 0.28)
    m.add("the sea moving round it", sea(r, 4.0, 40, 520, [(0, 0), (0.4, 1), (1, 0)]), 0, 0.4)
    m.add("air slipping out", bubbles(r, 2.4, 26, 180, 800), 1.2, 0.3)
    m.place(2.0, 0.3, 1.0)


@sound("kraken", "roar", 3.4, hit=0.2, want=-14)
def _(m, r):
    m.add("a bellow pushed through water", under(roar(r, 2.8, [(0, 58), (0.25, 104), (0.6, 88), (1, 41)], 3.6, rough=0.7, sub=0.8, air=0.3), 2200), 0.15, 1)
    m.add("a second voice bending against it", under(roar(r, 2.4, [(0, 83), (0.4, 152), (1, 60)], 2.8, rough=0.4, sub=0.5, air=0.2, jitter=0.04), 2600), 0.4, 0.5)
    m.add("the beak clacking", clicks(r, 1.0, [(0, 9), (1, 14)], (520, 940, 1700), 0.02), 1.2, 0.35)
    m.add("a rush of bubbles", bubbles(r, 2.6, 90, 160, 1200), 0.3, 0.45)
    m.drive(1.4).place(2.4, 0.3, 1.4)


@sound("kraken", "attack", 2.3, hit=0.6)
def _(m, r):
    m.add("arms sweeping the water aside", whoosh(r, 0.8, 90, 620, 0.75, 0.7), 0, 0.7)
    m.add("the slam", ground(r, 20, 1.2), 0.6, 1.0)
    m.add("the water thrown up", sea(r, 1.3, 90, 2600, [(0, 0), (0.06, 1), (0.3, 0.5), (1, 0)]), 0.6, 0.55)
    m.add("suckers gripping, one after another", grains(r, 0.8, 26, lambda q: burst(q, 0.05, 260, 1500, 0.012, 0.008) * np.sin(secs(0.05) * 2 * np.pi * q.uniform(180, 420))), 0.75, 0.5)
    m.add("the beak biting down", ring(r, 0.2, (430, 820, 1500), 0.03), 1.35, 0.8)
    m.add(None, crunch(r, 0.3, 24, 1.6), 1.36, 0.6)
    m.drive(1.5).place(1.2, 0.18)


@sound("kraken", "hurt", 1.6, hit=0.05)
def _(m, r):
    m.add("a shriek that squeezes shut", under(roar(r, 1.1, [(0, 150), (0.12, 330), (0.5, 210), (1, 96)], 2.0, rough=0.7, sub=0.6, air=0.4, loud=[(0, 0), (0.06, 1), (0.5, 0.6), (1, 0)], jitter=0.06), 3000), 0.03, 1)
    m.add("its whole skin slapping tight", wet(r, 0.5, 30), 0.05, 0.55)
    m.add("ink and bubbles bursting out", bubbles(r, 1.1, 60, 200, 1500, ((0, 1), (1, 0.1))), 0.12, 0.5)
    m.add("the body under it", thump(0.5, 110, 40, 0.12), 0, 0.6)
    m.drive(1.4).place(1.4, 0.2, 0.7)


@sound("kraken", "death", 6.0, hit=0.6)
def _(m, r):
    m.add("a moan that sinks and goes out", under(roar(r, 4.6, [(0, 128), (0.12, 150), (0.4, 84), (1, 27)], 3.6, [(0, 0.8), (0.3, 0.8), (1, 0.05)], 0.5, 0.8, 0.3, [(0, 0), (0.05, 1), (0.5, 0.6), (1, 0)]), 2000), 0, 1)
    m.add("arms dropping on the seabed one by one", grains(r, 2.2, 8, lambda q: ground(q, 6, 0.6), ((0, 1), (1, 1))), 2.4, 0.5)
    m.add("the last air leaving", bubbles(r, 3.4, 110, 140, 1000), 1.6, 0.42)
    m.add("the deep closing over it", sea(r, 4.4, 35, 300, [(0, 0), (0.6, 1), (1, 0)]), 1.2, 0.45)
    m.place(2.6, 0.28, 1.2)


@sound("kraken", "jet", 1.5, hit=0.12, want=-20)
def _(m, r):
    m.add("water forced out in one push", sea(r, 1.2, 80, 1300, [(0, 0), (0.1, 1), (0.4, 0.4), (1, 0)]), 0.05, 1)
    m.add("the mantle clapping shut", thump(0.4, 95, 38, 0.1), 0.1, 0.7)
    m.add("bubbles left behind", bubbles(r, 1.1, 46, 220, 1300), 0.2, 0.4)
    m.place(1.2, 0.15)


# -------------------------------------------------------------------------------------------------------------- megalodon
# A shark has no voice: everything here is water, muscle, teeth and what the bite does.
@sound("megalodon", "idle", 4.0, want=-21)
def _(m, r):
    m.add("a wall of water pushed ahead of it", sea(r, 3.8, 28, 210, [(0, 0), (0.45, 1), (1, 0)]), 0, 1)
    m.add("the tail's slow stroke", whoosh(r, 1.8, 50, 260, 0.5, 0.8), 0.4, 0.6)
    m.add(None, whoosh(r, 1.8, 45, 230, 0.5, 0.8), 2.0, 0.55)
    m.add("a pressure you feel more than hear", band(cords(r, 3.4, [(0, 31), (0.5, 37), (1, 29)], 0.2, 0.2, loud=[(0, 0), (0.5, 1), (1, 0)], edge=0.3), 20, 260), 0.3, 0.6)
    m.add("water running through its gills", band(breath(r, 2.2, [(0, 0), (0.5, 1), (1, 0)], 500, 1900) * (0.6 + 0.4 * wander(r, len(secs(2.2)), 14)), 300, 2200), 0.9, 0.12)
    m.place(2.2, 0.2, 0.8)


@sound("megalodon", "attack", 2.2, hit=0.6)
def _(m, r):
    m.add("the rush closing in", whoosh(r, 0.85, 60, 900, 0.8, 0.8), 0, 0.75)
    jaws(m, r, 0.6, 2.2, 1.2)
    m.add("rows of teeth going through", crunch(r, 0.55, 80, 1.7), 0.61, 0.8)
    m.add("the bite dragged sideways, sawing", band(wet(r, 0.9, 40) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * secs(0.9))), 100, 4000), 0.75, 0.7)
    m.add("a cloud of bubbles", bubbles(r, 1.2, 80, 180, 1400, ((0, 1), (1, 0.1))), 0.65, 0.45)
    m.add("the water slamming into the gap", sea(r, 1.1, 40, 700, [(0, 0), (0.05, 1), (1, 0)]), 0.6, 0.6)
    m.drive(1.5).place(1.2, 0.16)


@sound("megalodon", "hurt", 1.3, hit=0.04)
def _(m, r):
    m.add("the blow, deep in the muscle", thump(0.6, 130, 36, 0.13), 0.02, 1)
    m.add("thick hide split", wet(r, 0.5, 18), 0.03, 0.7)
    m.add("the whole body snapping round", whoosh(r, 0.8, 70, 800, 0.35, 0.9), 0.08, 0.8)
    m.add("a grunt of water out of the gills", band(roar(r, 0.5, [(0, 70), (1, 38)], 4, rough=0.6, air=1.2, loud=[(0, 0), (0.1, 1), (1, 0)]), 40, 1100), 0.05, 0.6)
    m.add("bubbles", bubbles(r, 0.9, 44, 220, 1500, ((0, 1), (1, 0.1))), 0.1, 0.35)
    m.drive(1.5).place(1.1, 0.14)


@sound("megalodon", "death", 5.6, hit=0.1)
def _(m, r):
    m.add("one last thrash", whoosh(r, 0.9, 70, 900, 0.4, 0.9), 0, 0.9)
    m.add(None, whoosh(r, 1.1, 60, 600, 0.4, 0.9), 0.8, 0.6)
    m.add("a groan of cartilage", under(roar(r, 2.6, [(0, 54), (0.4, 44), (1, 24)], 5, [(0, 0.3), (1, 0)], 0.5, 0.6, 0.2, [(0, 0), (0.2, 1), (1, 0)], 0.7), 700), 1.0, 0.8)
    m.add("the air going out of it", bubbles(r, 3.0, 120, 130, 900), 1.2, 0.45)
    m.add("the sinking", sea(r, 4.2, 25, 180, [(0, 0), (0.4, 1), (1, 0)]), 1.2, 0.7)
    m.add("it lands on the seabed", ground(r, 18, 1.0), 4.4, 0.7)
    m.place(2.4, 0.25, 1.0)


@sound("megalodon", "burst", 1.6, hit=0.35, want=-18)
def _(m, r):
    m.add("the tail cracking the water", whoosh(r, 1.0, 80, 1300, 0.35, 0.9), 0, 1)
    m.add("the shove behind it", thump(0.6, 80, 30, 0.16), 0.33, 0.8)
    m.add("foam", sea(r, 1.1, 300, 3200, [(0, 0), (0.1, 1), (1, 0)]), 0.35, 0.3)
    m.place(1.1, 0.14)


# --------------------------------------------------------------------------------------------------------------- Godzilla
@sound("godzilla", "idle", 4.4, want=-19)
def _(m, r):
    m.add("a breath like a furnace drawing", breath(r, 2.0, [(0, 0), (0.5, 1), (1, 0.1)], 60, 900), 0, 0.6)
    m.add("a growl with stones in it", roar(r, 2.6, [(0, 29), (0.4, 36), (1, 24)], 6.5, [(0, 0.1), (0.5, 0.3), (1, 0.05)], 0.7, 0.7, 0.3, [(0, 0), (0.3, 1), (1, 0)]), 1.6, 1)
    m.add("the plates ticking with heat", grains(r, 3.6, 14, lambda q: ring(q, 0.1, (q.uniform(1800, 3800), q.uniform(4000, 6000)), 0.012), ((0, 1), (1, 1))), 0.4, 0.12)
    m.place(1.6, 0.18, 0.8)


@sound("godzilla", "roar", 4.6, hit=0.15, want=-13)
def _(m, r):
    # Our own: steel dragged over steel through a giant's throat, then the chest falling away under it.
    n = len(secs(2.2))
    drag = cords(r, 2.2, [(0, 190), (0.12, 480), (0.45, 440), (1, 205)], 0.5, 0.5, 0.03, [(0, 0), (0.06, 1), (0.6, 0.8), (1, 0)], 1.0)
    metalled = shaped(drag, lambda f, u: 0.2 + sum(1 / (1 + ((f - c * (1 + 0.1 * np.sin(5 * u))) / (c * 0.07)) ** 2) for c in (610, 1030, 1570, 2480, 3900)))
    m.add("steel dragged over steel, shaped into a cry", unit(metalled), 0.1, 0.75)
    m.add("the throat it comes through", roar(r, 3.2, [(0, 70), (0.1, 150), (0.4, 128), (0.7, 66), (1, 36)], 3.2, rough=0.8, sub=0.7, air=0.5), 0.1, 1)
    m.add("a mountain's chest, two octaves down", lower(roar(r, 1.6, [(0, 96), (0.2, 140), (1, 62)], 2.6, rough=0.7, sub=0.6), 2.5), 0.05, 0.95)
    m.add("the fall-off, rolling", roar(r, 1.6, [(0, 62), (1, 27)], 5.5, [(0, 0.4), (1, 0)], 0.9, 0.7, 0.4, [(0, 0), (0.2, 1), (1, 0)]), 2.8, 0.6)
    m.drive(1.8).place(2.6, 0.26, 1.8)


@sound("godzilla", "attack", 2.0, hit=0.58)
def _(m, r):
    m.add("a ship's weight of tail coming round", whoosh(r, 0.9, 70, 720, 0.62, 0.8), 0, 0.9)
    m.add("a snarl behind it", roar(r, 0.9, [(0, 55), (0.5, 92), (1, 48)], 3.8, rough=0.9, sub=0.6, air=0.5), 0.05, 0.6)
    m.add("the hit", ground(r, 30, 1.3), 0.58, 1.2)
    m.add("stone and steel breaking", crunch(r, 0.6, 70, 1.9), 0.59, 0.6)
    m.add("rubble coming down", debris(r, 1.1, 90, 4200), 0.75, 0.3)
    m.drive(1.6).place(1.6, 0.2, 0.9)


@sound("godzilla", "beam", 7.2, hit=3.05, want=-14)
def _(m, r):
    n = len(secs(3.1))
    climb = cords(r, 3.1, [(0, 55), (0.6, 130), (1, 420)], 0.2, 0.3, 0.01, [(0, 0), (0.5, 0.35), (1, 1)], 0.8)
    m.add("the charge climbing plate by plate", throat(climb, 1.6, [(0, 0.1), (1, 1)]), 0, 0.5)
    m.add("plates lighting one after another", clicks(r, 2.6, [(0, 3), (1, 12)], (900, 1900, 3300), 0.05, 0.1, [(0, 0.2), (1, 1)]), 0.3, 0.22)
    m.add("the air cracking as it fires", burst(r, 0.5, 60, 12000, 0.05), 3.05, 1.2)
    m.add(None, thump(1.2, 120, 28, 0.35), 3.05, 1.3)
    s = 3.75
    body = unit(band(r.standard_normal(len(secs(s))), 70, 5200)) * (0.75 + 0.25 * wander(r, len(secs(s)), 34)) * curve([(0, 0), (0.02, 1), (0.9, 0.9), (1, 0)], len(secs(s)))
    m.add("the beam: a torn-open roar of air", body, 3.05, 0.75)
    m.add("a chord humming inside it", sum(g * cords(r, s, [(0, f), (1, f * 1.02)], 0.35, 0.2, 0.008, [(0, 0), (0.03, 1), (0.9, 1), (1, 0)], 0.7) for f, g in ((58, 1), (87.5, 0.7), (233, 0.35))), 3.05, 0.55)
    m.add("steam hissing off at the end", breath(r, 0.9, [(0, 0), (0.1, 1), (1, 0)], 1800, 9000), 6.4, 0.22)
    m.drive(1.4).place(1.9, 0.18, 1.2)


@sound("godzilla", "hurt", 1.5, hit=0.05)
def _(m, r):
    m.add("a short cry with the steel in it", shaped(cords(r, 0.9, [(0, 210), (0.15, 400), (1, 170)], 0.6, 0.5, 0.04, [(0, 0), (0.06, 1), (0.5, 0.6), (1, 0)]), lambda f, u: 0.25 + sum(1 / (1 + ((f - c) / (c * 0.09)) ** 2) for c in (560, 980, 1640, 2600))), 0.04, 0.6)
    m.add("the chest behind it", roar(r, 1.2, [(0, 80), (0.2, 118), (1, 44)], 3.6, rough=0.8, sub=0.6, air=0.5, loud=[(0, 0), (0.07, 1), (0.4, 0.8), (1, 0)]), 0.02, 1)
    m.add("the blow on armour", ring(r, 0.4, (210, 480, 1130), 0.06), 0.0, 0.4)
    m.add(None, thump(0.5, 100, 34, 0.12), 0.0, 0.6)
    m.drive(1.6).place(1.4, 0.18, 0.7)


@sound("godzilla", "death", 6.4, hit=3.4)
def _(m, r):
    m.add("the cry bending down and breaking", shaped(cords(r, 2.8, [(0, 360), (0.2, 330), (0.7, 160), (1, 80)], 0.7, 0.6, 0.05, [(0, 0), (0.05, 1), (0.6, 0.5), (1, 0)]), lambda f, u: 0.2 + sum(1 / (1 + ((f - c * (1 - 0.4 * u)) / (c * 0.08)) ** 2) for c in (600, 1010, 1600, 2500))), 0.05, 0.5)
    m.add("the chest emptying", roar(r, 3.8, [(0, 104), (0.3, 74), (1, 22)], 4.2, [(0, 0.9), (1, 0.05)], 0.8, 0.8, 0.5, [(0, 0), (0.05, 1), (0.5, 0.7), (1, 0)]), 0, 1)
    m.add("a building's weight hitting the ground", ground(r, 55, 2.0), 3.4, 1.4)
    m.add("everything loose shaking", debris(r, 1.9, 140, 3600), 3.6, 0.26)
    m.add("the plates going dark", lower(cords(r, 0.6, [(0, 240), (1, 60)], 0.2, 0.2, loud=[(0, 0), (0.1, 1), (1, 0)], edge=0.5), 2.0), 4.6, 0.2)
    m.drive(1.4).place(2.2, 0.2, 1.4)


@sound("godzilla", "step", 1.5, hit=0.01, want=-18)
def _(m, r):
    m.add("a foot the size of a bus", ground(r, 45, 1.4), 0.01, 1)
    m.add("windows and stones shaking after it", debris(r, 1.0, 60, 5200), 0.12, 0.18)
    m.place(1.0, 0.14, 0.5)


# ------------------------------------------------------------------------------------------------------------------- wasp
@sound("wasp", "idle", 4.0, want=-22)
def _(m, r):
    m.add("two pairs of wings, a hair out of tune", wings(r, 4.0, [(0, 128), (0.3, 136), (0.6, 124), (1, 128)], [(0, 0), (0.04, 1), (0.5, 0.85), (0.96, 1), (1, 0)]), 0, 1)
    m.add("the body humming along", band(cords(r, 4.0, [(0, 64), (1, 64)], 0.1, 0.1, loud=[(0, 0), (0.04, 1), (0.96, 1), (1, 0)], edge=0.3), 40, 400), 0, 0.35)
    m.add("air beaten off the tips", band(breath(r, 4.0, [(0, 0), (0.04, 1), (0.96, 1), (1, 0)], 900, 5000) * (0.5 + 0.5 * np.sin(2 * np.pi * 132 * secs(4.0))), 600, 6000), 0, 0.12)


@sound("wasp", "roar", 1.7, hit=0.25, want=-18)
def _(m, r):
    m.add("the wings screaming up", wings(r, 1.6, [(0, 130), (0.3, 215), (0.8, 205), (1, 140)], [(0, 0), (0.15, 1), (0.8, 0.9), (1, 0)], 0.9), 0, 1)
    m.add("mandibles clacking at you", clicks(r, 1.1, [(0, 9), (1, 13)], (1500, 2700, 4300), 0.012, 0.1), 0.3, 0.6)
    m.add("a thin hiss between them", breath(r, 1.2, [(0, 0), (0.3, 1), (1, 0)], 3500, 11000), 0.25, 0.16)
    m.place(0.4, 0.06, 0.2)


@sound("wasp", "attack", 1.1, hit=0.36)
def _(m, r):
    m.add("the dive, pitch climbing", wings(r, 0.6, [(0, 150), (0.6, 260), (1, 190)], [(0, 0), (0.5, 1), (1, 0.2)], 0.8), 0, 0.75)
    m.add("the stinger punching in", burst(r, 0.12, 300, 7000, 0.012), 0.36, 1.0)
    m.add(None, thump(0.2, 240, 80, 0.035), 0.36, 0.8)
    m.add("shell against shell", ring(r, 0.09, (1300, 2400, 3900), 0.012), 0.365, 0.5)
    m.add("venom pumped, wet", wet(r, 0.4, 14), 0.42, 0.5)
    m.add("the wings catching it again", wings(r, 0.5, [(0, 170), (1, 135)], [(0, 0), (0.3, 1), (1, 0)], 0.4), 0.58, 0.45)
    m.drive(1.3).place(0.4, 0.06, 0.2)


@sound("wasp", "hurt", 0.75, hit=0.02, want=-18)
def _(m, r):
    m.add("a shell cracking", crunch(r, 0.16, 16, 0.6), 0.0, 0.9)
    m.add("a rasping squeal", roar(r, 0.5, [(0, 620), (0.2, 980), (1, 480)], 0.45, rough=0.8, sub=0.5, air=0.5, loud=[(0, 0), (0.08, 1), (1, 0)], jitter=0.06), 0.03, 0.6)
    m.add("the wings stumbling", wings(r, 0.6, [(0, 190), (0.3, 110), (0.6, 170), (1, 130)], [(0, 0.4), (0.2, 1), (0.4, 0.3), (0.7, 1), (1, 0)], 1.0), 0.05, 0.7)
    m.place(0.3, 0.05, 0.2)


@sound("wasp", "death", 2.2, hit=1.0, want=-18)
def _(m, r):
    m.add("the wings cutting out", wings(r, 1.05, [(0, 200), (0.4, 150), (1, 46)], [(0, 1), (0.3, 0.8), (0.5, 0.2), (0.65, 0.7), (1, 0)], 1.0), 0, 0.8)
    m.add("a squeal running down", roar(r, 0.8, [(0, 880), (1, 300)], 0.5, rough=0.8, sub=0.4, air=0.6, loud=[(0, 0), (0.1, 1), (1, 0)]), 0.1, 0.4)
    m.add("the shell hitting the floor", ring(r, 0.2, (520, 1150, 2300), 0.03), 1.0, 0.7)
    m.add(None, thump(0.3, 140, 60, 0.05), 1.0, 0.7)
    m.add("legs twitching, slower and slower", clicks(r, 1.0, [(0, 18), (1, 4)], (1800, 3100), 0.008, 0.4, [(0, 1), (1, 0.2)]), 1.1, 0.35)
    m.place(0.4, 0.06, 0.2)


# --------------------------------------------------------------------------------------------------------------- theropod
@sound("theropod", "idle", 2.8, want=-21)
def _(m, r):
    m.add("a purr in the throat, knocking", clicks(r, 1.9, [(0, 18), (0.5, 27), (1, 14)], (260, 480, 900), 0.013, 0.12, [(0, 0), (0.3, 1), (1, 0)]), 0.1, 0.8)
    m.add("a low chest note under it", roar(r, 1.9, [(0, 62), (0.5, 78), (1, 54)], 2.6, [(0, 0.1), (1, 0.2)], 0.3, 0.4, 0.2, [(0, 0), (0.4, 1), (1, 0)], 0.6), 0.1, 0.6)
    m.add("two clever chirps at the end", roar(r, 0.13, [(0, 420), (0.5, 760), (1, 520)], 0.9, rough=0.2, sub=0.2, air=0.3, loud=[(0, 0), (0.3, 1), (1, 0)]), 2.05, 0.4)
    m.add(None, roar(r, 0.16, [(0, 480), (0.5, 900), (1, 560)], 0.9, rough=0.2, sub=0.2, air=0.3, loud=[(0, 0), (0.3, 1), (1, 0)]), 2.3, 0.45)
    m.place(0.8, 0.1, 0.4)


@sound("theropod", "roar", 2.4, hit=0.1, want=-14)
def _(m, r):
    m.add("a scream with a saw's edge", roar(r, 1.9, [(0, 210), (0.12, 420), (0.45, 380), (0.8, 250), (1, 130)], 1.35, rough=0.95, sub=0.5, air=0.5, jitter=0.04), 0.06, 1)
    m.add("a second throat fighting the first", roar(r, 1.8, [(0, 150), (0.2, 268), (0.6, 300), (1, 110)], 1.7, rough=0.7, sub=0.7, air=0.3, jitter=0.05), 0.1, 0.6)
    m.add("the weight of it, an octave down", lower(roar(r, 1.0, [(0, 190), (0.2, 260), (1, 120)], 1.6, rough=0.7, sub=0.6), 2.0), 0.04, 0.6)
    m.add("a rattle as it shuts", clicks(r, 0.6, [(0, 34), (1, 14)], (380, 720, 1300), 0.01, loud=[(0, 1), (1, 0)]), 1.75, 0.25)
    m.drive(1.6).place(1.4, 0.16, 0.9)


@sound("theropod", "attack", 1.2, hit=0.32)
def _(m, r):
    m.add("a hiss as the jaws open", breath(r, 0.36, [(0, 0), (0.7, 1), (1, 0)], 1200, 8000), 0, 0.4)
    m.add("a bark behind the lunge", roar(r, 0.42, [(0, 180), (0.5, 320), (1, 190)], 1.5, rough=0.8, sub=0.5, air=0.4, loud=[(0, 0), (0.5, 1), (1, 0)]), 0, 0.6)
    jaws(m, r, 0.32, 1.05, 1.1)
    m.add("thin bone splitting", crunch(r, 0.26, 34, 0.9), 0.33, 0.6)
    m.add("a wet pull and shake", wet(r, 0.55, 22), 0.42, 0.55)
    m.drive(1.4).place(0.6, 0.08, 0.3)


@sound("theropod", "claw", 1.2, hit=0.4, want=-18)
def _(m, r):
    m.add("the arm cutting the air", whoosh(r, 0.5, 300, 2200, 0.7, 0.5), 0.05, 0.8)
    m.add("a spit of breath", roar(r, 0.3, [(0, 260), (1, 170)], 1.4, rough=0.6, air=0.8, loud=[(0, 0), (0.2, 1), (1, 0)]), 0.1, 0.35)
    for i in range(3):
        m.add("three claws going through, one by one", burst(r, 0.2, 900, 7500, 0.03, 0.004), 0.4 + 0.035 * i, 0.7)
    m.add("what they opened", wet(r, 0.4, 14), 0.46, 0.5)
    m.place(0.5, 0.07, 0.3)


@sound("theropod", "hurt", 0.85, hit=0.02)
def _(m, r):
    m.add("a yelp that cracks in two", roar(r, 0.62, [(0, 330), (0.15, 690), (0.4, 520), (1, 240)], 1.15, rough=0.6, sub=0.5, air=0.5, loud=[(0, 0), (0.05, 1), (0.5, 0.6), (1, 0)], jitter=0.07), 0.02, 1)
    m.add("the grunt knocked out of it", lower(roar(r, 0.3, [(0, 210), (1, 110)], 1.7, rough=0.6, loud=[(0, 0), (0.1, 1), (1, 0)]), 1.5), 0, 0.55)
    m.add("the blow", burst(r, 0.1, 120, 2200, 0.02), 0, 0.4)
    m.drive(1.3).place(0.6, 0.08, 0.3)


@sound("theropod", "death", 3.2, hit=1.7)
def _(m, r):
    m.add("a scream sliding down", roar(r, 1.6, [(0, 480), (0.2, 440), (0.6, 240), (1, 90)], 1.4, [(0, 1), (1, 0.2)], 0.8, 0.6, 0.5, [(0, 0), (0.05, 1), (0.6, 0.6), (1, 0)], jitter=0.06), 0, 1)
    m.add("the body dropping", ground(r, 6, 0.9), 1.7, 0.9)
    m.add("claws scraping once", burst(r, 0.4, 1100, 6500, 0.12, 0.06), 2.0, 0.14)
    m.add("a rattle going quiet", clicks(r, 0.9, [(0, 22), (1, 6)], (300, 560, 1000), 0.012, 0.3, [(0, 1), (1, 0)]), 2.15, 0.35)
    m.place(0.9, 0.12, 0.6)


@sound("theropod", "step", 0.6, hit=0.01, want=-24)
def _(m, r):
    m.add("a light, quick weight", ground(r, 3, 0.45), 0.01, 1)
    m.add("the big toe claw tapping", ring(r, 0.06, (1400, 2500), 0.008), 0.03, 0.2)
    m.place(0.4, 0.06, 0.2)


# ---------------------------------------------------------------------------------------------------------------- Bigfoot
@sound("bigfoot", "idle", 2.6, want=-22)
def _(m, r):
    m.add("a slow breath through a broad nose", breath(r, 1.1, [(0, 0), (0.5, 1), (1, 0)], 250, 2400), 0, 0.5)
    m.add("a grunt, thinking", roar(r, 0.45, [(0, 88), (0.4, 112), (1, 78)], 1.7, [(0, 0.1), (0.5, 0.35), (1, 0.05)], 0.35, 0.4, 0.3, [(0, 0), (0.2, 1), (1, 0)]), 1.15, 1)
    m.add(None, roar(r, 0.32, [(0, 96), (1, 74)], 1.7, [(0, 0.1), (1, 0.1)], 0.35, 0.4, 0.3, [(0, 0), (0.2, 1), (1, 0)]), 1.75, 0.65)
    m.add("lips smacking", burst(r, 0.05, 600, 3800, 0.008), 2.15, 0.25)
    m.place(0.9, 0.1, 0.4)


@sound("bigfoot", "howl", 3.6, hit=0.3, want=-15)
def _(m, r):
    m.add("a long moan climbing to a howl", roar(r, 2.9, [(0, 170), (0.25, 390), (0.65, 425), (1, 230)], 1.25, [(0, 0.1), (0.3, 0.75), (0.8, 0.6), (1, 0.1)], 0.2, 0.25, 0.25, [(0, 0), (0.25, 1), (0.75, 0.9), (1, 0)], 0.6, 0.018), 0.1, 1)
    m.add("a chest a man doesn't have", roar(r, 2.8, [(0, 85), (0.25, 195), (0.65, 212), (1, 112)], 2.0, [(0, 0.1), (0.3, 0.6), (1, 0.1)], 0.45, 0.5, 0.3, [(0, 0), (0.3, 1), (1, 0)]), 0.1, 0.55)
    m.add("the voice breaking at the top", roar(r, 0.9, [(0, 520), (0.5, 850), (1, 430)], 1.1, rough=0.6, sub=0.4, air=0.5, loud=[(0, 0), (0.5, 1), (1, 0)]), 1.1, 0.16)
    m.add("the valley giving it back", band(lower(roar(r, 2.4, [(0, 200), (0.4, 400), (1, 240)], 1.3, rough=0.15, air=0.2, loud=[(0, 0), (0.4, 1), (1, 0)], edge=0.5), 1.0), 200, 1300), 0.75, 0.2)
    m.place(3.2, 0.34, 2.2, 0.75)


@sound("bigfoot", "roar", 2.1, hit=0.1, want=-14)
def _(m, r):
    m.add("a roar with a man's shape to it", roar(r, 1.7, [(0, 120), (0.15, 215), (0.5, 190), (1, 92)], 1.45, rough=0.85, sub=0.55, air=0.5), 0.05, 1)
    m.add("a bear's weight beneath", lower(roar(r, 1.0, [(0, 120), (0.2, 160), (1, 84)], 1.9, rough=0.7, sub=0.6), 1.7), 0.02, 0.65)
    m.add("spit and breath", breath(r, 1.2, [(0, 0), (0.2, 1), (1, 0)], 1800, 8000), 0.15, 0.14)
    m.drive(1.6).place(1.1, 0.14, 0.7)


@sound("bigfoot", "attack", 1.3, hit=0.4)
def _(m, r):
    m.add("a grunt of effort", roar(r, 0.5, [(0, 110), (0.6, 180), (1, 120)], 1.6, rough=0.7, sub=0.5, air=0.5, loud=[(0, 0), (0.7, 1), (1, 0)]), 0, 0.7)
    m.add("arms coming down", whoosh(r, 0.5, 130, 900, 0.75, 0.6), 0.02, 0.5)
    m.add("both fists landing", ground(r, 6, 0.8), 0.4, 1.1)
    m.add("knuckles on bone", crunch(r, 0.14, 14, 1.2), 0.4, 0.5)
    m.add("stones jumping", debris(r, 0.7, 34), 0.45, 0.22)
    m.drive(1.5).place(0.7, 0.1, 0.4)


@sound("bigfoot", "knock", 0.9, hit=0.01, want=-19)
def _(m, r):
    m.add("a branch swung into a trunk", ring(r, 0.4, (310, 520, 905, 1480), 0.05, 0.03), 0.01, 1)
    m.add("the bark cracking", burst(r, 0.07, 900, 6500, 0.006), 0.01, 0.6)
    m.add("the hollow of the tree", thump(0.3, 190, 120, 0.06), 0.01, 0.5)
    m.place(2.6, 0.3, 1.6, 0.7)


@sound("bigfoot", "beat", 0.45, hit=0.01, want=-21)
def _(m, r):
    m.add("an open hand on a barrel chest", thump(0.32, 150, 78, 0.06), 0.01, 1)
    m.add("the slap on fur", burst(r, 0.06, 350, 3000, 0.009), 0.01, 0.4)
    m.add("air jolted out of the lungs", roar(r, 0.2, [(0, 120), (1, 90)], 1.8, rough=0.2, air=0.6, loud=[(0, 0), (0.2, 1), (1, 0)]), 0.02, 0.3)
    m.place(0.6, 0.08, 0.2)


@sound("bigfoot", "hurt", 0.95, hit=0.02)
def _(m, r):
    m.add("a bellow knocked sideways", roar(r, 0.72, [(0, 165), (0.15, 305), (0.5, 220), (1, 112)], 1.45, rough=0.75, sub=0.5, air=0.5, loud=[(0, 0), (0.06, 1), (0.5, 0.65), (1, 0)], jitter=0.05), 0.03, 1)
    m.add("the fist or the shot going in", burst(r, 0.12, 100, 1900, 0.025), 0, 0.5)
    m.add("wind leaving it", breath(r, 0.5, [(0, 0), (0.2, 1), (1, 0)], 300, 3500), 0.25, 0.22)
    m.drive(1.4).place(0.8, 0.1, 0.4)


@sound("bigfoot", "death", 3.4, hit=1.6)
def _(m, r):
    m.add("a groan that gives up", roar(r, 1.8, [(0, 230), (0.2, 205), (0.6, 130), (1, 62)], 1.6, [(0, 0.9), (1, 0.1)], 0.6, 0.6, 0.5, [(0, 0), (0.06, 1), (0.6, 0.6), (1, 0)]), 0, 1)
    m.add("knees, then the whole of it", ground(r, 3, 0.5), 1.0, 0.45)
    m.add(None, ground(r, 8, 1.0), 1.6, 1.0)
    m.add("leaves and dirt", debris(r, 0.9, 50, 5200), 1.7, 0.2)
    m.add("one long sigh", roar(r, 1.1, [(0, 92), (1, 58)], 1.9, [(0, 0.3), (1, 0.05)], 0.2, 0.2, 1.6, [(0, 0), (0.2, 1), (1, 0)], 0.4), 2.2, 0.3)
    m.place(1.0, 0.12, 0.7)


@sound("bigfoot", "step", 0.6, hit=0.01, want=-24)
def _(m, r):
    m.add("a broad bare foot", ground(r, 3.5, 0.5), 0.01, 1)
    m.add("leaves under it", grains(r, 0.28, 22, lambda q: burst(q, 0.02, 1800, 8500, 0.003)), 0.02, 0.22)
    m.place(0.5, 0.06, 0.2)


# ---------------------------------------------------------------------------------------------------------------- Cthulhu
def choir(r, dur, roots, loud, size=3.0, mouth=((0, 0.1), (0.5, 0.6), (1, 0.1)), rough=0.3):
    """Many throats that are one creature: voices close but never in tune, drifting against each other."""
    out = np.zeros(len(secs(dur)))
    for i, f in enumerate(roots):
        d = r.uniform(-0.03, 0.03)
        lay(out, roar(r, dur * r.uniform(0.88, 1), [(0, f * (1 + d)), (0.5, f * (1.06 - d)), (1, f * (0.94 + d))], size * r.uniform(0.75, 1.25), mouth, rough, 0.5, 0.25, loud, 0.6, 0.02), r.uniform(0, dur * 0.1), 1 / (1 + 0.3 * i))
    return unit(out)


@sound("cthulhu", "idle", 6.0, want=-19)
def _(m, r):
    m.add("seven voices murmuring out of tune", choir(r, 5.0, (27, 41, 43.5, 61, 92, 97, 139), [(0, 0), (0.4, 1), (1, 0)]), 0.4, 1)
    back = roar(r, 2.0, [(0, 120), (0.3, 170), (1, 84)], 2.6, rough=0.4, air=0.6, loud=[(0, 0), (0.1, 1), (1, 0)])[::-1]
    m.add("a breath played backwards", back, 1.6, 0.4)
    m.add("feelers sliding over each other", wet(r, 2.6, 60) * curve([(0, 0.2), (0.5, 1), (1, 0.2)], len(secs(2.6))), 2.4, 0.3)
    m.add("the sea answering, far down", sea(r, 5.6, 22, 160, [(0, 0), (0.5, 1), (1, 0)]), 0.1, 0.6)
    m.place(4.2, 0.4, 2.0)


@sound("cthulhu", "roar", 5.2, hit=0.4, want=-13)
def _(m, r):
    m.add("every mouth opening at once", choir(r, 4.0, (52, 78, 83, 117, 176, 187, 264, 281), [(0, 0), (0.12, 1), (0.7, 0.8), (1, 0)], 2.4, ((0, 0.2), (0.2, 1), (0.8, 0.8), (1, 0.1)), 0.8), 0.2, 1)
    m.add("a throat the size of a church", lower(roar(r, 1.5, [(0, 70), (0.25, 130), (1, 48)], 3.0, rough=0.8, sub=0.8), 2.7), 0.1, 1.0)
    m.add("a scream that climbs the wrong way", roar(r, 2.6, [(0, 150), (0.5, 420), (1, 980)], 1.6, rough=0.8, sub=0.6, air=0.6, loud=[(0, 0), (0.7, 1), (1, 0)], jitter=0.07), 0.9, 0.24)
    m.add("wet feelers thrown wide", wet(r, 1.2, 60), 0.5, 0.3)
    m.drive(1.7).place(4.0, 0.34, 2.4)


@sound("cthulhu", "call", 6.0, hit=0.2, want=-15)
def _(m, r):
    m.add("one note lower than the sea floor", choir(r, 5.4, (24, 24.6, 36.4, 48.7, 73), [(0, 0), (0.1, 1), (0.8, 0.8), (1, 0)], 4.5), 0.1, 1)
    m.add("a word, almost", throat(cords(r, 2.6, [(0, 66), (0.3, 58), (0.6, 73), (1, 50)], 0.5, 0.7, 0.02, [(0, 0), (0.1, 1), (0.35, 0.2), (0.5, 1), (0.75, 0.3), (0.85, 0.9), (1, 0)]), 2.4, [(0, 0.1), (0.2, 1), (0.35, 0.1), (0.55, 0.8), (0.75, 0), (0.9, 1), (1, 0.2)]), 1.4, 0.7)
    m.add("the ground opening", ground(r, 60, 2.4), 0.2, 0.8)
    m.add("stone grinding", grains(r, 3.4, 120, lambda q: burst(q, 0.09, 60, 900, 0.02, 0.006)), 0.4, 0.35)
    m.place(4.8, 0.4, 2.6)


@sound("cthulhu", "attack", 2.6, hit=0.8)
def _(m, r):
    m.add("a claw as long as a street, coming", whoosh(r, 1.2, 40, 420, 0.66, 0.9), 0, 1.0)
    m.add("voices rising with it", choir(r, 1.1, (58, 87, 92, 131), [(0, 0), (0.8, 1), (1, 0)], 2.4, rough=0.7), 0, 0.5)
    m.add("it lands", ground(r, 60, 1.7), 0.8, 1.3)
    m.add("three nails through stone", crunch(r, 0.7, 90, 2.2), 0.81, 0.6)
    m.add("what was under it", wet(r, 0.9, 40), 0.9, 0.4)
    m.add("rubble", debris(r, 1.3, 110, 3800), 1.0, 0.26)
    m.drive(1.6).place(2.4, 0.24, 1.4)


@sound("cthulhu", "hurt", 1.9, hit=0.04)
def _(m, r):
    m.add("a wet grunt from all its mouths", choir(r, 1.3, (70, 106, 111, 159, 238), [(0, 0), (0.06, 1), (0.4, 0.7), (1, 0)], 2.2, ((0, 0.9), (1, 0.1)), 0.9), 0.02, 1)
    m.add("the feelers flinching in", wet(r, 0.8, 50), 0.05, 0.7)
    m.add("a squeal that isn't from here", roar(r, 0.8, [(0, 900), (0.3, 520), (1, 1250)], 0.9, rough=0.7, sub=0.8, air=0.4, loud=[(0, 0), (0.1, 1), (1, 0)], jitter=0.08), 0.1, 0.18)
    m.add("the blow, lost in the size of it", thump(0.8, 70, 26, 0.2), 0, 0.7)
    m.drive(1.5).place(2.6, 0.26, 1.4)


@sound("cthulhu", "death", 9.5, hit=3.4)
def _(m, r):
    m.add("the voices leaving one by one", choir(r, 7.0, (44, 66, 70, 99, 148, 157, 222), [(0, 0), (0.04, 1), (0.4, 0.6), (1, 0)], 2.8, ((0, 1), (0.5, 0.4), (1, 0)), 0.6), 0, 1)
    m.add("a throat the size of a church, emptying", lower(roar(r, 2.2, [(0, 120), (0.3, 80), (1, 30)], 3.0, [(0, 1), (1, 0)], 0.8, 0.8, 0.5, [(0, 0), (0.05, 1), (1, 0)]), 2.6), 0, 0.9)
    m.add("a knee, then both hands", ground(r, 45, 1.6), 2.1, 0.9)
    m.add(None, ground(r, 60, 2.0), 3.4, 1.2)
    m.add("the ground opening under it", grains(r, 3.4, 150, lambda q: burst(q, 0.1, 50, 800, 0.025, 0.006)), 5.0, 0.45)
    m.add("the sea closing", sea(r, 4.0, 25, 420, [(0, 0), (0.5, 1), (1, 0)]), 5.4, 0.7)
    m.add("one last breath, backwards", roar(r, 1.6, [(0, 70), (1, 150)], 2.6, rough=0.3, air=0.8, loud=[(0, 0), (0.1, 1), (1, 0)])[::-1], 7.4, 0.25)
    m.place(4.4, 0.34, 2.4)


@sound("cthulhu", "step", 2.2, hit=0.01, want=-17)
def _(m, r):
    m.add("a foot like a hill falling over", ground(r, 70, 1.9), 0.01, 1)
    m.add("the mud letting go of it", wet(r, 0.9, 30), 0.5, 0.16)
    m.add("the land trembling on", sea(r, 1.8, 24, 130, [(0, 0), (0.1, 1), (1, 0)]), 0.1, 0.5)
    m.place(2.0, 0.2, 0.9)


@sound("cthulhu", "wings", 1.8, hit=0.45, want=-17)
def _(m, r):
    m.add("a clap of air as wide as a field", whoosh(r, 1.3, 35, 480, 0.35, 1.0), 0, 1)
    m.add("the skin of the wing snapping full", burst(r, 0.3, 120, 2600, 0.05, 0.01), 0.44, 0.5)
    m.add("the push you feel", thump(0.9, 62, 24, 0.24), 0.43, 0.9)
    m.place(2.0, 0.18, 0.9)


# ----------------------------------------------------------------------------------------- everyone else in the sandbox
# pitch Hz, throat size (1 = a big dog), roughness, weight on the ground, and what else its body does
KIN = {
    "spider": dict(f=0, size=1.2, rough=0.6, kg=1.2, has=("hiss", "fang", "tick")),
    "spidercrab": dict(f=0, size=2.4, rough=0.5, kg=12, has=("shell", "fang", "bubble")),
    "wolf": dict(f=210, size=0.95, rough=0.65, kg=1, has=("jaw", "pant")),
    "grizzly": dict(f=92, size=2.0, rough=0.85, kg=5, has=("jaw", "huff")),
    "tiger": dict(f=118, size=1.7, rough=0.95, kg=2.5, has=("jaw", "huff")),
    "croc": dict(f=44, size=2.6, rough=0.8, kg=8, has=("jaw", "hiss", "bubble")),
    "mammoth": dict(f=70, size=3.4, rough=0.5, kg=16, has=("trumpet", "huff")),
    "orangutan": dict(f=170, size=1.3, rough=0.45, kg=1.5, has=("jaw", "huff", "hoot")),
    "titanoboa": dict(f=0, size=2.0, rough=0.5, kg=8, has=("hiss", "jaw", "slide")),
    "lizardman": dict(f=130, size=1.3, rough=0.75, kg=1.8, has=("jaw", "hiss", "tick")),
    "zombie": dict(f=104, size=1.0, rough=0.6, kg=1, has=("jaw", "wheeze")),
    "nightbat": dict(f=880, size=0.4, rough=0.7, kg=0.4, has=("jaw", "flap", "tick")),
    "villager": dict(f=165, size=0.72, rough=0.05, kg=1, has=("nasal",)),
    "cow": dict(f=118, size=1.6, rough=0.15, kg=3, has=("huff", "nasal")),
    "creeper": dict(f=0, size=1.0, rough=0.3, kg=1, has=("hiss", "tick")),
}


def call(r, k, dur, shape, mouth, loud, harsh=1.0):
    """This creature's own voice, or its hiss when it has no cords."""
    f, size = k["f"], k["size"]
    if not f:
        n = len(secs(dur))
        h = unit(band(r.standard_normal(n), 900 / size ** 0.5, 8500 / size ** 0.3)) * curve(loud, n) * (0.75 + 0.25 * wander(r, n, 28))
        return unit(throat(h, size, mouth, tilt=0.35) + 0.15 * h)
    return roar(r, dur, [(u, f * p) for u, p in shape], size, mouth, min(1, k["rough"] * harsh), 0.3 + 0.3 * k["rough"], 0.15 + 0.35 * k["rough"], loud, 0.95 if k["rough"] > 0.3 else 0.7, 0.03)


def kin(thing, k):
    has, kg, size = k["has"], k["kg"], k["size"]
    rest = 1.2 + 0.25 * size

    @sound(thing, "idle", rest + 0.5, want=-22)
    def _(m, r):
        if "nasal" in has:
            m.add("a hum down the nose", call(r, k, 0.6, [(0, 0.9), (0.5, 1.12), (1, 0.85)], [(0, 0.15), (0.5, 0.3), (1, 0.1)], [(0, 0), (0.2, 1), (0.7, 0.8), (1, 0)]), 0.1, 1)
        else:
            m.add("a low sound kept in the throat", call(r, k, rest, [(0, 0.62), (0.4, 0.74), (1, 0.55)], [(0, 0.1), (0.5, 0.2), (1, 0.05)], [(0, 0), (0.35, 1), (1, 0)], 0.8), 0.1, 0.9)
        if "tick" in has or "shell" in has:
            m.add("hard parts ticking as it shifts", clicks(r, rest, [(0, 5), (1, 9)], (1500 / size ** 0.5, 2700 / size ** 0.5, 4100 / size ** 0.5), 0.01, 0.5), 0.15, 0.4)
        if "bubble" in has:
            m.add("bubbles at the mouth", bubbles(r, rest, 20, 260, 1200), 0.2, 0.35)
        if "slide" in has:
            m.add("scales dragging", band(breath(r, rest, [(0, 0), (0.5, 1), (1, 0)], 900, 5200) * (0.5 + 0.5 * np.abs(wander(r, len(secs(rest)), 18))), 700, 6000), 0.1, 0.4)
        if "flap" in has:
            m.add("leather wings settling", whoosh(r, 0.35, 160, 900, 0.5, 0.8), 0.9, 0.4)
        m.add("its breath", breath(r, 0.8, [(0, 0), (0.4, 1), (1, 0)], 300, 3600), rest * 0.55, 0.14)
        m.place(0.7, 0.08, 0.3)

    @sound(thing, "attack", 1.15 + 0.12 * size, hit=0.34)
    def _(m, r):
        m.add("a snarl that rides the lunge" if k["f"] else "a hiss that rides the lunge", call(r, k, 0.5, [(0, 0.8), (0.6, 1.35), (1, 0.95)], [(0, 0.2), (0.7, 1), (1, 0.3)], [(0, 0), (0.65, 1), (1, 0)], 1.2), 0, 0.7)
        if "nasal" in has:
            m.add("a shove", burst(r, 0.12, 120, 1800, 0.02), 0.34, 0.8)
            m.add("cloth", burst(r, 0.2, 700, 3800, 0.04, 0.02), 0.3, 0.2)
            m.add("feet set down hard", ground(r, 1, 0.3), 0.36, 0.6)
        elif "trumpet" in has:
            m.add("tusks sweeping", whoosh(r, 0.6, 110, 800, 0.6, 0.7), 0, 0.6)
            m.add("ivory hitting", ring(r, 0.3, (360, 700, 1250), 0.04), 0.34, 0.8)
            m.add("the weight behind it", ground(r, kg, 0.9), 0.34, 1.0)
        elif "shell" in has:
            m.add("the claw shutting", ring(r, 0.2, (640, 1150, 2100), 0.025), 0.34, 1.0)
            m.add("shell grinding on shell", crunch(r, 0.4, 50, 1.6), 0.35, 0.8)
            m.add("the weight behind it", ground(r, kg * 0.6, 0.7), 0.35, 0.7)
        else:
            big = max(0.55, size ** 0.6)
            jaws(m, r, 0.34, big, 1.0)
            m.add("what it bit", crunch(r, 0.2, 22, big), 0.35, 0.45)
            m.add("the wet of it", wet(r, 0.42, 18), 0.42, 0.45)
        if "flap" in has:
            m.add("wings beating to hold on", whoosh(r, 0.3, 200, 1300, 0.5, 0.8), 0.5, 0.5)
        m.drive(1.35).place(0.6, 0.08, 0.3)

    @sound(thing, "hurt", 0.6 + 0.16 * size, hit=0.02, want=-17)
    def _(m, r):
        d = 0.42 + 0.14 * size
        m.add("a cry that cracks upward" if k["f"] else "a hiss cut short", call(r, k, d, [(0, 1.15), (0.15, 1.9), (0.5, 1.45), (1, 0.8)], [(0, 0.8), (0.3, 0.9), (1, 0.2)], [(0, 0), (0.06, 1), (0.5, 0.6), (1, 0)]), 0.02, 1)
        m.add("the blow going in", burst(r, 0.12, 110, 2000, 0.022), 0, 0.5)
        if "shell" in has or "tick" in has:
            m.add("shell cracking" if "shell" in has else "hard parts rattling", crunch(r, 0.2, 18, size ** 0.5), 0.02, 0.5)
        else:
            m.add("the wind knocked out", breath(r, d * 0.7, [(0, 0), (0.2, 1), (1, 0)], 400, 4500), d * 0.35, 0.16)
        m.drive(1.3).place(0.5, 0.07, 0.3)

    fall = 0.75 + 0.35 * size

    @sound(thing, "death", fall + 1.5, hit=fall, want=-17)
    def _(m, r):
        m.add("its voice sliding down and out", call(r, k, fall + 0.15, [(0, 1.5), (0.2, 1.4), (0.6, 0.85), (1, 0.42)], [(0, 0.9), (1, 0.1)], [(0, 0), (0.06, 1), (0.6, 0.6), (1, 0)]), 0, 1)
        m.add("the body going down", ground(r, kg, 0.8), fall, 0.9)
        m.add("dirt settling", debris(r, 0.6, 18 + int(kg * 2)), fall + 0.06, 0.16)
        m.add("a last breath", breath(r, 0.8, [(0, 0), (0.25, 1), (1, 0)], 250, 2600), fall + 0.45, 0.16)
        m.place(0.8, 0.1, 0.5)

    if "trumpet" in has or thing in ("wolf", "grizzly", "tiger", "orangutan", "croc", "titanoboa", "lizardman", "nightbat", "spider", "zombie", "spidercrab"):
        long = 0.9 + 0.4 * size

        @sound(thing, "roar", long + 0.3, hit=0.08, want=-15)
        def _(m, r):
            if thing == "wolf":
                m.add("the howl, climbing and held", roar(r, long, [(0, 250), (0.25, 520), (0.75, 545), (1, 340)], 0.85, [(0, 0.1), (0.3, 0.6), (1, 0.15)], 0.08, 0.12, 0.15, [(0, 0), (0.25, 1), (0.75, 0.9), (1, 0)], 0.5, 0.012), 0.05, 1)
                m.add("its chest", roar(r, long, [(0, 125), (0.25, 260), (0.75, 272), (1, 170)], 1.2, [(0, 0.1), (0.5, 0.4), (1, 0.1)], 0.2, 0.2, 0.2, [(0, 0), (0.3, 1), (1, 0)], 0.5), 0.05, 0.3)
                m.add("a packmate far off", band(roar(r, long * 0.7, [(0, 300), (0.3, 610), (1, 420)], 0.85, rough=0.05, air=0.1, loud=[(0, 0), (0.4, 1), (1, 0)], edge=0.4), 250, 1500), long * 0.35, 0.1)
                m.place(2.4, 0.26, 1.2, 0.75)
                return
            if "trumpet" in has:
                m.add("the trumpet, brass and breath", roar(r, 1.5, [(0, 240), (0.2, 560), (0.6, 500), (1, 300)], 1.0, rough=0.5, sub=0.2, air=0.35, jitter=0.02), 0.06, 1)
                m.add("a second note riding over it", roar(r, 1.2, [(0, 470), (0.3, 1010), (1, 640)], 0.8, rough=0.4, sub=0.1, air=0.2, jitter=0.03), 0.15, 0.35)
                m.add("the chest rumbling under", call(r, k, long, [(0, 0.5), (0.4, 0.6), (1, 0.4)], [(0, 0.2), (1, 0.1)], [(0, 0), (0.3, 1), (1, 0)]), 0.1, 0.5)
            elif "hoot" in has:
                for i in range(5):
                    m.add("long calls, one on the next", roar(r, 0.3, [(0, 190), (0.4, 290 + 20 * i), (1, 180)], 1.2, [(0, 0.1), (0.5, 0.5), (1, 0.1)], 0.2 + 0.1 * i, 0.3, 0.3, [(0, 0), (0.3, 1), (1, 0)], 0.6), 0.05 + 0.26 * i, 0.5 + 0.1 * i)
                m.add("the throat pouch booming", band(clicks(r, long, [(0, 4), (1, 5)], (110, 180), 0.06), 60, 500), 0.05, 0.35)
                m.add("breath sucked back in", breath(r, 0.4, [(0, 0), (0.7, 1), (1, 0)], 500, 4000), long - 0.2, 0.2)
            else:
                m.add("its whole voice, open" if k["f"] else "everything it has, hissed out", call(r, k, long, [(0, 0.8), (0.15, 1.5), (0.5, 1.3), (1, 0.65)], [(0, 0.2), (0.15, 1), (0.75, 0.9), (1, 0.2)], [(0, 0), (0.1, 1), (0.7, 0.8), (1, 0)], 1.25), 0.05, 1)
                m.add("the same, an octave down", lower(call(r, k, long * 0.5, [(0, 0.9), (0.2, 1.3), (1, 0.7)], [(0, 0.4), (0.3, 1), (1, 0.2)], [(0, 0), (0.1, 1), (1, 0)], 1.1), 1.8), 0.03, 0.5)
                if "tick" in has or "shell" in has:
                    m.add("a rattle to go with it", clicks(r, long * 0.8, [(0, 16), (1, 26)], (1200 / size ** 0.5, 2300 / size ** 0.5), 0.012), 0.1, 0.4)
                else:
                    m.add("spit in it", breath(r, long * 0.7, [(0, 0), (0.2, 1), (1, 0)], 2000, 9000), 0.1, 0.1)
            m.drive(1.5).place(1.0, 0.12, 0.7)

    @sound(thing, "step", 0.34 + 0.04 * size, hit=0.01, want=-26)
    def _(m, r):
        if "tick" in has or "shell" in has:
            m.add("a hard leg set down", ring(r, 0.08, (900 / size ** 0.4, 1900 / size ** 0.4, 3300 / size ** 0.4), 0.012), 0.01, 0.6)
        elif "slide" in has:
            m.add("belly scales pulling", band(breath(r, 0.36, [(0, 0), (0.4, 1), (1, 0)], 700, 4800), 500, 5200), 0, 0.8)
        m.add("its weight", ground(r, kg, 0.3 + 0.03 * size), 0.01, 0.9)
        m.add("grit", debris(r, 0.2, 10), 0.02, 0.2)
        m.place(0.3, 0.05, 0.1)


for _name, _k in KIN.items():
    kin(_name, _k)
