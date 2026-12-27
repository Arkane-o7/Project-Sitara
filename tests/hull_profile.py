"""Analytic frustum displacement, uniform-density moment and packing ledger."""
from pathlib import Path
import json
import math

root = Path(__file__).resolve().parents[1] / "missions/gaganyaan"


def values(name):
    return {key: x["value"] for key, x in json.loads(
        (root / (name + ".json")).read_text())["fields"].items()}


hull, rig, vehicle, propulsion = map(values, ("water", "parachutes", "vehicle", "propulsion"))
edges = list(zip(hull["hull_z"], hull["hull_r"]))


def integrate(level):
    v = moment = area = shell = 0.
    for (bottom, a), (top, b) in zip(edges, edges[1:]):
        if bottom >= level:
            break
        if top > level:
            b = a + (b - a) * (level - bottom) / (top - bottom)
            top = level
        dz = top - bottom
        d = a*a + a*b + b*b
        dv = math.pi / 3 * dz * d
        v += dv
        moment += dv * (bottom + dz * (a*a + 2*a*b + 3*b*b) / (4*d))
        da = math.pi * (a + b) * math.hypot(dz, a - b)
        area += da
        shell += da * (bottom + dz * (a + 2*b) / (3*(a + b)))
    return v, moment/v, shell/area


volume, centre, skin = integrate(100.)
assert abs(volume - 18.25448021) < 1.e-7
assert abs(centre - 37.87612546) < 1.e-7
# Independent ledger for the full-propellant test. Position fields are
# relative to the initial CM station. No change to the in-flight total mass.
initial = vehicle["dry"][5] + propulsion["cm_load"]
weights = [a*b for a,b in zip(rig["chute_mass"], (2, 2, 3, 3))] + [rig["cover_kg"]]
arms = rig["chute_station"] + [rig["cover_rise"]]
retained = initial - sum(weights)
moment = sum(w*h for w,h in zip(weights, arms))
loaded = centre + moment / retained
assert retained == 4702 and abs(loaded - vehicle["stations"][5]) < .0005
lo, hi = edges[0][0], edges[-1][0]
for _ in range(42):
    h = .5 * (lo + hi)
    if integrate(h)[0] * hull["salt_water"] > retained:
        hi = h
    else:
        lo = h
v, buoyancy, _ = integrate(h)
assert abs(v * hull["salt_water"] - retained) < 1.e-6
(z0, r0), (z1, r1) = next((a, b) for a, b in zip(edges, edges[1:]) if a[0] < h < b[0])
radius = r0 + (r1 - r0) * (h - z0) / (z1 - z0)
gm = buoyancy + math.pi * radius**4 / (4 * v) - centre
assert gm > 0.
print(f'Hull {volume:.6f} m3. Shell {skin:.6f} m, solid {centre:.6f} m. Loaded {loaded:.6f} m.')
print(f'Packed first moment {moment:.2f} kg m. Retained {retained} kg. Calm equilibrium '
      f'{v:.5f} m3, centre {centre - h:.5f} m above water, GM {gm:.5f} m.')

# The spherical pressure model must not double-count water displacement
# inside the hull, another bag, or the slightly larger retained collar.
# Envelope radius grows monotonically at a fixed centre, so the full sphere
# bounds every partial fill, including a stuck neighbour.
def distance(point, a, b):
    x,y = (p-q for p,q in zip(point,a))
    dx,dy = (p-q for p,q in zip(b,a))
    t = min(1.,max(0.,(x*dx+y*dy)/max(dx*dx+dy*dy,1.e-16)))
    return math.hypot(x-t*dx,y-t*dy)


profile = [*zip(edges,edges[1:]), ((39.641,.497),(39.700,.497))]
full = []
for i in range(6):
    bank=i//3
    r,h=hull["float_mount"][2*bank:2*bank+2]
    z=vehicle["stations"][5]+h
    angle=(i%3+.5*bank)*math.tau/3.
    centre=(r*math.cos(angle),r*math.sin(angle),z)
    envelope=(.75*hull["float_volume"][bank]/math.pi)**(1/3)
    clearance=min(distance((z,r),a,b) for a,b in profile)-envelope
    assert clearance>0, (i,"envelope intersects hull",clearance)
    for other,radius in full:
        assert math.dist(centre,other)>envelope+radius,(i,"bags intersect")
    full.append((centre,envelope))
    if i%3==0:
        print(f"Bank {bank+1} minimum hull clearance {clearance:.4f} m")
