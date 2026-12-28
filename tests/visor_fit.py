"""Test the actual exported optical triangles against each moving head and headset."""
from pathlib import Path
import sys
import numpy as np
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from profile import vertices
from suit_motion import local
import recovery_scene as run


def geometry(path,seat):
    shell,head=[],[]
    for part,layer,triangle in vertices(path,triangles=True):
        if part=='REC.Suit'+seat and layer=='optics':
            shell.append(triangle)
        elif part=='REC.Head'+seat:
            head.extend(triangle)
    assert shell and head,(path,seat)
    points=np.unique(head,axis=0)
    # All vertices of the visor must be welded into one continuous disk.
    lens,index=np.unique(np.reshape(shell,(-1,3)),axis=0,return_inverse=True)
    faces=index.reshape((-1,3))
    edges=np.sort(np.concatenate([faces[:,[i,(i+1)%3]] for i in range(3)]),axis=1)
    unique,counts=np.unique(edges,axis=0,return_counts=True)
    assert counts.max()==2 and len(lens)-len(unique)+len(shell)==1
    assert np.all(np.unique(unique[counts==1],return_counts=True)[1]==2)
    assert np.ptp(lens,axis=0).min()>.16 and lens[:,2].max()>.19
    a,b,c=np.asarray(shell).transpose(1,0,2)
    normal=np.cross(b-a,c-a)
    normal/=np.linalg.norm(normal,axis=1)[:,None]
    # A plane contains the whole lens triangle. Keep every head vertex
    # behind every outward plane, which also bounds the edges between them.
    pivot=np.array([0.,.659,.029])
    offset=np.sum(normal*(a-pivot),axis=1)
    assert offset.min()>.10,offset.min()
    return points[ConvexHull(points).vertices]-pivot,normal,offset


def check(pilot,folder):
    poses={s:set() for s in '123'}
    run.TICKS=range(run.FIRST_EXIT,run.FIRST_EXIT+3*run.STEP+1)
    for state in run.daytime(pilot):
        parts={p['id']:p for p in state['recovery']['view']['poses']}
        for seat,angles in poses.items():
            angles.add(tuple(round(x,9) for x in local(parts['REC.Head'+seat],parts['REC.Suit'+seat])))
    assert state['phase']=='recovered'
    for file in ['recovery.glb','recovery-low.glb']:
        for seat,angles in poses.items():
            assert len(angles)>20
            head,normals,offset=geometry(folder/file,seat)
            gap=np.inf
            for w,x,y,z in angles:
                moved=Rotation.from_quat([x,y,z,w]).apply(head)
                furthest=np.einsum('ij,kj->ik',normals,moved).max(axis=1)
                gap=min(gap,(offset-furthest).min())
            print(file,seat,len(angles),'head rotations, minimum plane margin in mm',round(gap*1000,2))
            assert gap>.005,(file,seat,gap)


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
