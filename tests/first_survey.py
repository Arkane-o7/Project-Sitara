"""Check G19 against the terrain and A08/A09 before placing First Pad structures."""
import math
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from first_pad_survey import ROOT, registration, scene, fit, ground, dominant

projection=registration()
e,n=projection['east'],projection['north']
assert math.hypot(e-497.5,n-1449.4)<.2
assert abs(projection['u']-1733.037)<.002
assert abs(projection['v']-1001.116)<.002
print(f'G19 at east {e:.3f} north {n:.3f} m relative to SLP')

folder=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'build/web-data'
for tier in ('','-low'):
    z=ground(folder,tier,projection)
    assert abs(z(0,0)+14+(e*e+n*n)/12756273.2-7)<.002
    print(tier or 'high','height above SLP origin',round(z(0,0),3),'m')

rows=[]
for date in ('20260519','20251215'):
    image=scene(date,projection)
    result=fit(image)
    coarse=dominant(image)
    assert abs(coarse['angle_grid_deg']-result['angle_grid_deg'])<10
    rows.append(result)
    print(date,result)
    assert result['samples']>=8
    assert abs(result['angle_grid_deg']+45)<8
    assert result['residual_m']<10
    assert result['contrast']>15
    try:
        image(0,9999)
    except ValueError:
        pass
    else:
        raise AssertionError('survey silently extrapolates outside crop')
try:
    fit(lambda e,n:120.)
except ValueError:
    pass
else:
    raise AssertionError('flat field must not generate an alignment')
a,b=rows
assert abs(a['angle_grid_deg']-b['angle_grid_deg'])<4
assert abs(a['offset_m']-b['offset_m'])<15
print('Two-scene surface check only. Confirm structure identity from other views.')
