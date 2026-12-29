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

from check_film_frames import exposure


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
    assert similarity, "Expected a non-silent reference mix for this rehearsal"
    print("lag per second, samples", peaks, "correlation min", min(similarity), flush=True)
    assert max(abs(i) for i in peaks) <= 2
    assert all(math.isfinite(s) and .8 < s <= 1.000001 for s in similarity)
    return peaks, similarity


def check(folder, tier, splashdown=False, departure=False, shutter=0, yard=False):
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
        assert sound["frame"].get("shutter", 0) == shutter
        if shutter:
            assert sorted(t["name"] for t in sound["tracks"]) == [
                "ambience", "breathing", "engines", "mix", "radio", "structure", "vent"]
            for track in sound["tracks"]:
                name = track["name"]+".wav"
                assert z.getinfo(name).CRC == track["crc"]
                assert z.getinfo(name).file_size == 44+4*sound["samples"]
        mix = z.read("mix.wav")
        peaks, similarity = decode_audio(file, mix, sound["samples"])
        if yard:
            assert not departure and not splashdown and sound["listener"] == "camera"
            assert sound["samples"] == 288000
            assert [c["sample"] for c in sound["changes"]] == [0, 122400]
            assert not any(z.read("engines.wav")[44:])
            assert not any(z.read("breathing.wav")[44:])
            assert any(mix[44:])
        if departure:
            assert not splashdown and sound["listener"] == "camera"
            assert sound["samples"] == 288000
            assert [c["sample"] for c in sound["changes"]] == [0, 24000, 240000]
            cut = 44+4*240000
            vent, breath = z.read("vent.wav"), z.read("breathing.wav")
            assert not any(vent[44:cut]) and any(vent[cut:])
            assert any(breath[44:cut]) and not any(breath[cut:])
            assert not any(z.read("engines.wav")[44:])
            assert any(z.read("ambience.wav")[44:cut])
        if splashdown:
            assert sound["listener"] == "camera"
            assert sound["samples"] == 336000
            assert z.read("ambience.wav") == mix
            for track in ("engines", "vent", "structure", "breathing"):
                assert not any(z.read(track+".wav")[44:]), track
            hit, = [e for e in sound["events"] if e["kind"] == "splashdown"]
            assert hit["sample"] == 48000
            pcm = np.frombuffer(mix[44:], dtype="<i2").astype(np.float64)
            # 100 ms stereo blocks. The wide chase camera hears the spray
            # after contact. A continuous wind bed alone must fail.
            rms = np.sqrt(np.square(pcm.reshape(-1, 9600)).mean(axis=1))
            loudest = int(np.argmax(rms))
            bed = float(np.median(rms[:10]))
            assert 12 <= loudest <= 18 and 0 < bed < rms[loudest]/2
            assert np.median(rms[-8:]) < rms[loudest]/2
            print("splash peak block", loudest, "relative to contact (ms)", (loudest-10)*100)
    with ZipFile(folder / (tier+"-frames.zip")) as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        for k in ("source", "events", "speeds", "frame", "start", "end", "cuts"):
            assert m[k] == sound[k], k
        assert len(m["events"]) == len(set(e["index"] for e in m["events"]))
        event, tick = (("turnback-stop", 114950) if yard else ("crew-van", 2200) if departure else
                       ("splashdown", 5106282) if splashdown else ("ignition", 1200))
        assert sum(e["kind"] == event for e in m["events"]) == 1
        assert m["start"] <= tick <= m["end"]
        n, d = m["frame"]["fps"]
        count = len(frames)
        assert count == m["count"] == len(m["frames"])
        assert abs(float(info["format"]["duration"])-count*d/n) < .0001
        w, h = video["width"], video["height"]
        assert (w, h) == (m["frame"]["width"], m["frame"]["height"])
        indices = [i for i, f in enumerate(m["frames"]) if i and f["camera"] != m["frames"][i-1]["camera"]]
        if yard:
            assert indices == [], "the junction cut deliberately reuses the same camera"
            indices = [i for i, f in enumerate(m["frames"]) if i and f["shot"] != m["frames"][i-1]["shot"]]
            assert indices == [62]
            assert m["frames"][61]["tick"] < tick <= m["frames"][62]["tick"]
        assert indices and all(frames[i]["key_frame"] for i in indices)
        if shutter:
            # These export fixtures use normal source speed throughout.
            assert all(s["rate"] == 1 for s in m["speeds"])
            limits = {m["end"]} | {c["tick"] for c in m["cuts"]} | {int(e["tick"]) for e in m["events"]}
            for meta in m["frames"]:
                start = meta["tick"]
                assert abs(start-(m["start"]+20*meta["index"]*d/n)) < 1e-7
                boundary = min(t for t in limits if t > start)
                held = meta["exposure"].get("holdAt", boundary)
                exposure(meta, shutter, n/d, 1, min(held, boundary))
        if departure:
            assert indices == [12, 120]
            assert m["frames"][119]["source"] == [2199, 2199]
            assert m["frames"][121]["source"] == [2200, 2201]
        print("cuts at output frames", indices, "of", count, flush=True)
        pictures = {i+j for i in indices for j in (-1, 0, 1)} | {0, count-1}
        pictures |= {i for i, f in enumerate(m["frames"]) if abs(f["tick"]-tick)<.6}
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
    parser.add_argument("--splashdown", action="store_true", help="check the night recovery camera cut")
    parser.add_argument("--departure", action="store_true", help="check cuts from the suit station to the van")
    parser.add_argument("--yard", action="store_true", help="inspect a ground cut using the same camera twice")
    parser.add_argument("--shutter", type=int, default=0, choices=(0, 90, 180, 270, 360))
    args = parser.parse_args()
    for backend in args.tiers:
        check(args.directory, backend, args.splashdown, args.departure, args.shutter, args.yard)
