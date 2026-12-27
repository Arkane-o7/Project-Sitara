"""Raw exported vertex audit. No bounding-box metadata or Blender dependency."""
import json
import math
from pathlib import Path
import struct
import sys

def vertices(path, triangles=False):
    raw = path.read_bytes()
    length = struct.unpack_from("<I",raw,12)[0]
    gltf = json.loads(raw[20:20+length])
    def walk(index,origin):
        node = gltf["nodes"][index]
        if any(k in node for k in ["matrix","scale","rotation"]):
            raise ValueError(f"unhandled transform in {node['name']}")
        ox,oy,oz = offset = tuple(a+b for a,b in zip(origin,node.get("translation",[0,0,0])))
        for child in node.get("children",[]):
            yield from walk(child,offset)
        if "mesh" not in node:
            return
        part,layer = (node["extras"][key] for key in ("part","surface"))
        for primitive in gltf["meshes"][node["mesh"]]["primitives"]:
            a = gltf["accessors"][primitive["attributes"]["POSITION"]]
            v = gltf["bufferViews"][a["bufferView"]]
            if a["componentType"] != 5126 or a["type"] != "VEC3":
                raise ValueError("need floating point vertex data")
            first=28+length+a.get("byteOffset",0)+v.get("byteOffset",0)
            points=[]
            for i in range(a["count"]):
                x,y,z=struct.unpack_from("<3f",raw,first+v.get("byteStride",12)*i)
                points.append((x+ox,-z-oz,y+oy))
            if not triangles:
                for point in points:
                    yield part,layer,point
            else:
                idx=gltf["accessors"][primitive["indices"]]
                view=gltf["bufferViews"][idx["bufferView"]]
                start=28+length+view.get("byteOffset",0)+idx.get("byteOffset",0)
                fmt={5121:"B",5123:"H",5125:"I"}[idx["componentType"]]
                if idx["count"]%3:
                    raise ValueError("need triangles")
                for i in range(0,idx["count"],3):
                    indices=struct.unpack_from("<3"+fmt,raw,start+i*struct.calcsize(fmt))
                    yield part,layer,tuple(points[k] for k in indices)
    for root in gltf["scenes"][gltf["scene"]]["nodes"]:
        yield from walk(root,(0,0,0))

def bounds(points):
    return [(min(axis),max(axis)) for axis in zip(*points)]

def read(path):
    groups={}
    for part,layer,v in vertices(path):
        groups.setdefault((part,layer), []).append(v)
    return groups

def check(groups):
    total=bounds(v for points in groups.values() for v in points)
    print("Overall", total)
    def near(label,value,expected,tolerance=.0001):
        if abs(value-expected)>tolerance:
            raise ValueError(f"{label} = {value:.4f}, expected {expected} ± {tolerance}")
    near("height",total[2][1]-total[2][0],53)
    # Axes come from the fitted lip planes, independent of the stream locators.
    # H03/H07: both major sets aim 31 degrees off the aft axis.
    def lip_angle(layer,centre,radius,target):
        ring = {v for v in groups["ES",layer] if abs(math.dist(v,centre)-radius)<1e-5}
        if len(ring)<16:
            raise ValueError(f"Missing {layer} lip at {centre}")
        a,b = sorted(ring)[:2]
        x,y,z = (a[i]-centre[i] for i in range(3))
        u,v,w = (b[i]-centre[i] for i in range(3))
        normal = (y*w-z*v,z*u-x*w,x*v-y*u)
        length = math.hypot(*normal)
        angle = math.degrees(math.acos(min(1,abs(normal[2])/length)))
        near(layer+" cant (degrees)",angle,target,.015)
    # Audit the export itself. A capped cylinder has no inner lip and must fail.
    for layer,r,z,lip,cant in (("tower_bells",1.044,46.35,.242,31),
                               ("shroud_bells",2.625,39.59,.306,31),
                               ("upper_ports",.665,48.46,.144,45)):
        for dx,dy in ((0,-1),(1,0),(0,1),(-1,0)):
            centre = (dx*r,dy*r,z)
            for radius in (lip,.83*lip):
                lip_angle(layer,centre,radius,cant)
    for radius in (.082,.83*.082):
        lip_angle("pitch_bell",(-.572,0.,51.15),radius,90)
    for i,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        panel = [(x,y,z) for x,y,z in groups["ES",f"grid{i}a"] if sx*x>0 and sy*y>0]
        limits = bounds(panel)
        near("fin top",limits[2][1],39.78,.02)
        if len(panel)<300 or min(math.hypot(x,y) for x,y,z in panel)<2.16:
            raise ValueError("Missing lattice or intrusion into the shroud")
    flag = [v for v in groups["ES","paint"] if v[1]<0]
    x,y,z = bounds(flag)
    near("flag aspect",(x[1]-x[0])/(z[1]-z[0]),1.5,.005)
    wheel = {v for v in flag if abs(math.hypot(v[0],v[2]-41.51)-.065)<1e-5}
    if len(wheel)!=48 or y[1]>=0:
        raise ValueError("Expected front-facing flag with 24 spokes")
    for part,sign in (("ES",1),("LC",-1)):
        mark = [v for v in groups[part,"paint"] if sign*v[1]>1]
        if len(mark)<100:
            raise ValueError(f"Missing {part} identifier")
    print("Escape system: four independent folded fins, thirteen escape outlets, tricolour and two identifiers")
    for id,sign in (("HS.1",-1),("HS.2",1)):
        xs,ys,zs=bounds(groups[id,"shell"])
        for label,axis,nom in [("E",xs,3.2),("N",ys,3.2),("Z",zs,20)]:
            near(id+" shell "+label,axis[1]-axis[0],nom)
        center=(xs[1]+xs[0])/2
        profile=[point for (part,surface),points in groups.items() if part==id for point in points]
        top=bounds(point for point in profile if point[2]>25.7499)
        topcenter=sum(top[0])/2
        shift=(center-topcenter)*sign
        print(f"{id} cylinder centre {center:.4f} m, crown {topcenter:.4f} m, inward {shift:.4f} m")
        near(id+" inward crown",shift,.65,.025)
        near(id+" centre",center,sign*3.92)
        near(id+" tip",max(z for _,_,z in profile),25.75)
        near(id+" skirt diameter",max(abs(y) for _,y,z in profile if z<2.2)*2,4,.04)
        contact=min(sign*x for x,_,_ in groups[id,"interface"])
        edge=max(sign*x for x,_,_ in groups["LC","interface"])
        near(id+" joint split",contact-edge,.0002,.00001)
        ports=groups[id,"ejection"]
        for z in (1.46,23.23):
            for j in (-1,0,1):
                offset,y=(.657,1.945) if z<2 else (.691,1.54)
                center=(sign*(3.92-offset-.33*j),y,z)
                ring={v for v in ports if abs(math.dist(v,center)-.093)<1e-5}
                if len(ring)<12:
                    raise ValueError(f"{id} missing annular nozzle at {center}")
        print(id,"6 annular exits, interface split",round((contact-edge)*1000,4),"mm")
        if len(groups.get((id,"housing"),()))<20:
            raise ValueError("missing outer housing")
    for id in ("LC","CY"):
        xs,ys,zs=bounds(groups[id,"shell"])
        near(id+" diameter",xs[1]-xs[0],4)
        near(id+" diameter",ys[1]-ys[0],4)

if __name__=="__main__":
    for level in ("vehicle.glb","vehicle-low.glb"):
        print(level)
        check(read(Path(sys.argv[1])/level))
