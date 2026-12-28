"""Position reports and the virtual approach gauge on a real recovery run."""
from pathlib import Path
import math
import sys
from boat import GO, SEEN, READY, desk, nav
from locator import local, sample, TOUCH, SENT, ARRIVED
from portable import run


def sea(state):
    return state['recovery']['approach']


def watch(exe):
    pad=run(exe,['read'])[0]['state']['recovery']
    assert not pad['available'] and pad['approach'] is None and pad['plot'] is None
    wave=TOUCH+260
    flight=local+[sample(TOUCH-1),sample(TOUCH),desk(TOUCH,8),sample(SENT-1),sample(SENT),
                  sample(ARRIVED-1),sample(ARRIVED),sample(wave-1),sample(wave),sample(wave+1),
                  sample(GO),nav(GO,9),sample(SEEN-1),sample(SEEN),sample(READY),'save']
    rows=run(exe,flight)
    states={int(row['state']['tick']):row['state'] for row in rows}
    assert sea(states[TOUCH-1]) is None
    assert states[TOUCH-1]['recovery']['available']
    for tick in (TOUCH,SENT-1,SENT,ARRIVED,wave,GO,SEEN,READY):
        state=states[tick]
        r=state['recovery']
        assert state['role']==7 and r['available']
        a=sea(state)
        assert a['tick']==str(tick)
        assert abs(a['level'])<=.540001 and abs(a['vertical'])<1
        assert abs(a['longitude']-r['ship']['longitude'])<1e-8
        assert abs(math.radians(a['latitude']-r['ship']['latitude'])*state['radius']-185)<1e-4
        assert r['best'] and int(r['best']['received'])<=tick
        p=r['plot']
        q=p['fix']
        b=math.radians(r['best']['bearing'])
        d=r['best']['range']
        assert math.hypot(q['east']-d*math.sin(b),q['north']-d*math.cos(b))<1e-6
        assert max(abs(q['east']),abs(q['north']))+r['best']['uncertainty']<=p['step']*4
        assert p['held']==(r['best']['source']=='direct' and not r['boat']['visible'])
        if tick<GO:assert p['boatToFix'] is None
        if tick>GO:
            assert p['boat'] is not None
            meter=next(m for m in state['returnDesk']['meters'] if m['label']=='Boat to fix')
            assert abs(meter['value']-p['boatToFix'])<1e-6
            assert max(abs(p['boat'][axis]) for axis in ('east','north'))<=p['step']*4
    def best(tick):return states[tick]['recovery']['best']
    assert best(SENT-1)['source']=='prediction'
    assert best(SENT)['source']=='flash'
    assert best(ARRIVED-1)['source']=='flash'
    assert best(ARRIVED)['source']=='radio'
    assert best(ARRIVED)['epoch']==str(SENT) and best(ARRIVED)['received']==str(ARRIVED)
    assert abs(best(ARRIVED)['uncertainty']-20.675)<1e-8
    assert best(SEEN-1)['source']!='direct' and best(SEEN)['source']=='direct'
    rate=(sea(states[wave+1])['level']-sea(states[wave-1])['level'])/.1
    assert abs(rate-sea(states[wave])['vertical'])<.001
    restored=run(exe,['restore '+rows[-1]['save']])[0]['state']
    assert restored['recovery']==states[READY]['recovery']
    off=run(exe,local+[sample(SENT+1),f'cmd {SENT+1} 8 1 1 21 -64',sample(ARRIVED+79),sample(ARRIVED+80)])
    recent,late=(x['state']['recovery'] for x in off[-2:])
    assert not recent['plot']['held'] and late['plot']['held']
    assert recent['plot']['fix']==late['plot']['fix'] and recent['best']['uncertainty']<late['best']['uncertainty']
    assign=run(exe,local+[sample(TOUCH),desk(TOUCH,8),sample(GO),nav(GO,9,2),sample(GO+600)])
    locked,later=(x['state']['recovery']['plot'] for x in assign[-2:])
    assert locked['target']==locked['fix']==later['target'] and later['fix']!=locked['target']
    # Hold all inputs and elapsed time fixed. In calm water a modeled
    # elevation or vertical flow would be a false reading.
    calm=run(exe,local+[sample(220000),'cmd 220000 8 5 3 34 0',sample(wave)])[-1]['state']
    assert sea(calm)['level']==0 and abs(sea(calm)['vertical'])<1e-12
    assert abs(sea(states[wave])['level'])>.0001
    print('Approach position, calm control, heave derivative, estimate, flash, 9-tick radio, direct sight and restore passed')


if __name__=='__main__':
    watch(Path(sys.argv[1]))
