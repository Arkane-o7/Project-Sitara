"""Compare the same input history across native and WASM, including event edges."""
from pathlib import Path
import argparse
import json
import math
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
PILOT=ROOT/'build/native'/('Release/pilot.exe' if sys.platform=='win32' else 'pilot')
WASM=ROOT/'build/wasm/pilot.mjs'
# Discrete fields, ownership, timestamps, commands and saves are exact.
# Continuous fields tolerate only small accumulation from platform maths.
def equivalent(a,b,stats,label=''):
    if isinstance(a,dict):
        assert isinstance(b,dict) and a.keys()==b.keys(),(label,a.keys(),b.keys())
        for k,v in a.items():
            equivalent(v,b[k],stats,label+'.'+k)
    elif isinstance(a,list):
        assert isinstance(b,list) and len(a)==len(b),(label,len(a),len(b))
        field=label.rsplit('.',1)[-1]
        if field in ('r','v'):
            budget=.001 if field=='r' else .00001
            error=math.dist(a,b)
            assert error<=budget,(label,error,budget)
            stats[field]=max(stats.get(field,0.),error)
        for i,v in enumerate(a):
            equivalent(v,b[i],stats,label)
    elif isinstance(a,bool) or isinstance(b,bool):
        assert a is b,(label,a,b)
    elif isinstance(a,(float,int)) and isinstance(b,(float,int)):
        assert math.isfinite(a) and math.isfinite(b)
        if isinstance(a,int) and isinstance(b,int):
            assert a==b,(label,a,b)
        else:
            assert math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-6),(label,a,b)
    else:
        assert a==b,(label,a,b)


def run(exe,lines):
    command=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
    raw=subprocess.check_output(command,input='\n'.join(lines)+'\n',text=True,timeout=60)
    rows=[json.loads(x) for x in raw.splitlines()]
    assert len(rows)==len(lines)
    for cmd,row in zip(lines,rows):
        assert row['result']==0,(cmd,row['message'])
    return rows


def commands(exe, trials):
    """Check result codes and prove that rejected commands preserve the snapshot."""
    args = ['node', Path(__file__).with_name('worker.mjs'), exe] if exe.suffix == '.mjs' else [exe]
    lines = ['read'] + [cmd for cmd, _ in trials]
    raw = subprocess.check_output(args, input='\n'.join(lines)+'\n', text=True, timeout=60)
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == len(lines)
    for i, (cmd, expected) in enumerate(trials, 1):
        assert rows[i]['result'] == expected, (cmd, rows[i]['message'])
        if expected:
            assert rows[i]['state'] == rows[i-1]['state'], cmd
    return rows


def check(native,wasm,cutoff,hold):
    commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    if cutoff:
        commands+=['cmd 0 4 5 2 10 550']
    if hold:
        commands+=['advance 400 0','cmd 400 4 1 1 4 0','advance 1000 0','cmd 1000 5 1 1 5 0']
    stop=178000
    baseline=run(native,commands+[f'advance {stop} 0'])
    end=baseline[-1]
    assert end['state']['phase']==('failed' if cutoff else 'orbit')
    ticks={int(e['tick']) for e in end['events']}
    checkpoints=sorted({n+offset for n in ticks for offset in (-1,0,1)
                         if int(baseline[-2]['state']['tick'])<=n+offset<=stop})
    commands+=[f'advance {t} 0' for t in checkpoints]+['save',f'advance {stop} 0','log']
    left=run(native,commands)
    right=run(wasm,commands)
    stats={}
    equivalent(left,right,stats)
    assert left[-1]['state']==end['state']
    assert left[-3]['save']==right[-3]['save']
    for target,from_save,expected in [(wasm,left,right),(native,right,left)]:
        rows=run(target,['restore '+from_save[-3]['save'],f'advance {stop} 0','log'])
        assert rows[0]['state']==expected[-3]['state']
        assert rows[-1]==expected[-1]
    print('hold',hold,'cutoff',cutoff,len(ticks),'transition ticks',len(checkpoints),
          'edge samples',end['state']['phase'],'max distance (m, m/s)',stats,'cross-load passed')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--wasm',type=Path,default=WASM)
    args=parser.parse_args()
    for a,b in [(False,False),(False,True),(True,False)]:
        check(args.native,args.wasm,a,b)
