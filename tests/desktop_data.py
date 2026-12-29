"""Read the native packet independently, checking handedness and scale."""
from pathlib import Path
import struct
import json
import sys

base=Path(sys.argv[1]) if len(sys.argv)>1 else Path('desktop/Content/FlightData')
assembly=json.loads(Path('build/assets/assembly.json').read_text())['parts']
for stem in ['vehicle','vehicle-low','pad','pad-low','rig','recovery','recovery-low']:
    source=(base/(stem+'.strm')).read_bytes()
    offset=0
    def read(fmt):
        global offset
        data=struct.unpack_from('<'+fmt,source,offset)
        offset+=struct.calcsize('<'+fmt)
        return data

    magic,version,n,count=read('4sIII')
    expected_version=4 if stem.startswith('pad') else 3 if stem.startswith('recovery') else 2
    assert magic==b'STRM' and version==expected_version and n>=1,(stem,version,expected_version)
    baked=set()
    visors=set()
    def label():
        return read(f"{read('H')[0]}s")[0].decode()
    anchors={}
    for i in range(count):
        key=label()
        assert key not in anchors
        anchors[key]=read('3f')
    def check_anchor(key, point):
        assert max(abs(x-y) for x,y in zip(anchors[key],point))<.001
    if stem=='rig':
        check_anchor('CAL.socket',(200,100,300))
    if stem.startswith('vehicle'):
        for i,side,sign in ((1,'west',-1),(2,'east',1)):
            booster=next(p for p in assembly if p['id']==f'HS.{i}')
            for index in range(6):
                for prefix in ('eject','stream'):
                    name=prefix+str(index)
                    x,y,z=(a-b for a,b in zip(booster['sockets'][name],booster['pivot_enu']))
                    check_anchor(f'HS.{i}.'+name,(y*100,x*100,z*100))
            check_anchor(f'HS.{i}.rearEye',(-182,0,2165))
            check_anchor(f'HS.{i}.rearLook',(-174.5,-28*sign,2265))
            check_anchor('CY.'+side+'Eye',(6,214*sign,709))
            check_anchor('CY.'+side+'Look',(-10.6,234*sign,609))
            check_anchor('CY.'+side+'Up',(106,214*sign,709))
        check_anchor('HS.2.nozzle',(0,0,0))
        check_anchor('LC.nozzle1',(-89,0,125))
        check_anchor('LC.nozzle2',(89,0,125))
        check_anchor('CY.vent',(211.91189,-94.4317,800))
        check_anchor('SM.nozzle1',(0,80,0))
        service=next(p for p in assembly if p['id']=='SM')
        for prefix,number in (('nozzle',5),('jet',16)):
            for i in range(1,number+1):
                name=f'{prefix}{i}'
                x,y,z=(a-b for a,b in zip(service['sockets'][name],service['pivot_enu']))
                check_anchor('SM.'+name,(y*100,x*100,z*100))
        for j in range(3):
            check_anchor('CM.eye'+str(j+1),(57.8,(j-1)*68,122.2))
            check_anchor('CM.panel'+str(j+1),(7.2,(j-1)*68,173.6))
        check_anchor('ES.ingress',(222,0,409.5))
        escape=next(p for p in assembly if p['id']=='ES')
        assert len(escape['sockets'])==43
        for key,point in escape['sockets'].items():
            x,y,z=(a-b for a,b in zip(point,escape['pivot_enu']))
            check_anchor('ES.'+key,(100*y,100*x,100*z))
    if stem.startswith('pad'):
        check_anchor('ARM.crossing',(-440,-104,0))
        check_anchor('SLP.towerCam',(-337,353,4170))
        mast=next(p for p in assembly if p['id']=='FLP.MST')
        x,y,z=(a-b for a,b in zip(mast['sockets']['Park'],mast['pivot_enu']))
        check_anchor('FLP.MST.Park',(100*y,100*x,100*z))
        standards=next(p for p in assembly if p['id']=='FLP.Light')
        for key in ('Aim','Bank1','Bank2','Bank3'):
            x,y,z=(a-b for a,b in zip(standards['sockets'][key],standards['pivot_enu']))
            check_anchor('FLP.Light.'+key,(100*y,100*x,100*z))
        rail=next(p for p in assembly if p['id']=='FLP.Rail')
        for pose in ('P9','P10','C60','M2','M1','M14','U38','U23','U24','N25','N19'):
            for direction in ('Eye','Look','Up','Edge'):
                key=pose+direction
                x,y,z=(a-b for a,b in zip(rail['sockets'][key],rail['pivot_enu']))
                expected=struct.unpack('<3f',struct.pack('<3f',100*y,100*x,100*z))
                assert anchors['FLP.Rail.'+key]==expected,key
        for i,x in enumerate((-392,392,-392,392)):
            check_anchor(('SERVICE' if i<2 else 'MOUNT')+'.spray'+str(i),(-1012 if i<2 else 940.5,x,148))
        check_anchor('SERVICE.ductW',(0,-986,-513))
        check_anchor('SERVICE.ductE',(0,986,-513))
    bounds={}
    luminous=set()
    optical=set()
    radiance={'finish.lamp':4, 'finish.flood':9, 'finish.beacon':4,
              'finish.diffuser':1.36, 'finish.lift_sill':.49}
    for section in range(n):
        part,surface,mat=[label() for i in range(3)]
        x,y,z,*rest,size,ni=read('3f6fII')
        if version==4:
            emitted=read('3f')
            if max(emitted)>0:
                luminous.add((part,surface,mat))
            if part=='LIFT' and surface=='glazing':
                assert mat=='finish.lift_glass' and size>0 and ni==216
                assert abs(rest[3]-.125)<.00001
                optical.add((surface,mat))
            elif part=='LIFT' and (surface=='panels' or mat=='finish.lift_floor'):
                optical.add((surface,mat))
            if mat in radiance:
                strength=radiance[mat]
                assert max(abs(a-b*strength) for a,b in zip(emitted,rest[:3]))<1.e-5,(mat,emitted)
            else:
                assert emitted==(0.,0.,0.),(mat,emitted)
        points=[read('6f') for i in range(size)]
        if version==3:
            shade=read('B')[0]
            assert shade in (0,1)
            if surface=='optics':
                assert not shade and part not in visors and mat=='finish.optical',(part,mat)
                assert all(abs(nx*nx+ny*ny+nz*nz-1)<1.e-4 for _,_,_,nx,ny,nz in points)
                visors.add(part)
            if shade:
                values=read(f'{size}B')
                assert min(values)>=65
                if min(values)<210 and max(values)>230:
                    baked.add((part,surface))
        idx=read(f'{ni}I')
        assert max(idx)<size and ni%3==0
        bounds.setdefault(part,[]).extend((x+a,y+b,z+c) for a,b,c,*_ in points)
        if part=='HS.1':assert abs(y+392)<1e-4 and x==0
        if part=='ARM':assert x==800 and abs(y-104)<1e-3 and abs(z-3753)<1e-3
        if part=='SLP':assert x==1100 and y==0
    assert offset==len(source)
    if version==4:
        assert ('FLP.PIF','lamps','finish.lamp') in luminous
        assert ('FLP.Light','arrays','finish.flood') in luminous
        assert {('SLP','well','finish.diffuser'),('SLP','well','finish.lift_sill')}<=luminous
        assert optical=={('panels','finish.lift_brush'),('panels','finish.lift_panel'),
                         ('glazing','finish.lift_glass'),('deck','finish.lift_floor')},optical
        print(stem,len(luminous),'luminous sections with glTF colour and strength')
    if stem.startswith('vehicle'):
        assert set(bounds)=={'HS.1','HS.2','CY','LC','ES','SM','CM'}
        heights=[u for group in bounds.values() for _,_,u in group]
        assert abs(max(heights)-min(heights)-5300)<.005
        assert abs(max((x*x+y*y)**.5 for x,y,z in bounds['CM'])-175)<.005
        assert abs(max(z for x,y,z in bounds['CM'])-3970)<.005
        assert abs(min(z for x,y,z in bounds['CM'])-3670)<.005
    if stem.startswith('recovery'):
        assert visors=={'REC.Suit1','REC.Suit2','REC.Suit3'},visors
        for i in range(1,4):
            for part,layer in [('Suit','torso'),('BootL','leg'),('BootR','leg'),
                               ('ThighL','lap'),('ThighR','lap'),('KneeL','leg'),('KneeR','leg'),
                               ('UpperL','sleeve'),('UpperR','sleeve'),('ForeL','glove'),('ForeR','glove')]:
                assert ('REC.'+part+str(i),layer) in baked,(i,part,layer)
        check_anchor('REC.Boat.eye',(0.,0.,48.))
        check_anchor('REC.Boat.lampPivot',(-213.,32.,188.5))
        check_anchor('REC.Boat.beamOrigin',(-209.7,32.,188.5))
        assert set(bounds)>={'REC.Boat','REC.Diver','REC.Swimmer','REC.Ship','REC.Gate','REC.Bed'}
        check_anchor('REC.Ship.sill',(0.,0.,-165.))
        check_anchor('REC.Ship.winch0',(4770.64,0.,50.))
        check_anchor('REC.Ship.winch1',(140.,727.,55.))
        check_anchor('REC.Ship.winch4',(4270.64,-727.,60.))
        check_anchor('REC.Gate.hinge',(0.,0.,0.))
        check_anchor('REC.Bed.crest',(0.,0.,0.))
        length,beam,draft=zip(*bounds['REC.Ship'])
        assert abs(max(length)-17374)<.01 and abs(max(beam)-1280.16)<.01 and abs(min(draft)+671)<.01
        fore,side,up=zip(*bounds['REC.Boat'])
        assert abs(max(fore)-min(fore)-700)<1.2 and abs(max(side)-min(side)-256)<1.2
        assert min(up)<-30 and max(up)>165
    print(stem,n,'sections,',count,'local sockets. UE frame and byte counts passed.')
