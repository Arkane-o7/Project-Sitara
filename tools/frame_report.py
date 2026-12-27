"""Review packaged flight timings. Always retain the original per-run distributions."""
import argparse
import csv
import json
import math
from pathlib import Path
from statistics import median

from flight_bench import PRESETS, ROUTES, SUSTAINED, destination, matrix

BUDGET={'high':16.7,'low':33.3}
SCENES=('walk','inspection','cabin','control','countdown','liftoff','separation',
        'ascent','transfer','map','coast')


def require(test,message):
    if not test:raise ValueError(message)


def timed_frames(folder,profile):
    # Retrieve the samples for the two observation legs from input indices,
    # excluding their stop points and any screenshot handling.
    keys=(folder/'run.txt').read_text().splitlines()
    legs={str(i+1) for i,row in enumerate(keys) if row.split()[-1] in ('normalRate','halfway')}
    require(len(legs)==2,folder)
    with (folder/'frames.csv').open() as f:
        rows=[r for r in csv.DictReader(f) if r['point'] in legs and r['active']=='1']
    require(len(rows)==profile['frames'] and profile['seconds']>=60,folder)
    size=len(rows)//4
    require(size*4==len(rows),folder)
    return [(median(int(r['process']) for r in rows[k*size:(k+1)*size])/2**20,
             median(float(r['ms']) for r in rows[k*size:(k+1)*size])) for k in range(4)]


def validate(values,identifier):
    for key in ('frames','seconds','median','p95','p99','maximum','peakMax'):
        require(math.isfinite(values[key]) and values[key]>0,(identifier,key))
    require(values['median']<=values['p95']<=values['p99']<=values['maximum'],identifier)
    require(0<=values['over100']<=values['frames'],identifier)
    require((values['maximum']>100)==(values['over100']>0),identifier)
    require(math.isclose(values['renders']/values['seconds'],values['fps']),identifier)


def collect(root,coast):
    slides={}
    identity=None
    drift=[]
    for sustained in ([False,True] if coast else [False]):
        matrix(root,True,sustained)
        for tier,size in PRESETS.items():
            for route in (SUSTAINED if sustained else ROUTES):
                for n in range(1,4):
                    folder=destination(root,route,tier,n)
                    machine=json.loads((folder/'machine.json').read_text())
                    require(machine['completed'],folder)
                    profile=json.loads((folder/'profile.json').read_text())
                    require(profile['sizes']==[[size,size]],folder)
                    if profile['allAfterOpening']['over100']:
                        plan=(folder/'run.txt').read_text().splitlines()
                        with (folder/'frames.csv').open() as frames:
                            stalls=[r for r in csv.DictReader(frames)
                                    if int(r['point'])>1 and float(r['ms'])>100]
                        require(len(stalls)==profile['allAfterOpening']['over100'],folder)
                        for row in stalls:
                            idx=int(row['point'])
                            print('Stall',folder.name,'tick',row['tick'],'point',idx,
                                  plan[idx] if idx<len(plan) else 'end',
                                  'frame/game/render/GPU/core ms',
                                  '/'.join(row[k] for k in ('ms','game','render','gpu','core')))
                    signature={k:machine.get(k) for k in ('binary','simulation','os','build','chip','cores',
                        'bytes','power','display','offscreen','platform')}
                    signature['engine']=profile['engine']
                    if identity is None:identity=signature
                    require(signature==identity,('Unmatched environment',folder))
                    detail=dict(profile['scenes'],active=profile['active'],session=profile['allAfterOpening'],
                        startup=profile['start'],actions=profile['actions'])
                    require(sum(s['frames'] for s in profile['scenes'].values())==profile['active']['frames'],folder)
                    for scene,values in detail.items():
                        validate(values,(folder,scene))
                        slides.setdefault((tier,route,scene),[]).append(dict(values,load=profile['load_s']))
                    if sustained:
                        drift.append((folder.name,timed_frames(folder,detail['watch'])))
    for key,trial in slides.items():
        require(len(trial)==3,('Incomplete group',key))
        # Menus and opening have a different warm-up convention. The live
        # scene on each controller path should be identical at fixed cadence.
        if key[2] not in ('session','startup','actions'):
            require(len({r['frames'] for r in trial})==1,('Unequal flight workloads',key))
    return slides,identity,drift


def summary(groups,with_coast):
    table=[]
    failures=[]
    for tier in PRESETS:
        extra=('watch','long active','long actions','long session','long startup') if with_coast else ()
        for label in ('active','actions','session','startup')+SCENES+extra:
            target=label.removeprefix('long ')
            trials=[r for (t,route,scene),rows in groups.items() for r in rows
                    if t==tier and scene==target and (label in extra)==(route in SUSTAINED)]
            require(trials,(tier,label))
            high=lambda key:max(s[key] for s in trials)
            limit=BUDGET[tier]
            hitches=sum(s['over100'] for s in trials)
            if target!='startup' and (high('median')>limit or high('p95')>1.25*limit or hitches):
                failures.append((tier,label))
            fps=sum(s['renders'] for s in trials)/sum(s['seconds'] for s in trials)
            row=[tier,label,str(len(trials)),str(sum(s['frames'] for s in trials)),f'{fps:.1f}']
            for k in ('median','p95','p99','maximum','game95','render95','gpu95','core95'):
                row.append('—' if any(s[k] is None for s in trials) else f'{high(k):.2f}')
            row.extend((f'{high("peakMax")/2**30:.2f}',str(hitches)))
            table.append('| '+' | '.join(row)+' |')
    return table,failures


def report(root,coast):
    groups,identity,drift=collect(root,coast)
    print('Same build and environment',json.dumps(identity))
    for run,sections in drift:
        print(run,'quarter medians MiB and ms','  '.join(f'{mem:.1f}/{ms:.3f}' for mem,ms in sections))
    for key,items in groups.items():
        if key[2] not in ('watch','active'):continue
        spread=lambda metric:100*(max(v[metric] for v in items)/min(v[metric] for v in items)-1)
        print(*key,'median spread %.2f%%'%spread('median'),'p95 spread %.2f%%'%spread('p95'))
    for tier in PRESETS:
        runs=[r for (t,_,s),items in groups.items() for r in items if t==tier and s=='active']
        limits=lambda key:[round(op(r[key] for r in runs),5) for op in (min,max)]
        print(tier,'active ranges',{k:limits(k) for k in ('load','frames','renders','texturesMax',
              'localMax','peakMax','residentEndMinusStart','backlogMax')})
    print('| Tier | Workload | Runs | Frames | FPS | Median | p95 | p99 | Max | Game | Render | GPU | Core | GiB | >100 ms |')
    print('|'+' --- |'*15)
    table,failures=summary(groups,coast)
    for row in table:print(row)
    require(not failures,('Frame budgets require review',failures))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--flights-only',action='store_true',help='report short flights before coast trials')
    args=parser.parse_args()
    report(args.folder,not args.flights_only)
