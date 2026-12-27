"""Cross-check client event streams and actual mesh transforms against native SI."""
import argparse
from pathlib import Path
import json
import math
import re
import subprocess
import sys
from portable import equivalent

ROOT=Path(__file__).resolve().parents[1]
TICKS=[0,90,400,550,700,930,1060,1200,1208,1300,3900,4030,7000,18000,70000,177000]
IDS={'HS.1':'west','CM':'cm','ARM':'arm'}
SOCKETS={'ARM.crossing':'bridgeEnd','UMB.cryo':'cryoEnd','T0.west':'plugEnd'}
PACK={p['id']:p for p in json.loads((ROOT/'build/assets/assembly.json').read_text())['parts']}
PIVOTS={name:p['pivot_enu'] for name,p in PACK.items()}


def reference(exe):
    cmds=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    cmds.extend(f'advance {n} 0' for n in TICKS)
    raw=subprocess.check_output([exe],input='\n'.join(cmds)+'\n',text=True)
    rows=[json.loads(line) for line in raw.splitlines()]
    assert len(rows)==len(cmds) and all(row['result']==0 for row in rows)
    events=[]
    for i,row in enumerate(rows):
        events.extend(row['events'])
        if i>=3:
            yield row['state'],events[:]


def add(a,b):
    return tuple(x+y for x,y in zip(a,b))


def sub(a,b):
    return tuple(x-y for x,y in zip(a,b))


def rotate(q,v,inverse=False):
    w,x,y,z=q
    if inverse:
        w=-w
    rows=[(1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)),
          (2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)),
          (2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y))]
    return tuple(sum(a*b for a,b in zip(row,v)) for row in rows)


def installed(state, p):
    # Independently transform a point in the Blender rail datum into ENU.
    a = state['railYaw']
    c, s = math.cos(a), math.sin(a)
    x,y,z = p
    return x*c-y*s, x*s+y*c, z


def positions(state):
    for name in IDS:
        if name=='ARM':
            base=rotate(state['site'],sub(state['origin'],state['r']),True)
            yield name,add(base,installed(state,PIVOTS[name]))
            continue
        part=next(p for p in state['parts'] if p['id']==name)
        if part['landed'] is not None:
            continue
        source=state if part['attached'] else part
        datum=state['com'] if part['attached'] else part['station']
        offset=rotate(source['q'],sub(PIVOTS[name],datum))
        eci=add(sub(source['r'],state['r']),offset)
        yield name,rotate(state['site'],eci,True)


def moving(state):
    base=rotate(state['site'],sub(state['origin'],state['r']),True)
    angles={'ARM':state['arm']*90,'UMB':-state['umbilical']*90,'T0':-118*state['plug']}
    for path in SOCKETS:
        name,key=path.split('.')
        theta=math.radians(angles[name])/2
        c,s=math.cos(theta),math.sin(theta)
        q=(c,s,0,0) if name=='T0' else (c,0,0,s)
        delta=sub(PACK[name]['sockets'][key],PIVOTS[name])
        yield path,add(base,installed(state,add(PIVOTS[name],rotate(q,delta))))


def vector(s):
    raw=re.findall(r'[XYZ]=\s*([-+0-9.eE]+)',s)
    assert len(raw)==3,s
    a,b,c=map(float,raw)
    return b*.01,a*.01,c*.01


def unreal(path):
    events=[]
    locations={}
    completed=False
    for line in path.read_text(errors='replace').splitlines():
        if 'SITARA proof complete' in line:
            completed=True
        if 'SITARA events=' in line:
            events.extend(json.loads(line.split('SITARA events=')[1]))
        if 'SITARA item=' in line:
            key,location=line.split('SITARA item=')[1].split(' at=')
            locations[key]=vector(location)
        if 'SITARA shot=' in line:
            prefix,data=line.split(' snapshot=')
            assert set(locations)==set(IDS)|set(SOCKETS)
            yield json.loads(data),events[:],locations,vector(prefix.split(' socket=')[1])
            locations={}
    assert completed,'UE client did not finish the capture'


def browser(path,wasm):
    for frame in json.loads(path.read_text()):
        assert frame['driver']==('WebAssembly' if wasm else 'Native core · Development')
        locations={}
        for key,name in {**IDS,**SOCKETS}.items():
            x,y,z=frame[name]
            locations[key]=(x,-z,y)
        yield frame['state'],frame['events'],locations,None


def main():
    parser=argparse.ArgumentParser()
    app='Release/pilot.exe' if sys.platform=='win32' else 'pilot'
    parser.add_argument('--native',type=Path,default=ROOT/'build/native'/app)
    parser.add_argument('--wasm',action='store_true',help='compare captures from WebAssembly workers')
    parser.add_argument('captures',type=Path,nargs='+')
    args=parser.parse_args()
    expected=list(reference(args.native))
    assert expected[-1][0]['phase']=='orbit'
    for path in args.captures:
        ue=path.suffix=='.log'
        frames=list(unreal(path) if ue else browser(path,args.wasm))
        assert len(frames)==len(expected)
        residuals=[]
        stats={}
        for i,((ref,history),(state,events,loc,socket)) in enumerate(zip(expected,frames)):
            if args.wasm and not ue:
                equivalent(history,events,stats)
                equivalent(ref,state,stats)
            else:
                assert history==events,(path,i,'event mismatch',history,events)
                assert ref==state,(path,i,'state mismatch',[key for key in ref if ref[key]!=state.get(key)])
            for key,position in [*positions(ref),*moving(ref)]:
                error=math.dist(loc[key],position)
                assert error<.0001,(i,key,loc[key],position,error)
                residuals.append(error)
            if ue:
                theta=math.radians(ref['world']*20)
                actual=rotate((math.cos(theta/2),0,0,math.sin(theta/2)),(1,2,3))
                assert math.dist(socket,actual)<.0001,(i,socket,actual)
        print(path.name,len(frames),'matching snapshots,',len(events),'events,',
              len(residuals),'origins, max error %.6g m'%max(residuals),stats)


if __name__=='__main__':
    main()
