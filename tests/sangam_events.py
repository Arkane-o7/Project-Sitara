"""Compare both dispensers and step-by-step versus event flight on a common clock."""
import math
from two_launch_docking import open_fleet, SINGLE
from workshop import compare


def rail_clearance(s, bus, elapsed):
    # Project along the carrier's evolving body axis, then remove its
    # entire rail height and an envelope around the rotating bus.
    w,x,y,z=s['q']
    axis=[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]
    origin=s['length']-6.8-s['centre']
    height=sum(d*(a-b) for d,a,b in zip(axis,bus['r'],s['r']))-origin
    return height-2.5-(.65 if elapsed<=3 else 2.1)


def pair(send,gap=500):
    ask,_=open_fleet(send,SINGLE,'1 80 300 '+str(gap))
    ask('nextpair',False)
    ask('alignpair')
    return ask,ask('unpack')


def clearance(send):
    ask,r=pair(send,225)
    minimum=10.
    for n in range(41):
        if n:r=ask('step 5')
        s=r['state']
        t=s['twins']
        assert r['launcher']['id']==1
        host=r['launcher']['state']
        assert t['cue']=='clear' if n<40 else t['cue']=='fifty'
        for carrier,bus in ((s,t['a']),(host,t['b'])):
            clearance=rail_clearance(carrier,bus,t['age'])
            minimum=min(minimum,clearance)
            assert clearance>.22,(n,clearance)
            if n>=16:
                for e in carrier['debris']:
                    if e['part'] in (100,101):
                        assert math.dist(e['r'],bus['r'])>7.
        if n<=12:
            assert not t['wing']
            assert t['a']['fuel']==12 and t['b']['fuel']==12
    print('Smallest projected rail margin',minimum,'m at 0.25 s sampling')
    ask('jet 1 0 0 20')
    ask('nextpair',False)
    ask('hold')
    ask('nextpair')
    ask('nextpair',False)


def rendezvous(send):
    ask,r=pair(send)
    def advance(cue):
        nonlocal r
        before=r['state']['tick']
        assert r['state']['twins']['cue']==cue
        r=ask('nextpair')
        s=r['state']
        t=s['twins']
        dt=s['tick']-before
        assert dt>0 and r['launcher']['state']['world']==s['world']
        print(cue,t['age'],round(t['gap'],6),round(t['cross'],6),t['mode'])
        return t
    assert advance('clear')['age']==10
    assert 49.98<advance('fifty')['gap']<=50
    hold=advance('station')
    assert 14.97<hold['gap']<15.03 and abs(hold['closing'])<.005
    assert not hold['cue']
    assert ask('nextpair',False)['state']==r['state']
    r=ask('dock')
    assert 2.98<advance('three')['gap']<=3
    assert .98<advance('one')['gap']<=1
    assert .099<advance('final')['gap']<=.10
    assert advance('contact')['mode']=='latched'
    assert advance('lock')['mode']=='docked'
    assert ask('nextpair',False)['state']==r['state']
    r=ask('undock')
    free=advance('station')
    assert 2.97<free['gap']<3.03 and free['mode']=='holding'
    for _ in range(6):
        ask('jet 0 1 0 40')
        ask('step 40')
    damaged=ask('step 800')['state']['twins']
    assert damaged['mode']=='damaged' and damaged['docks']==1
    assert damaged['contactSpeed']>.1
    print('Second contact rejected at',damaged['contactSpeed'],'m/s')


def moved(send):
    ask,_=open_fleet(send)
    ask('alignpair')
    ask('select 1')
    ask('plan 60 24 0 0')
    ask('burn')
    ask('step 1200')
    before=ask('select 2')
    for line in ('alignpair','unpack'):
        reject=ask(line,False)
        assert reject['fleet']==before['fleet'] and 'drift' in reject['message']


if __name__=='__main__':
    compare(clearance)
    compare(rendezvous)
    compare(moved)
