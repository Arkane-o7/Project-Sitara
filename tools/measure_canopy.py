"""Recheck G103 colour repetitions in a local 848 by 478 frame, no tracing."""
import argparse

import numpy as np
from PIL import Image


def survey(im):
    """Count cycles of red minus green on rings inside the foreground dome."""
    t = np.arange(360) * np.pi / 180
    for radius in (.36, .49, .59, .8):
        x = np.rint(406 + 51 * radius * np.cos(t)).astype(int)
        y = np.rint(245 + 55 * radius * np.sin(t)).astype(int)
        colour = im[y, x, 0] - im[y, x, 1]
        series = np.fft.rfft(colour - colour.mean())
        peak = np.argmax(np.abs(series))
        yield radius, peak, abs(series[peak]) * 2 / len(t), np.angle(series[peak])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", help="IADT-02, at 61 seconds, full frame")
    args = parser.parse_args()
    with Image.open(args.image) as still:
        print(still.size)
        if still.width != 848 or still.height < 310:
            parser.error("Unexpected frame geometry")
        for r, n, amplitude, phase in survey(np.asarray(still.convert("RGB"), dtype=float)):
            print(f"{r:.2f} radius   {n:2d} pairs   {amplitude:.2f} amplitude   {phase:+.2f} rad")
