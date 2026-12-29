"""Independently locate A24 settlements in the staged Black Marble regional layer."""
from pathlib import Path
from statistics import mean
from dawn import PLACES

pixels = (Path(__file__).resolve().parents[1]/'build/web-data/night.bin').read_bytes()
assert len(pixels)==1920*1920


def patch(lat, lon):
    x, y = int((lon-75)*240), int((18-lat)*240)
    assert 5 <= x < 1915 and 5 <= y < 1915
    return mean(pixels[j*1920+i] for i in range(x-5,x+6) for j in range(y-5,y+6))


for name in ('Chennai', 'Bengaluru', 'Hyderabad'):
    level=patch(*PLACES[name])
    print(name,round(level,1))
    assert level>120
ocean=patch(13.1,82.2)
print('Offshore comparison',round(ocean,1))
assert ocean<18
