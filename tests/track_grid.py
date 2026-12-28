"""Measure the marine grid in paired, same-tick HS.1 tracking views."""
from pathlib import Path
from PIL import Image
from statistics import median
import sys


def grid(path,compact=False):
    with Image.open(path) as image:
        w,h=image.size
        assert (w,h) in ((1312,738),(1120,630)),(w,h)
        # Sample only the ocean east of the fix. The 630 px browser
        # places the map at the left of the tabbed instrument panel.
        l,t,r,b=(.34,.42,.49,.67) if compact and h<711 else (.592,.32,.729,.53)
        pixels=image.convert('L').load()
        energy=[median(pixels[x,y] for y in range(int(t*h),int(b*h)))
                for x in range(int(l*w),int(r*w))]
    print(path.parent.name,path.name,'background / grid',median(energy),max(energy))
    return max(energy)-median(energy)


def shots(ue,web):
    base=grid(Path(web)/'track-stage.png',True)
    tested=grid(Path(ue)/'room-101.png')
    assert 10<base<60 and 10<tested<60,(base,tested)
    assert abs(tested-base)<20,(base,tested)


if __name__=='__main__': shots(*sys.argv[1:])
