"""Separate camera, spacing and chord effects in the three G103 measurements.

Fits are diagnostics, never flight inputs. The upper and left silhouettes are
held out at every tested lens. No photo, movie, or renderer is needed.
"""
from pathlib import Path
import argparse
import json

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

import compare_canopy as survey

CENTER = np.array([424.,239.])


def unit(v):
    return v/np.linalg.norm(v,axis=-1,keepdims=True)


class Sample:
    def __init__(self,tag):
        self.mesh,self.up = survey.load(tag)
        snapshot = json.loads((survey.ROOT/'web'/f'{tag}.json').read_text())
        s = next(x['state'] for x in snapshot if x['target']==242000)
        w,x,y,z = s['site']
        local = Rotation.from_quat([x,y,z,w]).inv().apply
        self.vents = np.array([v[2] for v in self.mesh])
        self.reals = np.stack([v[0][:,:3] for v in self.mesh])
        def xyz(field):
            return local(np.array([n[field] for n in s['rig']['canopies'][7:]])-s['r'])
        self.hooks = xyz('anchor')
        self.centres = xyz('r')
        axis = unit(self.centres-self.hooks)
        mean = unit(axis.sum(axis=0))
        self.hinges = unit(np.cross(mean,axis))
        self.angles = np.rad2deg(np.arccos(np.clip(axis@mean,-1.,1.)))

    def pose(self,mode,value):
        if mode=='angle':
            # Rotate each intact dome and its suspension about its actual bridle.
            rot = Rotation.from_rotvec(self.hinges*np.deg2rad(value))
            return rot.as_matrix(), self.hooks
        if mode=='chord':
            # One *common* chord multiplier. Keep the three pressure points fixed.
            return np.repeat([np.eye(3)*value],3,axis=0), self.centres
        return np.repeat([np.eye(3)],3,axis=0), self.hooks

    def points(self,mode,value,order,sample=False):
        r,p = self.pose(mode,value)
        vents = np.einsum('ijk,ik->ij',r,self.vents-p)+p
        trial = order[2]
        if sample:
            shape = self.reals[trial]
            outline = np.einsum('ij,kj->ki',r[trial],shape-p[trial])+p[trial]
        else:
            outline = np.einsum('ijk,ilk->ilj',r,self.reals-p[:,None,:])+p[:,None,:]
        return np.vstack([vents[list(order)],np.zeros(3)]), outline


def project(cam,hfov,markers,shape):
    # Pixel scale is defined at the depth of the three vent centres. Model
    # the pinhole in pixel units, including the depth of the lower capsule.
    lens = np.tan(.5*np.deg2rad(hfov))/CENTER[0]
    axes = Rotation.from_rotvec(cam[:3]).as_matrix().T
    sites = markers@axes
    shift = 1./cam[3]-np.mean(sites[:3,2])*lens
    offset = (cam[4:6]-CENTER)*shift
    def apply(a):
        depth = shift+a[...,2:]*lens
        return CENTER+(a[...,:2]+offset)/np.maximum(depth,.005)
    return apply(sites),apply(np.einsum('...i,ij->...j',shape,axes))


def score(sample,mode,cam,order,hfov,marks,extrema):
    pts,cloud=sample.points(mode,cam[-1],order)
    # Check that a converged lens never clips through a point on the shell.
    lens = np.tan(.5*np.deg2rad(hfov))/CENTER[0]
    front = Rotation.from_rotvec(cam[:3]).as_matrix()[2]
    offset = 1./cam[3] - (pts[:3]@front).mean()*lens
    assert offset>0 and np.min(np.einsum('...i,i->...',cloud,front))*lens+offset>.005
    if mode=='angle':
        before=np.linalg.norm(sample.reals-sample.hooks[:,None,:],axis=2)
        after=np.linalg.norm(cloud-sample.hooks[:,None,:],axis=2)
        assert np.max(abs(before-after))<2e-12
    anchors,meshes=project(cam,hfov,pts,cloud)
    if not np.isfinite(anchors).all() or not np.isfinite(meshes).all():
        raise ValueError('non-finite camera projection')
    errors=np.linalg.norm(anchors-marks,axis=1)
    residual,spans=[],[]
    for i,box in zip(order[:2],extrema[:2]):
        xy=meshes[i]
        bounds=np.r_[xy.min(axis=0),xy.max(axis=0)]
        span=max(b-a for a,b in zip(box[:2],box[2:]) if a is not None and b is not None)
        for pos,reference in zip(bounds,box):
            if reference is None:continue
            residual.append(pos-reference)
            spans.append(span)
    width=np.ptp(meshes[order[2],:,0])
    diff=np.abs(residual)
    return dict(markerRMS=float(np.sqrt(np.mean(errors**2))),
                held=len(residual),signed=residual,median=float(np.median(diff)),maximum=float(diff.max()),
                medianPercent=float(np.median(100*diff/spans)),maxPercent=float(np.max(100*diff/spans)),
                checkWidth=float(width-(extrema[2][2]-extrema[2][0])))


