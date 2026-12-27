"""Repeat the site comparison with locally viewed reference photographs only.

Pass the ISRO P20 and P21 images in order followed by survey output directories.
No photograph, derivative image, textures or geometry are produced by this tool.
"""
import argparse
import math
from pathlib import Path
from PIL import Image, ImageOps
import numpy as np

from quiet import defer_heavy_job


def rate(path,n):
    # G34 is from 2023. Colour is a diagnostic, not an identification of plants.
    with Image.open(path) as im:
        p=np.asarray(ImageOps.fit(im.convert('RGB'),(1280,720),method=Image.Resampling.LANCZOS)).astype(float)
    r,g,b=p.transpose(2,0,1)
    green=(g-r>np.maximum(1.4,r*.025))&(g>b*.967)
    regions=([(24,270,345,400),(935,274,1230,400),(35,385,350,515),(956,390,1220,515)]
             if n==12 else [(24,356,358,432),(905,351,1228,430),(264,382,382,484),(880,379,975,452)])
    return np.array([100*green[t:b,l:r].mean() for l,t,r,b in regions])


def lens():
    from pad_survey import measure,fit,DIMS
    _,(tips,feet,lower,upper)=measure(Path('build/assets/pad.glb'))
    c,s=math.cos,math.sin

    def enu(x,y,z):
        return np.array([(x-y)*2**-.5,(x+y)*2**-.5,z])
    for i in (20,21,25):
        (f,d,h,az,el,roll,ex),err=fit(i,[(0,0,0),(0,0,43.5)]+tips+feet+upper[2:])
        eye=enu(ex,-d,h)
        aim=enu(s(az)*c(el),c(az)*c(el),s(el))
        up=enu(c(az)*s(roll)-s(az)*s(el)*c(roll),-s(az)*s(roll)-c(az)*s(el)*c(roll),c(el)*c(roll))
        print(i,eye.round(5),aim.round(8),up.round(8),round(math.degrees(2*math.atan(DIMS[i][0]/(2*f))),6),
              'rms',np.mean((err**2).sum(axis=1))**.5)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('photos',nargs=2,type=Path)
    parser.add_argument('survey',nargs='+',type=Path)
    args=parser.parse_args()
    defer_heavy_job()
    lens()
    for i,image in enumerate(args.photos,12):
        reference=rate(image,i)
        print(image.name,reference.round(1))
        for folder in args.survey:
            actual=rate(folder/f'survey-{i}.png',i)
            print(folder,actual.round(1),'mean abs %.2f pp'%np.mean(abs(actual-reference)))


if __name__=='__main__':
    main()
