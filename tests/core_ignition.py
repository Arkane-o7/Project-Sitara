"""Start the liquid core during solid flight and compare a pilot override."""
import math
import json

from pathlib import Path
from workshop import SCOUT, compare

TIMED=SCOUT+' light 111'
HAND=SCOUT+' light -1'
HEAVY='build 0 2 4 1 2 100 1 2 100 1 2 100 2 1 100'


def ignition(send):
    def ask(line,ok=True):
        reply=json.loads(send('shop '+line))
        assert (reply['result']==0)==ok,(line,reply['message'])
        return reply['state']

    def reset(design):
        ask(design)
        return ask('clock 7200')

    baseline=reset(SCOUT)
    assert 'ignition' not in baseline
    ask('go')
    instant=ask('step 2220')
    regular=ask('step 12000')
    assert regular['inserted']
    assert ask('ignite',False)==regular
    assert reset(HEAVY)['twr']>1
    heavy=reset(HEAVY+' light 111')
    assert heavy['twr']<1
    assert ask('go',False)==heavy
    assert ask('depart 10',False)==heavy

    timed=reset(TIMED)
    assert timed['ignition']=={'delay':111,'trigger':2220,'first':-1}
    for line in (SCOUT+' light 136', SCOUT+' light -2',SCOUT+' light 0',
                 SCOUT+' light 111 111',SCOUT+' light 90.5',SCOUT+' lighter 111',
                 'build 0 0 1 1 2 100 light 111', 'ignite','ignite 1'):
        assert ask(line,False)==timed,line
    assert 1<timed['twr']<baseline['twr']
    assert timed['mass']==baseline['mass']
    # Independently evaluate ideal vacuum impulse across the real burn order.
    path=Path(__file__).resolve().parents[1]/'missions/gaganyaan/propulsion.json'
    params=json.loads(path.read_text())['fields']
    c=lambda key: params[key]['value']
    mass=timed['mass']
    flow=c('booster_load')*2/c('booster_span')
    solidJet=c('booster_isp')*9.80665
    lc,cy=timed['stages']
    ideal=0
    def burn(amount,jet):
        nonlocal mass,ideal
        ideal+=jet*math.log(mass/(mass-amount))
        mass-=amount
    burn(111*flow,solidJet)
    parallel=c('booster_span')-111
    burn(parallel*(flow+lc['flow']),(solidJet*flow+lc['vacuum'])/(flow+lc['flow']))
    mass-=2*26360
    burn(lc['capacity']-parallel*lc['flow'],lc['vacuum']/lc['flow'])
    mass-=lc['dry']
    burn(cy['capacity'],cy['vacuum']/cy['flow'])
    assert math.isclose(ideal,timed['deltaV'],rel_tol=2e-11),(ideal,timed['deltaV'])
    ask('go')
    ascent=ask('step 2219')
    assert ascent['fuel']==timed['fuel'] and 0<ascent['solidFuel']<timed['solidFuel']
    assert ascent['throttle']==0 and ascent['thrust']==0 and ascent['boosterThrust']>0
    gate=ask('step 1')
    assert gate['tick']==2220 and gate['fuel']==timed['fuel'] and gate['ignition']['first']==-1
    firing=ask('step 1')
    assert firing['thrust']>1e6 and firing['boosterThrust']>0
    assert firing['ignition']['first']==2220
    assert math.isclose(110000-firing['fuel'][0],.05*lc['flow'],rel_tol=2e-11)
    assert ask('ignite',False)==firing
    dropped=ask('step 479')
    assert dropped['solids']==0 and len(dropped['debris'])==2
    incomplete=ask('step 11520')
    assert incomplete['tick']==regular['tick'] and incomplete['periapsis']<0 and incomplete['thrust']>0
    coast=ask('step 1780')
    print('Simultaneous / timed lift',baseline['twr'],timed['twr'],'vacuum estimate',timed['deltaV'])
    for name,s in [('simultaneous',instant),('timed',gate),('nominal orbit',regular),('timed orbit',coast)]:
        print(name,'T+',s['time'],'height',s['height'],'fuel',s['fuel'],'low point',s['periapsis'])
    assert gate['height']<instant['height'] and gate['fuel'][0]-instant['fuel'][0]>62000
    assert coast['inserted'] and coast['periapsis']>=150000
    assert coast['fuel']!=regular['fuel'] and coast['r']!=regular['r']

    # Both a manual start and a timer drive the same state on the same tick.
    for design in (HAND,SCOUT+' light 125'):
        reset(design)
        ask('go')
        closed=ask('step 2220')
        assert closed['fuel']==gate['fuel'] and closed['v']==gate['v']
        enabled=ask('ignite')
        assert enabled['ignition']['trigger']==2220 and enabled['thrust']==0
        assert ask('ignite',False)==enabled
        manual=ask('step 13780')
        for field in ('r','v','q','mass','debris','fuel','periapsis','load'):
            assert manual[field]==coast[field],field

    reset(TIMED)
    ask('go')
    ask('helm 90 90 0 1 1')
    off=ask('step 2240')
    assert off['thrust']==0 and off['ignition']['first']==-1
    ask('helm 90 90 75 1 1')
    late=ask('step 1')
    assert late['ignition']['first']==2240 and late['throttle']==.75

    reset(HAND)
    ask('go')
    ask('helm 90 90 0 1 1')
    disabled=ask('step 100')
    assert ask('ignite',False)==disabled
    ask('helm 90 90 100 1 1')
    stalled=ask('step 2700')
    assert stalled['phase']=='flying' and stalled['solids']==0
    assert stalled['fuel']==timed['fuel'] and stalled['thrust']==0
    loss=ask('step 18000')
    assert loss['phase'] in ('breakup','impact')
    print('No ignition',loss['phase'],'after',loss['time'],'s, peak',loss['maxHeight'])

    # A decision jump has to stop before firing, including on pilot start.
    for design in (HAND,TIMED):
        reset(design)
        ask('go')
        ask('step 2200')
        ask('helm 35 90 100 0 0')
        prompt=ask('nextcue')
        assert prompt['tick']==2220 and prompt['ignition']['first']==-1,prompt['tick']
        if design==HAND:
            assert prompt['ignition']['prompt']==2220
            ask('ignite')
        assert ask('step 1')['ignition']['first']==2220

    reset(TIMED)
    ask('depart 1')
    ask('step 100')
    ask(SCOUT)
    ask('depart 2')
    ask('step 2121')
    remote=ask('select 1')
    assert remote['r']==firing['r'] and remote['ignition']==firing['ignition']


if __name__=='__main__':
    compare(ignition)
