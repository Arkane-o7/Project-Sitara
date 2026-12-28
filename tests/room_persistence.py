"""Measure old digits lingering when a station receives a new frame."""
from math import sqrt
from pathlib import Path
from PIL import Image
import json
import sys


def rms(a, b):
    return sqrt(sum((i-j)**2 for i,j in zip(a,b))/len(a))


def measure(directory):
    root=Path(directory)
    # The first receipt and the later snapshot have identical pilot states,
    # lens, pose and atlas. Any changed ink is a rendering difference.
    shots=[root/f'room-{i}' for i in (133,134,135)]
    stale,first,steady=(json.loads(s.with_suffix('.json').read_text()) for s in shots)
    assert stale['netTick']=='130750' and first['netTick']=='195530'
    for field in ('state','direction','eye','atlas','netTick','netAge'):
        assert first[field]==steady[field],field
    # Interior of the orbital radio footer, clear of screen edges and the
    # moving operators. Normalized for both supported 16:9 room probes.
    for name,rect in [('packet',(.267,.755,.396,.832)), ('age',(.41,.748,.497,.818))]:
        samples=[]
        for path in shots:
            with Image.open(path.with_suffix('.png')) as source:
                w,h=source.size
                box=tuple(round(n*s) for n,s in zip(rect,(w,h,w,h)))
                samples.append(source.convert('L').crop(box).tobytes())
        old,changed,settled=samples
        signal=rms(old,settled)
        error=rms(changed,settled)
        print(name,'rms change %.2f, residual %.2f, fraction %.3f'%(signal,error,error/max(signal,.1)))
        assert signal>4,(name,'missing change')
        assert error<.05*signal,(name,'previous digits persist')


if __name__=='__main__':
    measure(sys.argv[1])
