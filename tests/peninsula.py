"""Compare the new day/night crops with independent controls and the finer night layer."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from dawn import PLACES

root=Path(__file__).resolve().parents[1]
folder=Path(sys.argv[1]) if len(sys.argv)>1 else root/'build/web-data'
day=Image.open(folder/'peninsula.jpg')
assert day.size==(1920,1920) and day.mode=='RGB'
day=np.asarray(day)
night=np.fromfile(folder/'peninsula-night.bin',np.uint8).reshape(1920,1920)


def patch(lat,lon):
    # A C1 corner at (70 E,20 N), with 120 samples per degree.
    x,y=int((lon-70)*120),int((20-lat)*120)
    assert 3<=x<1917 and 3<=y<1917
    area=np.s_[y-3:y+4,x-3:x+4]
    return day[area].mean(axis=(0,1)),night[area].mean()


for name,at in PLACES.items():
    if at[0]>20:
        continue
    rgb,value=patch(*at)
    print(name,rgb.round(1),round(value,1))
    assert value>(45 if name=='Kochi' else 150)
    if name in ('Bengaluru','Madurai'):
        assert rgb[0]>60 and rgb[0]>rgb[2]+20
gulf,off=patch(8.7,78.7)
palk,dark=patch(9.7,79.7)
shoal,_=patch(9.15,79.55)
print('Gulf',gulf.round(1),'Palk',palk.round(1),'shoals',shoal.round(1))
assert max(off,dark)<5 and gulf[2]>gulf[0]+10
assert min(palk[1],shoal[1])>gulf[1]+25
assert patch(9.27,79.30)[0][0]>shoal[0]+25 and patch(9.09,79.74)[0][0]>shoal[0]+25
fine=np.fromfile(folder/'night.bin',np.uint8).reshape(960,2,960,2).mean(axis=(1,3))
coarse=night[240:1200,600:1560]
error=np.abs(fine-coarse)
print('Regional overlap mean absolute difference',error.mean(),'p99',np.quantile(error,.99))
assert error.mean()<1 and np.quantile(error,.99)<4
