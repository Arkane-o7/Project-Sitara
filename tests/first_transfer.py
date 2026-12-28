"""First Pad transfer corridor. Separate evidence checks from the authored route."""
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from first_pad_survey import registration, scene
from first_transfer_survey import measure


def review(image):
    result=measure(image)
    az=result['entry_deg'],result['exit_deg']
    assert -12 < az[0] < -2 and 122 < az[1] < 139, az
    assert 215 < result['radius_m'] < 285
    for item in ('entry','bend','exit'):
        score=result[item]
        assert score['count']>=5,score
        assert score['median_m']<10,score
        assert score['contrast']>12,score
        assert score['coverage']>=.6 and score['mean_shoulder_dn']>=10,score
    print(result)
    return result


if __name__=='__main__':
    anchor=registration()
    rows=[review(scene(date,anchor)) for date in ('20260519','20251215')]
    for name,tolerance in (('entry_deg',2.),('exit_deg',4.),('radius_m',20.)):
        assert abs(rows[0][name]-rows[1][name])<tolerance,name
    # Flat land, a single straight line and a straight diagonal cannot
    # establish the curved corridor even when one end is very bright.
    for image in (lambda x,y:130.,
                  lambda x,y:110.+100.*math.exp(-((y+510+.11*x)/10)**2),
                  lambda x,y:80.+140.*math.exp(-((x+y-16)/11)**2)):
        try:
            measure(image)
        except ValueError:
            continue
        raise AssertionError('accepted an absent or straight-only track')
    print('Three negative controls rejected.')

    if '--archive' in sys.argv:
        from first_archive import historical_images
        for date,image in historical_images():
            if date=='20170210':
                try:
                    print(date,'false positive',measure(image))
                except ValueError as exc:
                    assert 'weak coverage' in str(exc),exc
                    print('2017 control rejected',exc)
                else:
                    raise AssertionError('Accepted an unbuilt transfer corridor')
            else:
                review(image)
