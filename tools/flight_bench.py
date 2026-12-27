"""Run the packaged M1 flight matrix or report its real frame and resource measurements."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import subprocess
import sys
import time

from package_game import ARCHIVE,engine_root,verify
from quiet import defer_heavy_job
from storage import ROOT,GB,TARGET,footprint,check_space
sys.path.insert(0,str(ROOT/'tests'))
from flight_matrix import ROUTES,SUSTAINED,PRESETS,compare,destination,matrix,proof
from demonstration import load_rows


def workload(row,views,release):
    previous=views[max(0,int(row['point'])-1)]['display']
    if previous['label'] in ('normalRate','halfway'):return 'watch'
    if previous['inspect']:return 'inspection'
    if previous['desk']:return 'control'
    if previous['walk']:return 'walk'
    if previous['seat']:return 'cabin'
    if previous['map']:return 'map'
    t=(row['tick']-release)/20
    if t< -10:return 'countdown'
    if t<15:return 'liftoff'
    if 105<=t<=150 or 353<=t<=375 or 808<=t<=825:return 'separation'
    if t<818:return 'ascent'
    if t<3222:return 'transfer'
    return 'coast'


def percentile(ordered,p):
    return ordered[math.ceil(len(ordered)*p)-1]


def describe(rows):
    ms=sorted(r['ms'] for r in rows)
    seconds=sum(ms)/1000
    rendered=int(sum(r['draws'] for r in rows))
    result={'frames':len(rows),'renders':rendered,'seconds':seconds,'fps':rendered/seconds,
            'median':statistics.median(ms),'p95':percentile(ms,.95),'p99':percentile(ms,.99),
            'maximum':ms[-1],'over100':sum(t>100 for t in ms)}
    for name in ['game','render','gpu','core']:
        values=sorted(row[name] for row in rows)
        result[name+'Mean']=statistics.mean(values) if max(values)>0 or name=='core' else None
        result[name+'95']=percentile(values,.95) if result[name+'Mean'] is not None else None
    for name in ['process','peak','textures','local','backlog']:
        result[name+'Max']=max(row[name] for row in rows)
    result['residentEndMinusStart']=rows[-1]['process']-rows[0]['process']
    return result


def analyse(folder):
    views=load_rows(folder/'views.jsonl')
    release=int(views[-1]['state']['releaseTick'])
    events=json.loads((folder/'events.json').read_text())
    warnings={'conditions':[e for e in events if e['kind'] in
                          ('vehicle-no-go','hold','pitch-fault','cutoff-armed','early-cutoff',
                           'surface-intersection','command-rejected')],
              'notices':[{'tick':v['state']['tick'],'notice':v['display']['notice']}
                         for v in views if v['display']['notice']]}
    (folder/'warnings.json').write_text(json.dumps(warnings,indent=2)+'\n')
    log=(folder/'probe.log').read_text(errors='replace')
    build=re.search(r'LogInit: Engine Version: (.*)',log)
    init=re.search(r'\(Engine Initialization\) Total time: ([\d.]+) seconds',log)
    assert 'SITARA demonstration complete' in log and build and init
    with (folder/'frames.csv').open() as f:
        rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
    groups={}
    active=[]
    other=[]
    starts=[]
    for i,row in enumerate(rows):
        if i==0:continue
        row['draws']=int(row['rendered']-rows[i-1]['rendered'])
        assert row['draws']>=0 and row['ms']>0
        if row['active']:
            scene=workload(row,views,release)
            groups.setdefault(scene,[]).append(row)
            active.append(row)
        elif row['point']<=1:
            starts.append(row)
        else:
            other.append(row)
    assert active and all(r['process']>0 for r in active)
    size=lambda r,k,v:f"{int(r[k])}x{int(r[v])}"
    sizes=sorted({(size(r,'width','height'),size(r,'outWidth','outHeight')) for r in active})
    report={'engine':build.group(1),'load_s':float(init.group(1)),'sizes':sizes,
            'active':describe(active),'start':describe(starts),'actions':describe(other),
            'allAfterOpening':describe([r for r in rows[1:] if r['point']>1]),
            'scenes':{key:describe(samples) for key,samples in groups.items()}}
    (folder/'profile.json').write_text(json.dumps(report,indent=2)+'\n')
    return report


def collect(root,measured,sustained=False):
    profiles=[]
    results=matrix(root,measured,sustained)
    for tier in PRESETS:
        for route in results:
            for n in range(1,4) if measured else [0]:
                folder=destination(root,route,tier,n)
                report=analyse(folder)
                verify_stats(report,PRESETS[tier])
                if measured and sustained:
                    watch=report['scenes']['watch']
                    assert watch['seconds']>=60,watch
                for label,values in {'active':report['active'],'startup':report['start'],
                        'actions':report['actions'],'session':report['allAfterOpening'],**report['scenes']}.items():
                    profiles.append({'tier':tier,'route':route,'pass':n,'scene':label,
                                     'load_s':report['load_s'],**values})
    path=root/(('coast-' if sustained else '')+('measurements.csv' if measured else 'capture-costs.csv'))
    with path.open('w') as out:
        table=csv.DictWriter(out,fieldnames=list(profiles[0]))
        table.writeheader()
        table.writerows(profiles)
    for tier in PRESETS:
        for route in results:
            subset=[r for r in profiles if r['tier']==tier and r['route']==route and r['scene']=='active']
            text=lambda key:','.join(f'{r[key]:.2f}' for r in subset)
            print(tier,route,'FPS',text('fps'),'median',text('median'),'p95',text('p95'),'p99',text('p99'),
                  '>100ms',sum(r['over100'] for r in subset),'peak GiB',round(max(r['peakMax'] for r in subset)/2**30,2))
    if not measured:print('Capture diagnostics only. Use three separate runs without screenshots for benchmark review.')
    print('Results in',path)
    return results


def verify_stats(report,output):
    assert report['sizes']==[(output,output)],report['sizes']
    active=report['active']
    assert active['renders']>0 and active['seconds']>0 and active['peakMax']>0


def runtime_metadata(executable):
    def local(*args):
        return subprocess.check_output(args,text=True).strip()
    digest=hashlib.sha256()
    with executable.open('rb') as binary:
        for part in iter(lambda:binary.read(2**20),b''):digest.update(part)
    data={'binary':digest.hexdigest(),'simulation':hashlib.sha256((ROOT/'build/native/libsitara.a').read_bytes()).hexdigest()
          if sys.platform=='darwin' else None,'platform':sys.platform}
    if sys.platform=='darwin':
        data.update(os=local('sw_vers','-productVersion'),build=local('sw_vers','-buildVersion'),
                    chip=local('sysctl','-n','machdep.cpu.brand_string'),cores=int(local('sysctl','-n','hw.physicalcpu')),
                    bytes=int(local('sysctl','-n','hw.memsize')),power=local('pmset','-g','batt').splitlines()[0])
        data['display']=[line.strip() for line in local('system_profiler','SPDisplaysDataType').splitlines()
                         if any(x in line for x in ('Metal Support:','Resolution:','Total Number of Cores:','Refresh Rate:'))]
    return data


def execute(archive,stage,existing,offscreen=False,sustained=False):
    if stage in ('proof','time'):
        defer_heavy_job()
    root=ARCHIVE.parent/'checks'/archive.name
    if offscreen:root=root/'offscreen'
    root.mkdir(exist_ok=True,parents=True)
    if stage in ('compare','report'):
        collect(root,stage=='report',sustained)
        return
    exe=verify(archive)
    allowance=(2 if stage=='proof' else 1)*GB
    check_space(root,extra=allowance,report=True)
    if footprint([ROOT,engine_root()])+allowance>TARGET:
        raise RuntimeError('Review storage before launching a flight matrix.')
    info=runtime_metadata(exe)
    info['offscreen']=offscreen
    trials=[(name,tier,number,hz) for number in ([0] if stage=='proof' else [1,2,3])
            for tier in PRESETS for name,hz in (SUSTAINED if sustained else ROUTES).items()]
    if stage=='proof':
        if not sustained:trials.append(('visit','low',0,144))
    else:
        matrix(root,sustained=sustained)
    print(json.dumps(info),flush=True)
    for route,tier,number,hz in trials:
        defer_heavy_job()
        folder=destination(root,route,tier,number,hz)
        if existing and (folder/'machine.json').is_file():
            stored=json.loads((folder/'machine.json').read_text())
            if stored['binary']==info['binary'] and stored.get('completed'):
                proof(folder,route)
                continue
        folder.mkdir(exist_ok=True)
        command=[sys.executable,ROOT/'tools/desktop.py','--packaged','--archive',archive,'--demo',route,
                 '--cadence',str(hz),'--size',PRESETS[tier]]
        if tier=='low':command.append('--low')
        if offscreen:command.append('--offscreen')
        if number:command.extend(['--measure',str(number)])
        if sys.platform=='darwin':
            info['power']=subprocess.check_output(['pmset','-g','batt'],text=True).splitlines()[0]
        print('Starting',folder.name,flush=True)
        marker=folder/'machine.json'
        marker.write_text(json.dumps(dict(info,completed=False),indent=2)+'\n')
        start=time.monotonic()
        with (folder/'launch.log').open('w') as log:
            subprocess.run(command,check=True,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
        report=analyse(folder)
        verify_stats(report,PRESETS[tier])
        if number:compare(proof(destination(root,route,tier),route),proof(folder,route))
        marker.write_text(json.dumps(dict(info,completed=True,elapsed=time.monotonic()-start),indent=2)+'\n')
        print(folder.name,round(report['active']['fps'],1),'rendered FPS during flight samples',flush=True)
    collect(root,stage=='time',sustained)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=('proof','compare','time','report'))
    parser.add_argument('--archive',type=Path,default=ARCHIVE)
    parser.add_argument('--resume',action='store_true',help='keep validated runs of this executable')
    parser.add_argument('--offscreen',action='store_true',help='separate results with no display presentation')
    parser.add_argument('--coast',action='store_true',help='run a sustained exterior pass after certification at 1x')
    args=parser.parse_args()
    execute(args.archive.resolve(),args.stage,args.resume,args.offscreen,args.coast)
