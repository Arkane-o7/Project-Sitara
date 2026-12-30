"""Exercise a player-built, finite-thrust interplanetary flight."""
import json
import math
from workshop import compare, SCOUT

LOHIT='build 0 4 3 1 2 100 2 3 100 2 1 100'

def expedition(send):
    def shop(line,valid=True):
        answer=json.loads(send('shop '+line))
        assert (answer['result']==0)==valid,(line,answer['message'])
        return answer
    def earth(design=LOHIT,start=66000,ticks=16000):
        shop(design)
        shop('clock '+str(start))
        shop('go')
        return shop('step '+str(ticks))['state']
    home=earth()
    assert home['inserted'] and home['active']==2 and home['reserve']>6250
    request='red 268 400 0 0'
    for bad in ('red 229 1000 0 0','red 250 175 0 0','red 268 400 -251 0',
                'red 268 400 0 2501','red 294 400 0 0','red 268 400 0 0 wrong',
                'outbound 12 4922521425 520155068 -80239576',
                'outbound 255 7000000000 1000 1000','capture 0'):
        rejected=shop(bad,False)
        assert rejected['state']==home and 'preview' not in rejected and 'planetRoute' not in rejected
    planned=shop(request)
    route=planned['planetRoute']
    assert planned['state']==home
    assert 240<route['ticks']/1728000<285
    assert 280e3<route['height']<550e3,route['height']
    assert 3000<route['infinity']<5000
    assert len(route['points'])==len(route['earthTrack'])==len(route['marsTrack'])
    assert route['mars']==route['marsTrack'][-1] and route['earth']==route['earthTrack'][0]
    assert math.isclose(math.dist(route['points'][-1],route['mars'])-3389500,route['height'],abs_tol=.001)
    assert math.dist(route['marsTrack'][0],route['mars'])>1e11
    print('Command',route['command'],'duration',route['ticks']/1728000,
          'days at',route['height']/1000,'km. Arrival excess',route['infinity'])
    def inject():
        s=shop(route['command'])['state']
        assert s['tick']==home['tick'] and s['fuel']==home['fuel']
        cut=shop('burn')['state']
        assert cut==planned['preview']
        assert cut['mass']==1320 and cut['planet']['propellant']==720
        assert cut['burn']['status']=='complete'
        return cut
    cut=inject()
    def cruise(ticks):
        return shop('cruise '+str(ticks))['state']
    assert len(cut['debris'])==3 and cut['planet']['stageFuel']>0
    stage=next(p for p in cut['debris'] if p['part']==home['active'])
    assert 0<stage['centre']<home['stages'][-1]['length'],stage['centre']
    assert math.isclose(sum(item['mass'] for item in cut['debris'])+cut['mass'],
                        home['mass']-home['fuel'][2]+cut['planet']['stageFuel'],abs_tol=1e-6)
    for bad in ('cruise 0','cruise 725760000','step 25000','capture 0','brake 0',
                'helm 90 90 0 0 0','plan 12 25 0 0',request,route['command']):
        assert shop(bad,False)['state']==cut
    pass_at=route['ticks']
    peak=cruise(pass_at)
    e=peak['planet']
    assert peak['tick']==cut['tick']+pass_at
    assert abs(e['height']-route['height'])<.05
    assert abs(e['outward'])<1
    assert math.isclose(math.dist(peak['r'],e['mars'])-e['radius'],e['height'],abs_tol=.001)
    print('Pass at',peak['tick'],round(e['height']),round(e['speed'],1),'m/s')
    earth()
    inject()
    midway=cruise(pass_at//2)
    assert midway['planet']['distance']>1e10
    assert midway['planet']['earthRange']>1e10
    assert cruise(pass_at-pass_at//2)==peak
    earth()
    inject()
    gate=cruise(route['brakeAt'])
    assert gate['planet']['outward']<0
    assert shop('trycapture 400000',False)['state']==gate
    weak=shop('trycapture 30000')['preview']
    assert not weak['planet']['captured'] and weak['planet']['propellant']<720
    plan=shop('trycapture 0')
    assert plan['state']==gate
    shop('capture 0')
    captured=shop('burn')['state']
    assert captured==plan['preview']
    p=captured['planet']
    print('Orbit',p['periapsis']/1000,p['apoapsis']/1000,'km, remaining',p['propellant'])
    assert p['captured'] and p['period']>0 and 0<p['propellant']<720
    assert 125e3<p['periapsis']<1500e3
    assert captured['mass']==600+p['propellant']
    end=cruise(round(p['period']*20))
    assert end['planet']['captured']
    assert end['planet']['propellant']==p['propellant']
    print('One revolution at',end['tick'])
    earth()
    inject()
    assert cruise(route['brakeAt'])==gate
    shop('capture 0')
    assert not shop('cruise 1',False)['state']['planet']['captured']
    lit=shop('step 1320')['state']
    assert lit['burn']['status']=='firing' and lit['thrust']>0
    assert shop('burn')['state']==captured
    cruise(7591)
    assert cruise(round(p['period']*20)-7591)==end
    earth()
    inject()
    cruise(route['brakeAt'])
    shop('capture 0')
    assert shop('step 1320')['state']==lit
    partial=shop('cancel')['state']
    assert partial['thrust']==0 and partial['load']==0
    assert partial['planet']['propellant']==lit['planet']['propellant']
    missed=cruise(72000)
    assert missed['planet']['outward']>0 and not missed['planet']['captured']
    for error in (100,-60):
        earth()
        offset=shop('red 268 400 %d 0'%error)['planetRoute']
        shop(offset['command'])
        shop('burn')
        result=cruise(offset['ticks'])
        actual=result['planet']
        print(error,'mm/s',result['phase'],round(actual['height']),'m')
        assert abs(actual['height']-offset['height'])<.05
        if error>0:
            assert actual['entry'] and result['phase']=='impact' and actual['height']<=125000
            shop('cruise 10',False)
        else:
            assert not actual['entry'] and actual['height']>2e6
    early=earth(ticks=100)
    assert shop(request,False)['state']==early
    other=earth(start=65880,ticks=14500)
    variant=shop('red 265 400 0 0')
    assert variant['state']==other and variant['planetRoute']['command']!=route['command']
    assert 300e3<variant['planetRoute']['height']<500e3
    earth()
    shop(route['command'])
    stop=shop('cancel')['state']
    assert not stop.get('planet') and stop['fuel']==home['fuel']
    shop('cruise 123',False)
    earth(SCOUT)
    shop(request,False)

if __name__=='__main__':
    compare(expedition)
