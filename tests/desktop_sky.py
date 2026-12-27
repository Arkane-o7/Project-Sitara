"""Test the known clear patches in the 16:9 V07 and V11 probe shots."""
from pathlib import Path
from statistics import mean
import subprocess
import sys


def sample(folder,n,x,y,w,h):
    path=folder/f"sitara-{n:02}.png"
    width,height=map(int,subprocess.check_output(["magick","identify","-format","%w %h",path]).split())
    assert width*9==height*16,"Sky reference requires a 16:9 field of view"
    x,w=round(x*width/1280),round(w*width/1280)
    y,h=round(y*height/720),round(h*height/720)
    pixels=subprocess.check_output(["magick",path,
        "-crop",f"{w}x{h}+{x}+{y}","+repage","-depth","8","rgb:-"])
    assert len(pixels)==w*h*3
    return tuple(round(mean(pixels[i::3]),2) for i in range(3))


def check(folder):
    upper=sample(folder,7,1150,16,108,50)
    lower=sample(folder,7,1150,512,108,92)
    space=sample(folder,11,821,2,150,29)
    earth=sample(folder,11,821,560,150,70)
    print(folder,'pad sky',upper,lower,'space and Earth',space,earth)
    assert upper[2]>24 and lower[2]>upper[2]+5,"Missing sky gradient"
    assert lower[2]>lower[0]+12 and upper[1]>4,"Unlit pad sky"
    assert max(space)<30 and earth[2]>space[2]+15,"Missing limb"


if __name__=='__main__':
    for name in sys.argv[1:]:
        check(Path(name))
