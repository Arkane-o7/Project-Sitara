"""Optional event cross-check with an independent integrator and root solver."""
import math
import numpy as np
from scipy.integrate import solve_ivp

from manoeuvre import ORBIT, AT, PILOT, track, burn, run
from return_reference import read_pack

ENV = read_pack('environment')
VEHICLE = read_pack('vehicle')
OMEGA = math.tau / ENV['sidereal_day']
HEIGHTS = np.array([200, 250, 300, 350, 400, 450, 500, 600, 800, 1000])*1000
LOG_RHO = np.log([2.541e-10, 6.073e-11, 1.916e-11, 7.014e-12, 2.803e-12,
                  1.184e-12, 5.215e-13, 1.137e-13, 1.136e-14, 3.561e-15])
# Rehearsal's free-molecular proxy for CM + SM. This is an estimated
# configuration input, independent of the orbit event search.
AREA_CD = math.pi*4*(.32+.28*math.exp(-(1.08/.34)**2))*VEHICLE['drag_scale']


def landmarks(initial, period, air):
    radius = initial['radius']
    def field(t, y):
        r, v = y[:3], y[3:]
        rr = r@r
        j = 1.5*ENV['j2']*radius**2/rr
        acc = (-ENV['mu']/rr**1.5)*r*(1+j*(np.array([1.,1.,3.])-5*r[2]**2/rr))
        if air:
            height = math.sqrt(rr)-radius
            assert HEIGHTS[0]<height<HEIGHTS[-1]
            rho = math.exp(np.interp(height,HEIGHTS,LOG_RHO))*ENV['density_scale']
            rel = v-OMEGA*np.array([-r[1],r[0],0])
            acc -= .5*rho*AREA_CD*np.linalg.norm(rel)*rel/initial['mass']
        return np.r_[v,acc]

    out = solve_ivp(field, (0,period), np.r_[initial['r'],initial['v']], method='DOP853',
                    events=(lambda t,y:y[2], lambda t,y:y[:3]@y[3:]),
                    rtol=2.e-13, atol=1.e-10, max_step=13.)
    assert out.success
    points = []
    for i, (times, states) in enumerate(zip(out.t_events, out.y_events)):
        for t, y in zip(times, states):
            if i:
                # Classify direction by curvature of squared distance.
                kind = 'low' if y[3:]@y[3:] + y[:3]@field(t,y)[3:]>0 else 'high'
            else:
                kind = 'north' if y[5]>0 else 'south'
            points.append((t,kind,y[:3]))
    return sorted(points)


def check(setup):
    row = run(PILOT,setup+['forecast 0'])[-1]
    s, chart = row['state'], row['forecast']
    actual = chart['marks']
    assert chart['status']=='period'
    for air in [False,True]:
        ref = landmarks(s,chart['period'],air)
        assert [p['kind'] for p in actual]==[item[1] for item in ref]
        assert {'low','high','north','south'}<=set(p['kind'] for p in actual)
        dt = max(abs(t-p['offset']) for (t,_,_),p in zip(ref,actual))
        dr = max(np.linalg.norm(r-p['r']) for (_,_,r),p in zip(ref,actual))
        print(s['tick'], 'drag' if air else 'vacuum',len(ref),'points, max timing s',dt,'position m',dr)
        if air:
            assert dt<.00005 and dr<.4, (dt,dr)


if __name__=='__main__':
    check(ORBIT)
    for duration in (-60,120):
        check(track(duration)+[burn(duration),f'advance {AT+20*abs(duration)+100} 0'])
