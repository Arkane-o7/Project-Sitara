"""Compare a Mac escape, retry and disk restore with a second native session."""
import json
from pathlib import Path
import sys

from mission import connection
from portable import PILOT


def check(library, root):
    rows = [json.loads((root/f'inland-{i:02}.json').read_text()) for i in range(22)]
    assert rows[0]['title'] and not any(r['title'] for r in rows[1:])
    assert rows[7]['instruments'] and rows[8]['confirm'] == 48 and not rows[10]['instruments']
    for i, row in enumerate(rows):
        assert row['menu'] == (13 <= i <= 16 or i == 20), i
        assert row['report'] == (-1 if i in (13, 15) else -2), i
    saves = list(library.glob('*.sitara'))
    assert len(saves) == 1, saves
    actions = {
        2: 'cmd 0 1 1 1 1 0', 3: 'cmd 0 2 1 1 2 0', 4: 'cmd 0 3 1 3 3 0',
        5: 'advance 1060 0', 6: 'cmd 1060 4 1 3 4 0', 9: 'cmd 1060 5 1 1 48 2',
        11: 'advance 4760 0', 12: 'advance 4765 0', 17: 'revisit 2',
        18: 'cmd 1060 5 1 3 5 0', 19: 'advance 1200 0', 21: 'restore '+saves[0].read_text()
    }
    with connection(PILOT) as send:
        events = []
        for i, row in enumerate(rows[1:], 1):
            result = send(actions.get(i, 'read'))
            if i in (17, 21):
                events.clear()
            events.extend(result['events'])
            s = row['state']
            for key, v in result['state'].items():
                assert s[key] == v, (i, key, str(s[key])[:95], str(v)[:95])
            assert s == result['state']
            assert events == row['events'], (i, events[-2:], row['events'][-2:])
        assert s['cause'] == 'land-impact' and s['terrain']['surface'] == 'land'
        assert len(events) == 65 and s == rows[12]['state']
    assert rows[17]['state']['hold'] and rows[17]['state']['branch'] == 2
    assert rows[19]['state']['phase'] == 'ascent'
    print('Inland impact, cancel, held branch, normal ignition and disk restore passed. All 65 events match.')


if __name__ == '__main__':
    check(Path(sys.argv[1]), Path(sys.argv[2]))
