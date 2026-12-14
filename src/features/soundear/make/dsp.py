"""SOUNDEAR: the parts every sound is built from. Nothing is recorded and nothing is loaded: throats, jaws, wet flesh,
ground, water, wings and gun metal are all worked out here from noise and sums, so no sound has a licence to clear.

Only numpy. `make.py` runs it inside Blender, whose audio module writes the .ogg files.
"""
import numpy as np

SR = 44100


def secs(s):
    return np.arange(max(1, int(round(s * SR)))) / SR


def curve(pts, n):
    """A line through (0..1, value) points, eased a little so nothing has a corner."""
    u = np.linspace(0, 1, n)
    x, y = zip(*pts)
    out = np.interp(u, x, y)
    k = max(3, n // 60)
    w = np.hanning(k + 2)[1:-1]
    return np.convolve(np.pad(out, (k, k), mode="edge"), w / w.sum(), mode="same")[k:k + n]


def unit(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def band(x, lo, hi, soft=0.4):
    """Keeps lo..hi Hz, with soft shoulders (in octaves)."""
    n = len(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = 1e-3
    g = np.ones(len(f))
    if lo > 0:
        g *= np.clip((np.log2(f / lo) / soft + 1) / 2, 0, 1)
    if hi < SR / 2:
        g *= np.clip((np.log2(hi / f) / soft + 1) / 2, 0, 1)
    return np.fft.irfft(np.fft.rfft(x) * g, n)


def wander(r, n, hz):
    """Slow random drift, about -1..1, changing `hz` times a second."""
    k = max(4, int(n / SR * hz) + 4)
    return np.interp(np.linspace(0, k - 1.001, n), np.arange(k), np.clip(r.standard_normal(k) * 0.6, -1, 1))


FRAME, HOP = 2048, 512


def shaped(x, gains):
    """Filters that move: `gains(f, u)` gives each frequency's gain at each moment u (0..1), as frames × bins."""
    n = len(x)
    w = np.sqrt(np.hanning(FRAME + 1)[:-1])
    p = np.pad(x, (FRAME, FRAME * 2))
    starts = np.arange(0, len(p) - FRAME, HOP)
    frames = np.stack([p[s:s + FRAME] for s in starts]) * w
    u = np.clip((starts - FRAME / 2) / max(1, n), 0, 1)
    f = np.fft.rfftfreq(FRAME, 1 / SR)
    out = np.fft.irfft(np.fft.rfft(frames) * gains(f[None, :], u[:, None]), FRAME) * w
    y = np.zeros(len(p))
    for s, fr in zip(starts, out):
        y[s:s + FRAME] += fr
    return y[FRAME:FRAME + n] / 2.0


def throat(x, size, mouth, tones=((520, 1.0), (1150, 0.75), (2300, 0.45), (3600, 0.28)), tilt=0.0):
    """
    Sends a raw buzz through a throat. `size` 1 is a big dog; a T-rex is about 4 (every resonance that many times lower).
    `mouth` is how open the jaws are over the sound (0..1 points): opening lifts and brightens the resonances.
    """
    mx, my = zip(*mouth)

    def g(f, u):
        m = np.interp(u, mx, my)
        out = np.full(np.broadcast(f, u).shape, 0.03)
        for i, (fc, a) in enumerate(tones):
            c = fc / size ** 0.75 * (0.62 + 0.6 * m)
            bw = c * (0.30 + 0.08 * i)
            out = out + a * (0.35 + 0.65 * m if i else 1.0) / (1 + ((f - c) / bw) ** 2)
        if tilt:
            out = out * np.power(np.maximum(f, 40) / 400.0, tilt)
        return out

    return shaped(x, g)


def cords(r, dur, pitch, rough=0.4, sub=0.4, jitter=0.02, loud=((0, 0), (0.1, 1), (0.8, 0.9), (1, 0)), edge=1.0):
    """
    Vocal cords: a pulse at `pitch` (points, Hz) that shakes. `rough` is the tearing in a roar (loudness broken up 30 to 110
    times a second), `sub` lets every second pulse through louder (the octave-down growl), `edge` is how sharp the pulse is.
    """
    n = len(secs(dur))
    f0 = curve(pitch, n) * (1 + jitter * 1.2 * wander(r, n, 7) + jitter * 0.22 * wander(r, n, 40))
    ph = np.cumsum(f0) / SR
    h = int(np.clip(15000 / np.max(f0), 4, 110))
    t = np.arange(4096) / 4096
    wave = sum(np.cos(2 * np.pi * k * t) / k ** (1.35 - 0.45 * edge) for k in range(1, h + 1))
    x = np.interp((ph % 1) * 4096, np.arange(4097), np.append(wave, wave[0])) / np.max(np.abs(wave))
    x *= 1 + sub * np.cos(np.pi * ph * 1.0 + 0.6 * wander(r, n, 6))
    # The tearing keeps time with the pulse (every third one), with only a little chance in it: more chance and the voice
    # drowns in its own noise and a roar comes out as static.
    x *= 1 + rough * 0.55 * np.cos(2 * np.pi * ph / 3 + 1.2 * wander(r, n, 8))
    tear = band(r.standard_normal(n), 22, 60)
    x *= np.clip(1 + rough * 0.3 * tear / (np.std(tear) + 1e-9), 0.1, 2.2)
    return unit(x) * curve(loud, n)


def breath(r, dur, loud, lo=300, hi=7000):
    n = len(secs(dur))
    return unit(band(r.standard_normal(n), lo, hi)) * curve(loud, n)


def roar(r, dur, pitch, size, mouth=((0, 0.2), (0.15, 1), (0.75, 0.9), (1, 0.2)), rough=0.6, sub=0.5, air=0.35,
         loud=((0, 0), (0.08, 0.8), (0.3, 1), (0.75, 0.85), (1, 0)), edge=1.0, jitter=0.025, tilt=0.0):
    """One creature's voice: cords and the air round them through the same throat, driven until it bites."""
    x = cords(r, dur, pitch, rough, sub, jitter, loud, edge)
    a = breath(r, dur, loud, 200, 9000)
    a *= 1 + 0.5 * wander(r, len(a), 30)
    y = throat(x + 0.4 * air * a, size, mouth, tilt=tilt)
    return unit(np.tanh(unit(y) * 1.7))


def lower(x, k):
    """The same sound played `k` times slower and lower (how a small voice becomes a giant's)."""
    n = int(len(x) * k)
    return np.interp(np.arange(n) / k, np.arange(len(x)), x)


def thump(dur, f0, f1, tau):
    t = secs(dur)
    f = f1 + (f0 - f1) * np.exp(-t / (tau * 0.4))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * np.minimum(1, t / 0.0008)


def burst(r, dur, lo, hi, tau, rise=0.0006):
    t = secs(dur)
    return unit(band(r.standard_normal(len(t)), lo, hi)) * np.exp(-t / tau) * np.minimum(1, t / rise)


def ring(r, dur, tones, tau, wide=0.015):
    """A hard thing struck: bone, horn, steel. Higher tones die sooner."""
    t = secs(dur)
    out = np.zeros(len(t))
    for i, f in enumerate(tones):
        out += np.sin(2 * np.pi * f * (1 + r.uniform(-wide, wide)) * t + r.uniform(0, 6)) * np.exp(-t * (1 + 0.6 * i) / tau) / (1 + 0.6 * i)
    return unit(out) * np.minimum(1, t / 0.0003)


def grains(r, dur, n, make, spread=((0, 1), (1, 0.2))):
    """`n` small sounds thrown over `dur` seconds, thicker where `spread` is high: gravel, cracking bone, teeth on shell."""
    out = np.zeros(len(secs(dur)))
    sx, sy = zip(*spread)
    k = 0
    while k < n:
        u = r.uniform()
        if r.uniform() > np.interp(u, sx, sy) / max(sy):
            continue
        g = make(r) * r.uniform(0.3, 1)
        i = int(u * len(out))
        m = min(len(g), len(out) - i)
        out[i:i + m] += g[:m]
        k += 1
    return unit(out)


def crunch(r, dur, n=40, big=1.0):
    """Bone and hide giving way."""
    return grains(r, dur, n, lambda q: ring(q, 0.05, (q.uniform(350, 900) / big, q.uniform(1100, 2600) / big), 0.007) + 0.7 * burst(q, 0.05, 500 / big, 6500, 0.004), ((0, 1), (0.35, 0.8), (1, 0.15)))


def bubbles(r, dur, n, lo=220, hi=1300, spread=((0, 1), (1, 0.4))):
    """Air let go in water or blood: each one a short tone that climbs as it dies."""
    def one(q):
        f = np.exp(q.uniform(np.log(lo), np.log(hi)))
        s = min(0.14, 14 / f)
        t = secs(s)
        return np.sin(2 * np.pi * f * (t + 1.6 * t * t)) * np.exp(-t / (s * 0.28)) * np.minimum(1, t / 0.001) * (lo / f) ** 0.35
    return grains(r, dur, n, one, spread)


def wet(r, dur, n=26):
    """Flesh: a squelch that opens and shuts, with small bubbles in it."""
    x = band(r.standard_normal(len(secs(dur))), 120, 6000)
    beat = r.uniform(9, 15)
    y = shaped(x, lambda f, u: 1 / (1 + ((f - (420 + 520 * (0.5 + 0.5 * np.sin(2 * np.pi * beat * dur * u)))) / 190) ** 2))
    y = unit(y) * np.exp(-secs(dur) / (dur * 0.4)) * (0.55 + 0.45 * np.abs(wander(r, len(y), 26)))
    return unit(unit(y) + 0.55 * bubbles(r, dur, n, 300, 1800, ((0, 1), (1, 0.2)))[:len(y)])


def debris(r, dur, n=60, dull=3200):
    """Dirt and stones coming down after something heavy."""
    return grains(r, dur, n, lambda q: burst(q, 0.03, 250, q.uniform(700, dull), 0.005), ((0, 0.7), (0.15, 1), (1, 0.05)))


def ground(r, weight, dur=0.9):
    """Something heavy meets the earth. `weight` 1 is a man, 10 a T-rex, 60 Cthulhu."""
    k = weight ** 0.33
    x = np.zeros(len(secs(dur)))
    lay(x, thump(dur, 150 / k ** 0.5, 58 / k ** 0.6 + 14, 0.07 * k), 0, 1.0)
    lay(x, burst(r, dur, 45, 900 / k ** 0.4, 0.05 * k, 0.002), 0, 0.75)
    lay(x, burst(r, min(dur, 0.12), 700, 4200 / k ** 0.3, 0.012), 0, 0.3)
    lay(x, debris(r, dur * 0.9, int(18 * k)), 0.04, 0.22)
    return unit(np.tanh(x * 1.7))


def whoosh(r, dur, lo, hi, peak=0.5, tight=0.5):
    """Air pushed aside: a band of noise that climbs to `hi` as it passes and falls back."""
    x = r.standard_normal(len(secs(dur)))
    y = shaped(x, lambda f, u: 1 / (1 + ((f - (lo + (hi - lo) * np.exp(-((u - peak) / 0.22) ** 2))) / (tight * (lo + (hi - lo) * np.exp(-((u - peak) / 0.22) ** 2)))) ** 2))
    return unit(y) * np.exp(-((np.linspace(0, 1, len(y)) - peak) / 0.24) ** 2)


def sea(r, dur, lo=60, hi=900, loud=((0, 0), (0.2, 1), (1, 0))):
    """A mass of water moving."""
    n = len(secs(dur))
    return unit(band(r.standard_normal(n), lo, hi, 0.8) * (0.7 + 0.3 * wander(r, n, 7))) * curve(loud, n)


def wings(r, dur, pitch, loud, angry=0.2):
    """An insect's wings: two pairs a hair out of tune, rough where they meet."""
    n = len(secs(dur))
    out = np.zeros(n)
    for det, g in ((1.0, 1.0), (1.013, 0.8), (2.005, 0.35)):
        out += g * cords(r, dur, [(u, p * det) for u, p in pitch], 0.12 + angry * 0.5, 0.15, 0.012, ((0, 1), (1, 1)), 0.75)[:n]
    y = shaped(out, lambda f, u: 1 / (1 + (f / 1500) ** 2) + 0.9 / (1 + ((f - 820) / 260) ** 2) + 0.35 / (1 + ((f - 3400) / 900) ** 2))
    return unit(y) * curve(loud, n)


def clicks(r, dur, rate, tones, tau=0.006, swing=0.25, loud=((0, 1), (1, 1))):
    """Hard parts knocking in a row: mandibles, a beak, a throat rattle."""
    out = np.zeros(len(secs(dur)))
    t, lx, ly = 0.0, *zip(*loud)
    while t < dur - 0.03:
        u = t / dur
        g = np.interp(u, lx, ly)
        lay(out, ring(r, 0.05, [f * r.uniform(0.93, 1.07) for f in tones], tau) + 0.5 * burst(r, 0.05, 1500, 9000, 0.002), t, g * r.uniform(0.6, 1))
        t += 1 / np.interp(u, *zip(*rate)) * (1 + r.uniform(-swing, swing)) if isinstance(rate, (list, tuple)) else 1 / rate * (1 + r.uniform(-swing, swing))
    return unit(out)


def lay(into, what, at=0.0, gain=1.0):
    i = int(max(0, at) * SR)
    n = min(len(what), len(into) - i)
    if n > 0:
        into[i:i + n] += what[:n] * gain


BANDS = ((40, 120), (120, 280), (280, 620), (620, 1400), (1400, 3200), (3200, 7000))


def place(r, x, t60, mix, first=0.012, dull=0.6, more=0.5):
    """What the place answers: a tail that dies treble first. `more` seconds are added for it to ring in."""
    n = len(x) + int(more * SR)
    t = secs(min(t60 * 1.1, 4))
    tail = np.zeros(len(t))
    for i, (lo, hi) in enumerate(BANDS):
        tail += unit(band(r.standard_normal(len(t)), lo, hi)) * np.exp(-6.9 * t / (t60 * (1 - dull * i / 7))) * (1 - 0.09 * i)
    tail *= np.minimum(1, t / 0.02)
    size = n + len(tail)
    w = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(tail, size), size)[:n]
    out = np.zeros(n)
    out[:len(x)] = x
    lay(out, unit(w) * np.max(np.abs(x)), first, mix)
    return out


# ------------------------------------------------------------------------------------------------ loudness, as broadcasters do

def _k(n):
    """The ear's own curve (ITU-R BS.1770): the bass counts less, the presence more."""
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n, 1 / SR) / 48000)
    h = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z * z) / (1 - 1.69065929318241 * z + 0.73248077421585 * z * z)
    return np.abs(h * (1 - 2 * z + z * z) / (1 - 1.99004745483398 * z + 0.99007225036621 * z * z))


