"""Input, conservation, replay and warp checks from launch through the entry interface."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from portable import equivalent, PILOT, run

# Rail alignment, environment v3. Keep the exact lock and entry edges.
ARM,LOCK,BURN,OFF,DROP,ENTRY=176596,179233,180000,189624,210872,214564
launch=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','cmd 0 4 1 4 9 1000',
        f'advance {ARM} 0',f'cmd {ARM} 5 1 1 29 1',f'advance {LOCK} 0',
        f'advance {BURN} 0',f'cmd {BURN} 6 1 1 29 2']


def geometry(s):
    r,v=s['r'],s['v']
    radius=math.hypot(*r)
    gamma=math.asin(sum(x*y for x,y in zip(r,v))/radius/math.hypot(*v))
    lat=math.asin(r[2]/radius)
    lon=math.remainder(math.atan2(r[1],r[0])-s['rotation'],2*math.pi)
    return tuple(map(math.degrees,(gamma,lat,lon)))


def verify(s,events):
    assert s['cert']['home']['plan'] is None and s['arm']['home']['armed']
    assert not s['arm']['home']['canCommit'] and s['lock']['home']['canCommit']
    assert s['arm']['rate']==10 and s['lock']['rate']==1
    assert s['lock']['home']['plan']['at']==str(LOCK)
    assert BURN-400<int(s['ready']['home']['plan']['at'])<BURN
    assert s['burn']['phase']=='deboost' and s['burn']['firing']==16
    assert s['ready']['q']==s['burn']['q'] and s['ready']['v']==s['burn']['v']
    assert s['burn']['home']['start']==str(BURN)
    assert s['mid']['mass']<s['burn']['mass'] and s['mid']['rate']==25
    assert s['last']['thrust']==2200 and s['last']['perigee']>-50000
    assert s['off']['home']['stop']==str(OFF) and s['off']['phase']=='return'
    assert s['off']['thrust']==0 and -50100<s['off']['perigee']<=-50000
    assert s['off']['intersects'] and s['off']['rate']==s['last']['rate']==1
    # An independent mass and impulse account. Paired jets consume fuel,
    # with zero net thrust and zero contribution to main-engine impulse.
    for key in ('burn','mid','off','joined'):
        row=s[key]
        expelled=row['home']['mainKg']
        elapsed=(min(int(row['tick']),OFF)-BURN)*.05
        assert abs(expelled-elapsed*2200/(315*9.80665))<1e-7
        used=expelled+row['steering']['spentKg']
        assert abs(row['mass']+used-s['cert']['mass'])<1e-7
        assert abs(row['parts'][4]['propellant']+used-s['cert']['parts'][4]['propellant'])<1e-7
        assert row['parts'][5]['propellant']==50
    assert s['joined']['home']['canSeparate'] and s['joined']['attached']==48
    assert s['split']['tick']==s['split']['parts'][4]['released']==str(DROP)
    assert s['split']['phase']=='approach' and s['split']['mass']==5000 and s['split']['attached']==32
    assert s['split']['habitat']['reserve'] and not s['split']['habitat']['service']
    assert s['split']['habitat']['supplyW']==0
    assert s['joined']['rate']==s['split']['rate']==1
    assert s['before']['altitude']>120000 and s['entry']['altitude']<=120000
    end=s['entry']
    assert end['phase']=='entry' and end['home']['entry']==str(ENTRY) and end['rate']==1
    assert abs(end['mass']+end['home']['crewKg']-5000)<1e-8
    assert end['parts'][4]['mass']==s['split']['parts'][4]['mass']
    assert math.dist(end['parts'][4]['r'],end['r'])>100
    assert end['habitat']['cabinJ']<s['split']['habitat']['cabinJ']
    assert end['habitat']['serviceJ']==s['split']['habitat']['serviceJ']
    assert end['steering']['mode']=='shield' and end['steering']['errorDeg']<.5
    plan=end['home']['plan']
    assert plan==s['burn']['home']['plan'] and plan['at']==str(BURN)
    assert abs(plan['flight']-(ENTRY-BURN)/20)<1
    assert abs(plan['burn']-(OFF-BURN)/20)<.1
    assert abs(plan['speed']-end['speed'])<1
    estimate = plan['nominalLanding']
    assert estimate['surface']=='land' and not estimate['nearShore']
    # Contact of the CM hull on local terrain. Preserve the same time budget.
    assert 330 < estimate['level'] < 380
    assert abs(estimate['afterBurn']-(231922-BURN)/20)<8
    assert abs(estimate['toCover']-(226759-ENTRY)/20)<4
    assert abs(estimate['latitude']-18.1722)<.025 and abs(estimate['longitude']-17.0074)<.025
    assert abs(estimate['down']-8.562)<.35
    assert s['arm']['home']['plan']['nominalLanding']!=estimate
    for actual,predicted in zip(geometry(end),['gammaDeg','latitude','longitude']):
        assert abs(actual-plan[predicted])<.02,(actual,plan[predicted])
    assert [(e['kind'],int(e['tick'])) for e in events if e['kind'] in {
             'return-armed','deboost-start','deboost-cutoff','service-release','crew-independent','entry-interface'}]==[
        ('return-armed',ARM),('deboost-start',BURN),('deboost-cutoff',OFF),
        ('service-release',DROP),('crew-independent',DROP),('entry-interface',ENTRY)]


def profile(exe,restore=False):
    lines=launch.copy()
    labels=dict(cert=4,arm=5,lock=6,ready=7,burn=8)
    for name,tick in [('mid',185000),('last',OFF-1),('off',OFF),('joined',DROP-1),
                      ('split',DROP),('before',ENTRY-1),('entry',ENTRY)]:
        labels[name]=len(lines)
        lines.append(f'advance {tick} 0')
        if name in ('mid','split','entry'):
            lines.append('save')
    lines.extend([f'seek {BURN}',f'seek {OFF}',f'seek {DROP}','live'])
    rows=run(exe,lines)
    states={name:rows[i]['state'] for name,i in labels.items()}
    verify(states,[e for row in rows[:-4] for e in row['events']])
    for row,name in zip(rows[-4:],('burn','off','split','entry')):
        assert row['state']==states[name],name
    if restore:
        for point in ('mid','split','entry'):
            save=rows[labels[point]+1]['save']
            check=run(exe,['restore '+save,f'advance {ENTRY} 0','save'])
            assert check[0]['state']==states[point]
            assert check[1]['state']==states['entry'] and check[2]['save']==rows[-5]['save']
    print('Entry tick',ENTRY,'inertial speed',round(states['entry']['speed'],3),
          'gamma, latitude and longitude',*(round(x,6) for x in geometry(states['entry'])))
    return rows


def guards(exe):
    base=launch[:5]
    trials=[
        ('cmd 176596 5 2 1 29 1',6),('cmd 176596 5 1 3 29 1',6),('cmd 176596 5 1 1 29 2',5),
        ('cmd 176596 5 1 1 29 1.5',1),('cmd 176596 5 1 1 29 4',1),('cmd 176596 5 1 1 29 3',5),
        ('cmd 176596 5 1 4 7 0',0),('cmd 176596 6 1 1 29 1',5),('cmd 176596 6 1 4 8 0',0),
        ('cmd 176596 7 1 1 29 1',0),('cmd 176596 8 1 1 29 2',5),('cmd 176596 8 1 1 26 2',5),
        ('cmd 176596 8 1 1 29 0',0),('cmd 176596 9 1 1 29 1',0),('advance 180000 0',0),
        ('cmd 180000 10 1 1 29 2',0),('cmd 180000 11 1 1 29 0',5),('cmd 180000 11 1 1 29 3',5),
        ('cmd 180000 11 1 1 21 -64',0)]
    args=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
    output=subprocess.check_output(args,input='\n'.join(base+[c for c,_ in trials])+'\n',text=True,timeout=30)
    rows=[json.loads(line) for line in output.splitlines()]
    assert len(rows)==len(base)+len(trials)
    for i,(command,expected) in enumerate(trials,len(base)):
        assert rows[i]['result']==expected,(command,rows[i]['message'])
        if expected:
            assert rows[i]['state']==rows[i-1]['state']
    assert rows[-1]['state']['cause']=='deboost-power-loss' and not rows[-1]['state']['firing']
    print('Invalid commands preserved state. Power loss terminated the active burn.')


def warp(exe):
    # Stop on every rate edge. Critical windows must begin before the event.
    rows=run(exe,launch+[f'advance {ENTRY} 2']*9)
    assert [int(row['state']['tick']) for row in rows[-9:]]==[
        BURN+80,189524,OFF+80,208489,210739,DROP+100,214415,ENTRY,ENTRY]
    assert [row['state']['rate'] for row in rows[-9:]]==[25,1,100,10,1,25,1,1,1]
    assert rows[-1]['state']['home']['entry']==str(ENTRY)
    print('Automatic slowdown before deboost cutoff, module separation and atmospheric interface')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--native',type=Path,default=PILOT)
    p.add_argument('--wasm',type=Path)
    p.add_argument('--case',choices=['all','profile','warp','guards'],default='all')
    p.add_argument('--restore',action='store_true')
    p.add_argument('--out',type=Path)
    args=p.parse_args()
    baseline=None
    for target in [args.native]+([args.wasm] if args.wasm else []):
        if args.case in ('all','profile'):
            values=profile(target,args.restore)
            if baseline is not None:
                stats={}
                equivalent(baseline,values,stats)
                print('Native and WASM match',stats)
            else:
                baseline=values
                if args.out:
                    args.out.write_text(json.dumps(values))
        if args.case in ('all','guards'): guards(target)
        if args.case in ('all','warp'): warp(target)
