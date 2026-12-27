"""Check rendered eye, view axis, roll and lens against independently transformed native states."""
import json
import re
import math
from pathlib import Path
import sys

import parity
from parity import add, sub, rotate, PACK
from portable import PILOT

TICKS = [0,1200,2800,3500,3800,3900,3919,3919,3920,3921,3925,3930,3940,3960,3960,3960,3980,3980,3980,4020,4020,4020,4100,4700,8000,11000,11000,15500,18000,18000,18000]
VIEWS = [7,7,7,8,9,10,0,7,7,7,7,7,7,7,8,9,9,10,0,7,8,9,9,9,9,0,7,7,7,8,0]
LENSES = {7:('CY','west',46),8:('CY','east',46),9:('HS.1','rear',66),10:('HS.2','rear',66)}


def unit(v):
    return tuple(x/math.hypot(*v) for x in v)


def expected(s, n):
    id_, key, angle = LENSES[n]
    part = next(p for p in s['parts'] if p['id']==id_)
    assert part['landed'] is None
    body = s if part['attached'] else part
    datum = s['com'] if part['attached'] else part['station']
    def point(name):
        off = sub(PACK[id_]['sockets'][key+name],datum)
        inertial = add(sub(body['r'],s['r']),rotate(body['q'],off))
        return rotate(s['site'],inertial,True)
    eye = point('Eye')
    aim = unit(sub(point('Look'),eye))
    up = sub(point('Up'),eye)
    along = sum(x*y for x,y in zip(aim,up))
    normal = unit(sub(up,[x*along for x in aim]))
    return eye,aim,normal,angle


def captures(logfile):
    log = logfile.read_text(errors='replace')
    assert 'SITARA tracking complete' in log and ': Error:' not in log
    motors={}
    for t,n,counts in re.findall(r'SITARA effects=(\d+) cards=(\d+) bins=([0-9,]+) ',log):
        channels=list(map(int,counts.split(',')))
        assert len(channels)==7 and sum(channels)==int(n)
        motors[int(t)]=channels[6]
    readings = {}
    for line in log.splitlines():
        if 'SITARA detached=' in line:
            index,*values = line.split('SITARA detached=')[1].split()
            readings[int(index)] = list(map(float,values))
    for row in log.splitlines():
        if 'SITARA track=' not in row:
            continue
        args = row.split('SITARA track=')[1].split()
        i,t,v,l,w,h = map(int,args[:6])
        f,*p = map(float,args[6:])
        assert w>0 and h>0
        vertical = math.degrees(2*math.atan(math.tan(math.radians(f*.5))*h/w))
        yield dict(index=i,tick=t,view=v,plume=motors[t],ended=bool(l),reading=readings.get(i),eye=p[:3],aim=p[3:6],up=p[6:],vertical=vertical)


def check(rows):
    assert len(rows)==len(TICKS)
    parity.TICKS = TICKS
    worst = [0.,0.,0.,0.]
    for i,(s,events) in enumerate(parity.reference(PILOT)):
        row = rows[i]
        assert (row['index'],row['tick'],row['view'])==(i,TICKS[i],VIEWS[i]), row
        assert row['ended']==(i==25), row
        firing=s['parts'][0]['jetFlow']>0
        assert (row['plume']>0)==firing==(3920<TICKS[i]<3952), row
        if 'events' in row:
            assert row['events']==[e['kind'] for e in events], i
        if not row['view']:
            continue
        target = next(p for p in s['parts'] if p['id']==LENSES[row['view']][0])
        if not target['attached']:
            delta = sub(target['r'],s['r'])
            dr = sub(target['v'],s['v'])
            rate = sum(a*b for a,b in zip(unit(delta),dr))
            expect = [math.hypot(*target['r'])-s['radius'],math.hypot(*target['v']),math.hypot(*delta),rate]
            assert math.dist(expect,row['reading'])<.001,(i,expect,row['reading'])
        else:
            assert not row['reading']
        eye,aim,up,v = expected(s,row['view'])
        errors = (math.dist(row['eye'],eye),math.dist(row['aim'],aim),
                  math.dist(row['up'],up),abs(row['vertical']-v))
        assert all(e<bound for e,bound in zip(errors,[.001,1e-5,1e-5,.001])),(i,row,errors)
        worst = list(map(max,worst,errors))
    print(len(rows),'flight frames checked. Worst position (m), axis, up, lens (degrees)',*['%.4g'%e for e in worst])


if __name__ == '__main__':
    for path in map(Path,sys.argv[1:]):
        if path.suffix=='.json':
            check(json.loads(path.read_text()))
        else:
            frames = list(captures(path))
            check(frames)
            (path.parent/'track.json').write_text(json.dumps(frames,indent=2)+'\n')
