"""Independent DOP853 reference for the finite-burn preview and return states.
Run after tests/return_profile.py --case profile --out .local/entry.json.
"""
import json
import math
from pathlib import Path
import sys
import numpy as np
from scipy.integrate import solve_ivp

BASE=Path(__file__).resolve().parents[1]/'missions/gaganyaan'


def read_pack(name):
    return {key:x['value'] for key,x in json.loads((BASE/(name+'.json')).read_text())['fields'].items()}


def verify(samples):
    data=read_pack('environment')
    mission=read_pack('mission')
    vehicle=read_pack('vehicle')
    propulsion=read_pack('propulsion')
    start=next(s for s in samples if s['phase']=='deboost' and s['tick']==s['home']['start'])
    split=next(s for s in samples if s['phase']=='approach' and s['tick']==s['home']['split'])
    entry=next(s for s in samples if s['phase']=='entry' and s['tick']==s['home']['entry'])
    expected=start['home']['plan']
    radius=start['radius']
    mu,omega=data['mu'],math.tau/data['sidereal_day']
    ve=propulsion['service_isp']*9.80665
    thrust=propulsion['service_thrust']
    m0=start['mass']
    crew=vehicle['dry'][5]+propulsion['cm_load']

    def gravity(r):
        r2=r@r
        p=1.5*data['j2']*radius**2/r2
        return (-mu/r2**1.5)*r*(1+p*(np.array([1.,1.,3.])-5*r[2]**2/r2))

    def direction(y):
        r,v=y[:3],y[3:]
        tangential=v-r*((v@r)/(r@r))
        return -tangential/np.linalg.norm(tangential)

    def rate(t,y):
        return np.r_[y[3:],gravity(y[:3])+direction(y)*thrust/(m0-t*thrust/ve)]

    def cutoff(t,y):
        r,v=y[:3],y[3:]
        # Solve the vis-viva relation and infer e from scalar angular momentum.
        a=1/(2/np.linalg.norm(r)-(v@v)/mu)
        h2=(r@r)*(v@v)-(r@v)**2
        return a*(1-math.sqrt(max(0,1-h2/(mu*a))))-radius-mission['return_floor']

    def ballistic(t,y):
        return np.r_[y[3:],gravity(y[:3])]

    def integrate(rhs,y,end,limit):
        end.terminal=True
        end.direction=-1
        sol=solve_ivp(rhs,(0,limit),y,method='DOP853',rtol=1e-12,atol=1e-9,max_step=30,events=end)
        assert sol.status==1
        return sol.t[-1],sol.y[:,-1]

    burn,off=integrate(rate,np.array(start['r']+start['v']),cutoff,900)
    coast,joined=integrate(ballistic,off,
        lambda t,y:np.linalg.norm(y[:3])-radius-mission['service_drop'],3000)
    remaining=m0-burn*thrust/ve
    gap=vehicle['stations'][5]-vehicle['stations'][4]
    axis=direction(joined)
    free=joined+(1-crew/remaining)*np.r_[gap*axis,mission['service_gap']*axis]
    approach,at=integrate(ballistic,free,
        lambda t,y:np.linalg.norm(y[:3])-radius-mission['entry_level'],500)
    total=burn+coast+approach
    lat=math.asin(at[2]/np.linalg.norm(at[:3]))
    lon=math.remainder(math.atan2(at[1],at[0])-omega*(start['world']+total),math.tau)
    gamma=math.asin((at[:3]@at[3:])/np.linalg.norm(at[:3])/np.linalg.norm(at[3:]))
    reference=dict(burn=burn,flight=total,mainKg=m0-remaining,dv=ve*math.log(m0/remaining),
                   gammaDeg=math.degrees(gamma),latitude=math.degrees(lat),longitude=math.degrees(lon),
                   speed=np.linalg.norm(at[3:]))
    for field,value in reference.items():
        error=abs(expected[field]-value)
        tolerance=.0001 if field in ('latitude','longitude','gammaDeg') else .001
        assert error<tolerance,(field,error,tolerance)
    # Compare live entry with the estimated attitude and no air resistance.
    # A separate integration below isolates the actual ballistic approach.
    timing=entry['world']-start['world']-total
    miss=math.dist(at[:3],entry['r'])
    assert abs(timing)<1 and miss<2000,(timing,miss)
    print(f'DOP853 preview error {expected["flight"]-total:.7f} s. Live vs ideal {timing:.4f} s, {miss:.2f} m.')

    # Same high-altitude atmosphere brackets with an independent interpolator.
    levels=np.array([110,120,130,150,180,200])*1000
    logs=np.log([9.708e-8,2.222e-8,8.152e-9,2.076e-9,5.194e-10,2.541e-10])
    area=1.26*math.pi*1.75**2*vehicle['drag_scale']
    def with_drag(t,y):
        r,v=y[:3],y[3:]
        alt=np.linalg.norm(r)-radius
        assert levels[0]<alt<levels[-1]
        rho=math.exp(np.interp(alt,levels,logs))*data['density_scale']
        u=v-omega*np.array([-r[1],r[0],0])
        drag=-.5*rho*area*np.linalg.norm(u)*u/crew
        return np.r_[v,gravity(r)+drag]

    t=entry['world']-split['world']
    sol=solve_ivp(with_drag,(0,t),split['r']+split['v'],method='DOP853',
                  rtol=2e-13,atol=1e-10,max_step=5)
    assert sol.success
    dx=math.dist(sol.y[:3,-1],entry['r'])
    dv=math.dist(sol.y[3:,-1],entry['v'])
    assert dx<.05 and dv<.001,(dx,dv)
    print(f'Independent post-release propagation error {dx:.6f} m and {dv:.8f} m/s.')


if __name__=='__main__':
    verify([r['state'] for r in json.loads(Path(sys.argv[1]).read_text())])
