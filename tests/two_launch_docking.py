"""A bus from each flight. Check ejection, paired control, docking and handover."""
import json
import math
from workshop import SCOUT, compare

SINGLE=SCOUT.replace('build 0','build 6')


def open_fleet(send,design=SINGLE,arm='1 80 300 225'):
    def ask(line,ok=True):
        reply=json.loads(send('shop '+line))
        assert (reply['result']==0)==ok,(line,reply['message'])
        return reply
    ask(SINGLE)
    ask('clock 7200')
    ask('depart 1')
    ask('alignpair',False)
    ask('unpack',False)
    ask('step 14000')
    ask('deploy',False)
    ask(design)
    ask('depart 2')
    ask('step 14000')
    ask('alignpair',False)
    preview=ask('previewmeet '+arm)
    ask('meet '+arm)
    ask('unpack',False)
    for _ in range(10):
        event=ask('nextmeet')
        if event['state']['meeting']['mode']=='complete':break
    assert event['state']['meeting']['matched']
    assert preview['meeting']['arc'][-1]==event['state']['r']
    return ask,event


def system(send):
    ask,event=open_fleet(send)
    assert ask('unpack',False)['state']==event['state']
    aligned=ask('alignpair')
    assert aligned['state']['tick']==event['state']['tick']+800
    assert aligned['fleet']['clock']==event['fleet']['clock']+800
    assert aligned['state']['pitch']>89 and aligned['contact']['state']['pitch']>89
    assert aligned['state']['fuel']==event['state']['fuel']
    assert aligned['state']['pairReady']
    split=ask('unpack')
    a=split['state']
    b=ask('select 1')['state']
    assert not b['twins'] and b['busLink']==2 and a['busLink']==1
    pair=a['twins']
    assert pair['age']==0 and pair['wing']==0 and pair['mode']=='departing'
    assert pair['range']>200 and pair['gap']>200
    def verify(carrier,bus,before):
        assert carrier['payloadMass']==580 and before['payloadMass']==1600
        halves=[e for e in carrier['debris'] if e['part'] in (100,101)]
        stack=[carrier,bus,*halves]
        assert len(halves)==2 and bus['mass']==220
        assert math.isclose(sum(s['mass'] for s in stack),before['mass'])
        for field in ('r','v'):
            for i in range(3):
                moment=math.fsum(x['mass']*x[field][i] for x in stack)
                assert math.isclose(moment/before['mass'],before[field][i],abs_tol=1e-8,rel_tol=2e-14)
        # Isolate spring work along the dispenser axis from rigid-body spin.
        w,x,y,z=before['q']
        axis=[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]
        speed=sum(d*(a-b) for d,a,b in zip(axis,bus['v'],carrier['v']))
        reduced=1/(1/bus['mass']+1/carrier['mass'])
        assert .4<speed<1.2 and math.isclose(.5*reduced*speed**2,37.,rel_tol=1e-9)
        print('Released',bus['mass'],'kg from',round(before['mass'],2),'kg, relative speed',speed)
    verify(a,pair['a'],aligned['state'])
    verify(b,pair['b'],aligned['contact']['state'])
    assert ask('unpack',False)['state']==b
    assert ask('select 2')['state']==a
    for invalid in ('alignpair','unpack','deploy','dock','hold','stage','plan 5 12 0 0'):
        assert ask(invalid,False)['state']==a
    early=ask('step 200')
    assert early['state']['twins']['wing']>.7
    assert early['state']['twins']['range']>200
    for _ in range(12):
        current=ask('step 2000')
        pair=current['state']['twins']
        if abs(pair['gap']-15)<.05 and abs(pair['closing'])<.005:break
    print('Hold at',pair['age'],'s, gap',pair['gap'],'cross',pair['cross'],'tilt',pair['tilt'])
    assert pair['mode']=='holding' and abs(pair['gap']-15)<.05 and pair['cross']<.05
    ask('jet 1 0 0 10')
    manual=ask('step 100')['state']['twins']
    assert manual['mode']=='manual' and manual['offset'][0]<-.05
    ask('hold')
    assert ask('step 1200')['state']['twins']['cross']<.02
    ask('dock')
    docked=ask('step 2800')
    pair=docked['state']['twins']
    assert pair['mode']=='docked' and pair['docks']==1 and 0<pair['contactSpeed']<=.03
    assert pair['a']['fuel']<12 and pair['b']['fuel']==12
    ask('link 1')
    ask('select 1')
    later=ask('step 1200')
    shared=later['fleet']['ships'][1]['twins']
    assert shared['received']>1
    assert ask('select 2')['state']['twins']==shared
    ask('undock')
    assert ask('step 1600')['state']['twins']['gap']>2.9
    print('Capture',pair['contactSpeed'],'m/s, fuel left',pair['a']['fuel'],'kg, delivered',shared['received'],'Wh')


def incompatible(send):
    ask,before=open_fleet(send,SCOUT)
    for command in ('alignpair','unpack'):
        assert ask(command,False)['fleet']==before['fleet']


if __name__=='__main__':
    compare(system)
    compare(incompatible)
