"""Independent high-order transfer check. Needs NumPy, SciPy and a saved X05 response."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import math
import numpy as np
from scipy.interpolate import CubicHermiteSpline
from scipy.integrate import solve_ivp
from workshop import SCOUT
from descent import LANDER

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from moon_vectors import STEP, EPOCH, equator, vectors


def check(path,native):
    data=np.asarray(list(vectors(path)))
    moon=CubicHermiteSpline(np.arange(len(data))*STEP,data[:,0,:],data[:,1,:])
    # X05 separate query for 31 Dec 2026 at 13:34 UT. No table knot
    # occurs at this minute. Raw geocentric ICRF metres and m/s.
    check_time=4*86400+13*3600+9*60
    target=equator([-367629877.9205538,-102407298.4839279,-76715349.44248895])
    velocity=equator([267.0435749569325,-867.0541910183741,-433.5931173847966])
    dr=np.linalg.norm(moon(check_time)-target)
    dv=np.linalg.norm(moon(check_time,1)-velocity)
    print('Independent Horizons residual %.3f m and %.4f m/s'%(dr,dv))
    assert dr<2 and dv<.002
    with subprocess.Popen([native],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as pilot:
        def run(line):
            pilot.stdin.write('shop '+line+'\n')
            pilot.stdin.flush()
            reply=json.loads(pilot.stdout.readline())
            assert reply['result']==0,reply['message']
            return reply
        for op in [SCOUT,'clock 40800','go','step 14000']:
            run(op)
        plan=run('course 200 0 0')['course']
        run(plan['command'])
        start=run('burn')['state']
        end=run('sail '+str(plan['ticks']))['state']
        for op in [LANDER,'clock 40800','go','step 14000',plan['command'],'burn','sail '+str(plan['ticks']),
                   'brake 0','burn','descend 30']:
            run(op)
        down=run('nextland')['state']
        gate=run('nextland')['state']
        assert down['landing']['mode']=='coasting' and gate['landing']['mode']=='braking'
        assert gate['landing']['fuel']==down['landing']['fuel']
        run('nextland')
        run('nextland')
        off=run('landing 0 0 0')['state']
        impact=run('nextland')['state']
        assert impact['phase']=='impact'
        pilot.stdin.close()

    degrees=math.pi/180
    days0=(EPOCH-946728000.)/86400.
    axis=(18.697375+24.065709824279*days0)*math.tau/24.
    rz=np.array([[math.cos(axis),math.sin(axis),0],[-math.sin(axis),math.cos(axis),0],[0,0,1]])
    def sun(t):
        d=days0+t/86400.
        m=(357.529+.98560028*d)*degrees
        e=(23.439-.00000036*d)*degrees
        lon=(280.459+.98564736*d+1.915*math.sin(m)+.020*math.sin(2*m))*degrees
        u=np.array([math.cos(lon),math.sin(lon)*math.cos(e),math.sin(lon)*math.sin(e)])
        return rz@u*149597870700*(1.00014-.01671*math.cos(m)-.00014*math.cos(2*m))

    def field(t,y):
        r=y[:3]
        def tidal(s,gm):
            return gm*((s-r)/np.linalg.norm(s-r)**3-s/np.linalg.norm(s)**3)
        d=np.linalg.norm(r)
        z=r[2]/d
        oblateness=1.5*.00108263*(6378136.6/d)**2
        a=-398600435507000*r/d**3*(1+oblateness*(np.array([1,1,3])-5*z*z))
        return np.r_[y[3:],a+tidal(moon(t),4.902800118e12)+tidal(sun(t),1.32712440041279419e20)]

    origin=start['world']
    stop=end['world']
    trace=solve_ivp(field,(origin,stop),start['r']+start['v'],method='DOP853',
                    max_step=1800,rtol=2e-12,atol=1e-7)
    assert trace.success
    distance=np.linalg.norm(trace.y[:3,-1]-end['r'])
    lunar=np.linalg.norm(moon(stop)-end['journey']['moon'])
    height=np.linalg.norm(trace.y[:3,-1]-moon(stop))-1737400
    print('At workshop closest approach, geometric lunar centre error %.3f m'%lunar)
    print('DOP853 spacecraft residual %.3f m, independent height %.3f m'%(distance,height))
    assert lunar<1. and distance<250. and abs(height-200000)<5000.

    for key,a,b in [('Descent coast',down,gate),('Free fall',off,impact)]:
        dt=b['world']-a['world']
        calc=solve_ivp(field,(a['world'],b['world']),a['r']+a['v'],method='DOP853',
                       max_step=60,rtol=1e-13,atol=1e-9)
        assert calc.success
        dr=np.linalg.norm(calc.y[:3,-1]-b['r'])
        dv=np.linalg.norm(calc.y[3:,-1]-b['v'])
        print('%s %.2f s, DOP853 difference %.6f m %.8f m/s'%(key,dt,dr,dv))
        assert dr<.1 and dv<.0001


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('--native',default='build/native/pilot')
    args=parser.parse_args()
    check(args.source,args.native)
