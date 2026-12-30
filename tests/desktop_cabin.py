"""Check the displayed door strokes, seated optical origins and screen update ticks."""
import json
from pathlib import Path
import sys
import math
import re
from parity import vector,rotate,sub,ROOT,installed

text=Path(sys.argv[1]).read_text(errors='replace')
assert 'SITARA cabin complete' in text and ': Error:' not in text
captures=re.findall(r'SITARA cabin=(\d+) view=(\d+) port=(-?\d+) eye=(.+) inner=(.+) outer=(.+) painted=(-?\d+) snapshot=(.+)',text)
assert len(captures)==25,len(captures)
lenses=re.findall(r'SITARA crew lens=(\d+) parts=(\d+) near=([.\d]+)',text)
assert [int(r[0]) for r in lenses]==[1,2,3,4,5,6,0],lenses
assert all(float(near)==1.8 and int(n)==(36 if int(m) else 30) for m,n,near in lenses),lenses
eyes=[(0,.31,38.93),(0,.268,38.651),(-.48,.268,38.651),(.48,.268,38.651),
      (-.074,.238,38.155),(.074,.238,38.155)]
manifest=json.loads((ROOT/'build/assets/assembly.json').read_text())
anchors=next(p['sockets'] for p in manifest['parts'] if p['id']=='CM')
seats=set()
for j,(index,view,port,eye,inner,outer,painted,raw) in enumerate(captures):
    s=json.loads(raw)
    a=s['access']
    assert int(index)==j
    print(j,s['tick'],s['phase'],a['zone'],a['door'],a['restraints'],view,port,s['crew'],painted)
    assert math.dist(vector(inner),a['inner'])<.0001
    assert math.dist(vector(outer),a['outer'])<.0001
    if j<4:
        assert a['zone']=='hatch'
        offset=rotate(s['site'],sub(s['origin'],s['r']),True)
        u=max(0,min(1,(a['travel']-.08)/.60))
        height=1.64-1.01*u*u*(3-2*u)
        x,y,z=a['feet']
        assert math.dist(sub(vector(eye),offset),installed(s,(x,y,z+height)))<.0001
    if j==1:assert a['inner']==[0,0,0] and 0<a['outer'][0]<1.12
    if j==2:assert 0<a['inner'][0]<.86
    if j==3:assert a['inner']==[.86,.186,0]
    if j==4:assert a['manual'] and s['boarded'] and a['restraints']==0 and not s['checked']
    if j==5:assert a['restraints']==1 and not a['sealed']
    if j==6:assert a['door']==-1 and a['inner']==[0,0,0]
    if j==7:assert a['sealed'] and a['restraints']==7 and not s['checked']
    if 8<=j<=12:assert s['hold'] and s['checked']
    if j==9:assert view=='0'
    if view=='1':
        key={'0':'eye'+str(s['crew']),'-1':'portL','1':'portR'}[port]
        seats.add(key)
        expected=eyes[j-18] if 18<=j<24 else anchors[key]
        seat=rotate(s['site'],rotate(s['q'],sub(expected,s['com'])),True)
        assert math.dist(vector(eye),seat)<.0001
        assert 0<=int(s['tick'])-int(painted)<=1
    if j>=18:assert view=='1' and port=='0' and s['phase']=='orbit'
    if j==10:assert s['attached']&64 and port=='1'
    if j in (15,16):assert not s['attached']&64 and port!='0'
assert seats=={'eye1','eye2','eye3','portL','portR'}
assert s['phase']=='orbit'
print('Three seats, two ports, six crew cameras, controller entry, belts, doors, hold and orbit passed.')
