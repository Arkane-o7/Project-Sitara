"""Pack verified local GLB primitives as explicit UE XYZ centimetres, little endian."""
import argparse
from collections import namedtuple
import math
import shutil
from site_data import prepare
from earth_data import layers,weather
import json
import struct
from pathlib import Path
import subprocess
import sys

from quiet import defer_heavy_job
from storage import check_space
from mist_pack import pack as mist

root=Path(__file__).resolve().parents[1]
source=root/'build/assets'
destination=root/'desktop/Content/FlightData'


def vector(v,scale=1):
    # GLB east/up/south to UE north/east/up. The reflection also converts
    # geometric winding from CCW to UE's clockwise outside convention.
    x,y,z=v
    return -z*scale,x*scale,y*scale


def document(file):
    raw=file.read_bytes()
    length=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+length]),memoryview(raw)[28+length:]


def sockets(table,parts):
    for index in table['scenes'][table.get('scene',0)]['nodes']:
        root=table['nodes'][index]
        part=parts[root['name']]
        e,n,u=part['pivot_enu']
        pivot=vector(root.get('translation',[0]*3))
        if max(abs(i-j) for i,j in zip(pivot,(n,e,u)))>1e-5:
            raise ValueError('Pivot mismatch '+root['name'])
        seen=set()
        for child in root['children']:
            node=table['nodes'][child]
            if 'mesh' in node:
                continue
            key=node['name'].removeprefix(root['name']+'.')
            point=vector(node.get('translation',[0]*3),100)
            x,y,z=part['sockets'][key]
            expected=((y-n)*100,(x-e)*100,(z-u)*100)
            if key in seen or max(abs(i-j) for i,j in zip(point,expected))>.001:
                raise ValueError('Socket mismatch '+node['name'])
            seen.add(key)
            yield node['name'],point
        if seen!=set(part['sockets']):
            raise ValueError('Missing layer sockets '+root['name'])


Primitive=namedtuple("Primitive", "part surface finish rgba roughness metallic positions normals indices shade emission")


def primitives(table,data,*,interior=False):
    def read(index):
        a=table['accessors'][index]
        v=table['bufferViews'][a['bufferView']]
        offset=v.get('byteOffset',0)+a.get('byteOffset',0)
        fmt=struct.Struct('<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[a['type']]+
                          {5126:'f',5121:'B',5123:'H',5125:'I'}[a['componentType']])
        stride=v.get('byteStride',fmt.size)
        return (fmt.unpack_from(data,offset+i*stride) for i in range(a['count']))

    for node in table['nodes']:
        if 'mesh' not in node:
            continue
        if any(key in node for key in ['translation','rotation','scale','matrix']):
            raise ValueError('Bake mesh transforms before packing '+node['name'])
        for primitive in table['meshes'][node['mesh']]['primitives']:
            attrs=primitive['attributes']
            positions=list(read(attrs['POSITION']))
            normals=list(read(attrs['NORMAL']))
            indices=[i[0] for i in read(primitive['indices'])]
            if len(normals)!=len(positions) or len(indices)%3 or max(indices)>=len(positions):
                raise ValueError('Malformed GLB primitive')
            material=table['materials'][primitive['material']]
            pbr=material['pbrMetallicRoughness']
            shade=b''
            # In the rescue pack only matte cloth receives the bake. The
            # hall bakes fixture diffusion and local contact on all finishes.
            matte=pbr.get('roughnessFactor',1)>=.62 and pbr.get('metallicFactor',1)<.2
            if 'COLOR_0' in attrs and (interior or matte):
                key=attrs['COLOR_0']
                channel=table['accessors'][key]
                if (channel['componentType']!=5123 or not channel.get('normalized')
                        or channel['type']!='VEC4' or channel['count']!=len(positions)):
                    raise ValueError('Expected normalized RGBA16 surface tint')
                shade=bytes(round(r/257) for r,g,b,a in read(key))
            source=material.get('emissiveFactor',[0.]*3)
            scale=material.get('extensions',{}).get('KHR_materials_emissive_strength',{}).get('emissiveStrength',1.)
            if len(source)!=3 or not all(0<=x<=1 for x in source) or not math.isfinite(scale) or scale<0:
                raise ValueError('Invalid lamp value in '+node['name'])
            if 'emissiveTexture' in material:
                raise ValueError('Unsupported emission map in '+node['name'])
            emission=tuple(value*scale for value in source)
            yield Primitive(node['extras']['part'],node['extras']['surface'],material['name'],
                   pbr.get('baseColorFactor',[1]*4),pbr.get('roughnessFactor',1),
                   pbr.get('metallicFactor',1),positions,normals,indices,shade,emission)


