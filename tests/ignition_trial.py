"""An ignition comparison must fly the player's rocket and leave both clocks alone."""
import json

from core_ignition import TIMED,HAND,HEAVY
from workshop import compare, SCOUT


def trial(send):
    def ask(line,ok=True):
        out=json.loads(send('shop '+line))
        assert (out['result']==0)==ok,(line,out['message'])
        return out
    ask('trial 60 0',False)
    base=ask(TIMED)['state']
    for line in ('trial 136 0','trial -2 0','trial 0 2','trial 111','trial 3 0 1','trial 2.2 0','trial 110+0'):
        assert ask(line,False)['state']==base
    trials=[]
    for delay in (0,60,111,135,-1):
        trial=ask('trial '+str(delay)+' 0')
        assert trial['state']==base and not trial['fleet']['ships']
        p=trial['preview']
        samples=trial['trace']
        assert samples[0][0]==0 and samples[-1][0]==p['tick']
        assert samples[-1][1:4]==p['r'] and len(samples)>60
        assert p['phase']==('breakup' if delay<0 else 'flying')
        assert p['inserted']==(delay>=0)
        trials.append(trial)
        print('Start',delay,p['phase'],'stop',p['tick'],'reserve',p['reserve'],'peak load',p['maxLoad'])
    assert len({p['preview']['tick'] for p in trials})==len(trials)
    for delay,trial in zip((0,60,111,135,-1),trials):
        ask(SCOUT+(' light '+str(delay) if delay else ''))
        ask('go')
        ask('trial 111 0',False)
        predicted=trial['preview']
        assert trial['trialSteps']==predicted['tick']+int(predicted['phase']=='breakup')
        if predicted['phase']=='breakup':
            # The overload test happens before motion on the failing step.
            at=ask('step '+str(predicted['tick']))['state']
            assert at['phase']=='flying' and at['r']==predicted['r']
            actual=ask('step 1')
        else:
            actual=ask('step '+str(predicted['tick']))
        assert actual['state']==trial['preview']
        assert ask('trace')['trace']==trial['trace']
    ask(HEAVY)
    assert ask('trial 111 0')['preview']['phase']=='ready'
    ask(SCOUT.replace('0 2 2','0 0 2'))
    ask('trial 111 0',False)
    ask(SCOUT)
    ask('depart 8')
    ask('step 12733')
    ask(TIMED)
    before=ask('fleet')
    forecast=ask('trial 111 1')
    assert ask('fleet')==before
    assert forecast['preview']['start']==before['fleet']['clock']*.05
    assert forecast['preview']['r']!=trials[2]['preview']['r']
    ask('depart 9')
    live=ask('step '+str(forecast['preview']['tick']))
    assert live['state']==forecast['preview']
    assert live['fleet']['clock']==before['fleet']['clock']+live['state']['tick']
    print('Fleet launch at',live['state']['start'],'s with exact arrival and no preview command in flight')


if __name__=='__main__':
    compare(trial)
