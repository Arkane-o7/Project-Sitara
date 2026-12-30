"""A modular launch and recovery. Keep this independent of the crewed rehearsal."""
import math
import json
from workshop import compare

SAGAR = 'build 1 2 2 1 2 100 2 1 100'
UDAAN = 'build 1 0 1 1 2 72'


def exercise(send):
    def shop(command, ok=True):
        result=json.loads(send('shop '+command))
        assert (result['result']==0)==ok, (command,result['message'])
        return result

    def launch(craft=SAGAR, ticks=14000):
        shop(craft)
        shop('clock 7200')
        shop('go')
        shop('separate',False)
        return shop('step '+str(ticks))['state']

    orbit=launch()
    assert orbit['inserted']
    plan='45 95 0'
    forecast=shop('checkhome '+plan)
    assert forecast['state']==orbit
    s=forecast['preview']
    c=s['capsule']
    track=forecast['groundTrack']
    assert len(track)>50 and track[0][2]>180000
    assert track[-1]==[c['longitude'],c['latitude'],c['level']]
    print(s['phase'],s['tick'],c)
    assert s['phase']=='recovered' and c['ocean']
    assert c['peakHeat']>100000 and 0<c['shield']<1 and -11<c['contactVertical']<-6
    assert c['mains']>c['drogues']>c['release']>orbit['tick']
    for bad in ('separate','checkhome 0 -90 0','checkhome 1 100 0','checkhome 45 95 120',
                'checkhome 45 0 0','home 45 95 0 extra','steerbank 0','nextentry'):
        assert shop(bad,False)['state']==orbit
    armed=shop('home '+plan)['state']
    assert armed['tick']==orbit['tick'] and armed['burn']['status']=='turning'
    deboost=shop('burn')['state']
    assert deboost['periapsis']<0 and deboost['mass']<orbit['mass']
    assert math.isclose(deboost['burn']['delivered'],95)
    release=shop('separate')['state']
    assert release['mass']==4900 and release['reserve']==0 and release['fuel'][-1]==0
    stage=release['debris'][-1]
    assert math.isclose(release['mass']+stage['mass'],deboost['mass'])
    for key,tolerance in [('r',1e-6),('v',1e-8)]:
        for i in range(3):
            average=(stage[key][i]*stage['mass']+release[key][i]*release['mass'])/deboost['mass']
            assert abs(average-deboost[key][i])<tolerance
    for bad in ('stage','helm 90 90 100 1 1','roll 1','burn','separate','steerbank -91','mains','drogues'):
        assert shop(bad,False)['state']==release
    for phase in ('entry','hot','braking','drogues','mains','final','water','splash'):
        state=shop('nextentry')['state']
        print(state['capsule']['mode'],state['tick'],round(state['height']),round(state['vertical'],2))
        assert state['capsule']['mode']==phase
    assert s==state
    assert abs(c['contactGap'])<.00001 and 20<c['hang']<34
    assert c['sails']==0 and 8<=s['world']-c['touch']<120
    assert c['steady']>=100 and c['heel']<=20 and c['floats'][0]['fill']==1
    assert 0<c['impactLoad']<25 and 1<c['volume']<10
    assert abs(s['height']-c['level'])<3 and abs(s['vertical'])<3
    for cmd in ('step 1','separate','chutes 0','steerbank 0'):
        assert shop(cmd,False)['state']==s

    launch()
    land=shop('checkhome 1800 95 0')['preview']
    print('Landfall',land['capsule']['level'],land['height'])
    assert land['capsule']['mode']=='landfall' and not land['capsule']['ocean']
    assert abs(land['capsule']['contactGap'])<.00001
    assert 1.35<land['height']-land['capsule']['level']<2.1
    delayed=shop('checkhome 3500 95 0')['preview']
    assert delayed['capsule']['ocean'] and delayed['capsule']['sunElevation']>15
    assert 55<delayed['capsule']['longitude']<75
    turned=shop('checkhome 45 95 75')['preview']
    assert turned['capsule']['maxLoad']>c['maxLoad']+1
    assert abs(turned['capsule']['latitude']-c['latitude'])>1
    shop('home '+plan)
    shop('burn')
    shop('separate')
    shop('steerbank 75')
    remaining=turned['tick']-release['tick']
    while remaining:
        n=min(7111,remaining)
        out=shop('step '+str(n))['state']
        remaining-=n
    assert out==turned

    def manual():
        launch()
        shop('home '+plan)
        shop('burn')
        shop('separate')
        shop('chutes 0')
        shop('step 20000')
        one=shop('step '+str(c['drogues']-release['tick']-20000))['state']
        assert one['capsule']['drogues']==-1 and one['height']<=7000
        opened=shop('drogues')['state']
        assert not opened['capsule']['failure']
        shop('drogues',False)
        shop('steerbank 45',False)
    manual()
    assert shop('mains')['state']['capsule']['failure']
    crash=shop('step 10000')['state']
    assert crash['phase']=='impact' and crash['capsule']['mode']=='lost'
    manual()
    low=shop('step '+str(c['mains']-c['drogues']))['state']
    assert low['capsule']['mains']==-1 and low['height']<=2500
    assert not shop('mains')['state']['capsule']['failure']
    end=shop('step 10000')['state']
    end['capsule']['automatic']=True
    assert end==s

    # Normal clock regression. With a constant CG the earlier model could
    # remain on its side with both banks deployed at these departure ticks.
    for begin in [13845,13860,13875,13890]:
        launch(ticks=begin)
        recovered=shop('checkhome '+plan)['preview']
        assert recovered['phase']=='recovered' and recovered['capsule']['steady']>=100
        assert recovered['mass']==4602 and math.isclose(recovered['centre'],1.15-365.94/4602)
        print('Upright',begin,recovered['tick'],round(recovered['capsule']['heel'],2))

    launch(UDAAN,3600)
    shop('separate')
    lost=shop('step 20000')['state']
    assert lost['phase']=='breakup' and lost['capsule']['maxLoad']>12
    print('Steep short flight',lost['height'],lost['capsule']['maxLoad'])

    shop(SAGAR)
    shop('clock 7200')
    shop('depart 1')
    shop('step 14000')
    # One epoch and one physical state regardless of programme mode.
    fleet_prediction=shop('checkhome '+plan)['preview']
    assert fleet_prediction==s
    shop('home '+plan)
    shop('burn')
    shop('separate')
    shop(SAGAR)
    shop('depart 2')
    for _ in range(2):
        fleet=shop('step 20000')['fleet']
    first,second=fleet['ships']
    assert first['phase']=='recovered' and first['tick']==s['tick']
    assert first['capsule']==fleet_prediction['capsule']
    assert second['phase']=='flying' and second['departure']+second['tick']==fleet['clock']
    shop('select 1',False)
    print('Fleet',fleet['clock'],first['phase'],second['phase'])


if __name__=='__main__':
    compare(exercise)
