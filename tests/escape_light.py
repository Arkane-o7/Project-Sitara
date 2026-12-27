"""Inspect linear distance continuity and display contrast in live escape renders.

These are review thresholds for the current locked chase lenses, not measured
surface reflectances. Always inspect the contact sheets in both clients too.
"""
import argparse
from pathlib import Path
from statistics import median
from PIL import Image

def y(rgb):
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]

def sample(file):
    pic=Image.open(file).convert("RGB")
    w,h=pic.size
    assert w>=1024 and h>=576
    return lambda x,t:pic.getpixel((round(x*w),round(t*h)))

def check(name,coast,climb,turn):
    body=sample(coast)
    ship=sorted(y(body(.475+x*.001,.639+t*.003)) for x in range(48) for t in range(12))
    sky=median(y(body(.407,t*.003+.639)) for t in range(12))
    # At +4.15 s look downstream of the grid fins, clear of the HUD.
    stream=sample(climb)
    blank=longest=0
    for t in range(482,820,2):
        patch=[stream(.463+x*.001,t*.001) for x in range(75)]
        # Scattering is warm relative to this view of the blue sky or water.
        blank=blank+1 if sum(r>55 and r>b*.72 for r,g,b in patch)<3 else 0
        longest=max(blank,longest)
    centre=median(ship)
    detail=ship[-len(ship)//10]-ship[len(ship)//10]
    print(name,'luma median %.1f / background %.1f / p90-p10 %.1f / longest gap %.1f%%'%
          (centre,sky,detail,.2*longest))
    # Five seconds into shroud jettison the camera is inside dissipating
    # exhaust. Look for the shield-to-background boundary in this view.
    free=sample(turn)
    region=sorted(y(free(.418+x*.002,.355+t*.005)) for x in range(82) for t in range(74))
    contrast=region[-len(region)//12]-region[len(region)//12]
    print(name,'post-separation p92-p08 %.1f'%contrast)
    return 49<centre<160 and centre-sky>13 and detail>7 and longest<=13 and contrast>26

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--mac',type=Path,default=Path('artifacts/ue/offscreen/escape'))
    parser.add_argument('--low',type=Path,default=Path('artifacts/ue/offscreen/escape-low-1024x576'))
    parser.add_argument('--web',type=Path,default=Path('artifacts/escape/web'))
    opt=parser.parse_args()
    results=[check(name,folder/'escape-13.png',folder/'escape-12.png',folder/'escape-17.png')
             for name,folder in [('Mac High',opt.mac),('Mac Low',opt.low)]]
    results.extend(check(tag,opt.web/(tag+'-coast.png'),opt.web/(tag+'-climb.png'),opt.web/(tag+'-turn.png'))
                   for tag in ['gpu','gl'])
    assert all(results),results
