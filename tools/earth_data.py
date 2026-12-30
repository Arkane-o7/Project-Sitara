"""Fetch and verify public data layers once. See research/earth.md."""
from pathlib import Path
import hashlib
import subprocess
from storage import check_space

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://assets.science.nasa.gov/content/dam/science/esd/eo/"
SOURCES = {
    "images/bmng/bmng-base/december/world.200412.3x5400x2700.jpg":
        "3d38a8ecaceb1cdb51ced7f831e9ac18d261950049616feff6892efcae0dcc26",
    "images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg":
        "4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6",
    "content-feature/bluemarble/images/cloud_combined_2048.jpg":
        "daddaad84d7a33bbbc86cdda3f591099f57cee8607b7bcf3b67eb7e4f7a1c793",
}


def layers(cache=ROOT/"assets/cache"):
    cache.mkdir(parents=True,exist_ok=True)
    for path,expected in SOURCES.items():
        output = cache/Path(path).name
        target = output if output.is_file() else output.with_suffix(".partial")
        if target != output:
            check_space(target.parent, extra=50_000_000)
            subprocess.run(["curl","-fsSL","--proto","=https","--retry","3",
                            BASE+path,"-o",str(target)],check=True)
        if hashlib.sha256(target.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected data for {target.name}. Check the source before reusing it.")
        if target != output:
            target.replace(output)
        yield output


def title_layers(folder,day,night,cover):
    """Small cylindrical textures for the animated title only, before scene loads."""
    for src,name,size,quality in [(day,"title-day.jpg",2048,86),
                                  (cover,"title-clouds.jpg",2048,88),
                                  (night,"title-night.jpg",2048,92)]:
        args=["magick",src,"-resize",f"{size}x{size//2}!"]
        if src==cover:
            args+=["-channel","R","-separate","+channel"]
        subprocess.run([*args,"-strip","-quality",str(quality),folder/name],check=True)


def weather(folder,night,cover):
    """One non-colour, north-up RGB pack. R city, G historical cloud, B illustrative detail."""
    detail=folder/"clouds.bin"
    if detail.stat().st_size!=2048*1024:
        raise ValueError("Bad cylindrical noise dimensions")
    subprocess.run(["magick","(",night,"-resize","2048x1024!","-colorspace","Gray",")",
                    "(",cover,"-channel","R","-separate","+channel",")",
                    "(","-size","2048x1024","-depth","8","gray:"+str(detail),"-flip",")",
                    "-set","colorspace","sRGB","-combine","-strip",
                    "PNG24:"+str(folder/"T_Weather.png")],check=True)


# NASA 2016 C1 grayscale. 0–90° E and 0–90° N, 240 samples/degree.
# Extract only 75–83° E, 10–18° N. The rows remain north first on disk.
NIGHT_TILE = 'images/imagerecords/144000/144897/BlackMarble_2016_C1_gray.jpg'
NIGHT_SOURCE = '95c448f32e5c42bd4017d1c0394a56a93b77abb449cc1666573495df00f89a58'
NIGHT_CROP = '3a4f86d8ce3441b729259843471b3339ba8410ed9ba16d9038e96c5829ceef29'


DAY_TILE = 'images/bmng/bmng-base/december/world.200412.3x21600x21600.C1.jpg'
DAY_SOURCE = '103062deb2d87b5fbbe6e0fbe704c53fd2f66f676d2cc6e8de7b8e680659d18b'
PENINSULA = {
    'peninsula.jpg': '41bab82ecb66fece562301ad52a37c55b6d3870f80a9cf2b212dc240b9a008f8',
    'peninsula-night.bin': '988f0e36d28f8b852d51907f9ae84279414af832f7a86ae7f18d4af42c2be53c',
}


def verified_tile(cache, tile, expected, limit):
    from quiet import defer_heavy_job
    from tempfile import TemporaryDirectory
    defer_heavy_job()
    cache.mkdir(parents=True, exist_ok=True)
    source = cache / Path(tile).name

    def verify(path):
        with path.open('rb') as stream:
            digest = hashlib.sha256()
            for chunk in iter(lambda: stream.read(1024*1024), b''):
                digest.update(chunk)
        if digest.hexdigest() != expected:
            raise ValueError(f'Unexpected Earth source {source.name}. Check the input before reusing it.')

    if source.is_file():
        verify(source)
        return source
    check_space(cache, extra=limit)
    with TemporaryDirectory(dir=cache) as temp:
        partial = Path(temp)/source.name
        subprocess.run(['curl', '-fsSL', '--proto', '=https', '--max-filesize', str(limit),
                        '--retry', '2', BASE+tile, '-o', partial], check=True)
        verify(partial)
        partial.replace(source)
    return source


def decode_tile(source, *, color=False, fine=False):
    # Decode just 1920 rows of the selected output grid with libjpeg-turbo.
    # Half-scale C1 spans 0–90°E and 90–0°N at 120 samples per degree.
    # (8400, 8400) starts at 70°E, 20°N. The finer original night crop
    # covers 75–83°E and 10–18°N, at 240 samples per degree.
    offset = '18000+17280' if fine else '8400+8400'
    command = ['djpeg', '-rgb' if color else '-grayscale', '-dct', 'int',
               '-scale', '1/1' if fine else '1/2', '-crop', '1920x1920+'+offset, source]
    try:
        image = subprocess.check_output(command)
        header = b'P6\n1920 1920\n255\n' if color else b'P5\n1920 1920\n255\n'
        length = 1920*1920*(3 if color else 1)
        if not image.startswith(header) or len(image) != length+len(header):
            raise ValueError('Unexpected C1 raster dimensions or colour space.')
        if color:
            return subprocess.check_output(['cjpeg', '-dct', 'int', '-quality', '95',
                                            '-sample', '1x1', '-optimize'], input=image)
        return image[len(header):]
    except FileNotFoundError as error:
        raise RuntimeError('Install the libjpeg-turbo tools djpeg and cjpeg before preparing Earth.') from error


def regional_lights(folder, cache=ROOT/'assets/cache'):
    source = verified_tile(cache, NIGHT_TILE, NIGHT_SOURCE, 21_000_000)
    pixels = decode_tile(source, fine=True)
    if hashlib.sha256(pixels).hexdigest()!=NIGHT_CROP:
        raise ValueError('Unexpected decoded C1 crop. Check libjpeg-turbo integer decoding.')
    check_space(folder, extra=len(pixels))
    (folder/'night.bin').write_bytes(pixels)


def peninsula(folder, cache=ROOT/'assets/cache'):
    day = verified_tile(cache, DAY_TILE, DAY_SOURCE, 90_000_000)
    night = verified_tile(cache, NIGHT_TILE, NIGHT_SOURCE, 21_000_000)
    products = {'peninsula.jpg': decode_tile(day, color=True), 'peninsula-night.bin': decode_tile(night)}
    for name, data in products.items():
        if hashlib.sha256(data).hexdigest() != PENINSULA[name]:
            raise ValueError(f'Unexpected {name}. Check libjpeg-turbo integer decoding and encoding.')
    check_space(folder, extra=sum(map(len, products.values())))
    for name, data in products.items():
        (folder/name).write_bytes(data)


# A06 global 3 km grayscale. Keep both client textures within 8192
# and 4096 respectively, averaging luminance over 2×2 and 4×4 blocks.
GLOBAL_TILE = 'images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg'
GLOBAL_SOURCE = '3fbc8aae3529dc1ebfcf3aa9361bd3dfc11d19950a6af6d8ed2df61bd8b0134d'
GLOBAL_NIGHT = {
    'night-world.bin':'8a9a03774e75e48f70a67061ce2263e723d2f32a5a1e7464d96c69c263f3efcd',
    'night-world-low.bin':'19d88daed7556b2e1ae065d5bf9f35f2201496ebb619c779b845c5df2a06f7b9',
}


def pack_dark(data):
    """PackBits. Encode long zero runs, retain all other values literally."""
    import re
    encoded=bytearray()

    def literal(begin,end):
        for offset in range(begin,end,128):
            chunk=data[offset:min(offset+128,end)]
            encoded.append(len(chunk)-1)
            encoded.extend(chunk)

    start=0
    for group in re.finditer(b'\\x00{3,128}',data):
        literal(start,group.start())
        encoded.extend((257-(group.end()-group.start()),0))
        start=group.end()
    literal(start,len(data))
    return encoded


def world_samples(source):
    """Preserve the shader's squared emission when reducing each 2x2 or 4x4 block."""
    import math
    import re
    width, height = 13500, 6750
    bright = re.compile(b'[^\\x00]+')
    squared = [v*v for v in range(256)]
    # Integer RMS rounded to nearest. A 4-row strip is enough for both grids.
    root = bytes(round(math.sqrt(i/16)) for i in range(16*255**2+1))
    high, low = bytearray(), bytearray()
    with subprocess.Popen(['djpeg', '-grayscale', '-dct', 'int', source],
                          stdout=subprocess.PIPE) as child:
        stream = child.stdout
        if [stream.readline() for _ in range(3)] != [b'P5\n', b'13500 6750\n', b'255\n']:
            raise ValueError('Unexpected global night raster')
        for y in range(0,height,4):
            lo = [0]*3375
            for _ in range(2):
                hi = [0]*6750
                for _ in range(2):
                    row = stream.read(width)
                    if len(row)!=width:
                        raise ValueError('Truncated global night raster')
                    for match in bright.finditer(row):
                        for x in range(match.start(),match.end()):
                            value = squared[row[x]]
                            hi[x//2] += value
                            lo[x//4] += value
                high.extend(root[v*4] for v in hi)
                if y+2==height:
                    # Duplicate the final two lines only in the half-covered row.
                    lo = [v*2 for v in lo]
                    break
            low.extend(root[v] for v in lo)
        if stream.read(1) or child.wait()!=0:
            raise ValueError('Invalid global night raster')
    return {'night-world.bin':high, 'night-world-low.bin':low}


def world_lights(folder, cache=ROOT/'assets/cache'):
    source = verified_tile(cache, GLOBAL_TILE, GLOBAL_SOURCE, 3_500_000)
    for name,grid in world_samples(source).items():
        payload = pack_dark(grid)
        if hashlib.sha256(payload).hexdigest() != GLOBAL_NIGHT[name]:
            raise ValueError(f'Unexpected {name}. Check libjpeg-turbo integer decoding.')
        check_space(folder, extra=len(payload))
        (folder/name).write_bytes(payload)
