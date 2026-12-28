"""Measure change of target contrast in real 16:9 tracking camera renders."""
import sys
import json
from pathlib import Path
from PIL import Image,ImageStat

def contrast(file):
    with Image.open(file) as image:
        w,h=image.size
        assert 9*w==16*h
        # Central launch stack, away from labels, charts and clock.
        crop=image.crop((round(.39*w),round(.27*h),round(.61*w),round(.60*h)))
        return ImageStat.Stat(crop.convert("L")).stddev[0]

def check(root):
    if (root/'room-00.json').exists():
        shots={json.loads(t.read_text())['label']:t.with_suffix('.png') for t in root.glob('room-*.json')}
        paths=[[shots[name] for name in ('wx-plot','wx-veil','wx-check')]]
    else:
        paths=[[root/f'{tag}-remote-{p}.png' for p in ('front','core','clear')] for tag in ('gpu','gl')]
    for frames in paths:
        front,wet,dry=map(contrast,frames)
        print(root.name,frames[1].name,'front/core/clear',*(round(v,2) for v in (front,wet,dry)),
              'core to clear',round(wet/dry,3))
        # Luminance after different tone maps is not beam transmission.
        # A recognisable but attenuated target must return as the cell leaves.
        assert dry>14 and .05*dry<wet<.75*dry and wet<front and front<1.15*dry

if __name__=='__main__':
    assert len(sys.argv)>1
    for name in sys.argv[1:]:check(Path(name))
