"""DOP853 verification of SITARA's variable-mass orbit previews.

Optional comparison requiring NumPy and SciPy. Read only the initial state,
environment, propulsion parameters and chosen direction as inputs.
"""
import numpy as np
from scipy.integrate import solve_ivp
from manoeuvre import AT, PILOT, EXHAUST, THRUST_N, track, burn, run
from return_reference import read_pack

ENV = read_pack('environment')
MU = ENV['mu']
FLOW = THRUST_N/EXHAUST


def integrate(initial, duration, final_perigee=None, *, normal=False, coast=False):
    radius = initial['radius']
    mass = initial['mass']
    direction = np.sign(duration)
    def rate(time,state):
        x,y,z = state[:3]
        r2 = x*x+y*y+z*z
        scale = -MU/r2**1.5
        tide = 1.5*ENV['j2']*radius**2/r2
        eq = scale*(1+tide*(1-5*z*z/r2))
        polar = eq+2*scale*tide
        gravity = np.array([x*eq,y*eq,z*polar])
        vel = state[3:]
        if coast:
            return np.r_[vel,gravity]
        side = np.cross(state[:3],vel) if normal else vel-(vel@state[:3])/r2*state[:3]
        unit = direction*side/np.linalg.norm(side)
        return np.r_[vel,gravity+unit*THRUST_N/(mass-time*FLOW)]

    def perigee(time,state):
        pos,vel = state[:3],state[3:]
        major = 1/(2/np.linalg.norm(pos)-(vel@vel)/MU)
        h = np.cross(pos,vel)
        return major*(1-np.sqrt(max(0,1-(h@h)/(MU*major))))-radius-final_perigee
    perigee.terminal = True
    out = solve_ivp(rate,(0,abs(duration)),np.r_[initial['r'],initial['v']],
                    method='DOP853',rtol=3e-13,atol=1e-10,
                    events=perigee if final_perigee is not None else None)
    assert out.success
    if final_perigee is not None:
        assert out.status==1
    return out.y[:3,-1],out.y[3:,-1],out.t[-1]


def check(duration, normal=False):
    if normal:
        from plane_burn import turn, fire
        setup=turn(duration)+[f'plane {duration}',fire(duration)]
    else:
        setup=track(duration)+[f'manoeuvre {duration}',burn(duration)]
    rows = run(PILOT, setup+[
                                     f'advance {AT+20*abs(duration)} 0'])
    start, preview, actual = rows[-3]['state'], rows[-3]['preview'], rows[-1]['state']
    r,v,t = integrate(start,duration,normal=normal)
    if normal:
        # Use independent coast and burn endpoints. Compare the spherical
        # angles via acos, separately from the core's atan2 formulation.
        coast_r,coast_v,_=integrate(start,duration,coast=True)
        def pole(x,y):
            h=np.cross(x,y)
            return h/np.linalg.norm(h)
        p=preview['plane']
        burn_axis=pole(r,v)
        coast_axis=pole(coast_r,coast_v)
        assert abs(np.arccos(burn_axis[2])-p['inclination'])<1e-10
        assert abs(np.arccos(coast_axis[2])-p['coast'])<1e-10
        assert abs(np.arccos(burn_axis@coast_axis)-p['tilt'])<1e-10
        if abs(duration)==1:
            # NASA G186, eq. A4. At the first second, the difference
            # from a coasting orbit is given by di/dt = r W cos(u) / h.
            h=np.cross(start['r'],start['v'])
            node=np.cross([0,0,1],h)
            cos_u=node@start['r']/(np.linalg.norm(node)*np.linalg.norm(start['r']))
            rate=np.linalg.norm(start['r'])*cos_u*THRUST_N/start['mass']/np.linalg.norm(h)
            assert abs((p['inclination']-p['coast'])/(duration*rate)-1)<.001
    _,_,dt = integrate(dict(start,r=r,v=v,mass=start['mass']-FLOW*t), -900, start['home']['target'])
    dr = np.linalg.norm(preview['r']-r)
    dv = np.linalg.norm(preview['v']-v)
    error = abs(dt*FLOW-preview['returnKg'])
    print('normal' if normal else 'horizontal',f'{duration:+4} s  preview {dr:.7f} m {dv:.10f} m/s  reserve {error:.7f} kg',
          f' flown {np.linalg.norm(actual["r"]-r):.4f} m {np.linalg.norm(actual["v"]-v):.5f} m/s')
    assert dr<.0001 and dv<.000001 and error<.0001


if __name__=='__main__':
    for seconds in (1,-1,35,-60,120,-120):
        check(seconds)
        check(seconds,normal=True)
