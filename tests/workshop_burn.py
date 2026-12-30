"""Real flight to orbit. The preview must never advance the player's vehicle."""
import json
import math
from workshop import SCOUT


def burns(send):
    def shop(command, ok=True):
        reply = json.loads(send('shop ' + command))
        assert (reply['result'] == 0) == ok, (command, reply['message'])
        return reply

    def fly(command, ok=True):
        return shop(command, ok)['state']

    def launch():
        fly(SCOUT)
        fly('go')
        return fly('step 14000')

    fly(SCOUT)
    fly('plan 0 80 0 0', False)
    fly('go')
    fly('preview 5 80 0 0', False)
    state = fly('step 14000')
    assert state['inserted']
    for bad in ('preview 0 0 0 0', 'plan -1 80 0 0', 'preview 15 0 0 0 12345',
                'plan 0 8000 0 0', 'plan 0 -9000 0 0', 'cancel', 'burn',
                'plan 80 1 2', 'preview 86401 20 0 0', 'burn 6'):
        assert fly(bad, False) == state, bad
    first = ' 40 85 0 0'
    plan = shop('preview'+first)
    assert plan['state'] == state == fly('read')
    high = plan['preview']
    assert high['apoapsis'] > state['apoapsis']+200000
    assert high['mass'] < state['mass']
    assert high['burn']['status'] == 'complete'
    assert high['burn']['ignition'] == state['tick']+800
    assert abs(high['burn']['delivered']-85) < 1.e-7
    engine = state['stages'][state['active']]
    exhaust = engine['vacuum']/engine['flow']
    assert math.isclose(exhaust*math.log(state['mass']/high['mass']),85,abs_tol=.00001)
    armed = fly('plan'+first)
    assert armed['tick'] == state['tick'] and armed['burn']['status'] == 'turning'
    for bad in ('preview'+first,'plan'+first,'stage','roll 1','helm 0 0 0 0 0'):
        assert fly(bad, False) == armed
    before = fly('step 800')
    assert before['mass'] == state['mass']
    firing = fly('step 30')
    assert firing['burn']['status'] == 'firing' and firing['thrust'] > 0
    assert 0 < firing['burn']['delivered'] < 85
    assert fly('burn') == high
    assert fly('step 20')['mass'] == high['mass']
    lower = shop('preview 60 -175 0 0')['preview']
    assert lower['periapsis'] < 0 and lower['mass'] < high['mass']
    tilt = shop('preview 0 0 0 175')['preview']
    assert abs(tilt['inclination']-high['inclination']) > .1
    assert tilt['burn']['ignition'] > high['tick']
    radial = shop('preview 5 0 75 0')['preview']
    assert radial['vertical'] > high['vertical']+60
    assert launch() == state
    fly('plan'+first)
    assert fly('step '+str(high['tick']-state['tick'])) == high
    assert launch() == state
    fly('plan'+first)
    fly('step 820')
    stop = fly('cancel')
    assert stop['burn']['status'] == 'cancelled'
    assert high['mass'] < stop['mass'] < state['mass']
    coast = fly('step 200')
    assert coast['mass'] == stop['mass'] and coast['thrust'] == 0
    # Start with a near-antipodal turn, then wrap the coast through an orbit.
    retro = ' 0 -30 0 0'
    preview = shop('preview'+retro)['preview']
    assert preview['burn']['ignition'] > coast['tick']+200
    fly('plan'+retro)
    assert fly('burn') == preview
    lap = ' 5200 40 0 0'
    future = shop('preview'+lap)['preview']
    fly('plan'+lap)
    assert fly('burn') == future
    print('Apses in metres', round(high['periapsis']), round(high['apoapsis']),
          'after 85 m/s, fuel used', round(state['mass']-high['mass'],3), 'kg.')


if __name__ == '__main__':
    from workshop import compare
    compare(burns)
