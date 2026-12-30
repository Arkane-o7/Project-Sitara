"""Fly the actual workshop vehicle to a moving lunar encounter."""
import math
import json
from workshop import compare, SCOUT


def sortie(send):
    def shop(command,valid=True):
        r=json.loads(send('shop '+command))
        assert (r['result']==0)==valid,(command,r['message'])
        return r
    def parking(start=40800):
        shop(SCOUT)
        shop('clock '+str(start))
        shop('course 200 0 0',False)
        shop('go')
        shop('course 200 0 0',False)
        return shop('step 14000')['state']
    home=parking()
    assert home['inserted'] and home['reserve']>3600
    plan=shop('course 200 0 0')
    assert plan['state']==home
    path=plan['course']
    print('Target solution',path['command'],round(path['height']/1000,1),'km, coast',path['seconds']/86400,'days')
    assert 2.5*86400<path['seconds']<6*86400
    assert abs(path['height']-200000)<5000
    assert len(path['points'])>30
    armed=shop(path['command'])['state']
    assert armed['burn']['status']=='turning'
    assert armed['r']==home['r'] and armed['fuel']==home['fuel']
    cut=shop('burn')['state']
    assert cut==plan['preview']
    assert cut['burn']['status']=='complete'
    assert cut['fuel'][-1]<home['fuel'][-1]
    assert cut['reserve']>750
    assert cut['journey']['moonDistance']>340000000
    stop=path['ticks']
    flyby=shop('sail '+str(stop))['state']
    tour=flyby['journey']
    assert abs(tour['moonHeight']-path['height'])<1
    assert math.isclose(math.dist(flyby['r'],tour['moon']),tour['moonDistance'])
    assert flyby['fuel']==cut['fuel'] and flyby['tick']==cut['tick']+stop
    assert flyby['world']*20==home['start']*20+flyby['tick']
    assert 1900<tour['speed']<3400
    # Subsolar longitude and latitude near 31 Dec 13:34 UT (X05).
    q,x,y,z=tour['attitude']
    assert math.isclose(q*q+x*x+y*y+z*z,1.,abs_tol=1e-10)
    dot=lambda a,b:sum(u*v for u,v in zip(a,b))
    sun=flyby['sun']
    east=dot(sun,[-2*(x*z+q*y),-2*(y*z-q*x),-1+2*(x*x+y*y)])
    prime=dot(sun,[1-2*(y*y+z*z),2*(x*y+q*z),2*(x*z-q*y)])
    north=dot(sun,[2*(x*y-q*z),1-2*(x*x+z*z),2*(y*z+q*x)])
    lat=math.degrees(math.asin(north))
    lon=math.degrees(math.atan2(east,prime))%360
    print('Subsolar east and north',round(lon,3),round(lat,3))
    assert abs(lat+1.02)<.25 and abs(lon-268.4)<.35
    print('Pass',tour['moonHeight']/1000,'km at',tour['speed'],'m/s with',flyby['reserve'],'m/s left')
    parking()
    shop(path['command'])
    shop('burn')
    shop('sail 4029')
    repeated=shop('sail '+str(stop-4029))['state']
    assert repeated==flyby
    shop('brake 400000',False)
    preview=shop('checkbrake 0')
    assert preview['state']==flyby
    kept=preview['preview']
    assert kept['journey']['captured'] and kept['journey']['period']>5000
    assert 60000<kept['journey']['periapsis']<300000
    assert kept['fuel'][-1]<flyby['fuel'][-1]
    assert shop('brake 0')['state']['burn']['status']=='turning'
    captured=shop('burn')['state']
    assert captured==kept
    print('Lunar orbit',round(kept['journey']['periapsis']/1000,1),'x',
          round(kept['journey']['apoapsis']/1000,1),'km',round(kept['reserve']),'m/s')
    lap=shop('sail '+str(round(kept['journey']['period']*20)))['state']
    assert lap['journey']['captured']
    assert abs(lap['journey']['moonHeight']-kept['journey']['moonHeight'])<5000
    assert lap['fuel']==kept['fuel']
    shop('inject 4000 3200000 0',False)
    assert parking()==home
    offset=shop('course 200 300 0')['course']
    assert abs(offset['height']-path['height'])>30000
    impact=shop('course 200 -50 0')['course']
    assert impact['height']<=0
    shop(impact['command'])
    shop('burn')
    hit=shop('sail '+str(impact['ticks']))['state']
    assert hit['phase']=='impact' and hit['journey']['impact']
    assert hit['tick']-hit['burn']['finish']==impact['ticks']
    assert 0>=impact['height']==hit['journey']['moonHeight']> -160
    # An optional third stage can leave a tank in Earth orbit. Propagate
    # the tank independently of the transfer stage, even across a split.
    heavy='build 0 4 3 1 3 100 2 2 100 2 1 30'
    def discard():
        shop(heavy)
        shop('clock 40800')
        shop('go')
        shop('step 19500')
        stage=shop('stage')['state']
        assert stage['active']==2 and len(stage['debris'])==1
        return stage
    discard()
    other=shop('course 200 0 0')['course']
    shop(other['command'])
    left=shop('burn')['state']
    first=shop('sail 16800')['state']
    assert first['debris'] and math.dist(first['debris'][0]['r'],left['debris'][0]['r'])>1.e6
    discard()
    shop(other['command'])
    shop('burn')
    shop('sail 913')
    assert shop('sail 15887')['state']==first
    assert parking()==home
    shop(path['command'])
    shop('step 160')
    cancelled=shop('cancel')['state']
    assert not cancelled['journey'] and cancelled['fuel']==home['fuel']
    assert cancelled['burn']['status']=='cancelled'
    assert parking(7200)['r']!=home['r']
    shop('course 200 0 0',False)


if __name__=='__main__':
    compare(sortie)
