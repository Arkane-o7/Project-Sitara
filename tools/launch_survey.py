"""Optional offline geometric review of G17 T+0.149. Local reference pixels only."""
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
import json
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
# In 864 x 486 G17 frame 30. Estimated centre of each visible ring/exit.
control=np.array([[414,282],[511,259],[230,301],[462,371],[635,367],[777,309]])
held=np.array([[555,295],[645,268]])
baseline=(-31,-32,14.2,0,0,6.6,47)
def points(lod):
    sys.path.insert(0,str(root/'tests'))
    from profile import read,bounds
    packed=read(root/'build/assets'/('pad'+lod+'.glb'))
    x,y,z=bounds(packed['MOUNT','platform'])
    sx,sy,sz=bounds(p for p in packed['SERVICE','apron'] if p[1]<-16.31)
    manifest=json.loads((root/'build/assets/assembly.json').read_text())
    parts={p['id']:p for p in manifest['parts']}
    foot=[parts[k]['sockets']['nozzle'][:2]+[.51] for k in ('HS.1','HS.2')]
    banks=[parts['SERVICE']['sockets']['spray'+str(j)] for j in range(2)]
    return np.array(foot+[[x[0],y[1],z[1]],[x[0],y[0],z[1]],[sx[0],sy[0],sz[1]],[sx[1],sy[0],sz[1]]]+banks)
def project(xyz,camera):
    eye=np.array(camera[:3],dtype=float)
    z=np.array(camera[3:6])-eye
    z/=np.linalg.norm(z)
    x=np.cross(z,[0.,0.,1.])
    x/=np.linalg.norm(x)
    y=np.cross(z,x)
    local=(xyz-eye)@np.stack([x,y,z]).T
    lens=432/np.tan(np.deg2rad(camera[6]*.5))
    return local[:,:2]/local[:,2:]*lens+[432,243]
def estimate(xyz):
    def objective(cam):
        q=project(xyz,(*cam[:3],cam[3],0.,*cam[4:]))
        return np.concatenate([(q[:6]-control).flatten(),[(q[0,0]-q[1,0]+97)*.45]])
    fit=least_squares(objective,[-31.,-32.,14.2,-1,4.,47.],x_scale='jac',
        bounds=([-150,-150,3,-8,-3,10],[-15,-12,55,8,15,83]))
    c=fit.x
    return (*c[:3],c[3],0.,*c[4:])
def evaluate(xyz,camera):
    err=project(xyz,camera)-np.vstack([control,held])
    residual=np.linalg.norm(err,axis=1)
    print('camera',np.round(camera,3),'fit median',round(np.median(residual[:6]),2),
          'worst',round(residual[:6].max(),2),'withheld outlet errors px',np.round(residual[6:],2))
    print('projected',np.round(project(xyz,camera),1).tolist())
def exposure(folder,prefix,indices,ext='png'):
    for i in indices:
        p=folder/f'{prefix}-{i:02}.{ext}'
        a=np.frombuffer(subprocess.check_output(['magick',str(p),'-depth','8','rgb:-']),np.uint8).reshape(-1,3)
        print(prefix,i,'R>249 and RGB>235 %',round(100*(a[:,0]>249).mean(),2),round(100*(a.min(1)>235).mean(),2))
if __name__=='__main__':
    for suffix in ('','-low'):
        p=points(suffix)
        evaluate(p,baseline)
        evaluate(p,estimate(p))
    for folder in sys.argv[1:]:
        exposure(Path(folder),'launch',[6,7,8])
