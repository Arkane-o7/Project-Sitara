"""Compare a 730-pixel geocentric disc with SVS frame 8750, X13.

The reference stays outside Git. No rotation, exposure or registration
is fitted to the render. Both cameras are on the Earth-Moon line with
celestial north up. Aperture alone matches the measured image circle.
"""
import argparse
from pathlib import Path
from PIL import Image
import numpy as np


def read(file):
    with Image.open(file) as im:
        assert im.size==(730,730),file
        return np.asarray(im.convert('RGB'),np.float64)


def compare(original,case):
    ref=original.mean(axis=2)
    sim=case.mean(axis=2)
    y,x=np.indices(sim.shape)
    inner=np.hypot(y-364.5,x-364.5)<314
    day=inner&(ref>60)
    night=inner&(ref<30)
    # Find the terminator across the lit centre of the globe for both
    # views. A 45/255 contour avoids treating earthshine as direct light.
    def edges(values):
        mask=(values>45)&inner
        return np.max(mask[140:590]*x[140:590],axis=1)
    edge=np.median(np.abs(edges(sim)-edges(ref)))
    visible=inner&(ref>68)&(sim>45)
    # Compare broad surface markings after separating the relief. The
    # sign of this offset also catches east/west or pole-angle mistakes.
    gradient=lambda a:a-.25*sum(np.roll(a,shift,axis=axis) for axis in (0,1) for shift in (-5,5))
    a,b=gradient(sim),gradient(ref)
    pixels=np.flatnonzero(visible)[::3]
    template=b.ravel()[pixels]
    def score(i,j):
        sample=a.ravel()[pixels+i*730+j]
        return (template*sample).mean()/np.sqrt((template**2).mean()*(sample**2).mean())
    corr,dy,dx=max((score(i,j),i,j) for i in range(-6,7) for j in range(-6,7))
    day_error=np.mean(np.abs(sim[day]-ref[day]))
    night_error=np.mean(np.abs(sim[night]-ref[night]))
    print('Disc edge median',edge,'px. Detail correlation',round(corr,4),'at',dx,dy,
          'day/night error',round(day_error,3),round(night_error,3))
    for label,mask in [('Day',day),('Night',night)]:
        print(label,'RGB reference',original[mask].mean(axis=0).round(1),'sample',case[mask].mean(axis=0).round(1))
    return edge,corr,dx,dy,day_error,night_error


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference',type=Path)
    parser.add_argument('views',type=Path)
    args=parser.parse_args()
    ref=read(args.reference)
    for tier in ('gl','gpu'):
        print(tier)
        edge,corr,dx,dy,day,night=compare(ref,read(args.views/(tier+'.png')))
        assert edge<=5 and corr>.75 and abs(dx)<=1 and abs(dy)<=1
        assert day<11 and night<9
