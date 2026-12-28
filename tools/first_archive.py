"""Review the southwest approach on three separate Sentinel-2 acquisitions.

Extra comparison data stays out of the asset pipeline. The dated blocks
straddle row 8192 in the same TCI grid as A08. See research/first-pad.md.
"""
import argparse
from first_pad_survey import ROOT, registration, scene
from first_transfer_survey import measure
from quiet import defer_heavy_job
from site_data import fetch_block
from storage import check_space

CACHE = ROOT/'research/local/first'
SCENES = {
    '20170210': ('MA/2017/2/S2A_44PMA_20170210_0_L2A', [
        (78,143071603,2066620,'82d211aa27c520786750b3e1311f19df8b8d0fd6f84966b5168b69101bfde5dc'),
        (89,158031247,2023477,'8712b3e77f96dea3e5dffdf799930a43dd3922aeaea071224388b0a4925d5c6d')]),
    '20191222': ('MA/2019/12/S2B_44PMA_20191222_0_L2A', [
        (78,149540583,1995017,'748df47b91500342b708ad15ac24b1dc11b4041ca677097f7a3fa524096c74c9'),
        (89,164524279,1991198,'4061960bf93fbc70e1c8a1d37caf5ee5adcdcaf5bc495d5860a854cd2e3476a2')]),
    '20230420': ('MA/2023/4/S2A_44PMA_20230420_0_L2A', [
        (78,218161518,2315109,'495925b9ad9ffdcb74bf58d3f07adf40c069925ea7e2cbb19e6c8394cde02903'),
        (89,239078610,2296090,'71146b573c8d203ee2edbb3f5fdbf4b978cf64fc2269808ec86c9ce3ef58b1bf')])
}


def historical_images(download=False):
    if download:
        defer_heavy_job()
        check_space(CACHE,extra=16_000_000)
        CACHE.mkdir(parents=True,exist_ok=True)
    anchor=registration()
    for date,(_,blocks) in SCENES.items():
        if download:
            for block in blocks:
                fetch_block((date,block),cache=CACHE,scenes=SCENES)
        yield date,scene(date,anchor,CACHE,SCENES)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch',action='store_true',help='retrieve missing blocks')
    for date,image in historical_images(parser.parse_args().fetch):
        try:
            print(date,measure(image))
        except ValueError as error:
            print(date,'No reliable fit.',error)
