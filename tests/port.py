"""Compare two matched windows and reject blank or switched hemispheres."""
from pathlib import Path
import subprocess
import json
import sys
import statistics
import math
from parity import vector

root=Path(sys.argv[1])
failed=[]

def sample(path):
    raw=subprocess.check_output(['magick',path,'-crop','360x250+460+235','+repage','-depth','8','rgb:-'])
    assert len(raw)==360*250*3
    return [statistics.mean(raw[i::3]) for i in range(3)],statistics.pstdev(raw[2::3]),raw[2::3]

for name in ('high','low'):
    ue=Path('artifacts/ue')/('cabin-low' if name=='low' else 'cabin')
    for port,idx in [('right',15),('left',16)]:
        line=next(l for l in (ue/'probe.log').read_text().splitlines() if f'SITARA cabin={idx} ' in l)
        u=json.loads(line.split('snapshot=')[1])
        f=json.loads((root/(name+'-'+port+'.json')).read_bytes())
        eye=vector(line.split(' eye=')[1].split(' inner=')[0])
        assert math.dist(eye,[f['eye'][0],-f['eye'][2],f['eye'][1]])<.0001
        for k in ('q','r','sun'):
            assert math.dist(f['state'][k],u[k])<.0002
        assert abs(f['state']['met']-u['met'])<.0001 and f['state']['tick']==u['tick']
        rgb,spread,blue=sample(root/(name+'-'+port+'.png'))
        target,marked,ref=sample(ue/f'cabin-{idx}.png')
        print(name,port,'browser RGB and blue deviation',*(round(v,2) for v in rgb+[spread]),
              'UE',*(round(v,2) for v in target+[marked]))
        if port=='right':
            agreement=sum((a-rgb[2])*(b-target[2]) for a,b in zip(blue,ref))/(len(blue)*max(spread*marked,1e-9))
            print('Matched window blue correlation',round(agreement,4))
            if not (rgb[2]>18 and rgb[2]>rgb[0]+12 and spread>1.8 and
                    max(abs(a-b) for a,b in zip(rgb,target))<14 and agreement>.75):
                failed.append((name,'missing nadir texture or twilight mismatch'))
        elif max(rgb)>18 or max(target)>18:
            failed.append((name,'outward window too bright'))
assert not failed,failed
