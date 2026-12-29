"""Verify the stationary body-frame rig against live handover and both suit LODs."""
from pathlib import Path
import sys
import numpy as np
from crew_fit import assets, parts, rig, rotate, run
from mission import connection


def read_rig(pilot):
    with connection(pilot) as send:
        initial = send("read")
        assert 'couches' in initial, 'Missing body-frame seat rig'
        actors = initial['couches']
        assert len(actors) == len(parts) == 36
        by_id = {p["id"]: p for p in actors}
        assert by_id.keys() == parts
        assert not initial["state"]["boarded"]
        saved = send("save")
        assert "couches" not in saved and "couches" not in saved["state"]
        assert initial["state"] == saved["state"]
        assert send("read")["couches"] == actors
        assert send("save")["save"] == saved["save"]
        return by_id


def check():
    local = read_rig(Path(sys.argv[1]))
    for i in range(3):
        torso = local[rig[i+1][0]]
        np.testing.assert_allclose(torso['r'], [(i-1)*.68, .007, 37.678], atol=1e-9, rtol=0)
        for key in rig[i+1]:
            assert abs(np.linalg.norm(local[key]['q'])-1)<1e-9
    run.TICKS = [run.OPEN, run.FIRST_EXIT-1]
    for state in run.daytime(Path(sys.argv[1])):
        transfer = {p['id']:p for p in state['recovery']['view']['poses']}
        back = rotate(state['q']).inv()
        for name, pose in local.items():
            p = transfer[name]
            offset = back.apply(np.array(p['r'])-state['r'])+state['com']
            rot = back*rotate(p['q'])
            assert np.linalg.norm(offset-pose['r'])<1e-6
            assert (rot.inv()*rotate(pose['q'])).magnitude()<1e-8
            for lod in assets:
                vertices = lod[name]
                d = rot.apply(vertices)+offset - (rotate(pose['q']).apply(vertices)+pose['r'])
                assert np.linalg.norm(d,axis=1).max()<1e-6
    print('36 joints and both detail levels meet the installed handover rig within one micrometre.')


if __name__ == '__main__':
    check()
