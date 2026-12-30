"""One clock for player-built spacecraft and an isolated practice bay."""
import json
import math
from workshop import SCOUT, compare


def programme(send):
    def ask(line, ok=True):
        reply = json.loads(send('shop '+line))
        assert reply['type'] == 'workshop'
        assert (reply['result'] == 0) == ok, (line, reply['message'])
        return reply

    def slot(reply, index=1):
        fleet = reply['fleet']
        return next(c for c in fleet['ships'] if c['id'] == index)

    ask('depart 1', False)
    ask('select 7', False)
    ask(SCOUT)
    ask('depart 0', False)
    ask('depart 1 excess', False)
    first = ask('depart 1')
    assert first['fleet']['active'] == 1
    assert first['fleet']['clock'] == 7200*20
    assert slot(first)['tick'] == 0
    ask('depart 2', False)
    older = ask('step 14007')
    assert older['state']['inserted']
    assert older['fleet']['clock'] == 7200*20+14007
    ask('build 3 0 1 1 1 100')
    ask('depart 2', False)
    assert ask('select 1') == older
    ask('build 2 2 2 1 2 100 2 2 100')
    ask('clock 0')
    ask('depart 1', False)
    second = ask('depart 2')
    assert len(second['fleet']['ships']) == 2
    assert second['state']['start'] == older['state']['world']
    assert second['state']['world'] == older['state']['world']
    assert second['state']['tick'] == 0
    assert slot(second) == slot(older)
    assert slot(second, 2)['phase'] == 'flying'
    assert second['fleet']['active'] == 2
    ask('step 700')
    end = ask('step 12300')
    assert end['state']['inserted']
    assert slot(end)['tick'] == 27007
    assert slot(end)['r'] != slot(older)['r']
    other = ask('select 1')
    assert other['state']['world'] == end['state']['world']
    assert slot(end)['v'] == other['state']['v']
    separation = math.dist(end['state']['r'],other['state']['r'])
    assert separation > 1000000
    preview = ask('preview 70 25 0 0')
    assert preview['fleet'] == end['fleet'] | {'active': 1}
    assert preview['state'] == other['state']
    assert ask('read') == other
    ask('plan 70 25 0 0')
    changed = ask('burn')
    assert changed['state'] == preview['preview']
    steps = changed['state']['tick'] - other['state']['tick']
    assert slot(changed, 2)['tick'] == 13000+steps
    craft = ask('select 2')
    assert craft['state']['world'] == changed['state']['world']
    assert craft['state']['fuel'] == end['state']['fuel']
    # Third flight deliberately fails while another has control.
    ask('build 1 0 1 1 2 72')
    ask('depart 3')
    ask('select 2')
    after = ask('step 14400')
    assert slot(after, 3)['phase'] == 'breakup'
    ask('select 3', False)
    assert ask('read') == after
    assert slot(ask('step 400'), 3) == slot(after, 3)
    current = ask('read')
    ask(SCOUT)
    solo = ask('go')
    assert 'fleet' not in solo
    ask('step 1000')
    assert ask('select 2') == current
    assert json.loads(send('read'))['result'] == 0
    print('Three launches, separation',round(separation),'m. Active clock',current['fleet']['clock'])


if __name__ == '__main__':
    compare(programme)
