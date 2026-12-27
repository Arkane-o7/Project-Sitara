"""Live capsule entry. Read power, net force and pressure on the same ticks as the pilot."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from portable import equivalent, PILOT, run
from return_profile import launch, geometry, DROP, ENTRY

LOSS,HOT,CLEAR,LOAD,COLD=216495,219582,223394,223571,226756

def check_load(s):
    e=s['entry']
    assert e['active'] and s['phase']=='entry' and s['attached']==32
    speed=math.hypot(*s['relative'])
    pressure=.5*s['rho']*speed**2
    drag=-sum(x*y/speed for x,y in zip(s['relative'],e['force']))
    assert abs(pressure-s['dynamic'])<1e-7
    assert abs(drag-e['drag'])<1e-7
    assert abs(drag-pressure*math.pi*1.75**2*e['cd'])<1e-7
    assert abs(math.hypot(drag,e['lift'])/s['mass']-s['proper'])<1e-10
    assert (s['sound'] is None)==(s['mach'] is None)
    if s['sound'] is None or s['mach']>=5:
        assert abs(e['heatWm2']-.000174153*speed**3*math.sqrt(s['rho']/5.1))<1e-6
    if s['sound'] is not None and s['mach']<3:
        assert e['heatWm2']==0
    assert abs(e['remaining']+e['energyJm2']/e['limitJm2']-e['capacity'])<1e-10
    assert s['habitat']['radioPower']
    assert s['habitat']['radio']!=e['blackout']
    if e['blackout']:
        assert not s['network']['station'] and not s['range']['contact']

def profile(exe,restore):
    ticks=[ENTRY,LOSS-1,LOSS,HOT-1,HOT,HOT+1,CLEAR-1,CLEAR,LOAD-1,LOAD,LOAD+1,COLD]
    lines=launch+[f'advance {t} 0' for t in ticks]
    lines+=['save',f'seek {HOT}',f'seek {LOSS-1}','live',f'branch {HOT} 2','save',f'advance {COLD} 0','save']
    rows=run(exe,lines)
    s={t:r['state'] for t,r in zip(ticks,rows[len(launch):])}
    for t,state in s.items():
        check_load(state)
        assert state['entry']['blackout']==(LOSS<=t<CLEAR)
    for a,b in zip(ticks,ticks[1:]):
        e0,e1=s[a]['entry'],s[b]['entry']
        assert e1['energyJm2']>=e0['energyJm2']
        if b==a+1:
            assert abs(e1['energyJm2']-e0['energyJm2']-.025*(e1['heatWm2']+e0['heatWm2']))<1e-7
    end=s[COLD]['entry']
    assert end['peakHeat']==str(HOT) and end['peakG']==str(LOAD)
    assert end['maxWm2']==s[HOT]['entry']['heatWm2']
    assert end['maxG']==s[LOAD]['proper']/9.80665
    assert end['loss']==str(LOSS) and end['clear']==str(CLEAR)
    assert end['lostSeconds']==(CLEAR-LOSS)/20
    assert .6<end['remaining']<.64 and end['skinK']<end['maxK']
    assert rows[-7]['state']==s[HOT] and rows[-6]['state']==s[LOSS-1] and rows[-5]['state']==s[COLD]
    assert rows[-4]['state']['branch']==2 and rows[-4]['state']['entry']==s[HOT]['entry']
    for k in ['entry','r','v','q','mass','habitat','network','parts']:
        assert rows[-2]['state'][k]==s[COLD][k]
    if restore:
        resumed=run(exe,['restore '+rows[-3]['save'],f'advance {COLD} 0','save'])
        assert resumed[0]['state']==rows[-4]['state'] and resumed[2]['save']==rows[-1]['save']
    print('Live force, heating integral, radio, peak ticks and replay checked. Pre-cover',
          round(s[COLD]['altitude'],2),'m,',*(round(x,5) for x in geometry(s[COLD])[1:]))
    return rows

def fault(exe,restore):
    t=DROP+100
    lines=launch+[f'advance {t} 0',f'cmd {t} 7 5 1 30 0.05',f'advance {LOSS} 0',
                  'save',f'advance {COLD} 0','save',f'seek {t-1}',f'seek {LOSS}','live',
                  f'branch {t-1} 3',f'advance {COLD} 0']
    rows=run(exe,lines)
    s=rows[-7]['state']
    assert s['phase']=='failed' and s['cause']=='shield-breach' and s['tick']=='218164'
    assert s['entry']['blackout'] and s['entry']['remaining']==0
    assert abs(s['proper']-math.hypot(*s['entry']['force'])/s['mass'])<1e-10
    assert 11000000<=s['entry']['energyJm2']<=11020000
    assert rows[-5]['state']['entry']['capacity']==1 and rows[-4]['state']==rows[-9]['state']
    assert rows[-3]['state']==s
    control=rows[-1]['state']
    assert control['phase']=='entry' and control['entry']['capacity']==1 and control['entry']['remaining']>0
    if restore:
        check=run(exe,['restore '+rows[-8]['save'],f'advance {COLD} 0','save'])
        assert check[1]['state']==s and check[2]['save']==rows[-6]['save']
    print('Loss of shield budget at',round(s['altitude']),'m. Rewind before damage preserved the healthy branch.')
    return rows

def bank(exe):
    rows=run(exe,launch+[f'advance {ENTRY} 0',f'cmd {ENTRY} 7 1 1 31 -60','advance 216700 0',
                         'advance 221000 0','advance 224694 0','advance 224695 0'])
    initial,began,turn,hot,end,cover=[x['state'] for x in rows[-6:]]
    assert began['q']==initial['q'] and began['entry']['bankDeg']==initial['entry']['bankDeg']
    assert abs(began['entry']['bankDemandDeg']+60)<1e-12 and abs(began['entry']['bankDeg'])<1
    assert abs(turn['entry']['bankDeg']+60)<.5 and abs(hot['entry']['bankDeg']+60)<.5
    for s in (turn,hot,end):
        check_load(s)
    assert not end['entry']['canBank'] and 4.4<end['entry']['maxG']<4.6
    assert 12.9<geometry(end)[2]<13.1 and 7000<end['altitude']<7010
    assert end['rig']['start'] is None and cover['rig']['start']=='224695'
    assert cover['phase']=='cover' and 6990<cover['altitude']<=7000
    assert any(e['kind']=='cover-mortars' for e in rows[-1]['events'])
    print('Finite bank consumed',round(end['home']['crewKg']-initial['home']['crewKg'],4),'kg and changed range.')
    return rows

def warp(exe):
    rows=run(exe,launch+[f'advance {ENTRY} 0']+[f'advance {COLD} 2']*7)
    assert [(int(r['state']['tick']),r['state']['rate']) for r in rows[-7:]]==[
        (ENTRY+100,10),(216406,1),(LOSS+100,10),(223272,1),(CLEAR+100,10),(226500,1),(COLD,1)]
    print('Rate drops before blackout onset, clearance and the canopy window.')
    return rows

def guards(exe):
    trials=[('cmd 0 1 5 1 30 0.5',5)]+[(x,0) for x in launch]+[
        (f'advance {DROP} 0',0),(f'cmd {DROP} 7 1 1 30 .2',6),(f'cmd {DROP} 7 5 1 30 1',1),
        (f'cmd {DROP} 7 5 1 30 0',1),(f'cmd {DROP} 7 5 1 30 .9',0),(f'cmd {DROP} 8 5 1 30 .4',5),
        (f'cmd {DROP} 8 1 1 31 50',5),(f'advance {ENTRY} 0',0),(f'cmd {ENTRY} 8 5 1 30 .1',5),
        (f'cmd {ENTRY} 8 1 1 31 91',1),(f'cmd {ENTRY} 8 2 1 31 30',6),(f'cmd {ENTRY} 8 1 1 31 0',5),
        (f'advance {COLD} 0',0),(f'cmd {COLD} 8 1 1 31 45',5)]
    args=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
    lines=['read']+[c for c,_ in trials]
    output=subprocess.check_output(args,input='\n'.join(lines)+'\n',text=True,timeout=60)
    rows=[json.loads(x) for x in output.splitlines()]
    assert len(rows)==len(lines)
    for i,(command,expected) in enumerate(trials,1):
        assert rows[i]['result']==expected,(command,rows[i]['message'])
        if expected:
            assert rows[i]['state']==rows[i-1]['state']
    print('Phase, authority, value, duplicate and low-altitude checks passed.')
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--native',type=Path,default=PILOT)
    p.add_argument('--wasm',type=Path)
    p.add_argument('--restore',action='store_true')
    p.add_argument('--profile-out',type=Path)
    cases=dict(profile=profile,bank=bank,fault=fault,warp=warp,guards=guards)
    p.add_argument('--case',choices=['all',*cases],default='all')
    args=p.parse_args()
    for name,test in cases.items():
        if args.case not in (name,'all'):
            continue
        extra=[args.restore] if test in (profile,fault) else []
        baseline=test(args.native,*extra)
        if name=='profile' and args.profile_out:
            args.profile_out.write_text(json.dumps([x['state'] for x in baseline[len(launch):-8]]))
        if args.wasm:
            stats={}
            equivalent(baseline,test(args.wasm,*extra),stats,name)
            print('Native and WASM match',name,stats)
