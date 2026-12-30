"""Check the horizon in the guided workshop insertion at 696.4 seconds."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def sample(path):
    with Image.open(path) as shot:
        rgb = np.array(shot.convert("RGB"), dtype=np.float32)
    # A column beyond the left end of the stack, clear of telemetry.
    h, w = rgb.shape[:2]
    strip = rgb[:, int(.24*w):int(.29*w)]
    blue = strip[:, :, 2].mean(axis=1)
    sky = blue[int(h*.135):int(h*.18)].mean()
    ground = blue[int(h*.64):int(h*.735)].mean()
    horizon = np.flatnonzero(blue[int(h*.16):int(h*.74)] > 48)
    assert len(horizon), (path, "Earth entirely below frame")
    row = .16 + horizon[0]/h
    print(path.name, "sky", round(float(sky), 1), "Earth", round(float(ground), 1),
          "first blue row", round(row, 3))
    assert ground > 55 and sky < 35 and .17 < row < .54, path
    return row


def check(root):
    for tier in ("gpu", "gl"):
        coast, restored = (sample(root / f"{tier}-{name}.png") for name in ("coast", "restored"))
        assert abs(coast-restored) < .004, tier


if __name__ == "__main__":
    check(Path(sys.argv[1]))
