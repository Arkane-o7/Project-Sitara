"""Find detached engine solids and check the open passage on each GLB."""
from collections import Counter,defaultdict
from pathlib import Path
import sys
from math import cos, sin, tau
import numpy as np
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from profile import vertices


def islands(faces):
    # Rejoin vertex positions split by glTF normals. Each closed solid
    # initially has a disjoint set of faces. Ensure edges in each loop
    # have exactly one oppositely directed partner.
    parent={}
    def root(v):
        while v!=parent.setdefault(v,v):
            parent[v]=parent[parent[v]]
            v=parent[v]
        return v
    edges=Counter()
    for a,b,c in faces:
        for u,v in ((a,b),(b,c),(c,a)):
            parent[root(u)]=root(v)
            edges[u,v]+=1
    for (u,v),n in edges.items():
        assert u!=v and n==1 and edges[v,u]==1,('open or repeated edge',u,v)
    components=defaultdict(list)
    for f in faces:
        components[root(f[0])].append(f)
    yield from components.values()


def bvh(faces):
    return BVHTree.FromPolygons([v for tri in faces for v in tri],
        [(i,i+1,i+2) for i in range(0,len(faces)*3,3)],all_triangles=True)


def audit(path):
    groups=defaultdict(list)
    for part,layer,triangle in vertices(path,True):
        if part=='CY' and layer in ('bell','engine','manifold','turbine','feed','mount','shell','tank'):
            groups[layer].append(triangle)
    links=defaultdict(set)
    solids=[]
    for layer,faces in groups.items():
        if layer=='tank':
            continue
        for cluster in islands(faces):
            f=np.array(cluster)
            volume=(np.cross(f[:,0],f[:,1])*f[:,2]).sum()/6.
            assert volume>1e-10,(layer,volume)
            points=f.reshape(-1,3)
            solids.append((layer,points.min(axis=0),points.max(axis=0),bvh(cluster)))
    skin=next(i for i,s in enumerate(solids) if s[0]=='shell')
    for j,(_,lo,hi,tree) in enumerate(solids):
        for i,(_,a,b,other) in enumerate(solids[:j]):
            if np.any(lo>b) or np.any(a>hi):
                continue
            if tree.overlap(other):
                links[i].add(j)
                links[j].add(i)
    seen=set()
    stack=[skin]
    while stack:
        i=stack.pop()
        if i not in seen:
            seen.add(i)
            stack.extend(links[i]-seen)
    for i,(layer,lo,hi,_) in enumerate(solids):
        if i not in seen:
            print('Disconnected',i,layer,lo.round(4),hi.round(4))
    assert len(seen)==len(solids),(path,len(seen),len(solids))
    # Only the thrust boss and interface may meet the tank. The cone
    # and case have deliberate contacts. An empty flow path is required
    # through the throat to the injector, including on the faceted LOD.
    tank=bvh(groups['tank'])
    for layer,lo,hi,tree in solids:
        if layer not in ('mount','shell'):
            assert not tree.overlap(tank),(layer,'touches tank')
    craft=bvh([tri for faces in groups.values() for tri in faces])
    for k in range(24):
        a=k*tau/24
        origin=(.066*cos(a),.066*sin(a),21.46)
        v,_,_,_=craft.ray_cast(origin,(0,0,1))
        assert v and 23.70<v[2]<23.74,(path,k,v)
    print(path.name,len(seen),'connected closed solids, clear throat and tank clearance')


folder=Path(sys.argv[-1])
for file in ('vehicle.glb','vehicle-low.glb'):
    audit(folder/file)
