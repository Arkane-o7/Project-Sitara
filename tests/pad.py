"""Check original construction proxies and moving hardware from exported vertices."""
import math
import json
from pathlib import Path
import sys
from profile import bounds, read


def close(label, measured, nominal, tolerance=1e-4):
    assert abs(measured-nominal)<tolerance,(label,measured,nominal)


def joints(path,groups,model):
    ship=read(path.with_name(path.name.replace("pad","vehicle")))
    # Verify optical attachments against the actual open rims, including
    # the two centreline directions inferred from every RCS bank.
    ports=model["SM"]["sockets"]
    def rim(part,tip,axis,radius,count):
        pts={p for p in ship["SM",part] if abs(math.dist(p,tip)-radius)<1e-5
             and abs(sum((a-b)*c for a,b,c in zip(p,tip,axis)))<1e-5}
        assert len(pts)==count,(tip,radius,len(pts))
        centre=tuple(sum(v)/count for v in zip(*pts))
        close("bell centre",math.dist(centre,tip),0,1e-5)
    low="-low" in path.name
    for i in range(1,6):
        rim("engine",ports[f"nozzle{i}"],(0,0,-1),.171*.925,12 if low else 28)
    for group,face in enumerate((1,2,4,5)):
        angle=face*math.pi/3
        x,y=math.cos(angle),math.sin(angle)
        ends=[ports[f"jet{4*group+i+1}"] for i in range(4)]
        for j,(dx,dy,dz) in enumerate(((-y,x,0),(y,-x,0),(0,0,1),(0,0,-1))):
            direction=(.083*x+.118*dx,.083*y+.118*dy,.118*dz)
            axis=tuple(v/math.hypot(*direction) for v in direction)
            rim("jets",ends[j],axis,.060*.925,8 if low else 14)
            offset=[(a-b)/2 for a,b in zip(ends[j],ends[j^1])]
            close("pulse axis",math.dist(offset,(.238*dx,.238*dy,.238*dz)),0,1e-5)
    print(path.name,"5 service and 16 attitude bell rims and centre lines")
    sockets=[("UMB","LC","lower"),("UMB","LC","upper"),("UMB","CY","cryo"),
             ("T0","HS.1","west"),("T0","HS.2","east")]
    maximum=0.
    for arm,part,label in sockets:
        centre=model[part]["sockets"][label]
        close("socket",math.dist(centre,model[arm]["sockets"][label]),0)
        a=.194 if arm=="UMB" else 0
        direction=(-math.sin(a),math.cos(a),0)
        def depth(p):
            return sum((x-y)*z for x,y,z in zip(p,centre,direction))
        def contact(points,sign):
            local=[p for p in points if math.dist(p,centre)<.35]
            assert local and min(depth(q)*sign for q in local)>-1e-5,(part,label,sign)
            ring={p for p in local if abs(depth(p))<1e-5}
            assert len(ring)==(12 if "low" in path.name else 24),(part,label,len(ring))
            for p in ring:
                close("contact radius",math.dist(centre,p),.18 if arm=="UMB" else .18*.73)
            return ring
        left=contact(groups[arm,"coupling"],1)
        right=contact(ship[part,"receiver"],-1)
        maximum=max(maximum,max(min(math.dist(p,q) for p in right) for q in left))
    assert maximum<1e-5,maximum
    print(path.name,"five socket pairs, maximum vertex gap %.6f mm"%(1000*maximum))


