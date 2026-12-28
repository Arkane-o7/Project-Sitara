"""Exercise automatic recovery from real work-order decisions, holds and handoff."""
import argparse
from pathlib import Path
import re

from mission import connection
from portable import commands

NAMES = ('second booster', 'liquid core', 'cryogenic stage', 'orbital module', 'escape system',
         'bay doors', 'pedestal lift', 'backing out', 'track change', 'haul to pad',
         'anchoring', 'withdrawal', 'service lines', 'core loading', 'chilldown',
         'upper loading', 'load checks')


def verify(send):
    checkpoints = []
    events = []
    state = send('read')['state']

    def store(line, before=None):
        nonlocal state
        earlier = state
        prior = send('save')['save'] if before else None
        row = send('protect '+line)
        state = row['state']
        points = row['checkpoints']
        assert len(points) == 1+int(bool(before)), (line, len(points))
        if before:
            edge = points[0]
            assert edge['record'] == prior and edge['before'] == before
            assert edge['tick'] == earlier['tick']
            assert edge['work'].lower().startswith(NAMES[earlier['yard']['step']-1])
            checkpoints.append((edge, earlier, events[:]))
        events.extend(row['events'])
        live = points[-1]
        assert live['phase'] == 'pad' and live['before'] is None
        assert live['record'] == send('save')['save']
        for p in points:
            assert re.fullmatch('[a-zA-Z0-9 ]{1,24}', p.get('work','')), (line,p.get('work'))
        y = state['yard']
        if y['live']:
            label = live['work'].lower()
            assert label.startswith(NAMES[y['step']-1])
            assert label.endswith(' held') == y['stopped']
            assert label.endswith(' checked') == (y['approved'] and not y['running'])
        else:
            assert live['work'] == 'Ready to board'
        return live

    def order(value, before=None):
        return store(f"cmd {state['tick']} {state['sequence']+1} {state['role']} 3 49 {value}", before)

    def keep(point):
        checkpoints.append((point, state, events[:]))

    keep(order(0))
    order(1)
    order(2, 'second booster')
    store('advance 1000 0')
    keep(order(3))
    order(3)
    order(4)  # Handing back a moving load starts no second operation.
    keep(store('advance 17700 0'))
    order(4, 'rollout')
    keep(store('advance 340542 0'))
    order(4, 'loading')
    # Do not require a separate periodic sample or a phase change on release.
    store('advance 620241 0')
    keep(store('advance 620242 0'))
    assert state['role'] == 1 and not state['boarded']
    ready = state
    for point, expected, history in checkpoints:
        back = send('restore '+point['record'])
        assert back['state'] == expected and back['events'] == history, point['work']
        assert send('save')['save'] == point['record']
        if point['before']:
            step = expected['yard']['step']
            seq = expected['sequence']+1
            tick = expected['tick']
            # Change the drive manually on one restored lift, delegate each other
            # decision. Compare the active column and the resulting motion.
            if step == 1:
                send(f'cmd {tick} {seq} 3 3 49 6')
                send(f'cmd {tick} {seq+1} 3 3 49 2')
                y = send('advance 1000 0')['state']['yard']
                assert y['feed'] == .25 and 0 < y['fraction'] < .1
            else:
                send(f'cmd {tick} {seq} 3 3 49 4')
                end = send('advance '+('340542' if step == 6 else '620242')+' 0')['state']
                assert end == (ready if step == 13 else next(s for _,s,_ in checkpoints
                                                               if s['tick']=='340542'))
    print(len(checkpoints), 'ground restarts matched state, command stream and events. Changed lift and both continuations passed.')


def scheduled(send):
    # The release is already in the command stream when it reaches its
    # appointment. Reconstructing that stream must not invent a new order.
    send('cmd 0 1 1 3 49 0')
    row = send('protect cmd 5 2 3 3 49 4')
    [before] = row['checkpoints']
    assert not before['before'] and before['work'] == 'Second booster'
    first = send('protect advance 5 0')
    assert first['checkpoints'] == [] and first['state']['yard']['automatic']
    assert send('restore '+before['record'])['state'] == row['state']
    assert send('protect advance 5 0') == first
    # An entire delegated segment protects the earlier unapproved decision.
    send('reset')
    send('cmd 0 1 1 3 49 0')
    ready = send('save')
    edge,live = send('protect cmd 0 2 3 3 49 4')['checkpoints']
    assert edge['before'] == 'assembly' and edge['record'] == ready['save']
    assert live['work'] == edge['work'] == 'Second booster'
    print('Scheduled and delegated assembly produced no extra restart points.')


def every_job(send):
    state = send('read')['state']
    def order(value):
        return send(f"protect cmd {state['tick']} {state['sequence']+1} {state['role']} 3 49 {value}")
    state = order(0)['state']
    for i,name in enumerate(NAMES,1):
        assert state['yard']['step']==i and not state['yard']['running']
        state = order(1)['state']
        row = order(2)
        edge, live = row['checkpoints']
        assert edge['work'].lower() == name+' checked' and edge['before'] == name
        assert live['work'].lower() == name
        state = row['state']
        while state['yard']['step'] == i:
            state = send('advance 750000 3')['state']
            assert int(state['tick']) < 750000
    print(len(NAMES), 'work orders each kept their own pre-start decision.')


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('pilot', type=Path)
    args = p.parse_args()
    for test in (verify,every_job,scheduled):
        with connection(args.pilot) as pilot:
            test(pilot)
    trial = commands(args.pilot, [
        ('cmd 0 1 1 3 49 0',0), ('protect cmd 0 2 3 3 49 2',5),
        ('protect cmd 0 2 3 3 49 4',0), ('advance 50 0',0),
        ('seek 0',0), ('protect advance 1 0',1), ('live',0)])
    assert all('checkpoints' not in trial[n] for n in (2,5,6,7))
    assert trial[-1]['state'] == trial[4]['state']
    print('Rejected release and prohibited advance during replay left the live stream intact.')
