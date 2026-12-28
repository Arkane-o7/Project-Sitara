"""Real pump interruptions, evaporation, restart and reconstruction."""
from math import ceil
from pathlib import Path
import subprocess
import argparse
import json
from mission import Flight, HZ, connection
from phase_starts import load
from portable import equivalent


def operate(pilot):
    captures=[]
    spans=[]
    evidence=[]
    def audit(s,where):
        tick=int(s['tick'])
        y=s['yard']
        words=y.get('ventTrail',[])
        assert len(words)<=32 and all(isinstance(w,int) and 0<=w<2**32 for w in words)
        bits=sum(w<<(32*j) for j,w in enumerate(words))
        uninterrupted=max(0,round(y['ventAge']*HZ))
        if not words:bits=(1<<min(1024,uninterrupted))-1
        for n in range(1024):
            expected=any(a<=tick-n<=b for a,b in spans)
            assert bool((bits>>n)&1)==expected,(tick,n,expected,where)
        fields='tick world pressure seed airSetting windSetting soundPath soundTime soundCue releaseTick thrust dynamic rate'
        inputs={k:s[k] for k in fields.split()}
        inputs['parts']=[{'restrained':s['parts'][0].get('restrained',False)}]
        evidence.append(dict(tick=tick,where=where,age=y['ventAge'],words=words,
                             inputs=inputs,
                             emitted=sum(bin(w).count("1") for w in words) if words else uninterrupted,
                             intervals=spans.copy()))
    with connection(pilot) as send:
        f=Flight(send)
        def control(command):
            return f.command(49,command,3)['yard']
        control(0)
        for phase in (2,3):
            control(4)
            f.until(lambda s:s['yard']['segment']==phase,30000,'readiness')
        control(4)
        f.until(lambda s:s['yard']['step']==16,10000,'conditioning')
        control(5)
        control(6)
        for i,n in enumerate((2,1,4)):
            if i:control(3)
            first=f.at(f.tick+1)
            assert first['yard']['ventAge']==-1 and first['yard']['loss']==0.
            assert first['parts'][3]['propellant']>0
            audit(first,'charged')
            if n>1:f.at(f.tick+n-1)
            hold=control(3)
            assert hold['stopped'] and hold['flow']==0
            starting=f.state['parts'][3]['propellant']
            s=f.at(f.tick+1)
            y=s['yard']
            assert y['loss']>0 and y['delivered']==hold['delivered']
            print('cycle',i+1,'upper kg',starting,'current vent age',y['ventAge'],'s',flush=True)
            assert abs(y['ventAge']-n/HZ)<1.e-8,(i,y['ventAge'],n/HZ)
            if i:captures.append((s,send('save')['save']))
            finish=f.tick-1+ceil(starting/y['loss']*HZ)
            spans.append((int(first['tick'])+1,finish))
            audit(s,'held')
            s=f.at(finish-1)
            audit(s,'low')
            assert s['yard']['loss']>0 and s['parts'][3]['propellant']>0
            last=f.at(finish)
            audit(last,'empty')
            assert last['parts'][3]['propellant']==0
            assert 0<last['yard']['loss']<=y['loss']+1.e-9
            s=f.at(finish+1)
            audit(s,'dry')
            dry=s['yard']
            assert not dry['loss'] and dry['ventAge']==-1 and dry['stopped']
            assert abs(dry['vented']-hold['vented']-starting)<1.e-8
            assert abs(dry['delivered']-dry['vented']-s['parts'][2]['propellant'])<.0001
            captures.append((s,send('save')['save']))
            waiting=f.at(finish+(HZ if i<2 else 65*HZ))
            audit(waiting,'rest')
            if i==2:assert 'ventTrail' not in waiting['yard']
        control(3)
        control(4)
        handover=f.until(lambda s:not s['yard']['live'],7000,'boarding')
        y=handover['yard']
        assert y['ventAge']==0 and y['loss']==0
        assert abs(y['delivered']-y['vented']-sum(p['propellant'] for p in handover['parts'][2:4]))<.0001
        print('boarding',f.tick,'loss kg',y['vented'])
        for state,_ in reversed(captures):
            assert send('seek '+state['tick'])['state']==state
        assert send('live')['state']==handover
        for state,record in captures:
            assert load(send,0,send('reset')['state'],record)['state']==state
        print(len(captures),'saved windows rebuilt and rewound to identical states.')
        print(len(evidence)*1024,'recent emission flags checked, expired tail cleared.')
        return evidence


def effects(pilot,frames):
    # Compute mist for each real window and independently subtract prefixes
    # at the ledger endpoints. A distant ear may still hear a retired pulse.
    requests=[]
    def request(s,age,words=()):
        r=s['inputs']
        requests.append(' '.join(map(str,[r['world'],r['seed'],r['airSetting'],r['windSetting'],r['pressure'],age,
                                          *words,*([0]*(32-len(words)))])))
        return len(requests)-1
    cases=[]
    for s in frames:
        tick=s['tick']
        intervals=[(max(0,tick-b)/HZ,(tick-a+1)/HZ) for a,b in s['intervals']]
        full=request(s,0)
        actual=request(s,s['age'],s['words'])
        spans=[(request(s,end),request(s,start or -1)) for start,end in intervals]
        cases.append((s,intervals,full,actual,spans))
    result=subprocess.run([str(pilot)],input='\n'.join(requests)+'\n',capture_output=True,
                          text=True,check=True)
    records=[list(map(float,row.split())) for row in result.stdout.splitlines()]
    assert len(records)==len(requests) and all(len(row)==10 for row in records)
    delayed=silent=lingering=0
    for s,intervals,full,actual,spans in cases:
        reference=records[full]
        row=records[actual]
        assert all(v>0 for v in reference[:-1]) and reference[-1]==-1
        for i in range(2):
            count=sum(records[a][i]-records[b][i] for a,b in spans)
            assert row[i]==count,(s['tick'],i,row[i],count)
            if s['age']<0 and count:lingering+=1
        for travel,heard in zip(reference[2:],row[2:]):
            audible=any(lo<=travel<hi for lo,hi in intervals)
            assert heard==(travel if audible else -1),(s['tick'],travel,heard,intervals)
            if travel>s['age'] and audible:delayed+=1
            if 0<travel and not audible:silent+=1
    assert delayed and silent and lingering
    print(len(cases)*2,'cloud counts,',len(cases)*8,'listening paths,',
          delayed,'retired arrivals,',lingering,'dry views with drifting mist.')
    return [records[actual] for _,_,_,actual,_ in cases]


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pilot',type=Path)
    p.add_argument('--output',type=Path)
    p.add_argument('--compare',type=Path)
    p.add_argument('--effects',type=Path)
    args=p.parse_args()
    data=operate(args.pilot)
    if args.compare:
        other=operate(args.compare)
        equivalent(data,other,{},'discharge')
        print('The two pilots agree on all discharge windows.')
    if args.effects:
        for s,out in zip(data,effects(args.effects,data)):s['response']=out
    if args.output:args.output.write_text(json.dumps(data)+'\n')
