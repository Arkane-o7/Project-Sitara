"""Verify Director WAVs outside the browser from measured profiles and recording metadata."""
import argparse
from fractions import Fraction
import io
import json
import math
from pathlib import Path
import wave
from zipfile import ZipFile

import numpy as np


def arrival(state):
    # Independent fixed-point travel time, rotating model-local ENU at the pad.
    x, y, z = state["range"]["optical"]["pier"]
    c, s = math.cos(state["railYaw"]), math.sin(state["railYaw"])
    d = (c*x-s*y, s*x+c*y, z)
    sound = state["padSound"]
    t = math.hypot(*d)/sound
    for _ in range(10):
        t = math.hypot(*(dist-w*t for dist, w in zip(d, state["padWind"])))/sound
    return t


def inspect(path):
    stems = {}
    with ZipFile(path) as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        p = json.loads(z.read("project.sitara-film"))
        assert p["listener"] == m["listener"]
        assert p["speeds"] == m["speeds"] and p["cuts"] == m["cuts"]
        start, end = m["start"], m["end"]
        assert [start, end] == [p["output"]["start"], p["output"]["end"]]
        n, d = m["frame"]["fps"]
        duration = sum(Fraction(1, 20) / Fraction(
            str(next(k["rate"] for k in reversed(p["speeds"]) if k["tick"] <= tick))
        ) for tick in range(start, end))
        length = Fraction(math.ceil(duration*n/d)*d, n)
        samples = math.floor(length*48000 + Fraction(1, 2))
        assert m["samples"] == samples
        active = math.floor(duration*48000 + Fraction(1, 2))
        for record in m["tracks"]:
            name = record["name"]
            with wave.open(io.BytesIO(z.read(name+".wav"))) as file:
                assert file.getnframes() == record["samples"] == samples
                assert file.getframerate() == 48000 and file.getnchannels() == 2 and file.getsampwidth() == 2
                x = np.frombuffer(file.readframes(samples), dtype="<i2").reshape((-1, 2))
                assert max(abs(int(x.min())), abs(int(x.max()))) / 32768 == record["peak"] < 1
                assert not np.any(x[active:]) and record["padding"] == samples-active
                stems[name] = x
        assert sorted(stems) == ["ambience", "breathing", "engines", "mix", "structure", "vent"]
        assert np.any(stems["mix"]) and np.any(stems["ambience"])
    return m, stems


def check(folder, tier):
    def load(name):
        return inspect(folder / f"{tier}-{name}.zip")

    original = json.loads((folder / f"{tier}-start.json").read_bytes())
    delay = arrival(original)
    single, fixed = load("single")
    assert len(single["cuts"]) == 1
    for name, speed in [("cut", 1), ("slow", .5), ("fast", 2)]:
        m, tracks = load(name)
        assert m["listener"] == "range" and len(m["cuts"]) == 3
        assert not np.any(tracks["breathing"]) and not np.any(tracks["structure"])
        if speed == 1:
            for key, x in fixed.items():
                assert np.array_equal(x, tracks[key]), f"{key} changed at a fixed microphone cut"
        t0 = next(e["sample"] for e in m["events"] if e["kind"] == "ignition")
        assert t0 == 4800
        motion = np.nonzero(tracks["engines"])[0]
        assert len(motion) > 100
        err = motion[0] - (4800 + 48000*delay/speed)
        assert abs(err) <= 2, err
        print(tier, name, "solver", round(delay, 9), "arrival sample", motion[0], "error", round(err, 3))
    seat, cabin = load("seat")
    assert seat["listener"] == "cabin"
    assert seat["changes"][0]["cabin"] == 2
    assert np.any(cabin["structure"]) and np.any(cabin["breathing"]) and np.any(cabin["vent"])
    move, moving = load("move")
    assert move["listener"] == "camera"
    assert move["frame"]["fps"] == [24000, 1001]
    assert [c["sample"] for c in move["changes"]] == [0, 9600]
    engines = moving["engines"]
    assert np.any(engines[:9500]) and not np.any(engines[9600:19200])
    assert np.any(engines[20400:])
    print(tier, "fixed mix invariant, cabin vibration, breathing, vent and moving cut verified")
    return fixed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("tiers", nargs="*", default=["gl", "gpu"])
    args = parser.parse_args()
    first = None
    for tier in args.tiers:
        tracks = check(args.directory, tier)
        if first:
            for k, v in first.items():
                assert np.array_equal(v, tracks[k]), k
            print("Fixed location WAVs identical across rendering backends")
        first = tracks


if __name__ == "__main__":
    main()
