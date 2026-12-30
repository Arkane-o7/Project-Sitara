"""Fly a lunar lander from the workshop pad with the actual propellant ledger."""
import json
import math
from workshop import compare,SCOUT

LANDER='build 5 2 2 1 2 100 2 1 100'


def exercise(send):
    def shop(command,ok=True):
        reply=json.loads(send('shop '+command))
        assert (reply['result']==0)==ok,(command,reply['message'])
        return reply
    def fly(craft=LANDER):
        shop(craft)
        shop('clock 40800')
        shop('go')
        shop('descend 30',False)
        park=shop('step 14000')['state']
        path=shop('course 200 0 0')['course']
        shop(path['command'])
        shop('burn')
        shop('sail '+str(path['ticks']))
        shop('descend 30',False)
        shop('brake 0')
        orbit=shop('burn')['state']
        assert park['inserted'] and orbit['journey']['captured']
        return orbit

    home=fly()
    for bad in ['descend 0','descend 56','descend 30 extra','nextland','autoland','divert 100 100 0']:
        assert shop(bad,False)['state']==home
    result=shop('checkdown 30')
    assert result['state']==home
    forecast=result['preview']
    d=forecast['landing']
    print('Forecast',forecast['phase'],'vertical',d['vertical'],'horizontal',d['speed'],
          'lat, lon',d['latitude'],d['longitude'],'fuel',d['fuel'],'ground',d['ground'])
    assert forecast['phase']=='landed' and d['mode']=='landed'
    release=shop('descend 30')['state']
    assert release['tick']==home['tick'] and release['mass']<home['mass']
    assert len(release['debris'])==3
    assert math.isclose(home['mass'],release['mass']+sum(v['mass'] for v in release['debris']),abs_tol=.000001)
    for invalid in ['descend 30','brake 0','sail 20','cancel','divert 10000 0 0','landing 0 0 101']:
        assert shop(invalid,False)['state']==release
    for key,tol in (('r',1.e-5),('v',1.e-8)):
        for i in range(3):
            restored=(release[key][i]*release['mass']+sum(p[key][i]*p['mass'] for p in release['debris']))/home['mass']
            assert math.isclose(restored,home[key][i],rel_tol=0,abs_tol=tol)
    def gate(stage):
        s=shop('nextland')['state']
        report=s['landing']
        print('Gate',s['tick'],report['mode'],'clearance',round(report['clearance'],2),
              'velocity',round(report['vertical'],3),round(report['speed'],3),'fuel',round(report['fuel'],3))
        assert report['mode']==stage
        if stage=='coasting':assert s['thrust']==0 and s['load']==0
        return s
    def approach():
        gate('coasting')
        gate('braking')
        gate('approach')
        return gate('survey')
    low=approach()
    landed=gate('landed')
    assert landed==forecast
    assert math.isclose(d['spent'],3080*math.log(release['mass']/landed['mass']),abs_tol=1e-6)
    # Same clock edges through normal 20 Hz inputs and event-to-event jumps.
    fly()
    shop('descend 30')
    elapsed=low['tick']-release['tick']
    partial=shop('step 15')['state']
    assert len(partial['debris'])==3
    elapsed-=15
    while elapsed>0:
        n=min(elapsed,19331)
        actual=shop('step '+str(n))['state']
        elapsed-=n
    assert actual['landing']['mode']=='survey'
    assert actual==low
    assert shop('step 2000')['state']==landed
    assert d['clearance']<=0 and d['clearance']>-.15 and -2<=d['vertical']<=0 and d['speed']<=.5
    assert d['slope']<=12 and 0<d['fuel']<release['landing']['fuel']
    assert landed['thrust']==0
    assert shop('step 1',False)['state']==landed
    def retry():
        assert fly()==home
        assert shop('descend 30')['state']==release
        assert approach()==low
    retry()
    shop('divert 350 50 0')
    hover=shop('step 520')['state']
    assert abs(hover['landing']['vertical'])<.1
    assert hover['landing']['along']>2.9
    shop('autoland')
    alternate=gate('landed')
    assert abs(alternate['landing']['longitude']-d['longitude'])>.001
    assert alternate['landing']['fuel']<d['fuel']
    retry()
    cut=shop('landing 0 0 0')['state']
    assert cut['thrust']==0 and cut['landing']['control']=='direct'
    lost=gate('crashed')
    assert lost['phase']=='impact' and lost['landing']['vertical']< -16
    assert lost['landing']['fuel']==low['landing']['fuel']
    # The 32 km profile reaches a steep slope. Its vertical speed alone
    # would be safe. Arrest the descent and move backwards over flatter ground.
    assert fly()==home
    rim=shop('checkdown 32')['preview']
    assert rim['phase']=='impact' and rim['landing']['slope']>12
    shop('descend 32')
    decision=approach()
    assert decision['landing']['slope']>12
    shop('divert -350 0 0')
    shift=shop('step 520')['state']
    assert shift['landing']['along']< -3 and abs(shift['landing']['vertical'])<.1
    shop('autoland')
    moved=gate('landed')
    assert moved['landing']['slope']<12
    assert moved['landing']['longitude']>rim['landing']['longitude']+.002
    print('Diverted from',rim['landing']['slope'],'to',moved['landing']['slope'],'degrees')
    assert fly()==home
    shop('descend 32')
    approach()
    assert gate('crashed')==rim
    fly(SCOUT)
    shop('descend 30',False)

if __name__=='__main__':
    compare(exercise)
