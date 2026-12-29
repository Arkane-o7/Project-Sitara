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
# The rehearsal floodlight uses the G154 bracket envelope. Check both
# exported meshes, including the clearance at maximum downward tilt.
def floodlight(data):
    sockets=parts["REC.Boat"]["sockets"]
    assert "lampPivot" in sockets and "beamOrigin" in sockets
    pivot=sockets["lampPivot"]
    assert pivot==[.32,-2.13,1.885]
    def lamp(layer):
        return [tuple(round(v-q,6) for v,q in zip(point,pivot))
                for point in data["REC.Boat",layer]]
    head=lamp("floodHead")
    emit=lamp("floodOptics")
    frame=lamp("floodBracket")
    def check(size,expected):
        assert all(abs(a-b)<.00005 for a,b in zip(size,expected)),(size,expected)
    def extent(points):
        return [b-a for a,b in bounds(points)]
    check(extent(head+emit),[.17,.058,.055])
    check(extent([v for v in frame if v[2]<-.0374])[:2],[.154,.030])
    check(extent(frame+head)[2:],[.068])
    check([p-q for p,q in zip(sockets["beamOrigin"],pivot)],[0,.033,0])
    assert max(x[1] for x in emit)==.033
    # In the held-out three-quarter view G159 the illuminated diffuser
    # occupies nearly the full face. Count and internal pitch are estimated.
    ex,_,ez=extent(emit)
    assert .151<ex<.165 and .040<ez<.051,(ex,ez)
    assert max(x for x,y,z in emit)>.075 and min(x for x,y,z in emit)<-.075
    assert len({(round(x/.019+3.5),int(z>0)) for x,y,z in emit if abs(z)>.006})>=16
    for angle in range(-28,9):
        co,si=math.cos(math.radians(angle)),math.sin(math.radians(angle))
        for x,y,z in head+emit:
            f,h=co*y-si*z,si*y+co*z
            # Even when rolling across the front of the base, leave
            # clearance for its centre and for the two upturned tabs.
            if -.027<=f<=.003:
                assert h>-.0376,(angle,x,f,h)
            if abs(x)>.074 and -.023<=f<=.002 and h<-.007:
                assert abs(x)<.075,(angle,x,f,h)
            # The light clears both end markers and the aerial at every yaw.
            assert math.hypot(x,f)<.096 and pivot[2]+h>1.76
    print("Floodlight housing, aperture, bracket and 37 trim samples passed")

def diver_kit(data):
    # G160/161 mask envelope and rake. G162 is a diameter reference alone.
    def mesh(layer):
        key=("REC.Swimmer",layer)
        assert key in data,layer
        return data[key]
    def size(layer):
        return [b-a for a,b in bounds(mesh(layer))]
    for dim,want in [(size("diveFrame")[0],.170),(size("diveFrame")[2],.084),
                     (size("diveSeal")[0],.132),(size("diveSeal")[2],.117),
                     (size("bottle")[0],.171),(size("bottle")[1],.171)]:
        assert abs(dim-want)<.005*want,(dim,want)
    glass=mesh("diveGlass")
    assert not any(abs(x)<.006 for x,_,_ in glass)
    for side in (-1,1):
        pane=[v for v in glass if v[0]*side>0]
        assert len(pane)>=24
        # Web and Unreal map a common ENU mesh. Infer tilt from exported
        # front/back rings independently of the Blender object transforms.
        heights=[z for _,_,z in pane]
        low,high=min(heights),max(heights)
        front=lambda h:max(y for _,y,z in pane if abs(z-h)<1e-6)
        rake=math.degrees(math.atan2(front(high)-front(low),high-low))
        assert abs(rake-10)<.05,rake
    for land in ("valve","secondStage"):
        nearest=min(math.dist(v,w) for v in mesh("lowPressure") for w in mesh(land))
        assert nearest<.009,(land,nearest)
    for key in ("REC.Swimmer","REC.Diver"):
        assert all((key,surface) in data for surface in
                   ("diveGlass","diveSeal","diveFrame","valve","secondStage","bottle","lowPressure"))
    print("Twin lenses, mask rake, hood seal, 171 mm bottle and regulator hose checked")


counts=[]
for tier in ("","-low"):
    name="recovery"+tier+".glb"
    path=out/name
    assert hashlib.sha256(path.read_bytes()).hexdigest()==manifest["files"][name]
    data=read(path)
    floodlight(data)
    diver_kit(data)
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
