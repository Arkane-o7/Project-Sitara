"""Measure joint closure and independent G135 side landmarks on the real export."""
import json
import math
from pathlib import Path
import sys
import numpy as np
from glove_fit import rotation
from portable import run
from profile import read
from recovery_scene import relative


def top(cloud):
    # G135 calibration on the frame, excluding the person and seat from the solve.
    yaw,tilt,roll=-.070,.030,.04032
    u=np.array([math.sin(yaw),-math.cos(yaw),0.])
    f=np.array([math.cos(yaw)*math.cos(tilt),math.sin(yaw)*math.cos(tilt),-math.sin(tilt)])
    d=cloud-[-2.4,.054,.46]
    vertical=math.sin(roll)*u-math.cos(roll)*np.cross(u,f)
    project=lambda v:np.einsum('ij,j->i',d,v)
    assert np.isfinite(d).all()
    return round(float(np.min(232.03+751.7*project(vertical)/(2.41+project(f)))),2)


def check(pilot,folder):
    state=run(pilot,['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6','advance 1045 0'])[-1]['state']
    assert state['prep']['crew'][0]['step']=='charging'
    poses={p['id']:p for p in state['prep']['rig']}
    info={p['id']:p for p in json.loads((folder/'recovery.json').read_bytes())['parts']}
    for suffix in ('','-low'):
        data=read(folder/('recovery'+suffix+'.glb'))
        def points(name,layer):
            key='REC.'+name
            a=poses[key]
            return rotation(a['q']).apply(np.asarray(data[key,layer])-info[key]['pivot_enu'])+a['r']
        def upper(part,layer):
            return min(top(points(key[4:],layer)) for key in poses
                       if key.startswith('REC.'+part) and key.endswith('1'))
        v=[upper(*pair) for pair in [('Suit','helmet'),('Knee','leg'),('Boot','boot'),('Fore','glove')]]
        print(suffix or 'high','side crop px, helmet, knee, boot, glove',v,flush=True)
        # Approximate real picks, including a glove partly above the crop.
        # Compare to the pre-split figure in the very same calibrated view.
        assert all(abs(a-b)<tol for a,b,tol in zip(v,[44,38,103,0],[14,29,29,42])),v
        for n in '123':
            knees,feet=[],[]
            for side,sign in [('L',1),('R',-1)]:
                thigh,boot,cap=[poses['REC.'+k+side+n] for k in ('Thigh','Boot','Knee')]
                assert math.dist(relative(thigh['r'],poses['REC.Suit'+n]),(.093*sign,0,0))<1e-6
                assert math.dist(relative(boot['r'],thigh),(0,-.412,0))<1e-6
                assert cap['r']==boot['r']
                ankle=info['REC.Boot'+side+n]['sockets']['ankle']
                assert math.dist(ankle,(0,-.383,0))<1e-6
                knees.append(boot['r'])
                feet.append(points('Boot'+side+n,'boot'))
            # G145 has an open knee stance and almost touching shoes.
            gap=feet[0][:,0].min()-feet[1][:,0].max()
            print(n,'knee spacing and boot gap, mm',round(math.dist(*knees)*1000),round(1000*gap,2))
            assert .302<math.dist(*knees)<.401 and .002<gap<.052


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
