"""Assess the UE plume submission at known solver ticks. Also inspect the renders."""
from pathlib import Path
import json
import sys
import re
ticks=[200,600,930,1190,1200,1203,1212,1223,1231,1243,1262,1283,1312,1360,1480,2000,3660,4080,8240,70000]
log=Path(sys.argv[1]).read_text(errors='replace')
assert 'SITARA launch proof complete' in log and ': Error:' not in log
assert 'Failed to compile Material' not in log and 'invalid plume frame' not in log
rows={}
for t,n,values,lamp in re.findall(r'SITARA effects=(\d+) cards=(\d+) bins=([0-9,]+) light=([.0-9]+)',log):
    counts=list(map(int,values.split(',')))
    if t=='0': continue
    assert sum(counts)==int(n) and len(counts)==7,(t,n,values)
    rows[int(t)]=dict(counts=counts,lamp=float(lamp))
assert list(rows)==ticks,list(rows)
for tick,item in rows.items():
    mist,water,steam,trail,flame,glow,eject=item['counts']
    assert not eject  # These baseline probes all fall outside the pulse.
    if tick<1200:
        assert mist>0 and item['lamp']==0 and water+steam+trail+flame+glow==0
    if 1200<=tick<1300:
        assert item['lamp']>0 and flame>0 and glow>0
    if tick in (1203,1212):assert steam>0 and water==0
    if 1223<=tick<=1312:assert steam>0 and water>0
    if tick>=1360:assert water==0 and mist==0
    if tick>=2000:assert steam==0 and item['lamp']==0
assert rows[1480]['counts'][3]>0
assert rows[8240]['counts'][4]>0 and not rows[8240]['counts'][5]
assert not any(rows[70000]['counts'])
peak=max(sum(v['counts']) for v in rows.values())
assert peak<=(500 if 'low' in sys.argv[1] else 1280)
Path(sys.argv[1]).with_name('channels.json').write_text(json.dumps(rows,indent=1))
print(len(rows),'frames, peak',peak,'quads, vent through inactive coast passed')