def solve(sample,mode,initial,order,hfov,marks,extrema):
    width=extrema[2][2]-extrema[2][0]
    def residual(cam):
        pts,shell=sample.points(mode,cam[-1],order,sample=True)
        fitted,projected=project(cam,hfov,pts,shell)
        delta=(fitted-marks).ravel()
        if mode=='fixed':return delta
        return np.r_[delta,np.ptp(projected[:,0])-width]
    # The original vent and capsule fit determines the permutation once.
    # All variants retain that matching. No fitting to either held-out outline.
    lo,hi=[-np.inf]*6,[np.inf]*6
    lo[3],hi[3]=1.,20.
    if mode=='angle':
        initial=np.r_[initial,0.]
        lo.append(-8.)
        hi.append(27.)
    elif mode=='chord':
        initial=np.r_[initial,1.]
        lo.append(.4)
        hi.append(1.5)
    result=least_squares(residual,initial,bounds=(lo,hi),max_nfev=64)
    if not result.success:raise ValueError(result.message)
    if Rotation.from_rotvec(result.x[:3]).apply(sample.up)[2]>=0:raise ValueError('view from below')
    return result.x


def measure(lenses):
    high,low=Sample('gpu'),Sample('gl')
    print('Symmetric model, baseline half angle',np.round(high.angles,4))
    rows=[]
    for stamp,(observed,box) in survey.SIGHTS.items():
        marks=np.array(observed,dtype=float)
        initial,order,_=survey.fit(high.vents,high.up,observed)
        for lens in lenses:
            for mode in ('fixed','angle','chord'):
                params=solve(high,mode,initial,order,lens,marks,box)
                angle=float(high.angles.mean()+(params[-1] if mode=='angle' else 0.))
                chord=float(17.25*(params[-1] if mode=='chord' else 1.))
                a,b=[score(s,mode,params,order,lens,marks,box) for s in (high,low)]
                rows.append(dict(stamp=stamp,lens=lens,mode=mode,angle=angle,chord=chord,
                                 params=params.tolist(),order=order,high=a,low=b))
                print(f'{stamp:>3} {lens:2} {mode:<5} {angle:5.2f}° {chord:5.2f} m  '
                      f'vents+CM {a["markerRMS"]:4.1f}   width Δ {a["checkWidth"]:5.1f}   '
                      f'{a["held"]} held px {a["median"]:4.1f}/{a["maximum"]:4.1f}   '
                      f'Low {b["median"]:4.1f}/{b["maximum"]:4.1f}')
    return rows


def check_registration(rows):
    """Guard the REC.rig 1 comparison, independently of any accuracy gate."""
    for stamp,held in [('57',6),('61',8),('634',8)]:
        frame=[x for x in rows if x['stamp']==stamp]
        assert len(frame)==12 and len(set(tuple(x['order']) for x in frame))==1
        for lens in (0,20,40,70):
            models={x['mode']:x for x in frame if x['lens']==lens}
            fixed,tilt,resize=(models[k] for k in ('fixed','angle','chord'))
            assert abs(fixed['angle']-17.96)<.05 and tilt['chord']==fixed['chord']
            assert resize['angle']==fixed['angle']
            for x in models.values():
                assert x['high']['held']==x['low']['held']==held
                for k in ('median','maximum'):
                    assert abs(x['high'][k]-x['low'][k])<.25
            if stamp=='57':
                assert abs(tilt['angle']-fixed['angle'])<1. and resize['chord']>15.
            else:
                assert tilt['angle']>28. and resize['chord']<11.
                for tier in ('high','low'):
                    assert tilt[tier]['median']<.5*fixed[tier]['median']
    print('REC.rig 1 sensitivity reproduced. G103 accuracy remains open.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--check',action='store_true',help='check the REC.rig 1 baseline only')
    args=parser.parse_args()
    rows=measure((0,20,40,70))
    if args.check:
        check_registration(rows)
    args.output.write_text(json.dumps(rows,indent=2,allow_nan=False)+'\n')
