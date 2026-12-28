"""Independent 2014 wall check using the projector quad, ignoring cutaway foreground."""
from pathlib import Path
import json
import sys
import numpy as np

# F29, full 2200 x 1329 original. Image coordinates are relative to (207,42).
# The four outer active-picture corners establish the plane. No clock is used
# in this fit. The labels/podium and foreground reflections obscure some edges.
WALL=[(-8.044,5.148),(8.044,5.148),(-8.044,2.862),(8.044,2.862)]
PHOTO=[(38,78),(1188,96),(52,251),(1185,250)]
CLOCKS=[(74,57),(235,58),(328,60),(476,62),(807,69),(945,72),(1026,74),(1168,78)]


def plane():
    rows=[]
    values=[]
    for (x,y),(u,v) in zip(WALL,PHOTO):
        rows.extend([[x,y,1,0,0,0,-x*u,-y*u],[0,0,0,x,y,1,-x*v,-y*v]])
        values.extend([u,v])
    return np.append(np.linalg.solve(rows,values),1).reshape(3,3)


def compare(folder):
    room=next(p for p in json.loads((folder/'hall.json').read_text())['parts'] if p['id']=='MCC.Hall')
    transform=plane()
    gaps=[]
    for i,reference in enumerate(CLOCKS):
        x,_,z=room['sockets']['Clock'+str(i)]
        screen=transform@np.array([x,z,1.])
        pixel=screen[:2]/screen[2]
        gaps.append(np.linalg.norm(pixel-reference))
    print('F29 clocks, px',np.round(gaps,2))
    print('Median, max %, full 1150 px span',round(np.median(gaps)/11.5,3),round(max(gaps)/11.5,3))
    assert np.median(gaps)<=11.50 and max(gaps)<=23.00


if __name__=='__main__':compare(Path(sys.argv[1]))
