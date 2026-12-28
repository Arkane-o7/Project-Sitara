"""Three tapered light standards, distinct from the lightning towers.
F09, F11 and F20. Locations and fixture internals are estimates.
X along the track, Y left in a head-on view, Z above the local grade.
"""
from math import atan2,cos,sin
from mathutils import Vector
from first_pad import Upright,foundation,fp


def standards(detail):
    p=Upright('FLP.Light','First Pad · work lights, estimated',
              detail,foundation(fp.FACE),['F09','F11','F20','F25','F26','synthetic'])

    def witness(key,point):
        absolute=Vector(p.origin)+p.orientation@Vector(point)
        p.socket(key,absolute)
        p.sockets[key]=[x+y for x,y in zip(p.pivot,p.nodes[-1].location)]

    witness('Aim',(9.8,0,23.))
    for number,(x,y) in enumerate(fp.FLOODS,1):
        theta=atan2(-y,-x)
        c,s=cos(theta),sin(theta)
        drop=(x*x+y*y)/(2*6378136.6)

        def point(u,v,z):
            return Vector((x+9.8+c*u-s*v,y+s*u+c*v,z-drop))

        def box(mat,u,v,z,w,d,h,section):
            p.box(mat,point(u,v,z),(w,d,h),angle=theta,layer=section)

        def corner(level,index):
            a,b=((1,1),(-1,1),(-1,-1),(1,-1))[index%4]
            r=max(1.03,2.74-.055*level)
            return point(r*a,r*b,level)

        for i in range(4):
            p.box('mst_worn',corner(.15,i),(1.16,1.16,.32),angle=theta,layer='piles')
        levels=(.24,3.56,6.93,10.23,13.51,16.77,19.96,22.66,25.22,27.81,30.57,32.77,35.12)
        for a,b in zip(levels,levels[1:]):
            for i in range(4):
                p.beam('pif_steel',corner(a,i),corner(b,i),.168 if a<17 else .124,layer='legs')
                p.beam('mst_deck',corner(b,i),corner(b,i+1),.11,layer='ties')
                p.beam('mst_deck',corner(a,i),corner(b,i+1),.082,layer='ties')
                if detail:
                    p.beam('mst_deck',corner(b,i),corner(a,i+1),.078,layer='ties')
        for z in (30.74,32.99,35.07):
            box('pif_steel',0,0,z,3.36,5.55,.105,'decks')
            for offset in (-2.69,2.69):
                box('pif_steel',1.23,offset,32.94,.11,.1,4.35,'decks')
        for v in (-.32,.32):
            box('mst_shadow',0,v,17.57,.108,.10,34.95,'ladder')
        for i in range(1,92 if detail else 33):
            box('mst_shadow',0,0,i*(.38 if detail else 1.07),.051,.68,.05,'ladder')
        # Aggregate direction and luminous centre separate from visible
        # lamp glass. F09 constrains the span better than individual bulbs.
        witness('Bank'+str(number),point(2.29,0.,27.15))
        for row,z in enumerate((20.82,23.61,26.43,29.01,31.35,33.68)):
            count=5 if row>=4 else 2
            length=1.13 if row>=4 else .90
            box('ut_inner',1.66,0,z,.19,count*length,.14,'carriers')
            for j in range(count):
                v=length*(j-(count-1)*.5)
                box('mst_shadow',1.77,v,z,.28,.99*length,.98,'carriers')
                box('flood',1.955,v,z,.113,.875*length,.88,'arrays')
                if detail:
                    for h in (-.27,0,.27):
                        box('pif_steel',2.019,v,z+h,.02,.885*length,.023,'carriers')
        if detail:
            for y0 in (-1.45,1.45):
                p.beam('pif_steel',point(0.,y0,28.16),point(1.32,y0,30.69),.13,layer='ties')
    return p
