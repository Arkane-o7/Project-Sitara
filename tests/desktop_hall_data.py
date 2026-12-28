"""Read the desktop room bytes independently of the packer. Exercise both LODs."""
from pathlib import Path
import json
import math
import struct
import sys


def check(name,assets,folder,expected):
    spec=json.loads((assets/'hall.json').read_text())
    raw=(folder/(name+'.mcc')).read_bytes()
    offset=0
    def take(pattern):
        nonlocal offset
        fmt=struct.Struct('<'+pattern)
        v=fmt.unpack_from(raw,offset)
        offset+=fmt.size
        return v
    def key():
        size,=take('H')
        assert 0<size<=96
        return take(str(size)+'s')[0].decode('ascii')
    assert take('4sIII')==(b'SHRM',1,64,10)
    anchors={key():take('3f') for _ in range(64)}
    ids=set()
    for item in spec['parts']:
        ids.add(item['id'])
        for label,(e,n,u) in item['sockets'].items():
            assert math.dist(anchors[item['id']+'.'+label],(100*n,100*e,100*u))<.001
    assert len(anchors)==64
    ids.add('MCC.Gallery')
    counts={}
    for _ in range(10):
        piece=key()
        ids.remove(piece)
        size,length=take('II')
        assert size>=3 and length%3==0 and length>0
        counts[piece]=length//3
        ceilings=[]
        lights=0
        for _ in range(size):
            x,y,z,a,b,c,r,g,blue,finish=take('10f')
            assert max(abs(x),abs(y),abs(z))<2400 and abs(a*a+b*b+c*c-1)<.005
            assert all(0<=k<=1 for k in (r,g,blue))
            assert finish in (0,1,2)
            if finish==2:lights+=1
            if z>615 and c<-.92 and finish==0:ceilings.append(r)
        if piece=='MCC.Hall':
            assert lights>900 and len({round(v,3) for v in ceilings})>30
        index=take(str(length)+'I')
        assert max(index)<size
    assert offset==len(raw) and not ids and sum(counts.values())==expected
    seats=[i for i in range(76) if i not in (26,65) and (37*i+13*(i//2))%11<6]
    assert len(seats)==41
    count=counts['MCC.Hall']+counts['MCC.Gallery']+38*counts['MCC.Console']+76*counts['MCC.Seat']
    for i in seats:
        j=str((i+i//5)%3)
        count+=counts['MCC.OP'+j]+counts['MCC.Head'+j]
    print(name,len(anchors),'sockets,',expected,'triangles,',count,'after instancing,',len(raw),'bytes')


if __name__=='__main__':
    for lod,tris in [('hall-low',33350),('hall',98034)]:
        check(lod,Path(sys.argv[1]),Path(sys.argv[2]),tris)
