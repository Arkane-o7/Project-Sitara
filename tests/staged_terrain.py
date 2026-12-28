"""Reject misregistered but structurally valid web terrain before packaging."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import shutil
import struct
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from web_inputs import DATA, check_registration, check_cut


def reject(folder, phrase, check=check_registration):
    try:
        check(folder)
    except ValueError as error:
        assert phrase in str(error), error
        return
    raise AssertionError('Accepted a bad ' + phrase)


def verify(source):
    check_registration(source)
    with TemporaryDirectory() as target:
        stage = Path(target)
        for name in ('site.json', 'shar.bin', 'shar-low.bin', 'cut.bin', 'cut-low.bin'):
            shutil.copyfile(source/name, stage/name)
        check_cut(stage)
        for name in ('cut.bin','cut-low.bin'):
            cut = stage/name
            clean = cut.read_bytes()
            for offset in (4, 24, len(clean)-1):
                changed = bytearray(clean)
                changed[offset] ^= 1
                cut.write_bytes(changed)
                reject(stage, 'terrain cut', check_cut)
            cut.write_bytes(clean)
        print('Rejected changes to both trench packet headers, face IDs and vertices.')
        path = stage/'site.json'
        original = path.read_bytes()
        for field, index in (('pixel', 0), ('edge', 1), ('origin', 1)):
            chart = json.loads(original)
            chart[field][index] += 1
            path.write_text(json.dumps(chart))
            reject(stage, 'registration')
        path.write_bytes(original)
        for name in ('shar-low.bin', 'shar.bin'):
            grid = stage/name
            data = grid.read_bytes()
            # Pick the closest vertex to G19 independently from terrain.layout.
            vertices = struct.iter_unpack('<5f', memoryview(data)[16:])
            i, v = min(enumerate(vertices), key=lambda p:
                       (p[1][0]-497.53)**2+(p[1][1]-1449.35)**2)
            for field, delta in ((0, .01), (1, -.02), (2, .003), (3, .00001), (4, -.00001)):
                with grid.open('r+b') as f:
                    f.seek(16+20*i+4*field)
                    f.write(struct.pack('<f', v[field]+delta))
                reject(stage, 'First Pad')
                grid.write_bytes(data)
            # Far end of the long straight, far from the G19 square.
            vertices=struct.iter_unpack('<5f',memoryview(data)[16:])
            j,cell=min(enumerate(vertices),key=lambda p:
                       (p[1][0]+298.)**2+(p[1][1]-1030.)**2)
            with grid.open('r+b') as f:
                f.seek(16+20*j+8)
                f.write(struct.pack('<f',cell[2]+.01))
            reject(stage,'First Pad transfer')
            grid.write_bytes(data)
            with grid.open('r+b') as f:
                f.seek(8)
                f.write(struct.pack('<II', *reversed(struct.unpack_from('<II', data, 8))))
            reject(stage, 'grid')
            grid.write_bytes(data)
        check_registration(stage)
    print('Both terrain tiers accepted. Rejected 3 chart shifts, 10 shifted anchor fields, 2 raised floors and 2 swapped dimensions.')


if __name__ == '__main__':
    verify(Path(sys.argv[1]) if sys.argv[1:] else DATA)
