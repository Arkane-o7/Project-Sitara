"""Independently project the simulated target onto a finite tracking camera."""
from math import sin,cos,hypot
from pathlib import Path
import sys
from mission import connection


def rotate(q,v):
    w,x,y,z=q
    a,b,c=v
    return (a*(1-2*y*y-2*z*z)+b*(2*x*y-2*w*z)+c*(2*x*z+2*w*y),
            a*(2*x*y+2*w*z)+b*(1-2*x*x-2*z*z)+c*(2*y*z-2*w*x),
            a*(2*x*z-2*w*y)+b*(2*y*z+2*w*x)+c*(1-2*x*x-2*y*y))


def project(s):
    lens=s['range']['optical']
    assert lens['pier']==[-1630,-715,-4] and abs(lens['width']-.0032)<1e-12
    e,n,h=lens['pier']
    angle=s['railYaw']
    base=rotate(s['site'],(e*cos(angle)-n*sin(angle),e*sin(angle)+n*cos(angle),h))
    eye=[u+v for u,v in zip(base,s['origin'])]
    ray=[b-a for a,b in zip(eye,s['r'])]
    slant=hypot(*ray)
    dot=lambda a,b:sum(x*y for x,y in zip(a,b))
    t=min(1.,max(0.,-dot(eye,ray)/slant**2))
    closest=hypot(*(a+t*b for a,b in zip(eye,ray)))
    pitch=slant*.016/5/640
    axis=rotate(s['q'],(0,0,1))
    side=(max(0,1-(dot(axis,ray)/slant)**2))**.5
    jet=44 if s['firing']&3 else 13.6 if s['firing']&4 else 14 if s['firing']&8 else 0
    body=4.0 if s['attached']&4 else 3.5
    expected=('horizon' if closest<s['radius'] else 'airframe' if body>=6*pitch else
              'plume' if jet*side>=8*pitch else 'unresolved')
    assert lens['state']==expected,(s['tick'],expected,lens)
    assert lens['visible']==(expected in ('airframe','plume'))
    return expected,slant/1000,body/pitch,jet*side/pitch


def exercise(exe):
    with connection(exe) as send:
        s=send('read')['state']
        assert 'optical' in s['range'],'ground optics missing'
        assert project(s)[0]=='airframe'
        for action,target in [(1,1),(2,1),(3,3)]:
            s=send(f"cmd {s['tick']} {s['sequence']+1} 1 {target} {action} 0")['state']
        seen=set()
        for t in [1200,1500,1880,*range(2000,7001,100),10500,12030,14020,16000,119600,121000]:
            s=send(f'advance {t} 0')['state']
            assert int(s['tick'])==t
            result=project(s)
            signature=(result[0],s['range']['contact'])
            if signature not in seen:
                seen.add(signature)
                print(t,signature,*[round(k,3) for k in result[1:]])
        # From the camera near this pad the jet is nearly axial when
        # the six-sample body limit is crossed. The distinct plume-only
        # case is exercised off-axis by optical_geometry.
        assert seen=={('airframe',True),('unresolved',True),('horizon',False)},seen
        assert s['range']['fresh'] and not s['range']['optical']['visible']
        # While in view above the horizon, disconnecting the radio must
        # never change the camera classification or create a new packet.
        prior=s['range']
        s=send(f"cmd {s['tick']} {s['sequence']+1} 1 1 21 -16")['state']
        assert not s['range']['contact'] and s['range']['optical']==prior['optical']
        assert s['range']['packet']==prior['packet']
        track=s['range']['tracking']
        assert prior['tracking']['fresh'] and prior['tracking']['sample']['offset'] is None
        assert not track['fresh'] and not track['contact'] and track['link']=='radio'
        assert track['sample']==prior['tracking']['sample']
        save=send('save')['save']
        send('advance 122000 0')
        assert send('restore '+save)['state']==s
        # A quick return of the carrier must not certify the previous fix.
        s=send("advance 121002 0")['state']
        send(f"cmd 121002 {s['sequence']+1} 1 1 21 16")
        s=send("advance 121010 0")['state']
        r=s['range']
        assert r['contact'] and not r['fresh'] and not r['tracking']['fresh']
        assert r['tracking']['sample']==track['sample']
        s=send("advance 121015 0")['state']
        r=s['range']
        assert r['fresh'] and r['tracking']['fresh']
        assert r['tracking']['sample']['tick']==r['packet']['tick']=='121010'
        print('Receiver outage immediate, old fix stale until new arrival, optical observation restored')


if __name__=='__main__': exercise(Path(sys.argv[1]))
