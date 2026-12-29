"""Measure a one-degree pan in exported images against the camera projection."""
from argparse import ArgumentParser
from io import BytesIO
import json
from math import radians, tan
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from PIL import Image

from check_film_frames import exposure


def load(folder, tier, source, name, angle):
    with ZipFile(folder / f"{tier}-{name}.zip") as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        p = json.loads(z.read("project.sitara-film"))
        assert p["source"] == source
        assert m["frame"] == p["frame"] and p["frame"].get("shutter", 0) == angle
        assert m["frame"]["fps"] == [20, 1] and m["frame"]["sensor"] == 36
        assert m["count"] == 1 and not m["events"]
        a, b = p["cameras"][0]["keys"]
        assert (a["tick"], b["tick"], a["pan"], b["pan"]) == (1198, 1199, 0, 1)
        assert a["focal"] == b["focal"] == 35
        assert a["curve"] == "linear"
        frame, = m["frames"]
        exposure(frame, angle, 20, 1, 1199)
        with Image.open(BytesIO(z.read("frames/000000.png"))) as image:
            assert image.size == (960, 540)
            return np.array(image.convert("RGB"), dtype=np.float32)


def check(folder, tier):
    data = json.loads((folder / f"{tier}-initial.json").read_bytes())

    def take(name, angle):
        return load(folder, tier, data["film"]["source"], name, angle)

    def energy(x):
        return np.mean(np.abs(np.diff(x, axis=1)))

    # Look near the optical centre. Compare horizontal travel, not the
    # smaller perspective change near the corners of the rectilinear lens.
    ref = take("freeze", 0).mean(axis=2)[80:460]
    centre = ref[:, 340:620]
    last = energy(centre)
    for name, angle in (("quarter", 90), ("half", 180), ("wide", 270), ("full", 360)):
        frame = take(name, angle)
        if angle == 180:
            assert np.array_equal(frame, take("reuse", 180))
            half = frame
        window = frame.mean(axis=2)[80:460, 340:620]
        # Find the best integral-pixel displacement relative to zero angle.
        shifts = range(-20, 21)
        residual = [np.abs(window-ref[:, 340-i:620-i]).mean() for i in shifts]
        actual = shifts[int(np.argmin(residual))]
        expected = 960*35/36*tan(radians(angle/720))
        value = energy(window)
        print(tier, name, "horizontal shift", actual, "expected", round(expected, 3),
              "px, mean absolute horizontal gradient", round(float(value), 3))
        assert abs(actual-expected) < 1.6
        assert value < last
        last = value
    glass = take("glass", 180)
    assert np.ptp(glass, axis=2).max() <= 1
    assert np.std(glass) > 8 and np.mean(glass) < .88*np.mean(half)
    print(tier, "aperture, one stop down, monochrome and exact cache reuse passed")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("tiers", nargs="*", default=["gl", "gpu"])
    args = parser.parse_args()
    for backend in args.tiers:
        check(args.directory, backend)
