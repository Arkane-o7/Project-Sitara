"""Compare actual GLB landmarks in the three reference crops. No image input."""
from pathlib import Path
import json
import sys

import numpy as np
from first_mesh import check, G19, GRID, R
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from first_frame import FRONT,C56,C60,route

# P9 corner and seam picks reserved from the camera fit, image coordinates
# after resizing and cropping. Use x,y,z in the PIF construction frame.
CORNERS=[
    ('PIF','wall',(17.5,-12.,66.5),(186,122)),
    ('PIF','wall',(17.5,18.,66.5),(475,125)),
    ('PIF','stair',(17.37,-17.67,68.75),(126,97)),
    ('PIF','stair',(17.37,-11.91,68.75),(186,97)),
    ('D3L','leaf',(18.38,-10.5,25.1),(202,518)),
    ('D3R','leaf',(18.38,10.5,25.1),(401,518)),
    ('D4L','leaf',(18.38,-10.5,33.),(203,442)),
    ('D4R','leaf',(18.38,10.5,33.),(402,443)),
    ('D5L','leaf',(18.38,-10.5,41.2),(202,365)),
    ('D5R','leaf',(18.38,10.5,41.2),(402,365)),
]


def project_study(points,view,records):
    info=records[view.name]
    xyz=np.einsum('ij,kj->ik',np.array(points)-info['eye'],info['axes'])
    assert np.min(xyz[:,2])>0
    return view.centre+info['focal']*xyz[:,:2]/xyz[:,2:]


def review(path,records):
    model=check(path)
    u,v,a=route.at(route.HALL)
    uv=np.array([u,v])
    c,s=np.cos(a),np.sin(a)
    found=[]
    pixels=[]
    for part,layer,expected,pixel in CORNERS:
        points=np.array(model['FLP.'+part,layer])
        q=points.copy()
        dx,dy=((points[:,:2]-uv-points[:,2,None]*(uv+G19)/R)/GRID['scale']).T
        q[:,0]=c*dx+s*dy
        q[:,1]=c*dy-s*dx
        assert np.isfinite(q).all()
        gap=np.linalg.norm(q-expected,axis=1)
        i=gap.argmin()
        assert gap[i]<.003,(part,expected,q[i],gap[i])
        found.append(q[i])
        pixels.append(pixel)
    sensed=project_study(found,FRONT,records)
    errors=np.linalg.norm(sensed-pixels,axis=1)
    med,peak=np.median(errors)/6.28,max(errors)/6.28
    print('P9 projected',sensed.round().astype(int).tolist())
    print('Held PIF facade, median %.2f%% peak %.2f%% of 628 px. %s'%
          (med,peak,'Within image limits' if med<=1 and peak<=2 else 'Unverified'))
    assert med<=1 and peak<=2,'Front landmark regression'
    # Same exported front roof edge in two independent camera poses.
    # The centre of this 30 m wall is offset from the transporter axis.
    points=np.array(model['FLP.PIF','wall'])
    loc=points[points[:,2]>66.4]
    front=loc[(loc[:,0]-u)*c+(loc[:,1]-v)*s>17.49]
    centre=.5*(front.min(axis=0)+front.max(axis=0))
    for photo,reference in ((C56,[150,136]),(C60,[125,78])):
        err=project_study([centre],photo,records)[0]-reference
        print(photo.name,'PIF crown shift px',err.round(2))


if __name__=='__main__':
    table=json.loads(Path(sys.argv[2]).read_text())
    for tier in ('','-low'):
        review(Path(sys.argv[1])/('pad'+tier+'.glb'),table)
