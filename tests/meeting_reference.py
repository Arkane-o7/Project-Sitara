"""Independent two-body plus J2 and drag integration between the powered arcs.

Use measured attitude to reconstruct the changing broadside area. Only the
inertial state at first cutoff initializes this solver. No correction from the
simulated positions or velocities is applied during the coast.
"""
import math

import numpy as np
from scipy.integrate import solve_ivp

from meeting_cases import launch
from return_reference import read_pack
from workshop import compare

ENV=read_pack('environment')
OMEGA=math.tau/ENV['sidereal_day']
MASS_PARAMETER=ENV['mu']
HEIGHTS=np.array([150,180,200,250,300,350,400,450,500,600,800,1000])*1000
DENSITY=np.log([2.076e-9,5.194e-10,2.541e-10,6.073e-11,1.916e-11,7.014e-12,
                2.803e-12,1.184e-12,5.215e-13,1.137e-13,1.136e-14,3.561e-15])


def axis(state):
    w,x,y,z=state['q']
    return [2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]


def crosscheck(send):
    ask,_=launch(send)
    plan=ask('meet 1 80 0 500')['meeting']
    ask('nextmeet')
    initial=ask('nextmeet')['state']
    assert initial['tick']==plan['coast'] and initial['burn']['status']=='complete'
    start,stop=initial['tick'],plan['brake']
    radius=initial['radius']
    length=initial['length']-initial['base']
    # Sample the nose frequently during the turn and more sparsely at
    # transfer apogee where the density is zero in this model.
    state=initial
    times=[0.]
    noses=[axis(state)]
    while state['tick']<stop:
        left=stop-state['tick']
        step=5 if left<=2500 or state['tick']<start+400 else min(400,left-2500)
        state=ask('step '+str(min(step,left)))['state']
        assert state['mass']==initial['mass'] and state['thrust']==0
        times.append((state['tick']-start)*.05)
        noses.append(axis(state))
    times=np.array(times)
    coords=np.array(noses).T

    def field(t,y):
        r,v=y[:3],y[3:]
        rr=r@r
        j=1.5*ENV['j2']*radius**2/rr
        a=(-MASS_PARAMETER/rr**1.5)*r*(1+j*(np.array([1.,1.,3.])-5*r[2]**2/rr))
        h=math.sqrt(rr)-radius
        if h<HEIGHTS[-1]:
            assert h>HEIGHTS[0]
            rho=math.exp(np.interp(h,HEIGHTS,DENSITY))
            rel=v-OMEGA*np.array([-r[1],r[0],0])
            nose=np.array([np.interp(t,times,c) for c in coords])
            sin2=1-(nose@rel)**2/(nose@nose)/(rel@rel)
            area=.39*math.pi*4+.9*length*4*sin2
            a-=.5*rho*area*math.sqrt(rel@rel)*rel/initial['mass']
        return np.r_[v,a]

    sol=solve_ivp(field,(0,times[-1]),np.r_[initial['r'],initial['v']],
                  method='DOP853',max_step=15.,rtol=2.e-13,atol=1.e-10)
    assert sol.success and state['tick']==stop
    dr=math.dist(state['r'],sol.y[:3,-1])
    dv=math.dist(state['v'],sol.y[3:,-1])
    print('Independent DOP853 coast',times[-1],'s, residual position m',dr,'velocity m/s',dv)
    assert dr<.5 and dv<.001
    ask('nextmeet')
    result=ask('nextmeet')
    assert result['state']['tick']==plan['arrival']
    target=result['fleet']['ships'][0]
    r,v=np.array(target['r']),np.array(target['v'])
    h=np.cross(r,v)
    along=np.cross(h,r)
    arm=-along/math.sqrt(along@along)*plan['gap']
    rotation=h/(r@r)
    miss=math.dist(r+arm,result['state']['r'])
    mismatch=math.dist(v+np.cross(rotation,arm),result['state']['v'])
    assert abs(miss-result['state']['meeting']['miss'])<1.e-6
    assert abs(mismatch-result['state']['meeting']['mismatch'])<1.e-8
    print('Independent target frame errors',miss,mismatch)


if __name__=='__main__':
    compare(crosscheck)
