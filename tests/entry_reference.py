"""Compare the six-DOF undisturbed descent against a rotating-frame point mass.
Generate inputs with atmospheric.py --case profile --profile-out .local/hot.json.
"""
import json
import math
import sys
from bisect import bisect_right
from pathlib import Path
import numpy as np
from scipy.integrate import solve_ivp
from return_reference import read_pack

# P04 geopotential base temperatures and pressures, rounded for this check.
BASE=(0,11000,20000,32000,47000,51000,71000)
TEMPERATURE=(288.15,216.65,216.65,228.65,270.65,270.65,214.65)
PRESSURE=(101325,22632.06,5474.889,868.0187,110.9063,66.93887,3.95642)
GRADIENT=(-.0065,0,.001,.0028,0,-.0028,-.002)
THIN=(86000,90000,100000,110000,120000)
RHO=np.log([6.958e-6,3.416e-6,5.604e-7,9.708e-8,2.222e-8])

def atmosphere(h):
    if h>=86000:
        return math.exp(np.interp(h,THIN,RHO)),None
    z=h/(1+h/6356766)
    i=max(0,bisect_right(BASE,z)-1)
    delta=z-BASE[i]
    b=GRADIENT[i]
    t0=TEMPERATURE[i]
    t=t0+delta*b
    gas=287.05307
    column=math.log1p(delta*b/t0)/b if b else delta/t
    p=PRESSURE[i]*math.exp(-9.80665*column/gas)
    return p/(gas*t),math.sqrt(1.4*gas*t)

def fixed(s):
    a=s['rotation']
    c,t=math.cos(a),math.sin(a)
    turn=np.array([[c,t,0],[-t,c,0],[0,0,1.]])
    r=turn@s['r']
    w=math.tau/read_pack('environment')['sidereal_day']
    v=turn@s['v']+w*np.array([r[1],-r[0],0])
    return np.r_[r,v,s['entry']['energyJm2']]

def verify(states):
    initial=states[0]
    env=read_pack('environment')
    pack=read_pack('entry')
    radius=initial['radius']
    mass=initial['mass']  # The reference omits pulse expenditure.
    spin=math.tau/env['sidereal_day']
    angle=math.radians(pack['trim_angle'])
    drag_scale=read_pack('vehicle')['drag_scale']
    def rhs(t,y):
        r=y[:3]
        d=math.hypot(*r)
        x,y0,z=r/d
        h=d-radius
        v=y[3:6]
        # ECEF dynamics include the centrifugal and Coriolis terms.
        u=1.5*env['j2']*(radius/d)**2
        k=1+u*(1-5*z*z)
        g=(-env['mu']/d**2)*np.array([x*k,y0*k,z*(k+2*u)])
        g+=spin*np.array([2*v[1]+spin*r[0],-2*v[0]+spin*r[1],0.])
        if h<=100000:
            east=np.array([-y0,x,0])/math.hypot(x,y0)
            north=np.array([east[1]*-z,east[0]*z,math.hypot(x,y0)])
            p=.041*(initial['world']+t)+.0004*h
            v=v+env['wind']*math.exp(-h/11000)*((1+.12*math.sin(p))*east-.21*math.cos(.31*p)*north)
        speed=math.hypot(*v)
        rho,sound=atmosphere(h)
        rho*=env['density_scale']
        mach=speed/sound if sound else 25.
        cd=np.interp(mach,pack['cm_mach'],pack['cm_cd'])
        a=.5*rho*speed**2*math.pi*1.75**2*cd*drag_scale/mass
        # Constant full-lift bank. The independent model follows trim
        # exactly and omits measured incidence error and angular dynamics.
        fwd=v/speed
        vertical=r/d
        lift=vertical-fwd*(vertical@fwd)
        f=min(1.,max(0.,(mach-.6)/2.4))
        ld=pack['cm_ld']*math.sin(angle*f*f*(3-2*f))/math.sin(angle)
        acceleration=g-a*fwd+a*ld*lift/math.hypot(*lift)
        hot=min(1.,max(0.,.5*(mach-3)))
        heat=.000174153*math.sqrt(rho/pack['heat_radius'])*speed**3*hot**2*(3-2*hot)
        return [*y[3:6],*acceleration,heat]

    ticks=[(int(s['tick'])-int(initial['tick']))*.05 for s in states]
    sol=solve_ivp(rhs,[0,ticks[-1]],fixed(initial),method='DOP853',rtol=2e-10,
                  atol=1e-8,max_step=5,t_eval=ticks)
    assert sol.success
    dx=dv=heat=0.
    for s,ref in zip(states,sol.y.T):
        actual=fixed(s)
        dx=max(dx,math.dist(actual[:3],ref[:3]))
        dv=max(dv,math.dist(actual[3:6],ref[3:6]))
        heat=max(heat,abs(actual[-1]-ref[-1]))
    print(f'{len(states)} ECEF reference points. Largest differences {dx:.2f} m, {dv:.4f} m/s, {heat/1e6:.5f} MJ/m²')
    assert dx<1000 and dv<2.5 and heat<.01*sol.y[6,-1]

if __name__=='__main__':
    verify(json.loads(Path(sys.argv[1]).read_text()))
