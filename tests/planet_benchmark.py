"""Independent heliocentric DOP853 integration using the original Horizons replies."""
import argparse
from datetime import datetime
from pathlib import Path
import sys
import subprocess
import json
import numpy as np
from scipy.integrate import solve_ivp
from scipy.interpolate import CubicHermiteSpline
from scipy.spatial.transform import Rotation
from planet import LOHIT

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from planet_vectors import BODIES,states,equator


def check(folder,native):
    models={}
    for name,(_,days) in BODIES.items():
        samples=np.array(list(states(folder,name)))
        models[name]=CubicHermiteSpline(np.arange(len(samples))*days*86400,samples[:,0,:],samples[:,1,:])
    # Separate requests, centred on 2027-09-21 at 18:58 UT.
    t_check=(datetime(2027,9,21,18,58)-datetime(2026,12,27,0,25)).total_seconds()
    for name,q,v in [
        ('earth',[150120304.6946585,-4361682.324773927,-1892034.983044369],
                 [.4693453544008786,27.21099042708794,11.79595204832103]),
        ('mars',[-73689217.34830192,-193268241.5839041,-86661357.22185853],
                 [23.79595036004433,-5.112565250705125,-2.986757061781474])]:
        dr=np.linalg.norm(models[name](t_check)-np.array(equator(q))*1000.)
        dv=np.linalg.norm(models[name](t_check,1)-np.array(equator(v))*1000.)
        print('Off-grid',name,'%.3f m, %.6f m/s'%(dr,dv))
        assert dr<100 and dv<.01
    with subprocess.Popen([native],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as pilot:
        def run(line):
            pilot.stdin.write('shop '+line+'\n')
            pilot.stdin.flush()
            x=json.loads(pilot.stdout.readline())
            assert x['result']==0,x['message']
            return x
        for command in (LOHIT,'clock 66000','go','step 16000'):
            run(command)
        route=run('red 268 400 0 0')['planetRoute']
        run(route['command'])
        start=run('burn')['state']
        # For comparison with an observer in Earth's centre, evaluate the
        # rotation when the observed photons left Mars. Horizons uses west.
        t_emit=t_check-16.95121514*60
        x=run('cruise '+str(round((t_emit-start['world'])*20)))['state']
        qw,qx,qy,qz=x['planet']['attitude']
        local=Rotation.from_quat([qx,qy,qz,qw]).inv()
        mars=models['mars'](t_emit)
        for title,d,lon,lat in [('Earth',models['earth'](t_check)-mars,211.876651,17.483290),
                                ('Sun',-mars,185.622526,6.058367)]:
            a,b,c=local.apply(d)
            west=np.rad2deg(np.arctan2(c,a))%360
            geodetic=np.rad2deg(np.arctan2(b*(3396.19/3376.2)**2,np.hypot(a,c)))
            print('Mars to',title,'%.4f W %.4f N'%(west,geodetic),'reference',lon,lat)
            assert abs(lon-west)<.05 and abs(geodetic-lat)<.06
        end=run('cruise '+str(start['tick']+route['ticks']-x['tick']))['state']
        pilot.stdin.close()
    # Independent force evaluation, gravitational parameters in SI.
    mus=np.array([4.902800118e12,4.2828375816e13,2.2031868551e13,3.24858592e14,
                  1.267127641e17,3.79405848418e16])[:,None]
    def derivative(t,y):
        earth=models['earth'](t)
        r=y[:3]
        p=np.array([earth+models['moon'](t),models['mars'](t),models['mercury'](t),
                    models['venus'](t),models['jupiter'](t),models['saturn'](t)])
        def pull(a):
            return a/np.linalg.norm(a,axis=-1,keepdims=True)**3
        v=r-earth
        inv=1/(v@v)
        obl=1.5*.00108263*6378136.6**2*inv
        oblate=pull(v)*(1+obl*(np.array([1,1,3])-5*v[2]**2*inv))
        a=-1.32712440041279419e20*pull(r)-398600435507000.*(pull(earth)+oblate)
        a+=(mus*(pull(p-r)-pull(p))).sum(axis=0)
        return np.concatenate([y[3:],a])
    first=start['planet']
    last=end['planet']
    y0=first['solarPosition']+first['solarVelocity']
    result=solve_ivp(derivative,(start['world'],end['world']),y0,method='DOP853',
                     rtol=5.e-14,atol=1.e-9,max_step=43200)
    assert result.success
    finish=result.y[:,-1]
    dr=np.linalg.norm(finish[:3]-last['solarPosition'])
    dv=np.linalg.norm(finish[3:]-last['solarVelocity'])
    height=np.linalg.norm(finish[:3]-models['mars'](end['world']))-3389500.
    print('At nominal closest approach, %.3f m, %.5f m/s difference. DOP853 height %.3f m'%(dr,dv,height))
    assert dr<250 and abs(height-400000)<1000 and dv<.25


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--native',default='build/native/pilot')
    args=parser.parse_args()
    check(args.folder,args.native)
