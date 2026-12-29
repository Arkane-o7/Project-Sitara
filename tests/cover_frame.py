"""Check the first inflated cover drogue and subsequent pair in daylight."""
from pathlib import Path
import argparse
from PIL import Image


def observe(path, pair):
    # Exclude the clock, telemetry, command trays, and the CM's hot skirt.
    with Image.open(path) as image:
        width,height=image.size
        top=.265 if width<height else .15
        points=[(x,y) for y in range(round(top*height),round(.47*height))
                for x in range(round(width*.31),round(width*.69))
                for r,g,b in (image.getpixel((x,y))[:3],)
                if r>146 and r>g*1.32 and r>b*1.8]
    area=len(points)/(width*height)
    sides=[sum(((x<width/2)==side) for x,_ in points) for side in (True,False)]
    print(path.name,len(points),round(area*1e6),sides)
    return area>4e-5 and (not pair or min(sides)>5)


def check(folder,desktop):
    outcomes=[]
    for pair in (False,True):
        if desktop:
            shots=[folder/('descent-05.png' if pair else 'descent-02.png')]
        else:
            shots=[folder/f'{tag}-{240078 if pair else 240046}.png' for tag in ('gpu','gl','touch','small')]
        outcomes.extend(observe(shot,pair) for shot in shots)
    assert all(outcomes),outcomes


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--desktop',action='store_true')
    args=parser.parse_args()
    check(args.folder,args.desktop)
