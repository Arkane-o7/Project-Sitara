"""Compare the photographed foreground lattice to the actual deployed mesh.

Use the G05 camera fitted to the launch vehicle only. All coordinates below
are in the original 3840 x 2160 image. See research/pad.md for limitations.
"""
from pathlib import Path
import json
import sys

import numpy as np
from profile import read
from yard_scene import ALIGNMENT, BASE, turn, rot
from stack_survey import project, SIZE

# Only the first two crosses constrain the pitch. Reserve crosses 3/4 and
# the upper and lower joints of the first three intermediate posts.
PITCH=np.array([[1819,966],[1924,1003]])
CHECK=np.array([[2028,1036],[2134,1074],
                [1869,930],[1979,963],[2074,996],
                [1869,1034],[1976,1069],[2071,1105]])
SPAN=452.  # Width of the visible run of four cells, uncertainty ~10 px


def nodes(folder,tier,snapshot):
    parts=json.loads((folder/'assembly.json').read_text())['parts']
    pin=next(np.array(p['pivot_enu']) for p in parts if p['id']=='AP2.B')
    poses=snapshot['state']['yard']['platforms']
    q=next(p['rotation'] for p in poses if p['id']=='AP2.B')
    assert int(snapshot['state']['tick'])==8625
    x,y,z,a=ALIGNMENT.at(0.)
    vertices=read(folder/('pad'+tier+'.glb'))['AP2.B','swing']
    pts=np.array([turn(-a,rot(q,v-pin)+pin-(x,y,z-BASE)) for v in vertices])
    # A square post has identical XY at its two ends. Group exported
    # corners, not nominal design coordinates or the expected photo pixels.
    buckets={}
    for u,v,w in pts:
        if u<6 or v>11:continue
        buckets.setdefault((round(float(u),3),round(float(v),3)),[]).append(float(w))
    ends=[]
    for (u,v),zs in buckets.items():
        if 1.85<max(zs)-min(zs)<2.6:
            ends.append((u,v,min(zs),max(zs)))
    posts=[]
    for p in sorted(ends,key=lambda q:q[1]):
        if not posts or p[1]-posts[-1][0][1]>.3:posts.append([])
        posts[-1].append(p)
    assert len(posts)>=5,[len(t) for t in posts]
    for post in posts[:5]:
        # The long box chords also share two XY pairs at the two ends.
        # Only the upright has corners on both transverse edges.
        post[:]=[q for q in post if q[1] in (post[0][1],post[-1][1])]
        assert len(post)==4,post
        assert abs(np.ptp([p[0] for p in post])-np.ptp([p[1] for p in post]))<.002
    c=np.array([np.mean(post,axis=0) for post in posts[:5]])
    lower,upper=c[:,[0,1,2]],c[:,[0,1,3]]
    crosses=(upper[:-1]+lower[1:])*.5
    return np.vstack((crosses,upper[1:4],lower[1:4]))


def review(folder,record):
    data=json.loads(record.read_text())
    for tier in ('','-low'):
        points=nodes(folder,tier,data)
        cam=data['cameras'][tier or 'high']
        xy=project(points,cam,SIZE)
        residuals=np.linalg.norm(xy-np.vstack((PITCH,CHECK)),axis=1)
        print(tier or 'High','pitch fit',residuals[:2].round(2).tolist(),
              'held points',residuals[2:].round(2).tolist())
        med=100*np.median(residuals[2:])/SPAN
        peak=100*residuals[2:].max()/SPAN
        print('Visible brace run, median %.2f%% peak %.2f%%. %s'%
              (med,peak,'Inside project targets' if med<=1 and peak<=2 else 'Unverified'))
        print('Projected',xy.round().astype(int).tolist())


if __name__=='__main__':
    review(Path(sys.argv[1]),Path(sys.argv[2]))
