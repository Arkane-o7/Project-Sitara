"""Black-box checks on projected world features in the Mac game survey."""
from math import tan,asin,radians
from pathlib import Path
from statistics import mean
import subprocess
import sys


def frame(folder,index):
    b=subprocess.check_output(['magick',folder/f'survey-{index:02}.png','-depth','8','rgb:-'])
    assert len(b)==1280*720*3
    return lambda x,y:tuple(b[(y*1280+x)*3:(y*1280+x+1)*3])


def check(folder):
    f=640/tan(radians(36))
    for i in (3,7):
        rgb=frame(folder,i)
        # Compare along the actual projected extent of the old 10 m patch.
        errors=[]
        for y in range(68,647,2):
            n=1000+(360-y)*26500/f
            x=round(640+(-16828.3875-.003186*n+5400)*f/26500)
            errors.extend(abs(a-b) for a,b in zip(rgb(x-4,y),rgb(x+4,y)))
        delta=mean(errors)
        print('Survey',i,'mean step at west edge',round(delta,2),'RGB code levels')
        assert delta<15,'Visible edge of the local raster'
    # Image-space limb radius from the known 19,000 km eye radius and 76° HFOV.
    # Use the lit east edge to include only a small contribution from the air.
    expected=640/tan(radians(38))*tan(asin(6378.1366/19000))
    for i in (5,8):
        rgb=frame(folder,i)
        edge=max(x for x in range(640,1280) if max(rgb(x,360))>65)-640
        print('Survey',i,'apparent limb',edge,'vs geometric disc',round(expected,2),'px')
        assert -4<edge-expected<8
    dark=frame(folder,2)
    light=frame(folder,6)
    for x in (44,813,1170):
        first=mean(sum(dark(x,y))/3 for y in range(64,670,10))
        later=mean(sum(light(x,y))/3 for y in range(64,670,10))
        print('Column',x,'dawn to day',round(first,1),round(later,1))
        assert 3<first<later-10
    # Independent eastern shore test at the SLP northing, held-out December
    # proxy 902 m from pad. Detect wet sand by its high RGB sum.
    focal=640/tan(radians(34))
    y=round(360+724.67*focal/2480)
    beach=640+(902-248.76)*focal/2480
    peaks=[]
    for row in range(y-14,y+15):
        profile=[(sum(light(x,row)),x) for x in range(809,990)]
        peaks.append(max(profile)[1])
    peak=sorted(peaks)[len(peaks)//2]
    residual=abs(beach-peak)*2480/focal
    print('Median bright surf',peak,'vs held-out',round(beach,2),'px, residual',round(residual,1),'m')
    assert residual<65
    # The survey holds either edge of a 0.53° disc in a 12.09° field.
    sky=frame(folder,4)
    assert min(sky(640,350))>150 and max(sky(640,32))<75


if __name__=='__main__':
    for folder in sys.argv[1:]:
        check(Path(folder))
