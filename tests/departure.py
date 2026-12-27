"""Independent dynamics, mass and render socket checks for the two departing boosters."""
import json
import sys
import math
from pathlib import Path
from parity import reference, rotate, add, sub, PACK, ROOT
from mount import cross
from portable import PILOT, run as execute
import parity

def scale(v,k):
    return tuple(x*k for x in v)


def run():
    parity.TICKS=[3919,*range(3920,3981),4020,4100,4700]
    history=list(reference(PILOT))
    prior=history[0][0]
    f=history[1][0]
    for i in range(2):
        a=prior['parts'][i]
        b=f['parts'][i]
        assert a['attached'] and not b['attached']
        assert b['released']=='3920'
        dv=rotate(f['q'],sub(b['v'],f['v']),True)
        inherited=cross(f['omega'],sub(b['station'],f['com']))
        assert math.dist(dv,inherited)<1e-8,('artificial velocity step',dv,inherited)
        assert not a['jetFlow'] and not b['jetFlow']
        assert not a['flow'] and not b['flow']
    print('Joint velocity continuous at release')
    fields=json.loads((ROOT/'missions/gaganyaan/vehicle.json').read_text())['fields']
    fuel,span,isp=[fields['ejection_'+k]['value'] for k in ('load','span','isp')]
    assert [(event['kind'],event['tick']) for event in history[-1][1] if event['kind'] in
        ('booster-release','ejection-end')]==[('booster-release','3920'),('ejection-end','3952')]
    assert abs(sum(p['mass'] for p in f['parts'] if p['attached'])-f['mass'])<1e-6
    for i in range(2):
        name=f['parts'][i]['id']
        sockets=PACK[name]['sockets']
        assert sum(k.startswith('eject') for k in sockets)==6
        spent=0
        for k,(s,events) in enumerate(history[1:]):
            p=s['parts'][i]
            t=(int(s['tick'])-3920)/20
            u=min(1,t/span)
            dm=fuel*(3*u*u-2*u*u*u)
            assert abs(p['propellant']-(fuel-dm))<1e-6
            assert abs(p['mass']-(33250-dm))<1e-6
            assert abs(p['flow']-6*fuel/span*u*(1-u))<1e-7
            assert (p['jetFlow']>0)==(0<t<span)
            assert math.isclose(p['jetFlow'],3*(p['noseFlow']+p['baseFlow']),abs_tol=1e-8)
            if t>span:
                continue
            # Independently reconstruct the wrench from the actual socket rays.
            torque=(0,0,0)
            for j in range(6):
                exit_=sockets['eject'+str(j)]
                axis=sub(sockets['stream'+str(j)],exit_)
                assert abs(math.hypot(*axis)-1)<.00001
                assert axis[1]>.8 and (1-2*i)*axis[0]>0
                force=scale(axis,-isp*9.80665*p['noseFlow' if j<3 else 'baseFlow'])
                torque=add(torque,cross(sub(exit_,p['station']),force))
            if 3<=k<=29:
                before,after=[history[k+1+delta][0]['parts'][i]['omega'] for delta in (-1,1)]
                inertia=[p['mass']*v for v in ((3*1.6**2+23**2)/12,)*2+(1.6**2/2,)]
                I=lambda x:tuple(a*b for a,b in zip(x,inertia))
                approx=add(I(scale(sub(after,before),10)),cross(p['omega'],I(p['omega'])))
                assert math.dist(approx,torque)/math.hypot(*torque)<.006,(k,torque,approx)
            spent=dm
        assert abs(spent-fuel)<1e-8
        p=history[33][0]['parts'][i]
        assert p['omega'][0]>.12 and abs(math.hypot(*p['q'])-1)<1e-10
        print(name,'expelled kg',spent,'final omega rad/s',*(round(v,5) for v in p['omega']))
    sequence=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0','advance 3933 0','save']
    checkpoint=execute(PILOT,sequence)[-1]
    again=execute(PILOT,['restore '+checkpoint['save'],'advance 4700 0'])
    assert checkpoint['state']==again[0]['state'] and again[-1]['state']==history[-1][0]
    print('Firing checkpoint and both trajectories reproduced')
    if len(sys.argv)>1:
        poses=[]
        for s,_ in history[1:]:
            if int(s['tick'])>3980:
                break
            poses.append(dict(tick=s['tick'],com=s['com'],q=s['q'],bodies=[
                dict(id=p['id'],q=p['q'],centre=sub(p['r'],s['r']),station=p['station'])
                for p in s['parts'][:2]]))
        Path(sys.argv[1]).write_text(json.dumps(poses))
    return history


if __name__=='__main__':
    run()
