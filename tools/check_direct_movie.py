"""Verify the editable short in a fresh decoder, independent of browser wall time."""
import argparse
import hashlib
import io
import json
import math
import os
import subprocess
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from PIL import Image

from check_film_mix import arrival
from check_film_movie import decode_audio, probe


def master(path, tier, film, samples, intervals):
    audio = path / (tier+"-mix.zip")
    if not audio.exists():
        pcm = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-threads", "1",
                                       "-i", str(film), "-map", "0:a:0", "-f", "s16le", "-"])
        assert len(pcm) == samples*4 and any(pcm)
        return {}
    with ZipFile(audio) as archive:
        assert archive.testzip() is None
        m = json.loads(archive.read("manifest.json"))
        assert m["listener"] == "camera" and m["samples"] == samples
        assert [(c["start"], c["end"]) for c in m["clips"]] == intervals
        assert [t["name"] for t in m["tracks"]] == [
            "mix", "engines", "vent", "structure", "breathing", "radio", "ambience"]
        for track in m["tracks"]:
            wave = archive.getinfo(track["name"]+".wav")
            assert wave.CRC == track["crc"] and wave.file_size == 44+samples*4
        lag, correlation = decode_audio(film, archive.read("mix.wav"), samples)
        def stem(name):
            data = archive.read(name+".wav")[44:]
            return np.frombuffer(data, dtype="<i2").reshape(-1, 2)
        breath, engines = stem("breathing"), stem("engines")
        offset = 0
        for clip, (a, b) in enumerate(intervals):
            end = offset+(b-a)*2400
            cut = next(c for c in m["changes"] if c["clip"] == clip)
            cabin = clip in ((1, 4, 5) if len(intervals) == 7 else (1, 3, 4))
            assert cut["sample"] == offset and cut["tick"] == a
            assert cut["cabin"] == (2 if cabin else 0)
            assert bool(breath[offset:end].any()) == cabin
            assert not engines[[offset, end-1]].any()
            if len(intervals) == 7 and clip in (3, 6):
                assert not stem("mix")[offset:end].any(), "vacuum audio in orbital shot"
            offset = end
        if intervals[0][0] == 1168:
            # Replay the exported source independently. A take opened in
            # orbit has different weather to the instant of emission.
            source = json.loads(archive.read("project.sitara-film"))["source"]
            record = source["record"]
            assert len(record.splitlines()) == 1 and "\n" not in record and "\r" not in record
            pilot = os.getenv("PILOT", "build/native/pilot")
            result = subprocess.check_output([pilot], text=True,
                                             input=f"restore {record}\nsave\nseek 1200\n")
            restored, saved, frame = map(json.loads, result.splitlines())
            assert all(not row["result"] for row in [restored, saved, frame])
            assert saved["save"] == record and int(frame["state"]["tick"]) == 1200
            delay = arrival(frame["state"])
            assert abs(next(c["delay"] for c in m["changes"] if c["tick"] == 1200)-delay) < 1e-6
            ignition = [e["sample"] for e in m["events"] if e["kind"] == "ignition"]
            assert ignition == [32*2400]
            observed = int(np.nonzero(engines[:9*48000])[0][0])
            expected = ignition[0]+48000*delay
            print("First engine sample", observed, "wind solution", round(expected, 4))
            assert abs(observed-expected) <= 2
        return dict(lag=lag, correlation=correlation)


