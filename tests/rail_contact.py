"""Measure the wheel centres from C++ against actual exported rail head triangles."""
from collections import defaultdict
from math import cos,sin,floor
from pathlib import Path
from subprocess import check_output
import sys

from profile import vertices
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import local,ALIGNMENT,BASE


def surface(file):
    # Ordinary projected triangle barycentrics. Keep both ways through the
    # pointwork, including the common straight at the change of direction.
    grid=defaultdict(list)
    step=6
    for part,layer,tri in vertices(file,True):
        if (part,layer)!=('RAIL','head'):continue
        (x,y,z),(a,b,h),(c,d,k)=tri
        a-=x
        b-=y
        c-=x
        d-=y
        det=a*d-b*c
        if det<=1e-5:continue
        shape=x,y,z,a,b,c,d,h-z,k-z,1/det
        for i in range(floor((x+min(0,a,c))/step),floor((x+max(0,a,c))/step)+1):
            for j in range(floor((y+min(0,b,d))/step),floor((y+max(0,b,d))/step)+1):
                grid[i,j].append(shape)
    def height(x,y):
        best=None
        for u,v,z,a,b,c,d,h,k,inv in grid[floor(x/step),floor(y/step)]:
            r,t=x-u,y-v
            m=(r*d-t*c)*inv
            if m<-.000001 or m>1.000001:continue
            n=(t*a-r*b)*inv
            if n<-.000001 or m+n>1.000001:continue
            q=z+h*m+k*n
            if best is None or q>best:best=q
        return best
    return height


def audit(log,file):
    surface_z=surface(file)
    top=-1.
    bottom=1.
    total=0
    for line in log:
        distance,e,n,h,yaw,*units=map(float,line.split())
        assert len(units)==24
        x,y=local(e,n)
        angle=yaw-ALIGNMENT.install
        for i in range(4):
            fore,lateral,rise,turn,_,grade=units[6*i:6*i+6]
            scale=(1.+grade*grade)**-.5
            u=x+fore*cos(angle)-lateral*sin(angle)
            v=y+fore*sin(angle)+lateral*cos(angle)
            c,s=cos(angle+turn),sin(angle+turn)
            for axle in (-2.875,-.985,.985,2.875):
                for half in (-.375,.375):
                    a=u+axle*scale*c-half*s
                    b=v+axle*scale*s+half*c
                    head=surface_z(a,b)
                    assert head is not None,('wheel off rail',file,distance,i,axle,half,a,b)
                    gap=h+BASE+rise+axle*grade*scale-head
                    top=max(top,gap)
                    if gap<bottom:
                        where=(distance,i,axle,half,a,b,head,h+BASE+rise)
                        bottom=gap
                    total+=1
    print(file.name,total,'wheel contact tests. Vertical residual %.3f to %.3f mm'%
          (bottom*1000,top*1000))
    assert total>=4000*32
    assert -.0005<bottom<=top<.0005,where


if __name__=='__main__':
    out=Path(sys.argv[2]) if len(sys.argv)>2 else Path('build/assets')
    lines=check_output([sys.argv[1],'--samples'],text=True).splitlines()
    for suffix in ('','-low'):
        audit(lines,out/('pad'+suffix+'.glb'))
