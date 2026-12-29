"""Check the unforced eclipse shot over Colombia and Ecuador at tick 75000."""
from pathlib import Path
import sys
import numpy as np
from film_india import Projection

# A24 Natural Earth populated places (simple, 1:10m v5.1.2).
ANDES={
    'Quito':(-.213042,-78.501997), 'Tulcán':(.821997,-77.732001),
    'Pasto':(1.213607,-77.281107), 'Ibarra':(.360377,-78.129996),
    'Popayán':(2.419993,-76.610011), 'Cali':(3.401905,-76.501912),
    'Neiva':(2.931047,-75.330245), 'Florencia':(1.610404,-75.619994),
    'Mocoa':(1.149993,-76.629984), 'Esmeraldas':(.930420,-79.66998),
}


def compare(file):
    view=Projection(file)
    r=view.img[:,:,0].astype(float)
    matches=0
    for name,coords in ANDES.items():
        x,y=view.point(*coords)
        assert 8<=x<view.W-8 and 8<=y<view.H-8
        window=r[y-7:y+8,x-7:x+8]
        matches+=window.max()>=35
        print(name,x,y,round(window.max()))
    # In addition to registration check for bright soft-focus blocks.
    spread=(r>30).sum()
    detail=abs(np.diff(r,axis=1)).sum()/r.sum()
    print(file.name, matches,'of 10. Lit pixels',spread,'normalised edge strength',round(detail,4))
    return matches>=9 and 2000<spread<50000 and detail>.1


if __name__=='__main__':
    results=[compare(Path(sys.argv[1])/(tier+'-andes.png')) for tier in sys.argv[2:] or ['gl','gpu']]
    assert all(results)