def pictures(folder, tier, movie, count, w, h, cuts, n, d):
    keep = {0, count-1} | {i+j for i in cuts for j in (-1, 0, 1)}
    keep |= {i for i in range(count) if i % round(n/d) == 0}
    for t in (1.6, 1.85, 2.2, 3.5, 6.82, 12.6, 13.3, 19.6):
        keep.add(round(t*n/d))
    path = folder / (tier+"-frames.zip")
    observed = folder / (tier+"-pixels.json")
    hashes = json.loads(observed.read_text()) if observed.exists() else []
    baseline = ZipFile(path) if path.exists() else None
    errors = []
    process = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-threads", "1", "-i", str(movie),
                                "-map", "0:v:0", "-fps_mode", "passthrough", "-pix_fmt", "rgb24",
                                "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    try:
        for i in range(count):
            pixels = process.stdout.read(w*h*3)
            assert len(pixels) == w*h*3
            image = Image.frombytes("RGB", (w, h), pixels)
            if baseline:
                raw = Image.open(io.BytesIO(baseline.read(f"frames/{i:06}.png")))
                if hashes:
                    assert hashlib.sha256(raw.convert("RGBA").tobytes()).hexdigest() == hashes[i], i
                err = np.abs(np.asarray(raw.convert("RGB"), dtype=np.int16)-np.asarray(image, dtype=np.int16))
                errors.append(float(np.mean(err)))
            if i in keep:
                image.thumbnail((800, 450))
                image.save(folder / f"{tier}-decode-{i:04}.jpg", quality=94)
        assert not process.stdout.read() and process.wait() == 0
    finally:
        if baseline:
            baseline.close()
        if process.poll() is None:
            process.kill()
            process.wait()
    if errors:
        print("Max RGB MAE", max(errors), "raw frames compared", len(hashes))
        assert max(errors) < 8
    return errors


def check(folder, tier):
    movie = folder / (tier+".webm")
    edit = json.loads((folder / (tier+".json")).read_text())
    n, d = edit["n"], edit["d"]
    intervals = [(c["start"], c["end"]) for c in edit["list"]]
    full = intervals[0][0] == 1168
    expected = ([(1168, 1348), (1348, 1402), (3902, 3974), (234353, 234427), (234427, 234507)] if full
                else [(1338, 1348), (1348, 1356), (3916, 3925), (234418, 234427), (234427, 234435)])
    if len(intervals) == 7:
        expected.insert(3, (124847, 124987) if full else (124914, 124922))
        expected.append((1192867, 1193007) if full else (1192931, 1192942))
    assert len(intervals) in (3, 5, 7) and intervals == expected[:len(intervals)]
    info = probe(movie, "-show_streams", "-show_format")
    streams = {s["codec_type"]: s for s in info["streams"]}
    assert len(info["streams"]) == 2
    video, audio = streams["video"], streams["audio"]
    assert video["codec_name"] in ("vp9", "vp8") and audio["codec_name"] == "opus"
    assert int(audio["sample_rate"]) == 48000 and audio["channels"] == 2
    w, h = video["width"], video["height"]
    assert f"{w}x{h}" == edit["resolution"]
    frames = probe(movie, "-select_streams", "v:0", "-show_frames", "-show_entries",
                   "frame=best_effort_timestamp_time,key_frame")["frames"]
    ticks, cuts = 0, []
    for a, b in intervals:
        if ticks:
            cuts.append(math.ceil(ticks*n/(20*d)))
        ticks += b-a
    count = math.ceil(ticks*n/(20*d))
    samples = math.floor(count*d*48000/n+.5)
    assert len(frames) == count == edit["count"]
    assert math.isclose(float(info["format"]["duration"]), count*d/n, abs_tol=.000051)
    offsets = [abs(float(f["best_effort_timestamp_time"])-i*d/n) for i, f in enumerate(frames)]
    assert max(offsets) <= .000051
    assert all(frames[i]["key_frame"] for i in [0, *cuts])
    print(tier, count, "pictures. Max offset", max(offsets), "cuts", cuts, "samples", samples, flush=True)
    errors = pictures(folder, tier, movie, count, w, h, cuts, n, d)
    sound = master(folder, tier, movie, samples, intervals)
    record = dict(file=movie.name, cuts=cuts, offsets=offsets, frames=count, samples=samples, picture_mae=errors, **sound)
    (folder / (tier+"-decode.json")).write_text(json.dumps(record))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("tier", choices=["gl", "gpu"])
    args = parser.parse_args()
    check(args.folder, args.tier)
