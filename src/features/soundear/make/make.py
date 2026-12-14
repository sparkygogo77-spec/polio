"""
SOUNDEAR: writes every sound, and the list of what each is made of.

Run (from the repo):  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --python src/features/soundear/make/make.py -- [word …]
Out:  public/sounds/ear/<thing>/<moment>.ogg (mono, 44.1 kHz, ready for the mod as they are) and src/features/soundear/made.json
Words after `--` make only the sounds whose name holds one of them; the rest of the list is kept.
"""
import json
import os
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import aud
import numpy as np
import dsp
import guns
import voices

ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "sounds", "ear")
LIST = os.path.join(HERE, "..", "made.json")


def main():
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    made = json.load(open(LIST, encoding="utf8")) if only and os.path.exists(LIST) else {}
    total = 0
    for thing, moment, want, build in voices.ALL + guns.ALL:
        key = f"{thing}/{moment}"
        if only and not any(w in key for w in only):
            continue
        m = build()
        x = dsp.finish(m.x, want)
        path = os.path.join(OUT, thing, moment + ".ogg")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if os.path.exists(path):
            os.remove(path)
        aud.Sound.buffer(x.astype(np.float32).reshape(-1, 1), dsp.SR).write(path, dsp.SR, aud.CHANNELS_MONO, aud.FORMAT_FLOAT32, aud.CONTAINER_OGG, aud.CODEC_VORBIS, 96000, 4096)
        back = aud.Sound(path).data()[:, 0]
        f = np.fft.rfftfreq(len(back), 1 / dsp.SR)
        p = np.abs(np.fft.rfft(back)) ** 2
        size = os.path.getsize(path)
        total += size
        made[key] = dict(s=round(len(x) / dsp.SR, 2), hit=m.hit, want=want, lufs=round(float(dsp.lufs(back)), 1), peak=round(float(np.max(np.abs(back))), 3), layers=m.words)
        # over 250 Hz is what a laptop speaker can play
        print("EAR %-26s %5.2f s %5.0f KB  loud %6.1f (want %5.1f) peak %.2f  middle %5.0f Hz  over 250 Hz %3.0f%%  layers %d" % (
            key, len(x) / dsp.SR, size / 1024, made[key]["lufs"], want, made[key]["peak"], np.sum(f * p) / np.sum(p), 100 * np.sum(p[f > 250]) / np.sum(p), len(m.words)))
    with open(LIST, "w", encoding="utf8", newline="\n") as fh:
        fh.write("{\n" + ",\n".join(f' {json.dumps(k)}: {json.dumps(made[k], ensure_ascii=False)}' for k in sorted(made)) + "\n}\n")
    print("EAR all together %.0f KB, %d sounds" % (total / 1024, len(made)))


try:
    main()
except Exception:
    traceback.print_exc()
    sys.exit(1)
