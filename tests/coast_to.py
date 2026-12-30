"""Pilot-selected stops on the ordinary clock, including interrupted runs."""
import argparse
import math
from pathlib import Path

from orbit_stick import ORBIT, fuel
from portable import PILOT, WASM, commands, equivalent, run

START = 176596
RATE_STOP = 2


def clock(end, seq=5, at=START):
    return f'cmd {at} {seq} 1 4 66 {end}'


def advance(end, stop=0):
    return f'advance {end} {stop}'


def routes(exe):
    rows = run(exe,ORBIT+['save','forecast 0','save'])
    before, chart, after = rows[-3:]
    assert before['save']==after['save']
    assert before['state']==chart['state']==after['state']
    s = before['state']
    assert s['canCoast'] and 'coastEnd' not in s
    marks = chart['forecast']['marks']
    assert [m['kind'] for m in marks]==['north','low','south','high']
    last = 0
    for m in marks:
        delay = m['offset']
        assert last<delay<chart['forecast']['period']
        last = delay
        end = START+math.floor(delay*20)
        path = run(exe,ORBIT+[clock(end),advance(end+321,RATE_STOP), 'log', advance(end+1)])
        arm, reached, logged, next_tick = path[-4:]
        assert arm['state']['coastEnd']==str(end) and arm['state']['rate']==1000
        assert not arm['state']['canCoast']
        a = reached['state']
        assert a['tick']==str(end) and a['requested']==a['rate']==1
        assert a['canCoast'] and 'coastEnd' not in a
        assert [e['kind'] for e in reached['events']].count('coast-arrived')==1
        assert next_tick['state']['tick']==str(end+1)
        # Same tick reached at 1x without arming the timer. Check the
        # integrated state, resources and automatic tasks, not just position.
        reference = run(exe,ORBIT+[f'cmd {START} 5 1 4 9 1',advance(end)])
        b = reference[-1]['state']
        for key in ('r','v','mass','steering','habitat','parts','home'):
            assert a[key]==b[key], key
        assert fuel(a)==fuel(b)
        dt = delay-(end-START)/20
        miss = math.dist([x+dt*v for x,v in zip(a['r'],a['v'])], m['r'])
        assert miss<.4, (m['kind'],miss)
        print(m['kind'],end,'before crossing s',round(dt,6),'propagated error m',round(miss,6))
        rows.extend(path)
    return rows


def interruption(exe):
    end = START+6000
    mid = START+1234
    attempt = clock(end)
    setup = [(cmd,0) for cmd in ORBIT]
    invalid = [('cmd 0 1 1 4 66 123',5)]+setup+[
        (clock(START),1),(clock(START-1),1),(clock(end+.5),1),(clock(START+144001),1),
        (clock(0),5),(f'cmd {START} 5 1 1 66 {end}',6),(f'cmd {START} 5 2 4 66 {end}',6),
        (f'cmd {START} 5 1 4 7 0',0),(clock(end,6),5)]
    rows = commands(exe,invalid)
    pauses = commands(exe,setup+[(attempt,0),(clock(end+1,6),5),(advance(mid),0),
        (f'cmd {mid} 6 1 4 7 0',0),(advance(end),0),('save',0),
        (f'cmd {mid} 7 1 4 8 0',0),(advance(end+100,RATE_STOP),0)])
    assert pauses[-5]['state']==pauses[-4]['state']==pauses[-3]['state']
    assert pauses[-3]['state']['coastEnd']==str(end)
    assert pauses[-1]['state']['tick']==str(end)
    rows.extend(pauses)
    for order,rate in [('4 66 0',1),('4 9 10',10),('1 11 2',1),('1 26 7',1)]:
        path = run(exe,ORBIT+[attempt,advance(mid),f'cmd {mid} 6 1 {order}',advance(end+1)])
        a = path[-2]['state']
        assert 'coastEnd' not in a and a['requested']==rate
        assert sum(e['kind']=='coast-cancelled' for e in path[-2]['events'])==1
        assert not any(e['kind']=='coast-arrived' for e in path[-1]['events'])
        rows.extend(path)
    # Future command inside an accelerated advance forces a rate boundary.
    queued = run(exe,ORBIT+[attempt,f'cmd {mid} 6 1 1 26 7',advance(end+1,RATE_STOP)])
    assert queued[-1]['state']['tick']==str(mid)
    assert queued[-1]['state']['requested']==1
    rows.extend(queued)
    print('Rejected orders, pause, cancel, manual rate, handover, turn and queued turn passed')
    return rows


def replay(exe, source, stats):
    end,mid = START+6000,START+1000
    rows = run(exe,['restore '+source[-2]['save'],advance(end+5,RATE_STOP),
                    f'seek {mid}','live',f'branch {mid} 9',clock(0,6,mid),advance(end+5,RATE_STOP)])
    for i,j in [(0,-2),(1,-1),(2,-2),(3,-1)]:
        equivalent(rows[i]['state'],source[j]['state'],stats)
    assert rows[4]['state']['branch']==9 and rows[4]['state']['coastEnd']==str(end)
    assert 'coastEnd' not in rows[5]['state'] and rows[-1]['state']['tick']==str(end+5)
    print('Mid-coast save, restore, review and cancellation on a sibling branch passed')


def exercise(exe,stats):
    rows = routes(exe)+interruption(exe)
    mid = run(exe,ORBIT+[clock(START+6000),advance(START+1000),'save',advance(START+6005,RATE_STOP)])
    replay(exe,mid,stats)
    return rows,mid


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--peer',action='store_true')
    args = parser.parse_args()
    stats = {}
    a,x = exercise(args.native,stats)
    if args.peer:
        b,y = exercise(WASM,stats)
        equivalent(a+x,b+y,stats)
        replay(WASM,x,stats)
        replay(args.native,y,stats)
        print('Native and Wasm agree',stats)
