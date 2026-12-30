"""Independent registration check across 180 degrees in the LOLA flight crop."""
import argparse
from pathlib import Path
import zlib
import numpy as np


def check(cache,folder):
    # The pinned TIFF has one uncompressed strip per row, starting at byte 8.
    data=np.memmap(cache/'ldem_64_uint.tif',dtype='<u2',mode='r',offset=8,shape=(11520,23040))
    def load(suffix,width):
        raw=(folder/('moon'+suffix+'-approach.bin')).read_bytes()
        return np.frombuffer(zlib.decompress(raw[8:]),'<u2').reshape(width//2,width).astype('f')
    hi=load('',4096)
    lo=load('-low',2048)
    lon=174.+(np.arange(4096)+.5)/64
    columns=np.floor(((lon+180)%360)*64).astype(int)
    for j in range(0,2048,23):
        lat=11.-(j+.5)/64
        row=int((90-lat)*64)
        assert np.array_equal(data[row,columns],hi[j])
    cross=np.abs(hi[:,384]-hi[:,383])*.5
    adjacent=np.abs(np.diff(hi[:,380:388],axis=1))*.5
    assert np.mean(cross)<np.mean(adjacent)*1.25
    reduced=hi.reshape(1024,2,2048,2).mean(axis=(1,3))
    error=np.mean(np.abs(reduced-lo))*.5
    assert error<8
    print('Mean adjacent change across 180 E',float(cross.mean()),'m. Low vs local 2x2 mean',float(error),'m')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('assets/cache'))
    parser.add_argument('--folder',type=Path,default=Path('build/web-data'))
    args=parser.parse_args()
    check(args.cache,args.folder)
