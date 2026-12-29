"""Measure the two previously unlit parts of the Director ground exercise.

Use the unmodified 1366 by 768 screenshots from GROUND=1 film-crew.mjs.
The luma window excludes the controls. These are visibility regressions,
not a photometric calibration of the real scene.
"""
from pathlib import Path
import argparse
import numpy as np
from PIL import Image


def verify(path):
    with Image.open(path) as im:
        assert im.size == (1366, 768), im.size
        field = np.asarray(im.convert('L'))[63:575, 93:985]
    median = float(np.median(field))
    black = (field < 23).mean()
    bright = (field > 245).mean()
    print(f'{path.name} median {median:.0f}, dark {black:.1%}, near white {bright:.1%}')
    assert 45 < median < 185 and black < .32 and bright < .08, path


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('folder', type=Path)
    args.add_argument('--tier', choices=('gl', 'gpu'))
    opt = args.parse_args()
    for tier in ([opt.tier] if opt.tier else ['gl', 'gpu']):
        for name in ('junction', 'approach-2'):
            verify(opt.folder / f'{tier}-{name}.jpg')
