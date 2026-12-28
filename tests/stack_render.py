"""Check Blender's actual cameras, pin meshes and foregrounds at G05.

Pins are calibration observations. Absence of a nearer hall surface is
checked independently on the six stack rays with all placed parts visible.
"""
from pathlib import Path
from math import dist
import json
import struct
import sys

PINS = ((1883,355), (1888,148), (2092,428), (2100,223))
SLING = 'HOIST.SLING.LC'


def read(folder, label, rendered):
    stem = folder / ('g05-' + label)
    frame = json.loads(stem.with_suffix('.json').read_bytes())
    assert int(frame['tick'])==8625 and len(frame['rays'])==6
    assert frame['size']==[1600,900]
    if rendered:
        with stem.with_suffix('.png').open('rb') as f:
            header = f.read(24)
        assert header[:8]==b'\x89PNG\r\n\x1a\n'
        assert list(struct.unpack_from('>II',header,16))==frame['size']
    return frame


def verify(folder, rendered):
    for tier in ('','-low'):
        old = read(folder,'prior'+tier,rendered)
        new = read(folder,'current'+tier,rendered)
        assert new['lens']==old['lens'] and new['camera']==old['camera']
        assert not old['pins'] and len(new['pins'])==4
        hits = [p['first'] for p in new['pins']]
        errors = [dist(p['pixel'], target) for p,target in zip(new['pins'],PINS)]
        print(tier or 'High','camera pin residuals (G05 pixels)',
              [round(v,3) for v in errors], hits)
        print('Old stack rays',old['rays'],'new',new['rays'])
        assert max(errors)<8, 'Blender placement disagrees with G05 calibration'
        for point,name in new['probes'].items():
            assert not name.startswith(('SVAB.column','SVAB.portal-wall')), (point,name)
        for point in ('2130,440','2190,615','2104,728'):
            name = new['probes'][point]
            assert name.startswith(('HS.1.','HOIST.SLING.LC.','LC.')), (point,name)
        for point in ('1880,1430','1763,1487'):
            assert new['probes'][point].startswith('HS.2.'), point
        for point in ('1995,1048','2060,1100'):
            assert new['probes'][point].startswith('AP2.B.'), point
        assert all(name==SLING for name in hits), 'Closer object in front of lifting gear'
        assert all(name=='SVAB' or name.startswith('HSD') for name in old['rays'])
        assert all(name in ('HS.1','HS.2','LC',SLING) for name in new['rays']), new['rays']


if __name__=='__main__':
    verify(Path(sys.argv[1]), '--images' in sys.argv)
