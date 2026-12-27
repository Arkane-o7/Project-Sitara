"""Fly the nominal mission through Unreal controls. No injected snapshots."""
from homeward import check_stages
from mission import CRITICAL, RESCUE
from return_desk import check


def steps():
    rows = []
    def at(tick, *pairs):
        for key, label in pairs:
            rows.append((tick, key, label))
    at(0, ('-', 'title'), ('Enter', 'exterior'), ('Enter', 'boarded'),
       ('Enter', 'ready'), ('Enter', 'count'), ('Three', 'accelerate'))
    at(1200, ('-', 'ignition'))
    at(3920, ('-', 'separation'))
    at(66200, ('L', 'map'))
    for i in range(1, 19):
        at(65639+i*6000, ('-', '-'))
    at(176595, ('-', 'certified'))
    at(176596, ('L', 'orbit'), ('N', 'plan'), ('Enter', 'window'),
       ('SpaceBar', 'pausedWindow'), ('Enter', 'refuseWindow'), ('SpaceBar', 'continued'),
       ('Gamepad_FaceButton_Bottom', 'consent'), ('Enter', 'scheduled'),
       ('F8', 'reviewPlan'), ('F8', 'livePlan'), ('Escape', 'closed'),
       ('G', 'sight'), ('Down', '-'), ('Down', '-'), ('Enter', 'slewing'),
       ('E', 'active'), ('G', '-'), ('T', 'ground'), ('Enter', 'ask'), ('K', 'crew'))
    at(195527, ('Enter', 'send'))
    at(195532, ('-', 'received'), ('T', '-'), ('G', 'aim'))
    at(234439, ('-', 'fix'), ('E', '-'), ('Down', 'driftRow'), ('Enter', 'drift'),
       ('Z', '-'), ('G', '-'), ('Gamepad_RightThumbstick', 'back'))
    for tick, label in [
            (1760000, 'firstDay'), (3480000, 'secondDay'), (5048091, 'approach'),
            (5048691, 'turning'), (5053490, 'lock'), (5053491, 'burn'),
            (5063078, 'cutoff'), (5084415, 'free'), (5088110, 'entry')]:
        at(tick, ('-', label))
    at(5088110, ('Right', 'bankPreview'), ('Left', 'zeroPreview'),
       ('Down', 'coverRow'), ('Enter', 'refuseCover'), ('Up', '-'))
    for tick, label in [
            (5090047, 'blackout'), (5096955, 'linked'), (5100318, 'cover'),
            (5100336, 'drogues'), (5101682, 'extract'), (5101978, 'mains'),
            (5106281, 'beforeWater'), (5106282, 'water')]:
        at(tick, ('-', label))
    at(5106283, ('Gamepad_DPad_Up', 'recoveryRow'), ('Enter', 'ship'))
    at(5106351, ('-', 'radioFix'))
    at(5106762, ('Gamepad_FaceButton_Bottom', 'boat'))
    at(5110348, ('-', 'alongside'), ('Enter', 'swimmer'))
    at(5111001, ('Enter', 'tow'))
    at(5111403, ('-', 'taut'))
    at(5136220, ('-', 'handoff'), ('Enter', 'winches'))
    at(5136435, ('Enter', 'haul'))
    at(5138248, ('-', 'crossing'))
    at(5139417, ('Down', '-'), ('Gamepad_DPad_Down', 'fixture'), ('Enter', 'secure'),
       ('Enter', 'closing'))
    at(5139777, ('Enter', 'drain'))
    at(5141070, ('-', 'bearing'))
    at(5144522, ('-', 'dry'), ('Enter', 'valve'))
    at(5144618, ('Enter', 'opening'))
    at(5144658, ('Down', 'middle'), ('Enter', 'firstTransfer'))
    at(5145158, ('Enter', 'secondTransfer'))
    at(5145658, ('Down', '-'), ('Down', 'rightSeat'), ('Enter', 'lastTransfer'))
    at(5146158, ('-', 'receivedAll'), ('F5', 'save'), ('U', '-'), ('F6', 'report'),
       ('Right', 'logNewest'), ('Gamepad_DPad_Down', 'logNext'), ('End', 'logFirst'),
       ('Home', 'logHome'), ('Gamepad_DPad_Left', 'summary'))
    return rows


def verify(ui, s, events):
    def title(label):
        assert ui[label]['returnDesk'], label
        return s[label]['returnDesk']['title']
    assert s['certified']['turns'] >= 1 and s['certified']['inBand']
    assert ui['map']['map'] and ui['certified']['map'] and not ui['orbit']['map']
    assert title('plan') == 'Return to Earth' and title('window') == 'Day three estimate'
    assert s['pausedWindow'] == s['refuseWindow'] and s['pausedWindow']['paused']
    assert 'resume' in ui['refuseWindow']['notice'].lower()
    assert s['continued'] == s['consent'] and ui['consent']['returnConfirm'] == 37
    assert title('scheduled') == 'Burn scheduled' and s['scheduled']['recovery']['ship']['assigned']
    assert ui['reviewPlan']['replay'] and not ui['reviewPlan']['returnDesk']
    assert title('livePlan') == 'Burn scheduled' and s['livePlan'] == s['scheduled']
    assert not ui['closed']['returnDesk'] and s['received']['network']['stage'] == 'received'
    assert s['fix']['steering']['fix']['daylight'] and s['drift']['steering']['mode'] == 'drift'
    assert title('back') == 'Burn scheduled' and s['approach']['rate'] == 1
    assert title('burn') == 'Return burn' and s['burn']['thrust'] == 2200
    assert title('free') == 'Crew module free' and s['free']['attached'] == 32
    assert title('entry') == 'Atmospheric entry'
    assert ui['bankPreview']['returnValue'] == 5 and ui['zeroPreview']['returnValue'] == 0
    assert s['entry'] == s['refuseCover'] and 'waiting' in ui['refuseCover']['notice'].lower()
    assert title('blackout') == 'Entry blackout' and not s['linked']['entry']['blackout']
    assert title('mains') == 'Under main canopies' and s['mains']['rig']['open'] >= 2
    assert title('water') == 'Water contact' and s['ship']['role'] == 7
    assert s['boat']['recovery']['boat']['started'] == s['boat']['tick']
    assert title('alongside') == 'Alongside' and title('handoff') == 'Stern handoff'
    assert title('fixture') == 'Over the fixture' and title('dry') == 'Dry deck'
    for name, offset in [('report', -1), ('logNewest', 0), ('logNext', 8),
                         ('logFirst', (len(events)-1)//8*8), ('logHome', 0), ('summary', -1)]:
        assert ui[name]['reportPage'] == offset and s[name] == s['receivedAll']
    assert title('receivedAll') == 'Crew recovered' and s['report']['phase'] == 'recovered'
    assert s['report']['habitat']['occupants'] == 0 and s['report']['recovery']['egress']['received'] == 7
    assert [e['value'] for e in events if e['kind'] == 'crew-received'] == [2, 1, 3]
    check_stages(events, s['report'], False)
    for key, row in s.items():
        if ui[key]['returnDesk']:
            check(row)
    kinds = [e['kind'] for e in events]
    offset = 0
    for event in RESCUE:
        offset = kinds.index(event, offset)+1
    assert not set(kinds) & {'cabin-alarm', 'window-missed', 'vessel-unavailable'}
    for event in CRITICAL:
        assert kinds.count(event) == 1, event
    print('Return approval, observation, entry, recovery desk, three transfers and report verified')