def inspect(path):
    groups=read(path)
    model={p['id']:p for p in json.loads((path.parent/'assembly.json').read_text())['parts']}
    joints(path,groups,model)
    def span(name,layer,dims):
        assert (name,layer) in groups,(path,name,layer)
        axes=bounds(groups[name,layer])
        for axis,(interval,expected) in enumerate(zip(axes,dims)):
            if expected:
                close((name,layer,axis),interval[1]-interval[0],expected)
        return axes
    span('SLP','shaft',(10,10,70))
    # G34 working deck estimated from the running gear, see carrier_survey.
    span('MOUNT','platform',(19.5,19.5,7.0))
    span('SERVICE','diverter',(None,5.71,None))
    # Physical spray outlets and render attachment centres share the same frame.
    for i,(x,y) in enumerate([(-3.92,-10.12),(3.92,-10.12),(-3.92,9.405),(3.92,9.405)]):
        part='SERVICE' if i<2 else 'MOUNT'
        ends=groups[part,'outlet']
        pos=model[part]['sockets']['spray'+str(i)]
        close('header centre',math.dist(pos,(x,y,1.48)),0)
        for k in range(-7,8):
            tip=(x+.218*k,y,1.48)
            face={p for p in ends if abs(p[1]-y)<1e-4 and math.dist(tip,p)<.07}
            assert len(face)>=6,(tip,len(face))
            for p in face:close('jet radius',math.dist(p,tip),.058)
    outlets=model['SM']['sockets']
    assert len([k for k in outlets if k.startswith('nozzle')])==5
    for i in range(5):
        x,y,z=outlets['nozzle'+str(i+1)]
        close('SM exit',math.hypot(x,y),.8)
        close('SM base',z,34)
    close('vent',math.hypot(*model['CY']['sockets']['vent'][:2]),2.32)
    span('LPS','masts',(None,None,120))
    # G26/G36 120 m on the painted structure. Separate plinth and lead
    # independently constrained by G34 P20 and G15 foreshortening.
    span('LPS','foundations',(None,None,2.7))
    span('LPS','leads',(None,None,10.8))
    for x in (-46,46):
        for y in (-49,69):
            def extent(key):
                return bounds(p for p in groups['LPS',key] if abs(p[0]-x)<14 and abs(p[1]-y)<14)[2]
            ground,foot=extent('foundations')
            steel,collar=extent('masts')
            insulator,tip=extent('leads')
            close('grade',ground,-7.)
            close('joint',foot,steel)
            close('steel',collar-steel,120)
            close('collar',collar,insulator)
            close('overall',tip-ground,133.5)
    span('YARD','lawn',(46,59,None))
    for s in (-1,1):
        foot=bounds(p for p in groups['YARD','plinth'] if s*p[0]>0)
        close('equipment plinth centre',sum(foot[0])/2,s*20.3)
        close('foundation',foot[2][0],-7.)
        lane=bounds(p for p in groups['YARD','entry'] if s*p[0]>0)
        close('asphalt centre',sum(lane[0])/2,s*26.1)
        close('asphalt width',lane[0][1]-lane[0][0],5.5)
        close('road begins',lane[1][1],-25.1)
    for letter in ['l','m','u']:
        sections=groups['SLP','platform-'+letter]
        x,y,z=bounds(sections)
        assert x[0]<-25 and x[1]>25 and y[0]>8.8
    _,arm,deck=span('ARM','deck',(None,None,.146))
    close('datum',deck[1],37.53)
    close('inboard floor end',arm[1],8)
    close('lift floor',bounds(groups['LIFT','deck'])[2][1],0)
    close('landing',bounds(groups['SLP','landing'])[2][1],37.53)
    # Full ninety degree articulation in 1 degree samples. Nearest point to
    # the stack axis is checked separately at the fully withdrawn end.
    for name,sense,anchor in [('ARM',1,(1.04,8)),('UMB',-1,(.42,7.45))]:
        moving=[v for (part,_),pts in groups.items() if part==name for v in pts]
        assert moving
        a,b=anchor
        close("pivot",math.dist(anchor,model[name]["pivot_enu"][:2]),0)
        minimum=clearance=math.inf
        for degree in range(91):
            angle=math.radians(degree)*sense
            c,s=math.cos(angle),math.sin(angle)
            rad=min(math.hypot(a+(x-a)*c-(y-b)*s,b+(x-a)*s+(y-b)*c) for x,y,z in moving)
            minimum=min(minimum,rad)
            if name=='UMB':
                # Secondary envelope check on the actual 3.2 m booster barrels.
                for x,y,z in moving:
                    if 2.55<=z<=22.55:
                        e=a+(x-a)*c-(y-b)*s
                        n=b+(x-a)*s+(y-b)*c
                        clearance=min(clearance,math.hypot(abs(e)-3.92,n)-1.6)
        if name=='UMB':
            assert clearance>.1,(path,clearance)
            print(path.name,'barrel margin %.4f m'%clearance)
        assert minimum>(2.31 if name=='ARM' else 2.05) and rad>6,(name,minimum,rad)
        print(path.name,name,'nearest %.3f m, withdrawn %.3f m'%(minimum,rad))
    print('Pad heights, twin leaves on three levels, four towers and attachment datums pass.')


if __name__=='__main__':
    for name in ('pad.glb','pad-low.glb'):
        inspect(Path(sys.argv[1])/name)
