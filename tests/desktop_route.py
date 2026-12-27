"""Check the live player camera and car through a first-person crossing."""
import json
from pathlib import Path
import math
import re
import sys
from parity import vector,sub,rotate,installed

data=Path(sys.argv[1]).read_text(errors='replace')
assert 'SITARA route complete' in data and ': Error:' not in data
steps=re.findall(r'SITARA route=(\d+) eye=(.+) lift=(.+) snapshot=(.+)',data)
assert len(steps)==8
for (number,eye,car,raw),zone in zip(steps,['mount','threshold','lift','lift','lift','arm','hatch','seated']):
    state=json.loads(raw)
    a=state['access']
    print(number,zone,a['zone'],[round(v,3) for v in a['feet']])
    assert a['zone']==zone
    offset=rotate(state['site'],sub(state['origin'],state['r']),True)
    x,y,z=a['feet']
    assert math.dist(sub(vector(car),offset),installed(state,(0,12.55,z)))<.0001
    if zone!='seated':
        assert math.dist(sub(vector(eye),offset),installed(state,(x,y,z+1.64)))<.0001
    if number=='3':
        assert a['gate']==0 and 0<z<37.53
    if number=='4':
        assert a['gate']==1 and z==37.53
assert state['boarded']
print('Controller route, lift and viewpoint agree.')
