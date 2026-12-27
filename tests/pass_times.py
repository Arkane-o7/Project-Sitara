"""Find station horizon contacts using a rotating station in the inertial frame.

Independent of both the C++ fixedAt transform and the map's forward prediction.
Only uses the same SLP coordinates, day length and radius. Kourou checked
against DMS in P09. SHAR offset belongs to the rehearsal, not an antenna survey.
"""
import math
from collections import Counter


def receivers(data,radius,omega,start,initial):
    c,s=math.cos,math.sin
    lat,lon=map(math.radians,[data['latitude'],data['longitude']])
    # Displace the subpoint along the great circle defined by the bearing
    # of the local tangent vector, then rotate the site about the polar axis.
    offset=math.atan2(math.hypot(4100,850),radius)
    heading=math.atan2(-4100,-850)
    latitude=math.asin(s(lat)*c(offset)+c(lat)*s(offset)*c(heading))
    longitude=lon+math.atan2(s(heading)*s(offset)*c(lat),c(offset)-s(lat)*s(latitude))
    points=[(latitude,longitude,8),
            (math.radians(5+15/60+5.18/3600),-math.radians(52+48/60+16.79/3600),0)]

    def plane(site,angle):
        phi,lam,h=site
        def height(t,state):
            x,y,z=state[:3]
            az=lam+omega*(start+t)
            # A topocentric elevation measurement. Resolve the sightline
            # into local axes and compare to the mask elevation.
            east=-x*s(az)+y*c(az)
            radial=x*c(az)+y*s(az)
            north=z*c(phi)-radial*s(phi)
            up=z*s(phi)+radial*c(phi)-radius-h
            return math.atan2(up,math.hypot(east,north))-angle
        assert height(0,initial)<0
        return height
    # The nominal every-tick check starts out of view at tick 178000.
    return [plane(site,angle) for angle in (0,math.radians(5)) for site in points]


def check_planning(samples,events):
    observed=[e for e in events if e['kind'] in ('signal-acquired','signal-lost')]
    residual=[]
    for sample in samples:
        now=int(sample['tick'])
        for i,site in enumerate(sample['network']['stations'],1):
            if site['edge'] is None:continue
            eta=int(site['edge'])
            assert eta>now
            event=next((e for e in observed if e['value']==i and int(e['tick'])>now),None)
            if not event:
                assert eta>int(samples[-1]['tick'])
                continue
            assert site['visible']==(event['kind']=='signal-lost')
            residual.append(abs(int(event['tick'])-eta))
    assert len(residual)>500 and max(residual)<=1
    print('Nominal forecasts with later observed edges',len(residual),'maximum residual ticks',max(residual))


def compare_contacts(edges,events,start,duration):
    actual=[(int(e['tick']),e['kind'],int(e['value'])) for e in events
            if int(e['tick'])>start and e['kind'] in ('signal-acquired','signal-lost')]
    predicted=sorted((start+sec*20,'signal-lost' if i%2 else 'signal-acquired',station)
                     for station,values in enumerate(edges[:2],1) for i,sec in enumerate(values))
    assert len(actual)==len(predicted)>20,(len(actual),len(predicted))
    error=[]
    for (tick,kind,site),(expect,event,station) in zip(actual,predicted):
        assert (kind,site)==(event,station),(tick,kind,expect,event)
        error.append((tick-expect)/20)
        # A transition belongs to the first visible/invisible tick.
        # Allow 1 ms around that bin for differences in the path integrator.
        assert -.001<=error[-1]<=.051,(tick,expect,error[-1])
    print('Independent site events',Counter((e[1],e[2]) for e in actual),
          'signed residual seconds',min(error),max(error))
    def spans(values):
        return [min(duration,float(a))-float(b)
                for b,a in zip(values[::2],[*values[1::2],duration])]
    for site in (0,1):
        full=spans(edges[site])
        masked=spans(edges[site+2])
        assert full and masked and min(full)>0 and sum(masked)<sum(full)
        print('Site',site+1,'passes',len(full),'s',round(min(full),3),round(max(full),3),
              'total s',round(sum(full),3),'at 5 degrees',len(masked),round(sum(masked),3))
