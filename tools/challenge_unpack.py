"""Expand the checked static site with Python 3 and its standard library only."""
from hashlib import sha256
import json
import lzma
from pathlib import Path
import struct
import zlib


def rebuild(data):
    width,height = struct.unpack('<HH',data[4:8])
    n = width*height
    if n*2+8 != len(data):
        raise ValueError('Terrain dimensions changed')
    cells = bytearray(n*2)
    top = [0]*width
    i = 0
    for _ in range(height):
        left = 0
        for j in range(width):
            code = data[8+i] | (data[8+n+i]<<8)
            top[j] = (top[j] + ((code>>1) ^ -(code&1))) & 65535
            left = (left + top[j]) & 65535
            cells[2*i] = left & 255
            cells[2*i+1] = left >> 8
            i += 1
    return data[:8]+cells


def expand(root,dist):
    dist.mkdir(parents=True,exist_ok=False)
    (dist/'assets').mkdir()
    entries = json.loads((root/'files.json').read_text())
    with (root/'flight.pack').open('rb') as packed:
        for item in entries:
            path = dist/item['name']
            if path.parent not in (dist,dist/'assets') or path.name.startswith('.'):
                raise ValueError('Invalid static path')
            data = packed.read(item['bytes'])
            if item['xz']:
                data = lzma.decompress(data)
            if item['grid']:
                data = rebuild(data)
            if sha256(data).hexdigest()!=item['sha']:
                raise ValueError('Payload mismatch for '+path.name)
            if item['grid']:
                data = data[:8]+zlib.compress(data[8:],4)
            with path.open('xb') as stream:
                stream.write(data)
        if packed.read(1):
            raise ValueError('Unexpected trailing data')
    print('Rebuilt and verified',len(entries),'static files')


if __name__=='__main__':
    expand(Path('.'),Path('dist'))
