"""Compare clean entry and recovery views. Both folders come from return-light.mjs."""
from pathlib import Path
import sys
import json
import numpy as np
from PIL import Image


def pixels(folder, tag, scene):
    a = np.asarray(Image.open(folder/(tag+'-'+scene+'.png')).convert('RGB'), dtype=float)
    return a, a[:,:,0]*.2126+a[:,:,1]*.7152+a[:,:,2]*.0722


def luminance(y, box):
    x0,x1,y0,y1 = np.round(box).astype(int)
    assert 0 <= x0 < x1 <= y.shape[1] and 0 <= y0 < y1 <= y.shape[0]
    return np.quantile(y[y0:y1,x0:x1], [.1,.5,.9,.99])


def compare(previous, current):
    for tag in ['gl', 'gpu']:
        before,after=[json.loads((root/(tag+'.json')).read_text()) for root in (previous,current)]
        for name,scenario in before.items():
            view=after[name]
            for key in ['state','eye','optics','box']:
                assert scenario[key]==view[key], (tag,name,key)
            old,y0=pixels(previous,tag,name)
            new,y=pixels(current,tag,name)
            mae=np.abs(new-old).mean()
            ref=luminance(y0,view['box'])
            low,mid,high,bright=luminance(y,view['box'])
            print(tag,name,'p10/50/90/99',*(round(x,1) for x in (low,mid,high,bright)),
                  'p90 change',round(high-ref[2],1),'MAE',round(mae,2))
            if name=='day':
                assert mae<.35 and y.mean()>100
                continue
            if name=='interface':
                assert mid>=12 and high>=48 and high>ref[2]+30, 'shield at interface unreadable'
            if name=='heat':
                assert abs(high-ref[2])<30 and bright<245, 'plasma lost detail'
            if name=='float':
                assert 82<=high<=158 and high>ref[2]+16 and low<36, 'night contrast'
                assert 9<y.mean()<55, 'keep a dark sea'
            assert np.count_nonzero(y>=253)/y.size<.004, 'blown highlights'
            assert 0<view['lighting']['moon']['fraction']<.6
            assert view['lighting']['moon']['key']>0
            if name in ('rig','splash','float'):
                assert view['lighting']['flood']==0, 'pad light at sea'


if __name__=='__main__':
    compare(Path(sys.argv[1]), Path(sys.argv[2]))
