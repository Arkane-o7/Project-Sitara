"""Flight command and recording checks from powered return to just before sea contact."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from portable import PILOT, equivalent, run
from return_profile import launch

START,EXTRACT,TAUT,CUT,FULL,LOW=226757,228122,228158,228298,228418,231876
gate=launch+[f'advance {START-1} 0']

def verify(s):
    rig=s['rig']
    assert rig['active'] and s['attached']==32
    assert abs(math.hypot(*rig['force'])/s['mass']-s['proper'])<1e-10
    assert s['parts'][5]['mass']==s['mass']
    assert len(rig['canopies'])==10
    total=s['mass']+s['home']['crewKg']
    if rig['cover']:
        total+=rig['cover']['mass']
    for i,c in enumerate(rig['canopies']):
        assert c['index']==i and 0<=c['fill']<=1 and 0<=c['tension']<=c['peak']
        assert c['diameter']==([2.5]*2+[5.8]*2+[3.4]*3+[25]*3)[i]
        assert c['group']==(0 if i<2 else 1 if i<4 else 2 if i<7 else 3)
        if c['fired']:
            total+=c['mass']
            assert all(math.isfinite(x) for x in c['r']+c['v'])
        else:
            assert c['stage'] in ('packed','failed') and 'r' not in c
        if c['parent']==-2:
            assert c['tension']==0. and 'anchor' not in c
        else:
            assert abs(c['extension']-math.dist(c['r'],c['anchor']))<1e-6
            if c['tension']>0:
                assert c['extension']>c['length']
    assert abs(total-5000)<1e-8,total

def normal(exe,restore):
    ticks=[START,START+5,START+18,226816,226845,226877,EXTRACT-1,EXTRACT,
           EXTRACT+13,TAUT,TAUT+1,TAUT+39,CUT-1,CUT,CUT+50,FULL,FULL+1,230000,LOW]
    lines=gate.copy()
    indices={}
    for t in ticks:
        indices[t]=len(lines)
        lines.append(f'advance {t} 0')
        if t in (EXTRACT+13,TAUT+39,LOW):
            lines.append('save')
    lines+=[f'seek {START}',f'seek {EXTRACT+13}',f'seek {TAUT+39}','live']
    rows=run(exe,lines)
    s={t:rows[i]['state'] for t,i in indices.items()}
    for state in s.values():
        verify(state)
    for row,t in zip(rows[-4:],(START,EXTRACT+13,TAUT+39,LOW)):
        assert row['state']==s[t]
    cap=lambda t,i:s[t]['rig']['canopies'][i]
    assert s[START]['phase']=='cover' and cap(START,0)['parent']==-1
    assert cap(START+5,0)['parent']==10 and cap(START+5,1)['parent']==10
    assert s[START+18]['phase']=='drogue'
    assert cap(226816,2)['stage']=='reefed' and cap(226845,2)['stage']=='expanding'
    assert cap(226877,3)['stage']=='open' and cap(EXTRACT,3)['released']==str(EXTRACT)
    assert s[EXTRACT]['phase']=='extraction'
    assert cap(EXTRACT+13,4)['parent']==7 and cap(EXTRACT+13,6)['parent']==-1
    assert cap(TAUT,4)['parent']==-2 and cap(TAUT,6)['parent']==9
    assert cap(TAUT+1,6)['released']==str(TAUT+1)
    assert cap(CUT-1,7)['stage']=='reefed' and cap(CUT,7)['stage']=='expanding'
    assert cap(CUT+50,7)['fill']>cap(CUT,7)['fill']
    assert s[FULL]['rig']['open']==2 and s[FULL+1]['rig']['open']==3
    assert not s[FULL]['returnDesk']['caution'] and 'opening' in s[FULL]['returnDesk']['note']
    assert not s[FULL+1]['returnDesk']['caution'] and 'opening' not in s[FULL+1]['returnDesk']['note']
    assert 8.<-s[LOW]['vertical']<9. and s[LOW]['phase']=='descent'
    assert 4 < s[LOW]['terrain']['height'] < 6 and s[LOW]['altitude']>350
    if restore:
        for t in [EXTRACT+13,TAUT+39]:
            restored=run(exe,['restore '+rows[indices[t]+1]['save'],f'advance {LOW} 0','save'])
            assert restored[0]['state']==s[t] and restored[1]['state']==s[LOW]
            assert restored[2]['save']==rows[indices[LOW]+1]['save']
    print('Ten physical releases. Independent extraction, line lengths, mass, load and replay verified.')
    return rows

def backup(exe):
    rows=run(exe,gate+[f'cmd {START-1} 7 5 1 32 8','advance 226950 0','cmd 226950 8 1 1 33 1',
                       'advance 227800 0','cmd 227800 9 1 1 33 2','advance 228400 0','save',
                       'seek 226949','seek 227800','live'])
    assert rows[-9]['state']['phase']=='entry' and rows[-9]['state']['rig']['canCover']
    assert rows[-8]['state']['rig']['manualCover']=='226950'
    assert rows[-7]['state']['rig']['canExtract']
    assert rows[-6]['state']['rig']['manualPilots']=='227800'
    assert rows[-5]['state']['rig']['open']==3
    assert rows[-3]['state']['rig']['start'] is None and rows[-2]['state']==rows[-6]['state']
    assert rows[-1]['state']==rows[-5]['state']
    verify(rows[-1]['state'])
    print('Inhibited automatic opening, alternate cover and pilot release, playback and return.')
    return rows

def rare(exe,mode,restore):
    rows=run(exe,gate+[f'cmd {START-1} 7 5 1 32 {mode}',f'advance {CUT+40} 0','save',
                      'advance 230000 0','save',f'branch {START-2} 2','advance 230000 0'])
    mid=rows[-6]['state']
    altered=rows[-4]['state']
    control=rows[-1]['state']
    for s in (mid,altered,control):
        verify(s)
    assert control['rig']['open']==3 and control['rig']['fault']==0
    assert control['altitude']>altered['altitude'] and control['r']!=altered['r']
    third=mid['rig']['canopies'][9]
    if mode==4:
        assert third['stage']=='failed' and third['fired'] is None
        assert altered['returnDesk']['caution'] and 'Fewer than three' in altered['returnDesk']['note']
        assert altered['rig']['open']==2 and altered['mass']-control['mass']==62.
    else:
        assert third['stage']=='reefed' and mid['rig']['canopies'][7]['stage']=='expanding'
        assert not altered['returnDesk']['caution']
        assert altered['rig']['open']==3
    if restore:
        check=run(exe,['restore '+rows[-5]['save'],'advance 230000 0','save'])
        assert check[0]['state']==mid and check[1]['state']==altered and check[2]['save']==rows[-3]['save']
    print('Canopy fault',mode,'made a',round(control['altitude']-altered['altitude'],2),'m difference at tick 230000.')
    return rows

def warp(exe):
    rows=run(exe,gate+[f'advance {LOW} 2']*6)
    assert [(int(r['state']['tick']),r['state']['rate']) for r in rows[-6:]]==[
        (226935,5),(227915,1),(228578,20),(230992,5),(231684,1),(LOW,1)]
    assert 399 < rows[-3]['state']['terrain']['height'] < 400
    assert 89 < rows[-2]['state']['terrain']['height'] < 90
    print('Drogue stretch, extraction, disreefing and low approach are at 1x.')
    return rows

def guards(exe):
    trials=[('cmd 0 1 5 1 32 4',5),('cmd 0 1 1 1 33 1',5)]+[(x,0) for x in gate]+[
        (f'cmd {START-1} 7 1 1 32 4',6),(f'cmd {START-1} 7 5 1 32 -4',1),
        (f'cmd {START-1} 7 5 1 32 1.5',1),(f'cmd {START-1} 7 5 1 32 0',1),
        (f'cmd {START-1} 7 5 1 32 -1',0),(f'cmd {START-1} 8 5 1 32 2',5),
        (f'cmd {START-1} 8 2 1 33 1',6),(f'cmd {START-1} 8 1 1 33 2',5),
        (f'cmd {START-1} 8 1 1 33 0',1),(f'advance {START} 0',0),(f'cmd {START} 8 1 1 33 1',5),
        ('advance 226800 0',0),('cmd 226800 8 1 1 33 2',5),('cmd 226800 8 5 1 32 1',5)]
    args=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
    lines=['read']+[c for c,_ in trials]
    output=subprocess.check_output(args,input='\n'.join(lines)+'\n',text=True,timeout=60)
    rows=[json.loads(x) for x in output.splitlines()]
    assert len(rows)==len(lines)
    for i,(cmd,code) in enumerate(trials,1):
        assert rows[i]['result']==code,(cmd,rows[i]['message'])
        if code:
            assert rows[i]['state']==rows[i-1]['state']
    print('Rejected invalid parachute requests without mutating the flight.')
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--native',type=Path,default=PILOT)
    p.add_argument('--wasm',type=Path)
    p.add_argument('--restore',action='store_true')
    cases=['normal','guards','backup','warp','jam','late']
    p.add_argument('--case',choices=['all',*cases],default='all')
    args=p.parse_args()
    tests={'normal':lambda x:normal(x,args.restore),'guards':guards,'warp':warp,'backup':backup,
           'jam':lambda x:rare(x,4,args.restore),'late':lambda x:rare(x,-3,args.restore)}
    for name in cases:
        if args.case not in (name,'all'):
            continue
        values=tests[name](args.native)
        if args.wasm:
            stats={}
            equivalent(values,tests[name](args.wasm),stats,name)
            print('Native and WASM match',name,stats)
