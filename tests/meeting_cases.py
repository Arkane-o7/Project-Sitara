"""Fuel, altered launch spacing, caching, aborts and moving targets in a fleet."""
import json
import math

from workshop import SCOUT, compare


def launch(send, design=SCOUT, spacing=14000, now=14000):
    def ask(line,ok=True):
        reply=json.loads(send('shop '+line))
        assert (reply['result']==0)==ok,(line,reply['message'])
        return reply
    ask(SCOUT)
    ask('clock 7200')
    ask('depart 1')
    ask('step '+str(spacing))
    ask(design)
    ask('depart 2')
    return ask,ask('step '+str(now))


def low_fuel(send):
    ask,before=launch(send,'build 2 2 2 1 2 100 2 2 100')
    assert 1600<before['state']['reserve']<1800
    for t in (-300,0,300):
        for name in ('previewmeet','meet'):
            rejected=ask(f'{name} 1 80 {t} 500',False)
            assert 'propellant' in rejected['message']
            assert rejected['state']==before['state'] and rejected['fleet']==before['fleet']
    print('Refused both burns without consuming fuel',before['state']['reserve'])


def interrupt(send):
    ask,before=launch(send,spacing=19200,now=16500)
    short=ask('previewmeet 1 60 -300 1500')['meeting']
    long=ask('previewmeet 1 3600 300 20000')['meeting']
    assert short['cost']>long['cost']+500 and short['arrival']<long['arrival']
    args='1 80 0 225'
    ready=ask('previewmeet '+args)['meeting']
    assert 200<ready['closest']<226
    assert ask('fleet')['fleet']==before['fleet']
    assert ask('meet '+args)['meeting']==ready
    assert ask('cancel')['state']['fuel']==before['state']['fuel']
    assert ask('meet '+args)['meeting']==ready
    midway=ask('step 2100')['state']
    assert midway['burn']['status']=='firing' and 0<midway['burn']['delivered']<math.hypot(*ready['first'])
    stopped=ask('cancel')['state']
    assert stopped['meeting']['mode']=='cancelled' and stopped['throttle']==0
    assert stopped['fuel']==midway['fuel']!=before['state']['fuel']
    assert ask('nextmeet',False)['state']==stopped
    coast=ask('step 24000')['state']
    assert coast['fuel']==stopped['fuel'] and coast['r']!=stopped['r']
    print('Coast trade, m/s',short['cost'],long['cost'],'cut after',midway['burn']['delivered'])


def fly_past(send):
    # Change the paused state between preview and confirmation. Leave the
    # target selected and step past the encounter in irregular batches.
    ask,_=launch(send)
    args='1 80 0 500'
    early=ask('previewmeet '+args)['meeting']
    ask('step 400')
    committed=ask('meet '+args)
    plan=committed['meeting']
    assert plan['departure']==early['departure']+400 and plan['arc']!=early['arc']
    target=ask('select 1')
    assert target['fleet']['ships'][1]['meeting']['mode']=='depart'
    assert ask('meet 2 80 0 500',False)['fleet']==target['fleet']
    end=plan['arrival']+2700+14000
    while target['state']['tick']<end:
        target=ask(f"step {min(20143,end-target['state']['tick'])}")
    actual=target['fleet']['ships'][1]
    assert actual['tick']==plan['arrival']+2700
    assert actual['meeting']['matched']
    assert abs(actual['meeting']['miss']-plan['miss'])<1e-5
    assert actual['r']!=plan['arc'][-1]
    assert ask('select 2')['state']['meeting']==actual['meeting']
    print('Observed exact tick after switching and overshooting',actual['tick'],actual['meeting']['miss'])


def changed_target(send):
    ask,_=launch(send)
    predicted=ask('meet 1 80 0 500')['meeting']
    ask('select 1')
    ask('plan 40 20 0 0')
    assert ask('burn')['state']['burn']['status']=='complete'
    flight=ask('select 2')
    for _ in range(10):
        flight=ask('nextmeet')
        if flight['state']['meeting']['mode']=='complete':break
    actual=flight['state']
    result=actual['meeting']
    ref=flight['fleet']['ships'][0]
    assert actual['r']==predicted['arc'][-1] and ref['r']!=predicted['reference'][-1]
    assert not result['matched'] and result['miss']>50000 and result['mismatch']>1
    assert abs(result['miss']-math.dist(actual['r'],ref['r']))<=501
    print('Target burned, observed miss m',result['miss'],'speed error m/s',result['mismatch'])


if __name__=='__main__':
    for experiment in (low_fuel,interrupt,fly_past,changed_target):
        compare(experiment)
