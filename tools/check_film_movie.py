"""Decode the local movie outside Chrome. Compare every PTS, cut, image and audio block."""
import argparse
import io
import json
import math
from pathlib import Path
import subprocess
from zipfile import ZipFile

import numpy as np
from PIL import Image
from scipy import signal


def probe(file, *args):
    return json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-of", "json", *args, str(file)]))


def decode_audio(file, mix, samples):
    raw = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-threads", "1", "-i", str(file), "-map", "0:a:0",
        "-c:a", "pcm_s16le", "-f", "s16le", "pipe:1"])
    measured = np.frombuffer(raw, dtype="<i2").reshape(-1, 2)
    target = np.frombuffer(mix[44:], dtype="<i2").reshape(-1, 2)
    print("audio samples", len(target), len(measured), "expected", samples, flush=True)
    assert len(target) == len(measured) == samples
    peaks, similarity = [], []
    for i in range(0, samples, 48000):
        a = target[i:i+48000].astype(np.float64).mean(1)
        b = measured[i:i+48000].astype(np.float64).mean(1)
        if len(a) < 4800 or np.max(np.abs(a)) < 3:
            continue
        c = signal.correlate(b, a, method="fft", mode="full")
        peaks.append(int(np.argmax(c)) - (len(a)-1))
        similarity.append(float(np.max(c)/math.sqrt(np.square(a).sum()*np.square(b).sum())))
    print("lag per second, samples", peaks, "correlation min", min(similarity), flush=True)
    assert max(abs(i) for i in peaks) <= 2
    assert all(math.isfinite(s) and .8 < s <= 1.000001 for s in similarity)
    return peaks, similarity


def check(folder, tier):
    file = folder / (tier+".webm")
    info = probe(file, "-show_streams", "-show_format")
    streams = {s["codec_type"]: s for s in info["streams"]}
    assert len(info["streams"]) == 2
    video, audio = streams["video"], streams["audio"]
    assert video["codec_name"] in ("vp9", "vp8") and audio["codec_name"] == "opus"
    assert int(audio["sample_rate"]) == 48000 and audio["channels"] == 2
    frames = probe(file, "-select_streams", "v:0", "-show_frames", "-show_entries",
                   "frame=best_effort_timestamp_time,key_frame")["frames"]
    with ZipFile(folder / (tier+"-mix.zip")) as z:
        assert z.testzip() is None
        sound = json.loads(z.read("manifest.json"))
        peaks, similarity = decode_audio(file, z.read("mix.wav"), sound["samples"])
    with ZipFile(folder / (tier+"-frames.zip")) as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        for k in ("source", "events", "speeds", "frame", "start", "end", "cuts"):
            assert m[k] == sound[k], k
        assert len(m["events"]) == len(set(e["index"] for e in m["events"]))
        assert sum(e["kind"] == "ignition" for e in m["events"]) == 1
        n, d = m["frame"]["fps"]
        count = len(frames)
        assert count == m["count"] == len(m["frames"])
        assert abs(float(info["format"]["duration"])-count*d/n) < .0001
        w, h = video["width"], video["height"]
        assert (w, h) == (m["frame"]["width"], m["frame"]["height"])
        indices = [i for i, f in enumerate(m["frames"]) if i and f["camera"] != m["frames"][i-1]["camera"]]
        assert indices and all(frames[i]["key_frame"] for i in indices)
        print("cuts at output frames", indices, "of", count, flush=True)
        pictures = {i+j for i in indices for j in (-1, 0, 1)} | {0, count-1}
        pictures |= {i for i, f in enumerate(m["frames"]) if abs(f["tick"]-1200)<.6}
        process = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-threads", "1", "-i", str(file),
                                    "-map", "0:v:0", "-fps_mode", "passthrough", "-pix_fmt", "rgb24",
                                    "-f", "rawvideo", "pipe:1"], stdout=subprocess.PIPE)
        errors, offsets = [], []
        try:
            for i, (f, meta) in enumerate(zip(frames, m["frames"])):
                pix = process.stdout.read(w*h*3)
                assert len(pix) == w*h*3
                picture = Image.frombytes("RGB", (w, h), pix)
                source = Image.open(io.BytesIO(z.read(f"frames/{i:06}.png"))).convert("RGB")
                mae = np.abs(np.asarray(source, dtype=np.int16)-np.asarray(picture, dtype=np.int16)).mean()
                errors.append(float(mae))
                offsets.append(abs(float(f["best_effort_timestamp_time"])-i*d/n))
                assert meta["index"] == i and meta["pts"] == [i*d, n]
                if i in pictures:
                    picture.thumbnail((640, 360))
                    picture.save(folder / f"{tier}-decode-{i:04}.jpg", quality=95)
            assert not process.stdout.read()
            assert process.wait() == 0
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
        print(tier, video["codec_name"], "max timestamp error", max(offsets), "RGB MAE median / max",
              float(np.median(errors)), max(errors), flush=True)
        assert max(offsets) <= .000051
        assert max(errors) < 8
        summary = dict(file=file.name, cuts=indices, picture_mae=errors, offsets=offsets,
                       lag=peaks, correlation=similarity, frames=count, samples=sound["samples"])
        (folder / (tier+"-decode.json")).write_text(json.dumps(summary))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("tiers", nargs="*", default=["gl", "gpu"])
    args = parser.parse_args()
    for backend in args.tiers:
        check(args.directory, backend)
