"""A reviewed ascent is a read-only copy. A fork uses ordinary recorded controls."""
import json
import math
from workshop import SCOUT, compare
from core_ignition import HAND, TIMED


def replay(send):
    def ask(line, ok=True):
        r=json.loads(send('shop '+line))
        assert bool(r['result'])!=ok, (line,r['message'])
        return r
    def state(line, ok=True):
        return ask(line,ok)['state']
    def reset(design=HAND):
        state(design)
        state('clock 7200')
        return state('go')
    def preview(t,before=False):
        r=ask('review '+str(t)+(' before' if before else ''))
        assert r['preview']['tick']==t
        return r['preview']
    def start_from(t,before=False):
        r=ask('branch '+str(t)+(' before' if before else ''))
        assert r['state']['tick']==t and r['state']['phase']=='flying'
        commands=r['replay']['log']
        assert commands[0]=='go'
        assert all(not c.startswith(('review','branch')) for c in commands)
        return r['state'],commands
    def restore(design,log):
        state(design)
        state('clock 7200')
        for line in log:
            s=state(line)
        return s

    ask('review 0',False)
    state(HAND)
    ask('review 0',False)
    baseline=reset()
    gate=state('step 2220')
    armed=state('ignite')
    lit=state('step 1')
    burning=state('step 478')
    clear=state('step 1')
    final=state('step 12141')
    assert final['inserted'] and final['tick']==14841
    source=ask('trace')
    for line in ('review -1','review 14842','branch 14842','review 55.1','review 50 now',
                 'branch','branch -1','review 11 1','review 0 before now','review 99999999999999'):
        assert state(line,False)==final
    late=ask('review 14841')
    assert late['state']==final and late['preview']==final and late['replay']['end']==14841
    events=late['replay']['events']
    assert [2220,'ignition'] in events and [2700,'boosters'] in events
    assert any(k=='stage' and t>2700 for t,k in events)
    readings={0:baseline,2220:armed,2221:lit,2699:burning,2700:clear,14841:final}
    for t in [2221,2700,0,2699,14841,2220]:
        assert preview(t)==readings[t], t
    assert preview(2220,True)==gate
    assert ask('trace')==source
    # A later seek should start at a cached state, not at the launch pad.
    warm=ask('review 14361')
    assert 0<warm['replay']['anchor']<=14361 and 14361-warm['replay']['anchor']<600
    branch,log=start_from(2220,True)
    assert branch==gate and log==['go','step 2220']
    assert state('review 2221',False)==gate
    lost=state('step 20000')
    assert lost['phase']=='breakup' and lost['tick']==7498
    assert preview(7498)==lost
    live=preview(7498,True)
    assert live['phase']=='flying' and live['r']==lost['r']
    assert state('branch 7498',False)==lost
    assert preview(2220)==gate
    fix,log=start_from(2220)
    assert fix==gate
    assert state('ignite')==armed
    regained=state('step 12621')
    assert regained==final and ask('trace')==source
    print('Pilot before / after, loss',lost['tick'],'recovered',regained['tick'],
          'reserve',regained['reserve'],'cached anchor',warm['replay']['anchor'])
    # Overwrite a visited cache tick, shorten a nested branch, and replay its prefix.
    before=preview(1200)
    s,log=start_from(1200,True)
    assert s==before
    early=state('ignite')
    assert preview(1200)==early and preview(1200,True)==before
    other=state('step 12386')
    assert other['inserted'] and other['r']!=final['r'] and other['reserve']>final['reserve']
    again,log=start_from(13586)
    assert again==other and restore(HAND,log)==other
    assert preview(1200)==early and preview(1200,True)==before
    print('Earlier start',other['tick'],other['reserve'],'log',log)

    # Same-tick controls have a stable order. Decision jumps can be split mid-jump.
    reset(TIMED)
    manual=state('helm 90 90 100 0 0')
    state('roll 1')
    rolling=state('step 200')
    state('roll 0')
    state('helm 85 90 90 0 0')
    ended=state('nextcue')
    assert ended['tick']>202
    assert preview(200,True)==rolling and preview(200)['bank']==0
    assert preview(0)['bank']==1 and preview(0,True)['assisted']
    cut=preview(201)
    assert cut['bank']==0 and cut['lever']==90
    _,log=start_from(201)
    assert restore(TIMED,log)==cut
    assert state('step '+str(ended['tick']-201))==ended
    assert not manual['assisted']

    # A manual jettison can be undone on the same physics tick.
    reset(TIMED)
    state('helm 90 90 100 1 0')
    pre=state('step 2700')
    post=state('stage')
    assert preview(2700)==post and preview(2700,True)==pre
    assert post['solids']==0 and pre['solids']==2
    assert start_from(2700,True)[0]==pre
    assert state('stage')==post

    # No orbital action or future stage change can leak into past playback.
    reset(SCOUT)
    parked=state('step 14000')
    state('preview 120 24 0 0')
    coast=state('step 40')
    state('plan 120 24 0 0')
    manoeuvred=state('burn')
    assert manoeuvred['tick']>coast['tick']
    assert preview(14000)==parked and preview(coast['tick'])==coast
    assert state('review 14041',False)==manoeuvred
    fork,log=start_from(14040)
    assert fork==coast and restore(SCOUT,log)==fork
    assert state('read')['burn']['status']=='idle'
    state('step 23000')
    assert preview(36000)['tick']==36000
    ask('branch 36001',False)
    late,log=start_from(36000)
    assert all(int(s[5:])<=24000 for s in log if s.startswith('step '))
    assert restore(SCOUT,log)==late
    print('Bounded recording',late['tick'],'reconstructed with',log)
    state(SCOUT)
    state('depart 1')
    state('step 125')
    fleet=ask('fleet')
    ask('review 1',False)
    ask('branch 1',False)
    assert ask('fleet')==fleet
    reset(TIMED)
    state('step 100')
    _,log=start_from(55)
    assert ask('fleet')['fleet']=={**fleet['fleet'],'active':0}
    assert math.isclose(preview(55)['time'],2.75)
    state('select 1')
    assert ask('fleet')==fleet


if __name__=='__main__':
    compare(replay)
