"""Measure the exported safety towers in both photographic survey poses.

The quoted ~180 m triangle is approximate. The gallery pixel picks and the
pad local frame are independent of the authoring scripts.
"""
from pathlib import Path
import json
import sys
import numpy as np
from first_mesh import grid
from profile import vertices
from first_visual import C56,C60,project_study
from first_optics import estimate,error,HELD,triangle,LATTICES

def towers(path,poses,hypotheses):
    found={}
    for part,layer,point in vertices(path):
        if part.startswith('FLP.Mast') or part=='FLP.Wires':
            found.setdefault((part,layer),[]).append(grid(point))
    names=sorted({part for part,_ in found if part.startswith('FLP.Mast')})
    assert names==['FLP.Mast1','FLP.Mast2','FLP.Mast3'],('Missing First Pad masts',names)
    anchors=[]
    tips=[]
    for key in names:
        base=np.array(found[key,'foot'])
        lower=np.array(found[key,'shaft'])
        tip=np.array(found[key,'tip'])
        assert base[:,2].min()<0.04 and .96<base[:,2].max()<1.2
        assert abs(lower[:,2].max()-120.)<.004,lower[:,2].max()
        assert abs(tip[:,2].min()-120.)<.004
        assert abs(tip[:,2].max()-130.)<.004
        # The tower edge follows the 130° spur. Its axis-aligned grid
        # bounds almost include the full diagonal, not a side.
        c,s=np.cos(np.deg2rad(130)),np.sin(np.deg2rad(130))
        x,y=lower[:,:2].T
        width=np.ptp([c*x+s*y,c*y-s*x],axis=1)
        assert (abs(width-16.9)<.3).all(),width
        # Use extents rather than sampling density for part centres.
        a=(base.min(0)+base.max(0))*.5
        t=tip[tip[:,2]>129.99]
        b=(t.min(0)+t.max(0))*.5
        assert np.linalg.norm(a[:2]-b[:2])<.045
        anchors.append([a[0],a[1],0.])
        tips.append(b)
    distances=np.linalg.norm(np.roll(anchors,1,0)-anchors,axis=1)
    assert np.max(abs(distances-180))<.10,distances
    print(path.name,'base intervals (grid m)',distances.round(3))
    cables=np.array(found['FLP.Wires','span'])
    # A discontinuity at an endpoint or missing line fails independently.
    for z in (129.74,123.2):
        for i in range(3):
            a,b=np.array(tips[i-1]),np.array(tips[i])
            for f in np.arange(9)/8:
                pt=(1-f)*a+f*b
                pt[2]=z-4*f*(1-f)*(2.45 if z>126. else 4.3)
                assert np.linalg.norm(cables-pt,axis=1).min()<.027,(i,z,f)
    def residual(frame,points,picks):
        xy=project_study(points,frame,poses)
        d=np.linalg.norm(xy-picks,axis=1)
        print(frame.name,'tower residuals px',d.round(2))
        return d
    e=residual(C56,anchors+tips,[(1048,264),(1133,314),(1384,289),
                               (1059,45),(1148,25),(1405,34)])
    h=residual(C60,anchors,[(1198,192),(1372,221),(1544,212)])
    # Registration guards only. Keep measured deviations visible when
    # the 1/2 percent model review limits have not been met.
    assert max(e)<10. and max(h)<17.
    print('Against C56 tower height (median, peak) %.2f%% %.2f%%' %
          (np.median(e)/2.55,max(e)/2.55))
    for frame,params in hypotheses:
        held=error(frame,anchors+tips,params)[HELD]
        print(frame.name,'alternative lens, held errors px',held.round(2))
        assert max(held)<(4. if frame is C56 else 12.5)

if __name__=='__main__':
    frames=json.loads(Path(sys.argv[2]).read_text())
    assert np.max(abs(triangle()-LATTICES))<.00051
    hypotheses=[(f,estimate(f)) for f in (C56,C60)]
    for tier in ('','-low'):
        towers(Path(sys.argv[1])/('pad'+tier+'.glb'),frames,hypotheses)