def lufs(x):
    """The loudest 0.4 s of it."""
    w = int(0.4 * SR)
    p = np.concatenate([np.zeros(w), x, np.zeros(w)])
    y = np.fft.irfft(np.fft.rfft(p) * _k(len(p)), len(p))
    c = np.cumsum(np.concatenate([[0], y * y]))
    m = np.max((c[w::441] - c[:-w:441]) / w) if len(c) > w else np.mean(y * y)
    return -0.691 + 10 * np.log10(m + 1e-12)


def limit(x, top):
    """Holds every peak under `top` by turning down just before it, never by cutting it off."""
    need = np.minimum(1, top / (np.abs(x) + 1e-9))
    k = int(0.003 * SR)
    pad = np.pad(need, (k, k), mode="edge")
    low = np.lib.stride_tricks.sliding_window_view(pad, 2 * k + 1).min(axis=1)
    w = np.hanning(k + 2)[1:-1]
    g = np.convolve(np.pad(low, (k, k), mode="edge"), w / w.sum(), mode="same")[k:k + len(x)]
    return x * np.minimum(g, 1)


def small_speakers(x, least=0.16):
    """
    A laptop plays next to nothing under 250 Hz, so a footstep made only of that is silence on one. When less than `least`
    of a sound sits above it, the low part's own overtones are added (the ear puts the missing bass back by itself).
    """
    def share(y):
        p, f = np.abs(np.fft.rfft(y)) ** 2, np.fft.rfftfreq(len(y), 1 / SR)
        return float(np.sum(p[f > 250]) / (np.sum(p) + 1e-12))
    if share(x) >= least:
        return x
    low = unit(band(x, 24, 260))
    over = unit(band(np.tanh(low * 5) + 0.5 * np.abs(low), 260, 1500)) * np.max(np.abs(x))
    for g in np.arange(0.1, 1.6, 0.1):
        y = x + over * g
        if share(y) >= least:
            break
    return y


def finish(x, want, top=0.8):
    """Evened out to `want` loudness and kept under the ceiling, with clean ends."""
    x = small_speakers(band(x, 24, 17500))
    n = len(x)
    a, b = min(n, int(0.002 * SR)), min(n, int(0.04 * SR))
    for _ in range(5):
        x = limit(x * 10 ** ((want - lufs(x)) / 20), top)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


class Mix:
    """A sound being put together: each `add` is one layer, with the words J reads beside it."""

    def __init__(self, name, dur, hit=0.0):
        self.name, self.x, self.words, self.hit = name, np.zeros(len(secs(dur))), [], hit
        h = 17
        for ch in name:
            h = h * 31 + ord(ch) & 0x7FFFFFFF
        self.r = np.random.default_rng(h)

    def add(self, words, what, at=0.0, gain=1.0):
        lay(self.x, what, at, gain)
        if words and words not in self.words:
            self.words.append(words)
        return self

    def drive(self, k):
        self.x = np.tanh(unit(self.x) * k) / np.tanh(k)
        return self

    def place(self, t60, mix, more=0.5, dull=0.6):
        self.x = place(self.r, self.x, t60, mix, more=more, dull=dull)
        return self
