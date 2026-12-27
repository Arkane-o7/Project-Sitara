"""Orthographic mesh union normal to the thrust axis. This estimates area, never Cd."""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw
from profile import vertices

ROOT = Path(__file__).resolve().parents[1]


def axial(triangles, pixels_per_metre, target=None):
    half = 3 * pixels_per_metre
    img = Image.new('L', (half*2, half*2))
    draw = ImageDraw.Draw(img)
    for layer, triangle in triangles:
        coords = [(round(half+x*pixels_per_metre), round(half-y*pixels_per_metre))
                  for x, y, _ in triangle]
        assert all(0 < p < half*2-1 for pair in coords for p in pair)
        draw.polygon(coords, fill=255 if layer == 'shroud_bells' else 147 if layer == 'fins' else 82)
    count = img.histogram()
    if target:
        img.resize((960, 960), Image.Resampling.LANCZOS).save(target)
    return sum(count[1:])/pixels_per_metre**2


def measure(name):
    triangles = [(layer, tri) for part, layer, tri in vertices(ROOT/'build/assets'/f'{name}.glb', True)
                 if part == 'ES' or part.startswith('ES.')]
    assert any(layer == 'fins' for layer, _ in triangles)
    path = ROOT/'artifacts'/'escape-geometry'
    path.mkdir(parents=True, exist_ok=True)
    rough = axial(triangles, 512)
    fine = axial(triangles, 1024, path/f'{name}-axial.png')
    radius = math.sqrt(fine/math.pi)
    print(f'{name}: {len(triangles)} triangles, projected {rough:.5f} / {fine:.5f} m², radius {radius:.5f} m')
    assert abs(rough/fine-1) < .003
    return fine


if __name__ == '__main__':
    hi, lo = map(measure, ('vehicle', 'vehicle-low'))
    assert abs(lo/hi-1) < .025
    configuration = json.loads((ROOT/'missions/gaganyaan/escape.json').read_text())['fields']
    assert abs(math.pi*configuration['escape_disk']['value']**2/hi-1) < .01
