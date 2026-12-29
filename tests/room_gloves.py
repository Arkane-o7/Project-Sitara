"""Follow both glove meshes over the lap during fill and pressure relief.

The contact ray is normal to the thighs, as in glove_fit. Use the exported
elbow pivot, since the upper arm swings separately in this exercise.
"""
import json
from pathlib import Path
import sys
from glove_fit import gap, read_suits, rotation
from portable import run
from recovery_scene import relative


def sweep(pilot, folder):
    pivots={p['id']:p['pivot_enu'] for p in json.loads((folder/'recovery.json').read_text())['parts']}
    ticks=[401,422,454,498,*range(503,545,2),599,950]
    lines=['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6']+[f'advance {t} 0' for t in ticks]
    lines+=['cmd 950 3 1 5 57 7','cmd 950 4 1 5 57 8']+[f'advance {t} 0' for t in range(951,993,3)]
    samples=run(pilot,lines)[2:]
    for suffix in ['','-low']:
        laps,hands=read_suits(folder/('recovery'+suffix+'.glb'))
        assert len(laps)==3 and len(hands)==6
        clear=[]
        for row in samples:
            state=row['state']
            parts={p['id']:p for p in state['prep']['rig']}
            for name,hand in sorted(hands.items()):
                elbow,thigh=parts[name],parts['REC.Thigh'+name[-1]]
                rot=rotation(thigh['q']).inv()*rotation(elbow['q'])
                points=rot.apply(hand-pivots[name])+relative(elbow['r'],thigh)
                clear.append((round(float(gap(points,laps[int(name[-1])])),3),name,state['tick']))
        print(suffix or 'high',len(clear),'hand poses, minimum gap in mm',min(clear),flush=True)
        assert min(clear)[0]>=-6.,min(clear)


if __name__=='__main__':
    sweep(Path(sys.argv[1]),Path(sys.argv[2]))
