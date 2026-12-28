"""Check visible suit markings in both shipped meshes using a 0.5 mm depth grid."""
from pathlib import Path
from collections import Counter
from math import ceil, hypot
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from desktop_data import document,primitives


# Suit coordinates in mm. Offset rays slightly to avoid grid-aligned seams.
X=[-167.897+.5*i for i in range(672)]
Y=[165.109+.5*i for i in range(586)]


def strap_centre(y):
    path=[(77,22),(170,60),(284,106),(384,140),(463,143)]
    for (a,b),(c,d) in zip(path,path[1:]):
        if a<=y<=c:
            return b+(d-b)*(y-a)/(c-a)
    raise ValueError(y)


class Chest:
    def __init__(self):
        self.depth=[[-float('inf')]*len(X) for _ in Y]
        self.finish=[['']*len(X) for _ in Y]

    def draw(self,material,points,indices):
        # GLB east/up/south to suit right/up/front. Rasterize the actual
        # exported triangles, so a fold crossing a patch interior counts.
        vertices=[(1000*x,-1000*z,1000*y) for x,y,z in points]
        for i in range(0,len(indices),3):
            (x,y,z),(bx,by,bz),(cx,cy,cz)=(vertices[k] for k in indices[i:i+3])
            if max(y,by,cy)<Y[0] or min(y,by,cy)>Y[-1]:continue
            ux,uy,uz=bx-x,by-y,bz-z
            vx,vy,vz=cx-x,cy-y,cz-z
            det=ux*vy-uy*vx
            if det<1e-8:continue
            left=max(0,ceil(2*(min(x,bx,cx)-X[0])))
            right=min(len(X),ceil(2*(max(x,bx,cx)-X[0])))
            bottom=max(0,ceil(2*(min(y,by,cy)-Y[0])))
            top=min(len(Y),ceil(2*(max(y,by,cy)-Y[0])))
            for j in range(bottom,top):
                dy=Y[j]-y
                for k in range(left,right):
                    dx=X[k]-x
                    r=(dx*vy-dy*vx)/det
                    s=(dy*ux-dx*uy)/det
                    if r< -1e-6 or s< -1e-6 or r+s>1.000001:continue
                    depth=z+r*uz+s*vz
                    if depth>self.depth[j][k]:
                        self.depth[j][k]=depth
                        self.finish[j][k]=material

    def inspect(self,seat):
        lost=Counter()
        embroidery=Counter()
        for y,row in zip(Y,self.finish):
            # Independent interior masks, inset from modelled borders.
            centre=strap_centre(y)
            for x,mat in zip(X,row):
                if abs(abs(x)-centre)<10 and y<420 and mat in ('pressure',''):
                    lost['strap']+=1
                for cx,cy in ((141,435),(98,260)):
                    u,v=abs(abs(x)-cx),abs(y-cy)
                    if (abs(u-19)<1.5 and v<11) or (abs(v-12)<1.5 and u<18):
                        if mat not in ('nickel','steel','alloy'):lost['buckle']+=1
                if not 328<y<431:continue
                if hypot(x,y-390)<40 and mat in ('pressure',''):lost['valve']+=1
                radius=hypot(x+80,y-386)
                if radius<30.4:
                    embroidery[mat]+=1
                if radius<30.4 and mat in ('pressure',''):lost['badge edge']+=1
                if radius<26 and mat not in ('welting','ivory','gilt'):lost['badge']+=1
                if abs(x-80)<31 and abs(y-386)<21.5 and mat in ('pressure',''):
                    lost['flag edge']+=1
                if abs(x-80)<27:
                    for h,colour in ((398.5,'saffron'),(386,'white'),(373.5,'india_green')):
                        if abs(y-h)<5 and mat!=colour:
                            if colour!='white' or mat!='chakra':lost[colour]+=1
                if hypot(x-80,y-386)<.8 and mat!='chakra':lost['wheel']+=1
                if abs(x-78)<26 and abs(y-340)<9:
                    if mat not in ('tape','ivory'):lost['seat']+=1
                    for n in range(seat):
                        if abs(x-(78+13*(n-(seat-1)/2)))<3 and abs(y-340)<6 and mat!='ivory':
                            lost['bar']+=1
        for name in ('ivory','gilt','welting'):
            if not embroidery[name]:
                lost['missing '+name]=1
        return lost


def check(path):
    suits={f'REC.Suit{i}':Chest() for i in range(1,4)}
    for group in primitives(*document(path)):
        part,_,material,_,_,_,points,_,indices,_=group
        if part in suits:
            suits[part].draw(material.removeprefix('finish.'),points,indices)
    ok=True
    for seat,(part,chest) in enumerate(suits.items(),1):
        lost=chest.inspect(seat)
        print(path.name,part,'mismatches',dict(lost))
        ok &= not lost
    return ok


if __name__=='__main__':
    root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('build/assets')
    results=[check(root/name) for name in ['recovery.glb','recovery-low.glb']]
    if not all(results):
        raise SystemExit("Suit markings missing or obscured")
