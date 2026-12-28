"""First Pad empty launch equipment. F01 history, F19 and F21 views.

All surfaces original. Exact joints, underside, internals, line terminations,
materials and trench depth remain illustrative. No PSLV mission is active.
"""
from math import cos,sin,pi,tau
from geometry import FINISH
from first_pad import Upright,foundation,fp
from first_mobile import block,railings

X=9.8
T=X+6.7
BASE=2.35
TOP=5.90
SOURCES=['F01','F05','F19','F20','F21','F23','F24','synthetic']
FINISH.update({
    'ut_mint':('8bb69e',.11,.62),
    'ut_ribs':('679191',.28,.51),
    'ut_inner':('313e40',.26,.61),
    'ut_lift':('ebaa35',.18,.57),
    'ut_dark':('22292a',.06,.87),
    'ut_face':('cacbce',.17,.49),
    'ut_trim':('395a98',.27,.55),
    'ut_table':('9a9b9c',.22,.66),
    'ut_heat':('716355',.11,.83),
    'ut_wall':('958674',.01,.94),
    'ut_jet':('50443a',.02,.95),
})


def mounted(name,label,detail):
    return Upright('FLP.'+name,'First Pad · '+label+', estimated',detail,
                   foundation(fp.FACE),SOURCES)


def duct(detail):
    # The SCUT terrain aperture is slightly wider than the concrete throat.
    # Two bridge spans below the rail footings. Do not bridge the jet path.
    p=mounted('Trench','trench and spans',detail)
    block(p,'ut_jet',X,0,-5.84,7.8,54.,.40,'floor')
    for s in (-1,1):
        v=s*9.55
        block(p,'ut_wall',X+s*3.89,0,-2.83,.42,54.22,5.70,'concrete')
        block(p,'ut_wall',X,s*26.98,-2.83,7.38,.44,5.70,'concrete')
        block(p,'ut_heat',X,s*9.5,-.48,7.51,1.94,.93,'bridge')
        for a in (-.78,.78):
            block(p,'ut_inner',X,v+a,-.46,7.48,.15,1.04,'bridge')
            block(p,'pif_steel',X,v+a,-1.,7.54,.28,.08,'bridge')
        for z in (-.19,-.74):
            block(p,'ut_dark',X,v-.99*s,z,7.48,.08,.14,'bridge')
        # Ramp angles are an estimate. F19/38 only shows the exit section.
        p.beam('ut_heat',(X,0.,-1.54),(X,6.5*s,-5.60),6.84,.20,layer='deflector')
        for x in (X-4.88,X+4.88):
            for y in (14.,23.):
                block(p,'mst_fern',x,s*y,.54,.63,.85,1.09,'posts')
                p.beam('mst_fern',(x,s*y,.85),(x+.32,s*y,1.59),.48,layer='posts')
                if detail:
                    p.rod('ut_inner',(x+.27,s*y,1.57),(x+.65,s*y,1.43),.148,n=8,layer='posts')
        if detail:
            for y in range(-25,26,4):
                block(p,'ut_heat',X+3.678*s,y,-2.75,.027,.06,5.45,'joints')
    return p


