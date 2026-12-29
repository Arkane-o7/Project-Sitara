"""Make pilot recordings for browser entry checks."""
import json
import sys
from entry_aim import PRACTICE
from portable import PILOT, run
from piloting import ASSIST
from return_profile import DROP, launch
from splash import configure


def flown(steps):
    # Pick up the controls and hand them back. A previous hand-flown ascent
    # must not turn an entry failure into an insertion failure on the HUD.
    inputs = ASSIST + ['cmd 0 5 1 1 12 0']
    for line in steps[3:]:
        parts = line.split()
        if parts[0] == 'cmd':
            parts[2] = str(int(parts[2])+2)
        inputs.append(' '.join(parts))
    row = run(PILOT, inputs + ['save'])[-1]
    f = row['state']
    assert f['phase']=='failed' and f['role']==1 and f['home']['entry']
    return dict(tick=f['tick'], cause=f['cause'], interface=f['home']['entry'],
                strike=f['sea']['strike'], save=row['save'])


if __name__=='__main__':
    if sys.argv[1:]==['--approach']:
        row=run(PILOT,PRACTICE+['cmd 5088110 16 1 1 31 45','advance 5104962 0','save'])[-1]
        assert row['state']['phase']=='descent' and row['state']['rate']==1
        print(row['save'])
        sys.exit(0)
    print(json.dumps({
        'land': flown(launch + ['advance 236000 0']),
        'water': flown(configure + ['cmd 220000 7 5 1 32 7','advance 242000 0']),
        'shield': flown(launch + [f'advance {DROP} 0',f'cmd {DROP} 7 5 1 30 .05','advance 220000 0'])
    }))
