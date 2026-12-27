"""Pack verified local GLB primitives as explicit UE XYZ centimetres, little endian."""
import argparse
import shutil
from site_data import prepare
from earth_data import layers
import json
import struct
from pathlib import Path
import subprocess
import sys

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


def primitives(table,data):
    def read(index):
        a=table['accessors'][index]
        v=table['bufferViews'][a['bufferView']]
        offset=v.get('byteOffset',0)+a.get('byteOffset',0)
        fmt=struct.Struct('<'+{'VEC3':'3','SCALAR':'1'}[a['type']]+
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
            yield (node['extras']['part'],node['extras']['surface'],material['name'],
                   pbr.get('baseColorFactor',[1]*4),pbr.get('roughnessFactor',1),
                   pbr.get('metallicFactor',1),positions,normals,indices)


def pack(name,parts,folder):
    table,data=document(source/(name+'.glb'))
    anchors=list(sockets(table,parts))
    groups=list(primitives(table,data))
    out=bytearray(struct.pack('<4sIII',b'STRM',2,len(groups),len(anchors)))
    def label(key):
        encoded=key.encode('ascii')
        if not 0<len(encoded)<=96:
            raise ValueError(key)
        out.extend(struct.pack('<H',len(encoded))+encoded)
    for key,point in anchors:
        label(key)
        out.extend(struct.pack('<3f',*point))
    triangles=0
    for part,surface,finish,rgba,roughness,metallic,positions,normals,indices in groups:
        for key in (part,surface,finish):
            label(key)
        e,n,u=parts[part]['pivot_enu']
        out+=struct.pack('<3f6fII',100*n,100*e,100*u,*rgba,roughness,metallic,
                         len(positions),len(indices))
        for p,nrm in zip(positions,normals):
            out+=struct.pack('<6f',*vector(p,100),*vector(nrm))
        out+=struct.pack('<%dI'%len(indices),*indices)
        triangles+=len(indices)//3
    path=folder/(name+'.strm')
    temp=path.with_suffix('.tmp')
    temp.write_bytes(out)
    temp.replace(path)
    print(name,len(groups),'sections,',triangles,'triangles,',len(out),'bytes')


def planet(folder):
    maps=root/"build/ue-maps"
    check_space(maps,extra=150_000_000)
    maps.mkdir(exist_ok=True,parents=True)
    prepare(maps)
    mist(maps)
    for name in ["shar.bin","shar-low.bin"]:
        shutil.copyfile(maps/name,folder/name)
    shutil.copyfile(root/"assets/credits.csv",folder/"credits.csv")
    day,night=layers()
    subprocess.run([root/'build/native'/('Release/clouds.exe' if sys.platform=='win32' else 'clouds'),
                    maps/'clouds.bin'],check=True)
    # Pack the grayscale VIIRS and cloud fields as linear R,G. Source cloud
    # rows run from south to north, the other rasters from north to south.
    subprocess.run(['magick',night,'-resize','2048x1024!','-colorspace','Gray',
                    '(','-size','2048x1024','-depth','8','gray:'+str(maps/'clouds.bin'),'-flip',')',
                    '(','-size','2048x1024','xc:black',')','-combine','-strip',
                    'PNG24:'+str(maps/'T_Weather.png')],check=True)
    for name,photo,size in [('T_Day',day,'4096x2048!'),('T_SHAR',maps/'shar.jpg','2048x2048!'),
                            ('T_Region',maps/'region.jpg','2048x2048!')]:
        subprocess.run(['magick',photo,'-resize',size,'-strip',
                        'PNG24:'+str(maps/(name+'.png'))],check=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=destination)
    args=parser.parse_args()
    check_space(args.output,extra=100_000_000)
    subprocess.run([sys.executable,'tests/asset.py',str(source)],cwd=root,check=True)
    args.output.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((source/'assembly.json').read_bytes())
    shutil.copyfile(source/'assembly.json',args.output/'assembly.json')
    parts={p['id']:p for p in manifest['parts']}
    for asset in ('rig','vehicle','vehicle-low','pad','pad-low'):
        pack(asset,parts,args.output)
    planet(args.output)


if __name__=='__main__':
    main()
