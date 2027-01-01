"""Bake 50 Hz mouth controls from original recordings before Godot compresses them."""
import json
import wave
from pathlib import Path
import numpy as np


def track(path):
    with wave.open(str(path), 'rb') as src:
        assert src.getsampwidth() == 2 and src.getnchannels() == 1, path
        rate = src.getframerate()
        samples = np.frombuffer(src.readframes(src.getnframes()), dtype='<i2') / 32768.
    frames = []
    for start in range(0, len(samples), round(rate * .02)):
        v = samples[start:start+int(rate*.024)]
        power = np.dot(v, v)
        if power < .000004 * len(v):
            frames.append([0, 0])
            continue
        change = np.diff(v)
        t = np.clip((np.dot(change, change) / power - .01) / .18, 0., 1.)
        rounding = 1. - t*t*(3. - 2.*t)
        level = min(1., np.sqrt(power / len(v))*8.)*(.56+.44*rounding)
        frames.append([round(level*255), round(level*rounding*255)])
    assert frames, path
    return frames + [[0, 0]]


if __name__ == '__main__':
    folder = Path('voice')
    tracks = {p.stem: track(p) for p in sorted(folder.glob('*.wav'))}
    assert tracks
    (folder/'mouth.bin').write_text(json.dumps(tracks, separators=(',', ':')))
    print('Mouth tracks', len(tracks))
