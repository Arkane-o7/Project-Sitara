"""An independent ECI projection for real camera snapshots. Coordinates are degrees."""
import json,math,sys
from dawn import PLACES
import numpy as np
from pathlib import Path
from PIL import Image


class Projection:
    def __init__(self,path):
        file=Path(path)
        data=json.loads(file.with_suffix('.json').read_text())
        f=data['state']
        o=data['optics']
        w,x,y,z=f['site']
        # Rotate ENU into the simulation, undoing the browser's Y-up convention.
        q=np.array([x,y,z])
        def vector(v):
            p=np.array([v[0],-v[2],v[1]])
            return p+2*np.cross(q,np.cross(q,p)+w*p)
        self.eye=vector(data['eye'])+f['r']
        self.up=vector(o['upward'])
        self.axis=vector(o['forward'])
        self.right=np.cross(self.axis,self.up)
        self.img=np.asarray(Image.open(file.with_suffix('.png')).convert('RGB'))
        self.H,self.W=self.img.shape[:2]
        self.focal=self.H/(2*math.tan(math.radians(o['vertical'])/2))
        self.R=f['radius']
        self.spin=f['rotation']

    def point(self,lat,lon):
        a,b=math.radians(lat),math.radians(lon)+self.spin
        surface=self.R*np.array([math.cos(b)*math.cos(a),math.sin(b)*math.cos(a),math.sin(a)])
        ray=surface-self.eye
        along=self.axis@ray
        if along<=0 or ray@surface>=0:return None
        xy=np.array([self.W,self.H])/2+self.focal*np.array([self.right@ray,-self.up@ray])/along
        return tuple(int(z) for z in xy)

    def patch(self,place):
        lat,lon=PLACES[place] if isinstance(place,str) else place
        x,y=self.point(lat,lon)
        assert 6<=x<self.W-6 and 6<=y<self.H-6, (place,x,y)
        patch=self.img[y-6:y+7,x-6:x+7]
        value=patch.mean(axis=(0,1))
        print(place,(x,y),value.round(1))
        return value


def review(folder,tier):
    # No labels or rotation values from the sky shader. Reproject the
    # control sites on the pilot sphere, using the actual camera and FOV.
    print(tier)
    day=Projection(folder/(tier+'-mid.png'))
    red=day.patch('Madurai')[0]
    gulf=day.patch((8.7,78.7))
    palk=day.patch((9.7,79.7))
    assert red>gulf[0]+25 and gulf[2]>gulf[0]+40 and palk[1]>gulf[1]+5
    end=Projection(folder/(tier+'-last.png'))
    end.patch('Colombo')
    end.patch('Kochi')
    # The opening's two urban regions must still align many hours later.
    dark=Projection(folder/(tier+'-city.png'))
    offshore=dark.patch((13.1,81.4))
    assert max(offshore)<25
    for city in ('Chennai','Bengaluru'):
        assert dark.patch(city)[0]>offshore[0]+120


if __name__=='__main__':
    for tier in sys.argv[2:] or ['gl','gpu']:
        review(Path(sys.argv[1]),tier)
