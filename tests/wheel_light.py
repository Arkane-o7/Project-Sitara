"""Matched bogie shots inside SVAB. No absolute lux inferred from screenshots."""
from pathlib import Path
from statistics import median
import subprocess
import sys


def read(file):
    data=subprocess.check_output(['magick',file,'-resize','1280x720!','-depth','8','rgb:-'])
    assert len(data)==1280*720*3
    def sample(x,y):
        pixels=[3*((y+j)*1280+x+i) for i in range(-5,6) for j in range(-5,6)]
        return tuple(median(data[p+k] for p in pixels) for k in range(3))
    cap=sample(596,530)
    outer=sample(598,422)
    dark=sample(543,493)
    road=sample(727,506)
    print(file.name,'bearing cover, wheel web, flange, floor',cap,outer,dark,road)
    # Both red bands must be legible without losing the dark separation.
    for colour in (cap,outer):
        r,g,b=colour
        assert 80<r<232 and r>max(g,b)+42 and r>dark[0]+52,(file,colour,dark)
    assert 65<road[0]<245 and road[0]>dark[0]+42,(file,road,dark)
    return cap[0]/road[0]


def daylight(file):
    data=subprocess.check_output(['magick',file,'-resize','1280x720!',
                                  '-crop','158x196+500+415','+repage','-depth','8','rgb:-'])
    red=[r for r,g,b in zip(data[::3],data[1::3],data[2::3]) if r>g+50]
    assert len(red)>7500,(file,'missing illuminated sidewall',len(red))
    clipped=sum(r>=253 for r in red)/len(red)
    print(file.name,'sunlit sidewall median red, fraction at white limit',median(red),round(clipped,4))
    assert 160<median(red)<251 and clipped<.045,(file,median(red),clipped)


if __name__=='__main__':
    files=list(map(Path,sys.argv[1:]))
    ratios=[read(f) for f in files]
    print('Cover/floor red channel',*(round(q,3) for q in ratios))
    assert len(ratios)>=2 and max(ratios)-min(ratios)<.4
    for f in files:
        daylight(f.with_name(f.name.replace('ground-42','ground-53').replace('move-08-0','move-08-2')))
