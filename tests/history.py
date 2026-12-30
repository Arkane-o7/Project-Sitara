"""Both historical demonstrators use the native pilot and its worker build."""
import json
import math
from workshop import compare, SCOUT


def missions(send):
    def trial(command, valid=True):
        value = json.loads(send('trial ' + command))
        assert value.get('type') == 'history', ('No historic flight channel', command)
        assert (value['result'] == 0) == valid, (command, value['message'])
        return value['state']

    assert trial('read', False) is None
    untouched = json.loads(send('shop ' + SCOUT))
    for year in [2018, 2023]:
        pad = year == 2018
        new = f'setup {year} 8'
        ready = trial(new)
        assert ready['year'] == year and ready['phase'] == 'ready'
        assert ready['mass'] == (12600 if pad else 44857)
        for command in ['setup 2022 8', 'setup 2023 100', 'setup 2018 -99', 'watch 5', 'step 0',
                        'fire 1', 'escape', 'separate', 'mains', 'trim 1']:
            assert trial(command, False) == ready
        flight = trial('fire')
        assert flight['phase'] == ('escape' if pad else 'boost') and flight['tick'] == 0
        assert trial('fire', False) == flight
        assert trial('separate', False) == flight
        a = trial('step 18')
        assert a['height'] > ready['height'] and a['mass'] < flight['mass']
        assert a['thrust'] > 0 and a['speed'] > 0
        print(year, 'at 0.90 s', round(a['height'], 2), 'm', round(a['speed'], 2), 'm/s')
        if not pad:
            box = trial('watch 15000')
            assert box['phase'] == 'boost' and box['cue']
            assert 10500 < box['height'] < 12900 and 1.14 < box['mach'] < 1.32
            assert trial('mains', False) == box
            pull = trial('escape')
            assert pull['abortOK'] and pull['phase'] == 'escape'
            split(box, pull)
            print('Separation from TV', box['time'], 's', round(box['height']), 'm',
                  round(box['speed'], 1), 'm/s', round(box['mach'], 2), 'Mach')
        peak = trial('watch 15000')
        print('At release', peak['time'], 's', round(peak['height']), 'm', round(peak['pressure']), 'Pa')
        assert peak['phase'] == 'escape' and peak['cue']
        assert (2400 < peak['height'] < 3600 if pad else 14500 < peak['height'] < 19800)
        module = trial('separate')
        assert module['phase'] == 'free' and module['releaseOK']
        split(peak, module)
        assert trial('mains', False) == module
        drogue = trial('step 300')
        assert drogue['phase'] == 'drogue' and drogue['sails'] == 2
        assert drogue['vertical'] < 0 and drogue['area'] > 0
        descend = trial('watch 15000')
        assert descend['phase'] == 'drogue' and descend['cue']
        print('Mains', descend['time'], 's', round(descend['height']), 'm', round(descend['speed'], 2), 'm/s')
        opening = trial('mains')
        assert opening['mainOK'] and opening['sails'] == (2 if pad else 3)
        assert not opening['won']
        split(descend, opening)
        assert trial('mains', False) == opening
        contact = trial('watch 20000')
        assert contact['phase'] == 'landed' and contact['won'] and contact['inWater']
        assert abs(contact['height'] - contact['level'] - contact['centre']) < 1e-5
        assert 6 < -contact['vertical'] < 10 and contact['range'] > 400
        assert trial('step 1', False) == contact
        print('Arrival', contact['time'], 's', round(contact['range']), 'm',
              round(-contact['vertical'], 2), 'm/s', round(contact['maxHeight']), 'm peak')
        assert trial(new) == ready
        trial('fire')
        if not pad:
            trial('step ' + str(box['tick']))
            assert trial('escape') == pull
        ticks = peak['tick'] - (0 if pad else box['tick'])
        assert trial('step ' + str(ticks)) == peak
        trial('separate')
        trial('step ' + str(descend['tick'] - peak['tick']))
        assert trial('mains') == opening
        trial('step 123')
        assert trial('step 20000') == contact
        assert json.loads(send('shop fleet'))['state'] == untouched['state']
        trial(new)
        trial('fire')
        crash = trial('step 20000')
        assert crash['phase'] == 'impact' and not crash['won'] and crash['vertical'] < -80
        assert abs(crash['height'] - crash['level'] - crash['centre']) < .0001
        # Use external command times from H03 and H13. Heights and speeds
        # in the reference material are never sent to the solver.
        trial('setup 2018 8' if pad else 'setup 2023 0')
        trial('fire')
        if pad:
            free = trial('step 400')
            assert abs(free['height'] - 2907) < 100 and abs(free['speed'] - 47.46) < 6
            assert abs(free['pressure'] - 993) < 180
        else:
            lift = trial('step 1212')
            assert abs(lift['height'] - 11700) < 500 and abs(lift['speed'] - 360) < 18
            assert abs(math.degrees(math.asin(lift['vertical'] / lift['speed'])) - 60) < 5
            trial('escape')
            free = trial('step 600')
            assert abs(free['height'] - 16700) < 500 and abs(free['speed'] - 147) < 15
        trial('separate')
        wait = trial('step 640' if pad else 'step 4118')
        assert abs(wait['height'] - (1870 if pad else 2370)) < 160
        assert wait['phase'] == 'drogue' and wait['cue']
        trial('mains')
        complete = trial('step 20000')
        assert complete['won'] and abs(complete['time'] - (263.68 if pad else 531.8)) < 15
        assert abs(complete['vertical'] + (7.2 if pad else 8.5)) < .6
        print('Timed', year, round(complete['time'], 2), 's, peak', round(complete['maxHeight']), 'm,',
              'landing', round(complete['range']), 'm, vertical', round(complete['vertical'], 2), 'm/s')
        for event in complete['log']:
            print(event['name'], *(round(event[k], 2) for k in ['height','speed','vertical','pressure','range']))

    trial('setup 2018 8')
    trial('fire')
    trial('step 400')
    trial('separate')
    assert trial('step 240')['pressure'] > 1600
    trial('mains')
    torn = trial('step 20')
    assert torn['phase'] == 'torn' and not torn['sails']
    assert torn['log'][-1]['name'] == 'canopy lost'
    assert trial('step 20000')['phase'] == 'impact'

    # Full deployment with adverse wind. A gentle touchdown can miss the sea.
    trial('setup 2018 -12')
    trial('fire')
    trial('watch 20000')
    trial('separate')
    trial('watch 20000')
    trial('mains')
    missed = trial('watch 20000')
    assert missed['phase'] == 'landed' and not missed['inWater'] and not missed['won']
    assert missed['east'] < 0 and missed['level'] > 0

    trial('setup 2023 0')
    first = trial('fire')
    assert trial('trim -17', False) == trial('trim 17', False) == first
    assert trial('escape', False) == first
    assert trial('trim 16')['trim'] == 16
    off = trial('step 1212')
    assert off['height'] < lift['height'] - 1000 and off['east'] > lift['east']
    wrong = trial('escape')
    assert not wrong['abortOK']
    assert trial('trim 0', False) == wrong
    assert trial('step 20000')['phase'] == 'impact'
    print('Missed actions, canopy overload, wind reversal, landfall and steering tested.')
    assert json.loads(send('read'))['result'] == 0, 'Rehearsal session changed'


def split(before, after):
    loose = after['debris'][-1]
    assert math.isclose(before['mass'], after['mass'] + loose['mass'])
    for name in ('r', 'v'):
        for n in range(3):
            initial = before[name][n] * before['mass']
            final = after[name][n] * after['mass'] + loose[name][n] * loose['mass']
            assert math.isclose(initial, final, rel_tol=2e-13, abs_tol=1e-6)


if __name__ == '__main__':
    compare(missions)
