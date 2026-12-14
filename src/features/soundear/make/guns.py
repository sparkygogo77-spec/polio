"""
SOUNDEAR: the guns. Four kinds (pistol: the 1911s; heavy: the Desert Eagle; rifle: the AN-94; sniper: the AWM), each with
a shot near (three takes, so no two in a row are the same), far off, indoors and silenced, an empty click, and every step
of its reload as its own sound.
"""
import numpy as np
from dsp import Mix, band, burst, debris, lay, ring, secs, thump, unit, whoosh

ALL = []
KINDS = {
    # blast ms, crack top Hz, body band, thump from/to, its fall, drive, how big its metal is (lower tones)
    "pistol": dict(ms=0.42, top=15000, body=(280, 4200, 0.026), low=(210, 62, 0.045), drive=2.3, metal=1.0, reach=1.0),
    "heavy": dict(ms=0.72, top=12500, body=(170, 3400, 0.042), low=(170, 44, 0.075), drive=2.9, metal=1.3, reach=1.25),
    "rifle": dict(ms=0.36, top=16500, body=(330, 5600, 0.030), low=(190, 56, 0.050), drive=2.8, metal=1.15, reach=1.2),
    "sniper": dict(ms=0.90, top=15500, body=(140, 3900, 0.058), low=(150, 36, 0.105), drive=3.4, metal=1.45, reach=1.7),
}
AIR = ((40, 110, 2.6, .22), (110, 240, 2.5, .4), (240, 520, 2.1, .55), (520, 1100, 1.5, .46), (1100, 2300, 1.0, .26), (2300, 4800, .6, .1))
ROOM = ((60, 240, .42, .4), (240, 520, .46, .62), (520, 1100, .46, .7), (1100, 2300, .42, .6), (2300, 4800, .34, .42), (4800, 9500, .24, .22))


def sound(kind, name, dur, want, hit=0.0):
    def wrap(fn):
        def build():
            m = Mix(f"gun_{kind}/{name}", dur, hit)
            fn(m, m.r, KINDS[kind])
            return m
        ALL.append((f"gun_{kind}", name, want, build))
    return wrap


def answer(r, s, bands, slaps, roll=0.0):
    """What the place gives back: each band dying at its own speed, over the first hard echoes."""
    t = secs(s)
    out = np.zeros(len(t))
    for lo, hi, t60, g in bands:
        out += unit(band(r.standard_normal(len(t)), lo, hi, 0.5)) * np.exp(-6.9 * t / t60) * g
    for at, g, hi in slaps:
        wide = 0.003 + at * 0.045
        lay(out, burst(r, wide * 9 + 0.02, 90, hi, wide, wide * 0.25), at, g)
    if roll:
        out *= 1 + roll * np.sin(2 * np.pi * 2.4 * t + 1) * np.minimum(1, t / 0.3)
    out[-int(0.2 * len(out)):] *= np.linspace(1, 0, int(0.2 * len(out))) ** 2
    return unit(out)


def bang(m, r, k, hush=False):
    v = lambda a: 1 + r.uniform(-a, a)
    lo, hi, tau = k["body"]
    if hush:
        m.add("gas let out slowly through the can", burst(r, 0.3, lo * 1.4, hi * 0.6, tau * 1.1, 0.003), 0.001, 0.9)
        m.add("a soft push", thump(0.25, k["low"][0] * 0.85, k["low"][1], k["low"][2] * 0.7), 0.001, 0.5)
        m.add("what little crack gets past", burst(r, 0.05, 1600, 6000, 0.003), 0.0005, 0.16 * k["reach"])
        return
    t = secs(0.05)
    ms = k["ms"] * v(0.1) / 1000
    m.add("the pressure wave", unit(band(np.pad((1 - t / ms) * np.exp(-t / ms), (0, 2000)), 30, 17000)), 0.0006, 1.1)
    m.add("the crack", burst(r, 0.07, 1400, k["top"], 0.005 * v(0.12)), 0.0005, 1.0)
    m.add("the body of the blast", burst(r, 0.35, lo, hi * v(0.08), tau * v(0.1)), 0.0008, 1.05)
    m.add("the punch in the chest", thump(0.4, k["low"][0] * v(0.05), k["low"][1], k["low"][2]), 0.0005, 0.34)
    dry = m.x.copy()
    for at, g in ((0.0042, 0.30), (0.0095, 0.20), (0.0171, 0.13)):
        m.add("the ground throwing it back", band(dry, 60, 5200), at * v(0.12), g)