def collar(p):
    # Six solid ligaments alternating with six large radial openings.
    # Shape the central and peripheral perforations in the deck itself.
    wedges=96 if p.detail else 48
    def ray(a,r):
        return X+cos(a)*r,sin(a)*r
    for i in range(wedges):
        a,b=tau*i/wedges,tau*(i+1)/wedges
        k=i%(wedges//6)
        side=min(k,wedges//6-k-1)
        r=3.48 if side<wedges//24 else 1.48
        def outer(t):
            return min(4.95/max(.001,abs(cos(t))),4.86/max(.001,abs(sin(t))))
        points=[(*ray(t,u),h) for h in (TOP-.28,TOP)
                for t,u in ((a,r),(a,outer(a)),(b,outer(b)),(b,r))]
        faces=[(3,2,1,0),(4,5,6,7),(3,0,4,7)]
        if r==1.48:
            faces.extend([(0,1,5,4),(2,3,7,6)])
        p.geo('ut_table',points,faces,'deck')
        if r>2:
            continue
        p.lathe('ut_heat',[(TOP-1.61,1.56),(TOP-.28,1.56),
                          (TOP-.28,1.28),(TOP-1.61,1.28)],X,0,n=1,
                arc=(a,b),layer='saddle')
    p.lathe('pif_steel',[(TOP-.11,1.47),(TOP+.55,1.52),
                        (TOP+.55,1.22),(TOP-.11,1.22)],X,0,
            n=wedges,layer='collar')
    for j in range(6):
        a=tau*(j+.5)/6
        x,y=ray(a,1.83)
        p.box('pif_steel',(x,y,TOP+.25),(.85,.34,.49),angle=a,layer='saddle')
        if p.detail:
            for side in (-.07,.07):
                x,y=ray(a+side,1.408)
                p.rod('ut_inner',(x,y,TOP+.54),(x,y,TOP+.63),.052,n=6,layer='saddle')


def pedestal(detail):
    p=mounted('Mobile','unloaded launch pedestal',detail)
    collar(p)
    for s in (-1,1):
        # Front and rear plate. Blank blue border in place of agency artwork.
        x=X+s*5.05
        block(p,'ut_face',x,0,(BASE+TOP)/2,.20,10.05,TOP-BASE,'table')
        for z in (BASE+.061,TOP-.061):
            block(p,'ut_trim',x+s*.108,0,z,.05,10.04,.122,'edge')
        for t in (-1,1):
            block(p,'ut_trim',x+s*.108,t*4.96,4.125,.05,.13,3.36,'edge')
            if detail:
                block(p,'ut_table',x+s*.114,t*3.76,4.26,.07,.081,2.46,'edge')
            # Columns stay on the apron outside the cut, clear of the span.
            a,b=X+s*4.67,t*4.755
            block(p,'ut_table',a,b,.116,1.06,1.02,.20,'foot')
            block(p,'ut_face',a,b,1.26,.68,.65,2.18,'foot')
            for z in (.37,2.18):
                block(p,'ut_table',a,b,z,1.,.91,.32,'foot')
                if detail:
                    for h in range(-2,3):
                        block(p,'ut_table',a,b+h*.175,z,.96,.045,.61,'ribs')
            if detail:
                for h in (-.36,0,.36):
                    block(p,'ut_dark',a+.425*s,b+h,.26,.095,.095,.105,'ribs')
        # A real gap through the side wall at each slot. Interior webs sit
        # further inboard and clear the outer exhaust passages.
        y=4.943*s
        for a,b in ((BASE,3.17),(4.83,TOP)):
            block(p,'ut_face',X,y,(a+b)/2,9.91,.164,b-a,'table')
        slots=[X+(k-2.5)*1.035 for k in range(6)]
        edge=X-4.95
        for x in slots+[X+5.25]:
            w=x-.30-edge
            block(p,'ut_face',edge+w/2,y,4.,w,.164,1.66,'table')
            edge=x+.30
        for x in slots:
            block(p,'ut_dark',x,4.46*s,4.,.89,.09,1.98,'webs')
            for side in (-.31,.31):
                block(p,'ut_inner',x+side,s*4.64,4.,.087,.5,1.68,'webs')
        for y in (s*4.29,s*4.76):
            block(p,'ut_inner',X,y,2.51,9.13,.21,.31,'webs')
        for x in (-3.95,3.95):
            block(p,'ut_inner',X+x,s*2.18,2.54,.28,4.36,.35,'webs')
            if detail:
                p.beam('ut_table',(X+x,0.,2.61),(X+x,4.34*s,5.62),.22,layer='webs')
        if detail:
            for h in range(-8,9):
                block(p,'pif_steel',X+h*.53,s*4.69,TOP+.019,.038,.087,.048,'bolts')
    return p


def shield(p):
    # F21/23–24 shows the closed face. F19/38 shows open trusswork
    # through most of the side. Do not close the whole structure.
    block(p,'ut_mint',T-1.435,0,30.10,.09,3.45,41.80,'cover')
    block(p,'ut_ribs',T-1.40,0,4.62,.09,3.45,9.18,'cover')
    for s in (-1,1):
        block(p,'ut_ribs',T-1.13,1.66*s,6.36,.61,.13,12.69,'cover')
        block(p,'ut_mint',T-1.27,1.66*s,31.84,.34,.13,38.26,'cover')
        for z in (30.12,36.03,39.55,42.03):
            block(p,'ut_trim',T-1.48,s*1.12,z,.12,1.24,1.24,'ports')
    for z in (2.41,4.92,7.35):
        block(p,'ut_inner',T+.10,-1.80,z,1.71,.19,1.91,'access')
        block(p,'ut_table',T+.10,-1.93,z,1.33,.12,1.49,'access')
    block(p,'ut_ribs',T-.30,-1.99,10.67,2.04,.85,3.75,'cover')
    p.beam('ut_ribs',(T-.30,-2.45,12.43),(T-.30,-1.51,15.64),2.04,.093,layer='cover')
    p.beam('ut_ribs',(T-.50,-2.18,9.01),(T-.50,-2.75,8.91),2.25,.19,layer='cover')
    p.beam('ut_mint',(T-1.38,0,44.71),(T-2.36,0,44.13),3.27,.17,layer='cover')
    for i,z in enumerate((3.,5.9,8.84,26.1,30.1,34.25,37.72,41.02,44.3)):
        if i>2:
            block(p,'ut_ribs',T,2.12,z,2.95,1.27,.175,'landings')
            railings(p,(T-1.39,2.70),(T+1.42,2.70),z+.09,mat='mst_drive')
            railings(p,(T-1.39,1.73),(T-1.39,2.70),z+.09,mat='mst_drive')
            x0=T-1.38
            x1=T+(2.64 if i<8 else 1.55)
            block(p,'ut_ribs',(x0+x1)/2,-2.00,z,x1-x0,1.20,.18,'landings')
            block(p,'ut_ribs',(T+1.23+x1)/2,.01,z,x1-T-1.23,3.6,.18,'landings')
            if p.detail or i in (3,5,7):
                railings(p,(x0,-2.54),(x1,-2.54),z+.08,mat='mst_drive')
                railings(p,(x1,-2.54),(x1,1.65),z+.08,mat='mst_drive')
            if p.detail:
                for y in (-1.42,1.42):
                    p.beam('ut_ribs',(T+1.31,y,z-1.23),(x1,y,z),.11,layer='landings')
        if i<3:
            block(p,'ut_table',T,-1.75,z-.81,2.69,1.04,.125,'access')


def fixed(detail):
    p=mounted('Fixed','fixed umbilical tower',detail)
    # Datum F01. Dimensions below the top rail from joint U38/U23 fit.
    for x in (T-1.35,T+1.35):
        for y in (-1.625,1.625):
            block(p,'ut_ribs',x,y,25.5075,.20,.20,50.985,'legs')
            block(p,'ut_inner',x,y,.18,.35,.34,.33,'shoes')
    levels=(.29,3.,5.9,8.84,11.6,14.65,17.43,20.33,23.21,
            26.1,30.1,34.25,37.72,41.02,44.3,47.65,50.91)
    for i,(a,b) in enumerate(zip(levels,levels[1:])):
        block(p,'ut_ribs',T,0.,b,2.91,3.45,.18,'floors')
        for s in (-1,1):
            for j in (-1,1):
                p.beam('ut_inner',(T+1.33*j,1.55*s,a),(T-1.33*j,1.55*s,b),.104,layer='braces')
                if detail or s>0:
                    p.beam('ut_inner',(T+1.30*s,1.59*j,a),(T+1.30*s,-1.59*j,b),.109,layer='braces')
        sign=(-1)**i
        x0,x1=T-.92*sign,T+.92*sign
        p.beam('ut_lift',(x0,-.69,a),(x1,-.69,b),.86,.12,layer='stair')
        if detail:
            for v in (-1.1,-.28):
                p.beam('ut_lift',(x0,v,a+.8),(x1,v,b+.8),.056,layer='stair')
                for x,z in ((x0,a),(x1,b)):
                    block(p,'ut_lift',x,v,z+.41,.05,.05,.82,'stair')
    shield(p)
    # Service risers and crossovers. Routing is a reconstruction.
    for i,(offset,r,z) in enumerate(((-1.47,.17,50.55),(.68,.156,44.71),
                                     (-1.08,.083,39.93),(-.15,.11,36.5))):
        mat='pif_steel' if i!=2 else 'ut_inner'
        run=[(T+1.77,offset,.046),(T+1.77,offset,z-1.08),
             (T+.71,offset,z),(T-.81,offset,z)]
        for start,end in zip(run,run[1:]):
            p.rod(mat,start,end,r,n=10 if detail else 6,layer='risers')
        if detail:
            for h in range(2,int(z),3):
                p.rod(mat,(T+1.77,offset,h),(T+1.77,offset,h+.12),r+.063,n=10,layer='risers')
    for y in (-1.48,1.48):
        block(p,'ut_inner',T,y,51.93,2.64,.06,.14,'crown')
        for x in (T-1.3,T,T+1.3):
            block(p,'ut_inner',x,y,51.44,.07,.07,.92,'crown')
    for x in (T-1.3,T+1.3):
        block(p,'ut_inner',x,0,51.93,.07,2.97,.14,'crown')
    return p


def hardware(detail):
    return [duct(detail),pedestal(detail),fixed(detail)]
