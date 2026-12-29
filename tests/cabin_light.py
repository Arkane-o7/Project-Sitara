"""Pixel checks on constant-lens cabin views around ignition and ejection."""
from pathlib import Path
import json
import sys
import subprocess
from PIL import Image
from scipy.spatial.transform import Rotation
import numpy as np


def uncover():
    # Project the two nominal ±2.16 m skirt crossings onto the detached
    # motor's axis with independent native poses. The tiny residual from
    # using an untilted cylinder must not move an edge by a whole frame.
    lines=['read','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','advance 4635 0']
    data=subprocess.check_output(['build/native/pilot'],text=True,input='\n'.join(lines)+'\n')
    states=list(map(json.loads,data.splitlines()))
    assert all(r['result']==0 for r in states)
    state=states[-1]['state']
    shroud=next(p for p in state['parts'] if p['id']=='ES')
    def turn(q):return Rotation.from_quat(q[1:]+q[:1])
    fractions=[]
    for x in [-2.16,2.16]:
        base=turn(state['q']).apply([x,0,38.33] - np.array(state['com']))+state['r']
        height=turn(shroud['q']).inv().apply(base-shroud['r'])[2]+shroud['station'][2]
        fractions.append((34.44+.21-height)/.42)
    assert all(0<f<1 for f in fractions)
    return fractions


def check(folder,tier):
    def shot(label,view='cabin'):
        return np.array(Image.open(folder/f"{tier}-{view}-{label}.png").convert("RGB"),dtype=float)

    rows=json.loads((folder/f"{tier}.json").read_text())
    poses={r["label"]:r for r in rows if r["m"]=="cabin"}
    before=shot(1199)
    h,w=before.shape[:2]

    def lining(image):
        # Clear of both side helmets. Use both shoulders of the pressure shell.
        top=image[int(.04*h):int(.18*h)]
        return np.concatenate([top[:,int(.025*w):int(.17*w)],top[:,int(.83*w):int(.975*w)]],axis=1)

    for tick in [1200,1220,3000]:
        delta=np.abs(lining(shot(tick))-lining(before)).mean(axis=(0,1))
        print(tier,tick,"mean absolute change in RGB on covered liner",delta.round(3))
        assert max(delta)<8, "external engine flash entered the covered pressure shell"
    assert poses[1199]["lamp"]==0 and poses[1220]["lamp"]>0
    assert np.abs(shot(1220)-shot("reverse")).mean()<1
    assert np.abs(shot(1220)-shot(1220,"free")).mean()>15
    for t in [1199,1200,1220,3000,4625,4626]:
        assert poses[t]['cabin']['transmission']==[0,0]
    assert not poses[4626]['shroud']
    np.testing.assert_allclose(poses[4635]['cabin']['transmission'],uncover(),atol=.001,rtol=0)
    for t in [4640,4700,9000]:
        assert poses[t]['cabin']['transmission']==[1,1]
    assert poses[1220]['cabin']['light']==[[0,0,0],[0,0,0]]
    assert max(max(side) for side in poses[9000]['cabin']['light'])>0
    print(tier,'covered at release, clear later, rear lights isolated and reverse seek stable')


for mode in sys.argv[2:] or ['gl','gpu']:
    check(Path(sys.argv[1]),mode)