def steel(r, k, tones, tau, snap=0.7):
    big = k["metal"]
    return ring(r, 0.25, [f / big for f in tones], tau) + snap * burst(r, 0.25, 2200, 11000, 0.0016)


def guns(kind):
    k = KINDS[kind]
    auto = kind != "sniper"
    for take in (1, 2, 3):
        @sound(kind, f"shot_{take}", 1.9, -14)
        def _(m, r, k):
            bang(m, r, k)
            m.drive(k["drive"])
            if auto:
                m.add("the slide slamming back and home", steel(r, k, (2350, 3900, 5600), 0.008), 0.034, 0.10)
                m.add(None, steel(r, k, (1750, 3100, 4700), 0.009), 0.066, 0.08)
            m.add("the land rolling it away", answer(r, 1.8, AIR, ((0.085, .5, 3600), (0.19, .45, 2800), (0.33, .38, 2100), (0.52, .28, 1500), (0.8, .2, 1100)), 0.35), 0.012, 0.24 * k["reach"] ** 0.5)

    @sound(kind, "far", 2.9, -18)
    def _(m, r, k):
        m.add("the crack, its top worn off by the air", burst(r, 0.12, 260, 1500, 0.02, 0.004), 0.0, 0.5)
        m.add("a thud that outlives it", thump(0.6, k["low"][0] * 0.7, k["low"][1] * 0.85, 0.11 * k["reach"]), 0.01, 0.9)
        m.add("hill after hill answering", answer(r, 2.7, tuple((a, b, t * 1.1, g) for a, b, t, g in AIR[:5]), ((0.16, .5, 1300), (0.34, .46, 1000), (0.62, .36, 800), (0.98, .26, 600), (1.4, .18, 500)), 0.5), 0.03, 0.7)
        m.x = band(m.x, 30, 1900, 0.8)

    @sound(kind, "indoors", 1.2, -15)
    def _(m, r, k):
        bang(m, r, k)
        m.drive(k["drive"])
        m.add("walls slapping it back, over and over", answer(r, 0.95, ROOM, tuple((0.004 + 0.0047 * i, 0.8 * 0.84 ** i, 9000) for i in range(11))), 0.003, 0.62)
        m.add("a ringing left in the room", ring(r, 0.8, (412, 634, 1170), 0.22), 0.02, 0.05)

    for take in (1, 2):
        @sound(kind, f"silenced_{take}", 0.5, -20)
        def _(m, r, k):
            bang(m, r, k, True)
            m.drive(1.3)
            if auto:
                m.add("now you hear the action work", steel(r, k, (2350, 3900, 5600), 0.009), 0.022, 0.34)
                m.add(None, steel(r, k, (1750, 3100, 4700), 0.010), 0.052, 0.28)

    @sound(kind, "dry_click", 0.16, -27)
    def _(m, r, k):
        m.add("the hammer falling on nothing", steel(r, k, (2900, 4600, 7100), 0.006), 0.004, 1)
        m.add("the sear letting go just before", steel(r, k, (4200, 6400), 0.003, 0.4), 0.0, 0.3)
        m.add("the frame taking it", thump(0.08, 420, 260, 0.01), 0.004, 0.35)

    @sound(kind, "mag_release", 0.14, -28)
    def _(m, r, k):
        m.add("the catch pressed in", steel(r, k, (3400, 5200), 0.004), 0.002, 0.8)
        m.add("its spring", ring(r, 0.1, (1900, 3850), 0.012), 0.006, 0.25)

    @sound(kind, "mag_out", 0.34, -25)
    def _(m, r, k):
        m.add("sheet steel sliding down the well", band(whoosh(r, 0.22, 1200, 3800, 0.6, 0.5), 700, 7000), 0.0, 0.55)
        m.add("feed lips ticking past the catch", steel(r, k, (2600, 4300), 0.006), 0.03, 0.4)
        m.add("the rounds shifting inside", sum(np.pad(steel(r, k, (3600 + 300 * i, 5900), 0.005), (int(0.02 * i * 44100), 0))[:11025] for i in range(3)), 0.16, 0.25)

    @sound(kind, "mag_in", 0.36, -23, hit=0.12)
    def _(m, r, k):
        m.add("the magazine finding the well", band(whoosh(r, 0.14, 1000, 3200, 0.5, 0.5), 600, 7000), 0.0, 0.4)
        m.add("the palm driving it home", thump(0.14, 300, 130, 0.022), 0.12, 0.9)
        m.add("the catch snapping over", steel(r, k, (2100, 3600, 5300), 0.010), 0.122, 1.0)
        m.add("the whole gun rattling once", steel(r, k, (1300, 2400), 0.014, 0.2), 0.14, 0.3)

    @sound(kind, "slide_back", 0.4, -24, hit=0.1)
    def _(m, r, k):
        m.add("steel running on its rails" if auto else "the bolt lifted and drawn", band(whoosh(r, 0.16, 1500, 4600, 0.7, 0.5), 800, 9000), 0.0, 0.6)
        m.add("the stop at the back", steel(r, k, (1650, 2900, 4400), 0.013), 0.1, 1.0)
        m.add("a spring pushed tight", ring(r, 0.2, (880, 1790, 2650), 0.03), 0.05, 0.16)

    @sound(kind, "slide_release", 0.16, -27)
    def _(m, r, k):
        m.add("the stop thumbed down", steel(r, k, (3100, 4900), 0.005), 0.002, 1)
        m.add("the slide let go", band(whoosh(r, 0.1, 1800, 4200, 0.5, 0.5), 900, 8000), 0.02, 0.4)

    @sound(kind, "slide_home", 0.38, -22, hit=0.05)
    def _(m, r, k):
        m.add("a round stripped off the top", band(whoosh(r, 0.07, 1500, 4200, 0.6, 0.5), 800, 8000), 0.0, 0.5)
        m.add("the breech slamming shut" if auto else "the bolt pushed home and turned down", steel(r, k, (1450, 2700, 4100, 6200), 0.014), 0.05, 1)
        m.add("the frame under it", thump(0.14, 260, 120, 0.02), 0.05, 0.7)
        if not auto:
            m.add("the handle locking", steel(r, k, (2500, 4100), 0.008), 0.15, 0.6)

    @sound(kind, "slide_lock", 0.22, -24)
    def _(m, r, k):
        m.add("the slide caught at the back, empty", steel(r, k, (1900, 3300, 5000), 0.016), 0.004, 1)
        m.add("the catch under it", steel(r, k, (3700, 5600), 0.005), 0.0, 0.3)

    @sound(kind, "hammer", 0.14, -27)
    def _(m, r, k):
        m.add("two clicks as it cocks", steel(r, k, (3300, 5100), 0.004), 0.002, 0.7)
        m.add(None, steel(r, k, (2500, 4200), 0.007), 0.05, 1)

    @sound(kind, "case_eject", 0.62, -26)
    def _(m, r, k):
        at, gap, g, base = 0.002, r.uniform(0.11, 0.15), 1.0, r.uniform(3300, 3900) / k["metal"] ** 0.7
        while at < 0.52 and g > 0.05:
            m.add("brass hopping on the floor, quicker each time", ring(r, 0.12, (base, base * 1.58, base * 2.31, base * 3.07), 0.034) + 0.4 * burst(r, 0.12, 4000, 15000, 0.001), at, g)
            at += gap
            gap *= r.uniform(0.56, 0.7)
            g *= r.uniform(0.5, 0.66)
        m.add("then rolling", band(burst(r, 0.2, 2500, 9000, 0.06, 0.03), 2000, 10000), 0.36, 0.06)


for _k in KINDS:
    guns(_k)
