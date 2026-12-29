"""Seating, open door and tyre clearances through live approach samples."""
from pathlib import Path
import json
import sys
import numpy as np
from scipy.spatial.transform import Rotation
from profile import read
from portable import run


def rotate(p):
    q=p['q']
    return Rotation.from_quat(q[1:]+q[:1])


def check(pilot,folder):
    cmds=['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6','advance 2500 0','cmd 2500 3 1 5 57 5']
    ticks=[f'advance {n} 0' for n in range(2501,3060,5)]
    rows=run(pilot,cmds+ticks)[len(cmds)-1:]
    pivots={p['id']:p['pivot_enu'] for p in json.loads((folder/'recovery.json').read_text())['parts']}
    for tier in ('','-low'):
        mesh=read(folder/('recovery'+tier+'.glb'))
        crew=('REC.Head','REC.Suit','REC.Boot','REC.Thigh','REC.Knee','REC.Upper','REC.Fore','REC.Wheel','REC.Slide')
        points={part:np.unique([v for (p,l),g in mesh.items() if p==part for v in g],axis=0)-pivots[part]
                for part in pivots if part.startswith(crew)}
        arches=np.array(mesh['REC.Van','arch'])
        clearance,well=[],[]
        for k,row in enumerate(rows):
            rig={p['id']:p for p in row['state']['prep']['rig']}
            chassis=rig['REC.Van']
            inv=rotate(chassis).inv()
            def place(key):
                obj=rig[key]
                return (inv*rotate(obj)).apply(points[key])+inv.apply(np.subtract(obj['r'],chassis['r']))
            if k==0:
                for i in '123':
                    body=np.concatenate([place(p) for p in points if p.startswith(crew[:7]) and p.endswith(i)])
                    leg=np.concatenate([place('REC.Boot'+s+i) for s in 'LR'])
                    thigh=np.concatenate([place('REC.Thigh'+s+i) for s in 'LR'])
                    assert -.007<leg[:,2].min()-.505<.009
                    assert -.014<thigh[:,2].min()-.851<.009
                    assert 2.39-body[:,2].max()>.55
                    print(tier or 'high',i,'min boot, thigh, suit, toe reach, head margin',
                          *(round(float(q),4) for q in (leg[:,2].min(),thigh[:,2].min(),body[:,2].min(),
                                                        leg[:,1].max(),2.39-body[:,2].max())))
            for j,label in enumerate(('LR','RR','LF','RF')):
                tyre=place('REC.Wheel'+label)
                x,y,z=tyre.T
                cy=0 if j<2 else 3.488
                edge=arches[(abs(arches[:,1]-cy)<.48)&(arches[:,2]>.365)]
                radius=np.hypot(edge[:,1]-cy,edge[:,2]-.365).min()
                gaps=radius-np.hypot(y[z>=.365]-cy,z[z>=.365]-.365)
                clearance.append(gaps.min())
                well.append(abs(x).min()-abs(edge[:,0]).min())
        door=place('REC.Slide')
        print(tier or 'high','arch reserve, inside, open door leading edge',*(round(float(q),4) for q in
                    (min(clearance),min(well),door[:,1].max())),flush=True)
        assert min(well)>.01 and min(clearance)>.03
        assert 2.145-door[:,1].max()>1.005


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
