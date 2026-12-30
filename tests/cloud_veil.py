"""Check the dawn sky in a player-flown frame, at a fixed lens and tick.

Compare neighbouring rows above the water. A featureless clear sky can pass
an edge test alone, so also require lateral structure and a vertical gradient.
These thresholds describe rendered code values, not instrument readings.
"""
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image


def inspect(folder):
    history=json.loads((folder/'light.json').read_text())
    assert history[0]['tick']=='1268' and history[0]['met']==3.4
    with Image.open(folder/'piloted.png') as image:
        assert image.size==(1280,720)
        # Keep the mast and the remote lightning rod out of the sky region.
        rgb=np.asarray(image.convert('RGB'),dtype=float)[33:170,815:1197]
    r,g,b=rgb.transpose(2,0,1)
    y=r*.2126+g*.7152+b*.0722
    delta=np.abs(np.diff(y,axis=0))
    high=float(np.percentile(delta,99))
    curvature=float(np.mean(abs(np.diff(y,n=2,axis=0))))
    width=float(np.mean(np.std(y,axis=1)))
    gradient=float(y[-20:].mean()-y[:20].mean())
    print(folder.name,'99th step %.3f, second difference %.3f, lateral %.3f, rise %.3f'%
          (high,curvature,width,gradient))
    return high,curvature,width,gradient


def crossing(folder,tag):
    def sky(t):
        with Image.open(folder/f'{tag}-{t}.png') as image:
            assert image.size==(1280,720)
            rgb=np.asarray(image.crop((85,45,445,255)).convert('RGB'),dtype=float)
        r,g,b=rgb.transpose(2,0,1)
        return r*.2126+g*.7152+b*.0722

    for t in (2464,2500):
        # 0.1 s across the fade limit and then the centre of the layer.
        change=np.abs(sky(t+2)-sky(t))
        mean,p99=np.mean(change),np.percentile(change,99)
        print(tag,t,'change %.3f, 99th %.3f'%(mean,p99))
        assert mean<1 and p99<3,'upper cloud discontinuity'


if __name__=='__main__':
    results=[inspect(Path(sys.argv[1])/tag) for tag in ('gl','gpu')]
    for step,curve,width,rise in results:
        assert step<5 and curve<1.4,'thin horizontal lines near the horizon'
        assert 1.25<width<9,'featureless or excessive patches'
        assert 13<rise<45,'lost dawn gradient'
    assert abs(results[0][2]-results[1][2])<1.5
    if len(sys.argv)>2:
        for tag in ('gl','gpu'):
            crossing(Path(sys.argv[2]),tag)
