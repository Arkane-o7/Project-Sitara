"""Follow 72 hours after M1 in the live pilots and compare an independent integration.

The time grid and tolerances are fixed before comparison. Position and speed
bounds for both cross-platform and independent propagation are 5 m and 0.01
m/s at every ten-minute sample after the same certified state. Ascent has
separate tests. The controlled coast keeps the nominal configuration throughout.
"""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess
import time
from portable import ROOT,PILOT,WASM,run

START=178000
END=START+72*3600*20
GRID=range(START,END+1,600*20)
DELTAS=('r','v')
LEVELS={'charge':.0001,'kelvin':.001,'co2Pa':.01,'o2Pa':.01,'humidity':.00001,
        'waterKg':1.e-6,'oxygenKg':1.e-6,'removedKg':1.e-6,'deployed':0.}

def sample(pilot,out,label):
    begin=time.perf_counter()
    args=['node',Path(__file__).with_name('worker.mjs'),pilot] if pilot.suffix=='.mjs' else [pilot]
    commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','cmd 0 4 1 4 9 1000']
    commands.extend(f'advance {t} 0' for t in GRID)
    payload='\n'.join(commands+['save'])+'\n'
    with (out/(label+'.jsonl')).open('w') as raw:
        subprocess.run(args,input=payload,stdout=raw,check=True,text=True,timeout=300)
    rows=[json.loads(line) for line in (out/(label+'.jsonl')).read_text().splitlines()]
    assert len(rows)==len(commands)+1 and all(not r['result'] for r in rows)
    (out/(label+'.sitara')).write_text(rows[-1]['save'])
    events=[e for r in rows for e in r['events']]
    track=[r['state'] for r in rows[4:-1]]
    assert [int(s['tick']) for s in track]==list(GRID)
    print(label,len(track),'states',len(events),'events in',round(time.perf_counter()-begin,3),'s')
    print('End',track[-1]['tick'],track[-1]['phase'],track[-1]['habitat'])
    assert all(s['phase']=='orbit' and s['inBand'] and s['thrust']==0 and
               s['mass']==track[0]['mass'] and abs(math.hypot(*s['q'])-1)<1.e-8 for s in track)
    assert not [e for e in events if e['kind']=='cabin-alarm'],[e for e in events if e['kind']=='cabin-alarm'][:3]
    assert all(s['habitat']['powered'] and not s['habitat']['alarms'] for s in track)
    assert len([e for e in events if e['kind']=='eclipse-entry'])>40
    assert len([e for e in events if e['kind']=='watch-change'])>=12
    h=[s['habitat'] for s in track]
    for field,expected in [('breathedKg',7.56),('exhaledKg',9.09),('drinkKg',18.)]:
        assert abs(h[-1][field]-h[0][field]-expected)<1.e-6,(field,h[0][field],h[-1][field])
    assert all(abs(s['energyResidualJ'])<.1 and s['massResidualKg']<1.e-6 for s in h)
    with (out/(label+'.csv')).open('w') as dst:
        columns=['tick','met','altitude','perigee','apogee','mass','speed',*LEVELS,
                 'supplyW','demandW','energyResidualJ','massResidualKg']
        w=csv.DictWriter(dst,fieldnames=columns,extrasaction='ignore')
        w.writeheader()
        for s in track:w.writerow({**s,**s['habitat']})
    return track,events

def check_bounds(label,error):
    peak=[max(rows) for rows in error]
    print(label,'max differences',peak[0],'m,',peak[1],'m/s')
    assert peak[0]<=5 and peak[1]<=.01,peak

def cross(a,b):
    assert [(r['kind'],r['tick'],r['parts'],r['after']) for r in a[1]]==[
        (r['kind'],r['tick'],r['parts'],r['after']) for r in b[1]]
    from pass_times import check_planning
    check_planning(b[0],b[1])
    check_bounds('Native/WASM',[[math.dist(x[k],y[k]) for x,y in zip(a[0],b[0])] for k in DELTAS])
    for x,y in zip(a[0],b[0]):
        m,n=x['habitat'],y['habitat']
        for k in ('alarms','asleep','switches','powered','radio','reserve'):assert m[k]==n[k]
        for k,err in LEVELS.items():assert abs(m[k]-n[k])<=err,(x['tick'],k,m[k],n[k])

def integrate(samples,contact_events=None):
    import numpy as np
    from scipy.integrate import solve_ivp
    def pack(name):
        f=ROOT/'missions/gaganyaan'/(name+'.json')
        return {k:d['value'] for k,d in json.loads(f.read_text())['fields'].items()}
    data=pack('environment')
    r0=samples[0]['radius']
    mass=samples[0]['mass']
    mu,j2,omega=data['mu'],data['j2'],math.tau/data['sidereal_day']
    # Independently expressed quadrupole acceleration and rotating air,
    # same USSA76 log-density brackets and assumed fixed frontal CdA.
    area=.32*math.pi*4*pack('vehicle')['drag_scale']
    def derivative(t,state):
        x,y,z,u,v,w=state
        r2=x*x+y*y+z*z
        r=math.sqrt(r2)
        h=r-r0
        assert 350000<h<450000
        half=(h-400000)/50000
        rho=2.803e-12*(1.184e-12/2.803e-12 if h>=400000 else 2.803e-12/7.014e-12)**half
        du,dv=u+omega*y,v-omega*x
        drag=.5*rho*data['density_scale']*area*math.hypot(du,dv,w)/mass
        s=-mu/r**3
        q=1.5*j2*(r0/r)**2
        a=s*(1+q*(1-5*z*z/r2))
        return (u,v,w,a*x-du*drag,a*y-dv*drag,(a+2*s*q)*z-w*drag)
    elapsed=np.array([(int(s['tick'])-START)/20 for s in samples])
    y0=samples[0]['r']+samples[0]['v']
    crossings=[]
    if contact_events is not None:
        from pass_times import receivers
        crossings=receivers(data,r0,omega,START/20,y0)
    res=solve_ivp(derivative,(0,elapsed[-1]),y0,method='DOP853',rtol=5.e-13,
                  atol=[1.e-7]*3+[1.e-10]*3,t_eval=elapsed,max_step=30.,events=crossings or None)
    assert res.success and len(res.t)==len(samples)
    if crossings:
        from pass_times import compare_contacts,check_planning
        check_planning(samples,contact_events)
        compare_contacts(res.t_events,contact_events,START,elapsed[-1])
    check_bounds('DOP853',[[math.dist(s[key],r[n:n+3]) for s,r in zip(samples,res.y.T)]
                           for key,n in zip(DELTAS,(0,3))])

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--wasm',type=Path,default=WASM)
    parser.add_argument('--output',type=Path,default=ROOT/'artifacts/orbit/coast')
    args=parser.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    native=sample(args.native,args.output,'native')
    integrate(native[0],native[1])
    portable=sample(args.wasm,args.output,'wasm')
    cross(native,portable)
    assert (args.output/'native.sitara').read_bytes()==(args.output/'wasm.sitara').read_bytes()
    for exe,other,expected in [(args.native,'wasm',native),(args.wasm,'native',portable)]:
        tape=(args.output/(other+'.sitara')).read_text()
        saved,after,earlier,later=run(exe,['restore '+tape,'save',f'seek {END-600*20}',f'seek {END}'])
        assert saved['state']==expected[0][-1] and saved['events']==expected[1]
        assert after['save']==tape and earlier['state']==expected[0][-2] and later['state']==expected[0][-1]
    print('Matched',len(native[1]),'ordered events, tapes, cross-loads and replay through',END)
