"""Sweep the exported grids against the shroud, arm, neighbours and hatch."""
from collections import defaultdict
import json
import math
from pathlib import Path
import sys
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tests'))
from profile import vertices


def bvh(triangles):
    return BVHTree.FromPolygons(triangles.reshape(-1,3).tolist(),
        np.arange(3*len(triangles)).reshape(-1,3).tolist(), all_triangles=True)


def rotated(points, pivot, rotation):
    return (points-pivot) @ rotation.T+pivot


def travel(anchors, layer, i, angle):
    def socket(key):
        return np.array(anchors[key+str(i)])
    centre = socket('hinge')
    axis = socket('axis')-centre
    up = socket('damper')
    low = socket('eye')
    rot = np.array(Matrix.Rotation(angle,3,Vector(axis)))
    joint = rotated(low,centre,rot)
    # Reconstruct the telescoping line from measured anchors alone.
    tilt = np.array(Vector(low-up).rotation_difference(Vector(joint-up)).to_matrix())
    gap = np.linalg.norm(joint-up)
    assert 1.039 < gap < 1.422
    assert abs(axis.dot(up-centre))<1.e-6
    assert np.allclose(tilt@(low-up)/1.04,(joint-up)/gap,atol=1.e-6)
    return (rotated(layer[0],centre,rot),rotated(layer[1],up,tilt),
            (layer[2]-low)@tilt.T+joint)


def depart(craft,pad,sets,anchors):
    # A second, live sweep compares the measured hardware with the poses
    # actually sent to both renderers. Rotate the retracted arms as in the
    # service check, then follow the tower past every upper pad structure.
    from portable import run
    from abort import HOLD,FIRE
    commands = HOLD+[FIRE]
    targets = list(range(1060,1106))
    samples = run(pilot,commands+[f'advance {tick} 0' for tick in targets])[len(commands):]
    assert len(samples)==len(targets)
    pivots = {p["id"]:np.array(p["pivot_enu"]) for p in table['parts']}
    structure = defaultdict(list)
    for part,_,tri in vertices(pad,True):
        if max(z for x,y,z in tri) >= 34:
            structure[part].append(tri)
    assert 'SLP' in structure and 'ARM' in structure
    for arm,sign in [('ARM',1),('UMB',-1)]:
        if arm in structure:
            structure[arm]=rotated(np.array(structure[arm]),pivots[arm],
                                   np.array(Matrix.Rotation(sign*math.pi/2,3,'Z')))
    stand=np.concatenate(list(structure.values()))
    top=stand[:,:,2].max()
    fixture=bvh(stand)
    pivot=pivots['ES']
    bottom=0.
    worst=0.
    for tick,row in zip(targets,samples):
        s=row['state']
        assert s['arm']==s['umbilical']==1 and s['phase']=='escape' and int(s['tick'])==tick
        es=s['escape']
        assert len(es['panels'])==(0 if tick==1060 else 12)
        site=Quaternion(s['site']).inverted()
        frame=np.asarray((site@Quaternion(s['q'])).to_matrix())
        centre=np.asarray(site.to_matrix())@(np.array(s['r'])-s['origin'])
        all_parts=[]
        for i,meshes in enumerate(sets):
            expected=travel(anchors,meshes,i,math.pi*es['grids']/2)
            for j,mesh in enumerate(meshes):
                layer=mesh
                if es['panels']:
                    pose=es['panels'][3*i+j]
                    rotate=np.asarray(Quaternion(pose['rotation']).to_matrix())
                    layer=(mesh-pivot)@rotate.T+pose['offset']+pivot
                worst=max(worst,np.max(np.abs(expected[j]-layer)))
                all_parts.append(layer)
        points=(np.concatenate(all_parts)-s['com'])@frame.T+centre
        assert not bvh(points).overlap(fixture), ('Structure crossing',tick)
        bottom=points[:,:,2].min()
    assert worst<.00002 and bottom>top,(worst,bottom,top)
    print(craft.name,len(samples),'live poses, worst anchor error',round(worst*1000,6),
          'mm, lowest grid / highest pad',round(bottom,2),round(top,2))


def check(folder, suffix, anchors):
    groups = defaultdict(list)
    pad = folder/f'pad{suffix}.glb'
    craft = folder/f'vehicle{suffix}.glb'
    for part,layer,tri in vertices(craft,True):
        if part in ('ES','CM') and max(v[2] for v in tri)>37.25 and min(v[2] for v in tri)<40.5:
            groups[layer if part=='ES' else part].append(tri)
    for part,_,tri in vertices(pad,True):
        if part in ('ARM','SLP') and max(v[2] for v in tri)>37.25 and min(v[2] for v in tri)<40.5:
            groups[part].append(tri)
    assert all(groups[k] for k in ('hinges','hatch','CM','shroud_bells','ARM','SLP'))
    sets = [[np.array(groups.pop(f'grid{i}{p}')) for p in 'abc'] for i in range(4)]
    # Separate static angular sweep at pad height after the arm clears.
    centre = next(p["pivot_enu"] for p in table["parts"] if p["id"]=="ARM")
    groups['ARM'] = rotated(np.array(groups['ARM']),np.array(centre),
                            np.array(Matrix.Rotation(math.pi/2,3,'Z')))
    obstacles = {k:bvh(np.array(v)) for k,v in groups.items()}
    collisions = defaultdict(list)
    for step in range(91):
        angle = math.radians(step)
        others = []
        for i,mesh in enumerate(sets):
            panels,barrels,rods = travel(anchors,mesh,i,angle)
            pack = np.concatenate((panels,barrels,rods))
            tree = bvh(pack)
            for k,obstacle in obstacles.items():
                if hits:=tree.overlap(obstacle):
                    where = pack[hits[0][0]].mean(axis=0)
                    collisions[k].append((step,i,where.round(3).tolist()))
            for other in others:
                assert not other.overlap(tree), ('Adjacent fins',i,step)
            others.append(tree)
            # A piston slides into its barrel. Its free eye rotates in
            # the lower pin. The outer casing must clear the panel.
            if hits:=bvh(panels).overlap(bvh(barrels)):
                collisions['cylinder against lattice'].append((step,i,panels[hits[0][0]].mean(axis=0).round(4).tolist()))
            if step==90:
                assert 4.36 < np.linalg.norm(panels[:,:,:2],axis=2).max() < 4.48
                assert np.max(np.abs(panels[:,:,2]-37.72))<.091
            if step==0:
                assert 39.76 < panels[:,:,2].max() < 39.80
    print(craft.name,'91 poses of four panels plus eight paired damper parts',
          {k:(len(v),v[:1],v[-1:]) for k,v in collisions.items()})
    assert not collisions, "Grid motion struck fixed geometry"
    if pilot:
        depart(craft,pad,sets,anchors)


args=sys.argv[sys.argv.index('--')+1:]
folder=Path(args[0])
pilot=Path(args[1]) if len(args)>1 else None
table = json.loads((folder/'assembly.json').read_text())
anchors = next(p['sockets'] for p in table['parts'] if p['id']=='ES')
for suffix in ('','-low'):
    check(folder,suffix,anchors)