def pack(name,parts,folder):
    table,data=document(source/(name+'.glb'))
    anchors=list(sockets(table,parts))
    groups=list(primitives(table,data))
    version=4 if name.startswith('pad') else 3 if name.startswith('recovery') else 2
    out=bytearray(struct.pack('<4sIII',b'STRM',version,len(groups),len(anchors)))
    def label(key):
        encoded=key.encode('ascii')
        if not 0<len(encoded)<=96:
            raise ValueError(key)
        out.extend(struct.pack('<H',len(encoded))+encoded)
    for key,point in anchors:
        label(key)
        out.extend(struct.pack('<3f',*point))
    triangles=0
    for part,surface,finish,rgba,roughness,metallic,positions,normals,indices,shade,emission in groups:
        for key in (part,surface,finish):
            label(key)
        e,n,u=parts[part]['pivot_enu']
        out+=struct.pack('<3f6fII',100*n,100*e,100*u,*rgba,roughness,metallic,
                         len(positions),len(indices))
        if version==4:
            out+=struct.pack('<3f',*emission)
        for p,nrm in zip(positions,normals):
            out+=struct.pack('<6f',*vector(p,100),*vector(nrm))
        if version==3:
            out.append(int(bool(shade)))
            out+=shade
        out+=struct.pack('<%dI'%len(indices),*indices)
        triangles+=len(indices)//3
    path=folder/(name+'.strm')
    temp=path.with_suffix('.tmp')
    temp.write_bytes(out)
    temp.replace(path)
    print(name,len(groups),'sections,',triangles,'triangles,',len(out),'bytes')


def recovery(folder):
    subprocess.run([sys.executable,'tests/chest_fit.py',str(source)],cwd=root,check=True)
    manifest=json.loads((source/"recovery.json").read_bytes())
    parts={p["id"]:p for p in manifest["parts"]}
    for asset in ("recovery","recovery-low"):
        pack(asset,parts,folder)


def mission_room(folder):
    """Batch by prototype, keep sockets at source precision and avoid repeating vertices."""
    parts={p['id']:p for p in json.loads((source/'hall.json').read_text())['parts']}
    for name in ('hall-low','hall'):
        table,data=document(source/(name+'.glb'))
        anchors=list(sockets(table,parts))
        mesh={}
        for p in primitives(table,data,interior=True):
            kind='MCC.Gallery' if p.surface=='gallery' else p.part
            vertices,indices=mesh.setdefault(kind,(bytearray(),[]))
            base=len(vertices)//40
            finish=2 if max(p.emission)>0 else int(p.metallic>.48)
            for i,(pos,normal) in enumerate(zip(p.positions,p.normals)):
                shade=p.shade[i]/255 if p.shade else 1.
                rgb=[channel*shade for channel in p.rgba[:3]]
                vertices+=struct.pack('<10f',*vector(pos,100),*vector(normal),*rgb,finish)
            indices.extend(base+i for i in p.indices)
        out=bytearray(struct.pack('<4sIII',b'SHRM',1,len(anchors),len(mesh)))
        def label(key):
            encoded=key.encode('ascii')
            if not 0<len(encoded)<=96:raise ValueError(key)
            out.extend(struct.pack('<H',len(encoded))+encoded)
        for key,point in anchors:
            label(key)
            out+=struct.pack('<3f',*point)
        for key,(vertices,indices) in mesh.items():
            label(key)
            out+=struct.pack('<II',len(vertices)//40,len(indices))+vertices
            out+=struct.pack('<%dI'%len(indices),*indices)
        path=folder/(name+'.mcc')
        temp=path.with_suffix('.tmp')
        temp.write_bytes(out)
        temp.replace(path)
    subprocess.run([sys.executable,'tests/desktop_hall_data.py',str(source),str(folder.resolve())],
                   cwd=root,check=True)


def planet(folder):
    maps=root/"build/ue-maps"
    check_space(maps,extra=150_000_000)
    maps.mkdir(exist_ok=True,parents=True)
    prepare(maps)
    mist(maps)
    mist(maps,"ripples","T_Ripples")
    for name in ["shar.bin","shar-low.bin","cut.bin","cut-low.bin","stands.bin","stands-low.bin"]:
        shutil.copyfile(maps/name,folder/name)
    shutil.copyfile(root/"assets/credits.csv",folder/"credits.csv")
    shutil.copyfile(root/"simulation/vendor/musl/notices.txt",folder/"flight-math.txt")
    day,night,cover=layers()
    subprocess.run([root/'build/native'/('Release/clouds.exe' if sys.platform=='win32' else 'clouds'),
                    maps/'clouds.bin'],check=True)
    weather(maps,night,cover)
    for name,photo,size in [('T_Day',day,'4096x2048!'),('T_SHAR',maps/'shar.jpg','2048x2048!'),
                            ('T_Region',maps/'region.jpg','2048x2048!')]:
        subprocess.run(['magick',photo,'-resize',size,'-strip',
                        'PNG24:'+str(maps/(name+'.png'))],check=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=destination)
    args=parser.parse_args()
    defer_heavy_job()
    check_space(args.output,extra=100_000_000)
    subprocess.run([sys.executable,'tests/asset.py',str(source)],cwd=root,check=True)
    subprocess.run([sys.executable,'tests/first_mesh.py',str(source)],cwd=root,check=True)
    args.output.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((source/'assembly.json').read_bytes())
    shutil.copyfile(source/'assembly.json',args.output/'assembly.json')
    parts={p['id']:p for p in manifest['parts']}
    for asset in ('rig','vehicle','vehicle-low','pad','pad-low'):
        pack(asset,parts,args.output)
    subprocess.run([sys.executable,'tests/launch_boat.py',str(source)],cwd=root,check=True)
    subprocess.run([sys.executable,'tests/well_mesh.py',str(source)],cwd=root,check=True)
    recovery(args.output)
    mission_room(args.output)
    planet(args.output)


if __name__=='__main__':
    main()
