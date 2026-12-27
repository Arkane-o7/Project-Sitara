"""Orthographic mesh union normal to the thrust axis. This estimates area, never Cd."""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw
from profile import vertices

ROOT = Path(__file__).resolve().parents[1]


def axial(triangles, pixels_per_metre, target=None):
    half = 5 * pixels_per_metre if any(layer=='open' for layer, _ in triangles) else 3 * pixels_per_metre
    img = Image.new('L', (half*2, half*2))
    draw = ImageDraw.Draw(img)
    for layer, triangle in triangles:
        coords = [(round(half+x*pixels_per_metre), round(half-y*pixels_per_metre))
                  for x, y, _ in triangle]
        assert all(0 < p < half*2-1 for pair in coords for p in pair)
        draw.polygon(coords, fill=255 if layer == 'shroud_bells' else 147 if layer.startswith('grid') or layer=='open' else 82)
    count = img.histogram()
    if target:
        img.resize((960, 960), Image.Resampling.LANCZOS).save(target)
    return sum(count[1:])/pixels_per_metre**2


def posed(triangles, anchors, fraction):
    # Geometry only. Construct a rotation from the actual hinge and lug points,
    # independently of both clients and the pilot's quaternion convention.
    def motion(layer):
        i = layer[4]
        point = lambda name: anchors[name+i]
        pivot = point('hinge')
        tx,ty,_ = (a-b for a,b in zip(point('axis'),pivot))
        c,s = math.cos(math.pi*fraction/2),math.sin(math.pi*fraction/2)
        shift = (0,0,0)
        if layer[5]!='a':
            h = point('eye')[2]-pivot[2]
            dr,dz = h*s,h*(c-1)
            if layer[5]=='c':
                pivot = point('eye')
                shift = (ty*dr,-tx*dr,dz)
            else:
                pivot = point('damper')
            angle = math.atan2(-dr,point('damper')[2]-point('eye')[2]-dz)
            s,c = math.sin(angle),math.cos(angle)
        def apply(vertex):
            x,y,z = (a-b for a,b in zip(vertex,pivot))
            u = ty*x-tx*y
            du = (c-1)*u+s*z
            return (vertex[0]+ty*du+shift[0],vertex[1]-tx*du+shift[1],pivot[2]+c*z-s*u+shift[2])
        return apply
    functions = {s:motion(s) for s in {layer for layer,tri in triangles if layer.startswith('grid')}}
    return [('open',list(map(functions[layer],tri))) if layer in functions else (layer,tri)
            for layer,tri in triangles]


def measure(name):
    triangles = [(layer, tri) for part, layer, tri in vertices(ROOT/'build/assets'/f'{name}.glb', True)
                 if part == 'ES' or part.startswith('ES.')]
    assert {s for s,_ in triangles if s.startswith('grid')} == {f'grid{i}{p}' for i in range(4) for p in 'abc'}
    path = ROOT/'artifacts'/'escape-geometry'
    path.mkdir(parents=True, exist_ok=True)
    rough = axial(triangles, 512)
    fine = axial(triangles, 1024, path/f'{name}-axial.png')
    radius = math.sqrt(fine/math.pi)
    print(f'{name}: {len(triangles)} triangles, projected {rough:.5f} / {fine:.5f} m², radius {radius:.5f} m')
    assert abs(rough/fine-1) < .003
    parts = json.loads((ROOT/'build/assets/assembly.json').read_text())['parts']
    anchors = next(p['sockets'] for p in parts if p['id']=='ES')
    # Test positions and directions independently. The profile test
    # measures every lip normal from the actual drawn mesh.
    for i in range(4):
        for key,r,z,degrees in [('lem',1.044,46.35,31),('hem',2.625,39.59,31),
                                ('cjm',.665,48.46,45),('pitch',.572,51.15,90)]:
            if key=='pitch' and i:
                continue
            tag = key if key=='pitch' else key+str(i)
            az = math.pi if key=='pitch' else i*math.pi/2
            u,v = math.cos(az),math.sin(az)
            nozzle = anchors[tag]
            assert math.dist(nozzle,(r*u,r*v,z)) < 5e-6
            c,s = math.cos(math.radians(degrees)),math.sin(math.radians(degrees))
            axis = [b-a for a,b in zip(nozzle,anchors[tag+'Axis'])]
            assert math.dist(axis,[s*u,s*v,-c]) < 2e-5
    sweep = [fine]
    for step in range(1,5):
        moving = posed(triangles,anchors,step/4)
        value = axial(moving,512,path/f'{name}-grid{step}.png')
        sweep.append(value)
    print('Grid travel in quarters, m²', [round(a,4) for a in sweep])
    return sweep


if __name__ == '__main__':
    normal, low = map(measure, ('vehicle', 'vehicle-low'))
    hi = normal[0]
    assert all(abs(b/a-1) < .025 for a,b in zip(normal,low))
    configuration = json.loads((ROOT/'missions/gaganyaan/escape.json').read_text())['fields']
    assert abs(math.pi*configuration['escape_disk']['value']**2/hi-1) < .01
    for measured,extra in zip(normal[1:],configuration['grid_shadow']['value']):
        assert abs(measured-hi-extra) < .025
