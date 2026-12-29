"""Register clean recovery stills. Run with reference and revised film-sea folders."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image


def load(folder,tier,name):
    path=folder/(tier+'-'+name)
    return (np.asarray(Image.open(path.with_suffix('.png')).convert('RGB'),dtype=np.float32),
            json.loads(path.with_suffix('.json').read_text()))


def screen(shot,p,shape):
    # Independent pinhole projection from recorded view axes, not object IDs.
    h,w=shape[:2]
    x=shot['optics']
    up,forward=np.array(x['upward']),np.array(x['forward'])
    right=np.cross(forward,up)
    ray=np.array(p)-shot['eye']
    depth=np.dot(ray,forward)
    assert depth>0
    scale=h*.5/np.tan(np.radians(x['vertical'])*.5)/depth
    return w*.5+scale*(np.dot(ray,right)),h*.5-scale*(np.dot(ray,up)),scale


def moved(xyz,actor):
    # Quaternions exported by the Three probe are in XYZW order.
    q=actor['rotation']
    moment=np.cross(q[:3],xyz)*2
    return actor['position']+xyz+q[3]*moment+np.cross(q[:3],moment)


def mask(shot,shape,id,xyz,r):
    actor=next(a for a in shot['actors'] if a['id']==id)
    x,y,s=screen(shot,moved(np.array(xyz),actor),shape)
    yy,xx=np.ogrid[:shape[0],:shape[1]]
    return (xx+.5-x)**2+(yy+.5-y)**2 < (s*r)**2


def main(before,after,dry=None):
    for tier in ['gl','gpu']:
        readings=[]
        for name in ['dark','sight','turn','along','reach','stroke','ring','secure','board','tow','stern']:
            a,old=load(before,tier,name)
            b,new=load(after,tier,name)
            for key in ('tick','hash','source','eye','optics','actors','view','focal','exposure'):
                assert old[key]==new[key],(tier,name,key)
            assert a.shape==b.shape
            light=new['lightAtSea']
            delta=np.einsum('ijk,k->ij',b-a,[.2126,.7152,.0722])
            assert np.isfinite(delta).all()
            if name in ('dark','sight'):
                # The new non-emissive hardware is visible on its own.
                # Outside the post and bracket no brightened pixel is allowed.
                post=mask(new,b.shape,'REC.Boat',[.32,1.735,2.13],.245)
                assert light['power']==0 and not (delta[~post]>6).any(),(tier,name)
                continue
            assert light['power']>0 and light['shadows']==(tier=='gpu')
            boat=next(v for v in new['actors'] if v['id']=='REC.Boat')
            pivot=moved(np.array([.32,1.885,2.13]),boat)
            assert np.linalg.norm(light['position']-pivot-.033*np.array(light['direction']))<1e-6
            assert abs(np.dot(light['direction'],light['up']))<1e-7
            assert -28.0001<=np.degrees(light['pitch'])<=8.0001
            if name in ('reach','stroke','ring','secure'):
                hood=mask(new,b.shape,'REC.Swimmer',[0,.202,-.14],.26)
                assert hood.sum()>40
                head=round(float(np.percentile(delta[hood],90)),2)
                # A patch of sea, clear of the swimmer, between the
                # capsule and the stern. Verify reflected/scattered light.
                water=mask(new,b.shape,'REC.Swimmer',[.7,-.1,0],.25)
                direct=load(dry,tier,name)[0] if dry else a
                scatter=np.einsum('ij,j->i',(b-direct)[water],[.2126,.7152,.0722])
                sea=round(float(np.percentile(scatter,75)),2)
                clipped=np.sum(b[hood].min(axis=1)>250)/hood.sum()
                print(tier,name,'head',head,'adjacent water',sea,'white fraction',round(float(clipped),3))
                readings.append((head,sea))
                assert clipped<.03
        assert min(v[0] for v in readings)>4,readings
        assert np.median([v[1] for v in readings])>1,readings
        along,_=load(after,tier,'along')
        repeat=np.asarray(Image.open(after/(tier+'-repeat.png')).convert('RGB'))
        error=np.abs(along-repeat).max(axis=2)
        print(tier,'repeat',int((error>0).sum()),'changed pixels, max',error.max())
        assert error.max()<=1 and (error>0).sum()<=32


if __name__=='__main__':
    main(*map(Path,sys.argv[1:]))
