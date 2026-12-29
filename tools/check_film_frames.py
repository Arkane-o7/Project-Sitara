"""Verify the short 24 fps Director fixture outside the app, including ZIP headers and decoded PNG pixels."""
from argparse import ArgumentParser
from fractions import Fraction
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageStat


def exposure(frame, angle, fps, rate, boundary):
    if not angle:
        assert "exposure" not in frame
        return
    window = frame["exposure"]
    begin = frame["tick"]
    length = min(angle/(360*fps), (boundary-begin)/(20*rate))
    assert abs(window["seconds"] - length) < 1e-9
    ticks = window["ticks"]
    assert len(ticks) == angle//90*4
    for j, tick in enumerate(ticks):
        expected = begin + (j+.5)*20*rate*length/len(ticks)
        assert abs(tick-expected) < 1e-7
        assert begin <= tick < boundary
    if "holdAt" in window:
        assert begin < window["holdAt"] <= boundary


def inspect(file, original, path, angle=0):
    with ZipFile(file) as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        p = json.loads(z.read("project.sitara-film"))
        assert p["source"] == original["film"]["source"]
        assert p["cuts"] == original["film"]["cuts"]
        assert p["speeds"] == original["film"]["speeds"]
        assert m["frame"]["fps"] == [24, 1]
        assert m["frame"] == p["frame"] and p["frame"].get("shutter", 0) == angle
        assert (m["start"], m["end"]) == (1298, 1303)
        frames = m["frames"]
        assert len(frames) == 12
        assert len(set(z.namelist())) == len(z.namelist())
        assert len([n for n in z.namelist() if n.startswith("frames/")]) == len(frames)
        hashes = []
        for i, f in enumerate(frames):
            pts = Fraction(i, 24)
            tick = Fraction(1298) + pts * 10
            assert f["index"] == i and f["pts"] == [i, 24]
            assert abs(f["tick"] - float(tick)) < 1e-7
            assert f["camera"] == p["cuts"][int(tick >= 1300)]["camera"]
            exposure(f, angle, 24, .5, 1300 if tick < 1300 else 1303)
            name = f"frames/{i:06}.png"
            assert z.getinfo(name).CRC == f["crc"]
            im = Image.open(BytesIO(z.read(name)))
            assert im.size == (960, 540) and im.format == "PNG"
            assert sum(ImageStat.Stat(im.convert("L")).stddev) > 8
            hashes.append(sha256(im.convert("RGB").tobytes()).hexdigest())
            if i in (0, 3, 4, 5, 6, 11) and path:
                im.save(path / f"{m['backend']}-{i:02}.png")
        assert len(set(hashes)) == len(frames), "frozen image during moving ascent"
        return hashes


def inspect_uhd(file, angle=0):
    with ZipFile(file) as z:
        assert z.testzip() is None
        manifest = json.loads(z.read("manifest.json"))
        p = json.loads(z.read("project.sitara-film"))
        assert manifest["frame"] == p["frame"]
        assert manifest["frame"]["fps"] == [20, 1]
        assert p["frame"].get("shutter", 0) == angle
        assert manifest["seconds"] == .3
        assert (manifest["start"], manifest["end"]) == (1198, 1204)
        frames = manifest["frames"]
        assert len(frames) == 6
        events = manifest["events"]
        assert len(events) == len({e["index"] for e in events})
        ignition = [e for e in events if e["kind"] == "ignition"]
        assert len(ignition) == 1
        assert int(ignition[0]["tick"]) == 1200 and ignition[0]["sample"] == 4800
        hashes = []
        for index, f in enumerate(frames):
            tick = 1198 + index
            assert f["index"] == index and f["tick"] == tick and f["source"] == [tick, tick]
            assert f["pts"] == [index, 20]
            exposure(f, angle, 20, 1, 1200 if tick < 1200 else 1204)
            if angle and tick == 1199:
                assert f["exposure"]["holdAt"] == 1200
            name = f"frames/{index:06}.png"
            assert z.getinfo(name).CRC == f["crc"]
            with Image.open(BytesIO(z.read(name))) as im:
                assert im.size == (3840, 2160) and im.format == "PNG"
                assert sum(ImageStat.Stat(im.convert("L")).stddev) > 8
                hashes.append(sha256(im.convert("RGB").tobytes()).hexdigest())
        assert len(set(hashes[2:])) == 4
        return (frames, events, hashes)


def main():
    parser = ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("tiers", nargs="*", default=["gl", "gpu"])
    parser.add_argument("--uhd", action="store_true")
    parser.add_argument("--shutter", type=int, default=0, choices=(0, 90, 180, 270, 360))
    args = parser.parse_args()
    for tier in args.tiers:
        if args.uhd:
            slow = inspect_uhd(args.folder / f"{tier}-slow.zip", args.shutter)
            for case in ["repaired", "fast"]:
                assert slow == inspect_uhd(args.folder / f"{tier}-{case}.zip", args.shutter), case
            print(tier, "6 UHD frames with one ignition, identical slow, repaired and fresh output", slow[2][2])
            continue
        original = json.loads((args.folder / f"{tier}-before.json").read_bytes())
        first = inspect(args.folder / f"{tier}-0.25.zip", original, args.folder, args.shutter)
        second = inspect(args.folder / f"{tier}-10.zip", original, None, args.shutter)
        assert first == second, [(i, x, y) for i, (x, y) in enumerate(zip(first, second)) if x != y]
        print(tier, "12 unique half-speed pictures, exact cut, identical pixels across preview rates", first[5])


if __name__ == "__main__":
    main()
