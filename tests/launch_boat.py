"""Survey actual mesh vertices and sockets in both RHB exports."""
from pathlib import Path
import hashlib
import json
import math
import sys
from profile import read, bounds, vertices

root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/"build/assets"
manifest=json.loads((out/"recovery.json").read_text())
parts={p["id"]:p for p in manifest["parts"]}
fields=json.loads((root/"missions/gaganyaan/recovery.json").read_text())["fields"]
length,beam,lookout=fields["boat_scale"]["value"]
assert parts["REC.Boat"]["sockets"]["eye"]==[0,0,.48]
assert set(parts)>={"REC.Boat","REC.Swimmer","REC.Diver"}
assert all(p["provenance"] for p in parts.values())
counts=[]
for tier in ("","-low"):
    name="recovery"+tier+".glb"
    path=out/name
    assert hashlib.sha256(path.read_bytes()).hexdigest()==manifest["files"][name]
    data=read(path)
    tube=data["REC.Boat","sponson"]
    complete=[v for (key,_),vs in data.items() if key in ("REC.Boat","REC.Diver") for v in vs]
    x,y,_=bounds(complete)
    z=bounds(tube)[2]
    assert abs(x[1]-x[0]-beam)<.012 and abs(y[1]-y[0]-length)<.012,(x,y,z)
    assert z[0]<.075 and z[1]>.73
    deep=bounds(data["REC.Boat","bottom"])
    assert -.60<=deep[2][0]<-.30
    eye=bounds(data["REC.Boat","tow"])
    assert all(a<=v<=b for (a,b),v in zip(eye,(0.,0.,.48))),eye
    eyes=bounds([v for v in data["REC.Boat","visor"] if v[0]>0])
    assert abs(lookout-sum(eyes[2])*.5)<.01,eyes
    crew=[v for (k,layer),vs in data.items() if k=="REC.Swimmer" for v in vs]
    assert crew and -2.<bounds(crew)[2][0]<-.65
    assert .20<bounds(crew)[2][1]<.61
    assert all(math.isfinite(x) for points in data.values() for v in points for x in v)
    count=sum(1 for _ in vertices(path,triangles=True))
    counts.append(count)
    print(name,count,"triangles",round(y[1]-y[0],4),"m ×",round(x[1]-x[0],4),
          "m, draft",round(-deep[2][0],4),"m, lookout",round(sum(eyes[2])*.5,4),"m")
assert counts[1]*1.5<counts[0],counts
