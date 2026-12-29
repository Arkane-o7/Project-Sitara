"""Verify Director WAVs outside the browser from measured profiles and recording metadata."""
import argparse
from fractions import Fraction
import io
import json
import math
from pathlib import Path
import wave
from zipfile import ZipFile

import numpy as np


def arrival(state):
    # Independent fixed-point travel time, rotating model-local ENU at the pad.
    x, y, z = state["range"]["optical"]["pier"]
    c, s = math.cos(state["railYaw"]), math.sin(state["railYaw"])
    d = (c*x-s*y, s*x+c*y, z)
    sound = state["padSound"]
    t = math.hypot(*d)/sound
    for _ in range(10):
        t = math.hypot(*(dist-w*t for dist, w in zip(d, state["padWind"])))/sound
    return t


def inspect(path, *, ambience=True, audible=True):
    stems = {}
    with ZipFile(path) as z:
        assert z.testzip() is None
        m = json.loads(z.read("manifest.json"))
        p = json.loads(z.read("project.sitara-film"))
        assert p["listener"] == m["listener"]
        assert p["speeds"] == m["speeds"] and p["cuts"] == m["cuts"]
        start, end = m["start"], m["end"]
        assert [start, end] == [p["output"]["start"], p["output"]["end"]]
        n, d = m["frame"]["fps"]
        duration = sum(Fraction(1, 20) / Fraction(
            str(next(k["rate"] for k in reversed(p["speeds"]) if k["tick"] <= tick))
        ) for tick in range(start, end))
        length = Fraction(math.ceil(duration*n/d)*d, n)
        samples = math.floor(length*48000 + Fraction(1, 2))
        assert m["samples"] == samples
        active = math.floor(duration*48000 + Fraction(1, 2))
        for record in m["tracks"]:
            name = record["name"]
            with wave.open(io.BytesIO(z.read(name+".wav"))) as file:
                assert file.getnframes() == record["samples"] == samples
                assert file.getframerate() == 48000 and file.getnchannels() == 2 and file.getsampwidth() == 2
                x = np.frombuffer(file.readframes(samples), dtype="<i2").reshape((-1, 2))
                assert max(abs(int(x.min())), abs(int(x.max()))) / 32768 == record["peak"] < 1
                assert not np.any(x[active:]) and record["padding"] == samples-active
                stems[name] = x
        assert sorted(stems) == ["ambience", "breathing", "engines", "mix", "radio", "structure", "vent"]
        assert bool(np.any(stems["mix"])) == audible
        assert bool(np.any(stems["ambience"])) == ambience
    return m, stems


def check(folder, tier):
    def load(name):
        return inspect(folder / f"{tier}-{name}.zip")

    original = json.loads((folder / f"{tier}-start.json").read_bytes())
    delay = arrival(original)
    single, fixed = load("single")
    assert len(single["cuts"]) == 1
    for name, speed in [("cut", 1), ("slow", .5), ("fast", 2)]:
        m, tracks = load(name)
        assert m["listener"] == "range" and len(m["cuts"]) == 3
        assert not np.any(tracks["breathing"]) and not np.any(tracks["structure"])
        if speed == 1:
            for key, x in fixed.items():
                assert np.array_equal(x, tracks[key]), f"{key} changed at a fixed microphone cut"
        t0 = next(e["sample"] for e in m["events"] if e["kind"] == "ignition")
        assert t0 == 4800
        motion = np.nonzero(tracks["engines"])[0]
        assert len(motion) > 100
        err = motion[0] - (4800 + 48000*delay/speed)
        assert abs(err) <= 2, err
        print(tier, name, "solver", round(delay, 9), "arrival sample", motion[0], "error", round(err, 3))
    seat, cabin = load("seat")
    assert seat["listener"] == "cabin"
    assert seat["changes"][0]["cabin"] == 2
    assert np.any(cabin["structure"]) and np.any(cabin["breathing"]) and np.any(cabin["vent"])
    move, moving = load("move")
    assert move["listener"] == "camera"
    assert move["frame"]["fps"] == [24000, 1001]
    assert [c["sample"] for c in move["changes"]] == [0, 9600]
    engines = moving["engines"]
    assert np.any(engines[:9500]) and not np.any(engines[9600:19200])
    assert np.any(engines[20400:])
    print(tier, "fixed mix invariant, cabin vibration, breathing, vent and moving cut verified")
    return fixed


def crew(folder, tier):
    # The native pilot independently establishes these event ticks in film-crew.
    result = {}
    for name, event, tick in [("charge", "suit-test", 503), ("relief", "suit-pass", 1715),
                              ("fan", "suit-ventilation", 2050), ("handover", "crew-van", 2200)]:
        path = folder / f"{tier}-{name}.zip"
        m, tracks = inspect(path, ambience=name in ("fan", "handover"))
        assert m["listener"] == "camera"
        origin = (tick - m["start"])*2400
        assert {e["sample"] for e in m["events"] if e["kind"] == event} == {origin}
        assert not np.any(tracks["structure"]) and not np.any(tracks["engines"])
        assert np.any(tracks["breathing"])
        vent, fan = tracks["vent"], tracks["ambience"]
        if name == "charge":
            assert not np.any(vent[:origin])
            assert np.any(vent[origin:origin+2400])
        if name == "relief":
            assert np.any(vent[:origin]) and np.any(vent[origin:])
        if name == "fan":
            # The relief tap closes at tick 2049. All three ventilators spin
            # up after 2050 and are running when the travel equipment is ready.
            assert np.any(vent[:origin-2400]) and not np.any(vent[origin:])
            assert not np.any(fan[:origin]) and np.any(fan[origin+2400:])
            sample = fan[(2112-m["start"])*2400:(2138-m["start"])*2400].astype(float).mean(axis=1)
            spectrum = np.abs(np.fft.rfft(sample*np.hanning(len(sample))))
            freq = np.fft.rfftfreq(len(sample), 1/48000)
            floor = np.median(spectrum[(freq > 270) & (freq < 330)])
            for expected in (344, 350, 356):
                assert max(spectrum[np.abs(freq-expected)<1]) > floor*5
        if name == "handover":
            assert not np.any(vent[:origin]) and np.any(vent[origin:])
            assert [c["sample"] for c in m["changes"]] == [0, origin]
            assert not np.any(tracks["breathing"][origin:])
        print(tier, name, "event", origin, "samples", m["samples"], "max", int(abs(tracks["mix"]).max()))
        for key, waveforms in tracks.items():
            result[name + "/" + key] = waveforms
    return result


def radio(folder, tier):
    result = {}
    for name in ("receiver", "muted", "orbital"):
        path = folder / f"{tier}-{name}.zip"
        cabin = name != "orbital"
        m, tracks = inspect(path, ambience=cabin, audible=cabin)
        if not cabin:
            assert not any(np.any(v) for v in tracks.values()), "External vacuum"
        assert m["listener"] == ("camera" if name == "orbital" else "cabin")
        assert m["gains"][4] == (0 if name == "muted" else 1)
        event = {e["kind"]: e["sample"] for e in m["events"]}
        opening, request = event["signal-acquired"], event["call-received"]
        assert opening == 4*2400 and request == 9*2400
        assert event["readback-sent"] == request
        receiver = tracks["radio"]
        if name == "receiver":
            assert not np.any(receiver[:opening])
            assert np.any(receiver[opening:opening+100])
            # The link opens once. The delivered request at +250 ms
            # adds two bursts even if readback is automatic that tick.
            for start in (opening, request, request+round(.233*48000)):
                burst = receiver[start+4800:start+9600, 0].astype(float)
                hz = np.fft.rfftfreq(len(burst), 1/48000)
                spectrum = abs(np.fft.rfft(burst*np.hanning(len(burst))))
                # A 39 Hz phase modulation at this depth puts the largest
                # pair of sidebands at ±5 times the modulation frequency.
                left = (hz >= 910) & (hz <= 940)
                right = (hz >= 1300) & (hz <= 1330)
                for band in (left, right):
                    assert spectrum[band].max() > .7*spectrum.max()
                    assert spectrum[band].max() > 50*np.median(spectrum)
                carrier = np.arange(4800, 9600) / 48000 - .064
                phase = 2*np.pi*1120*(carrier+.0009*np.sin(2*np.pi*39*carrier))
                assert np.corrcoef(burst, np.sin(phase))[0, 1] > .80
            assert not np.any(receiver[request+14*2400:])
            assert np.array_equal(receiver[:, 0], receiver[:, 1])
        else:
            assert not np.any(receiver), name
        for key, x in tracks.items():
            result[name + "/" + key] = x
        print(tier, name, opening, request, "peak", int(np.abs(receiver).max()))
    for key in tracks:
        same = np.array_equal(result["receiver/"+key], result["muted/"+key])
        assert same == (key not in ("mix", "radio")), key
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--crew", action="store_true")
    mode.add_argument("--radio", action="store_true")
    parser.add_argument("tiers", nargs="*", default=["gl", "gpu"])
    args = parser.parse_args()
    first = None
    for tier in args.tiers:
        tracks = (radio if args.radio else crew if args.crew else check)(args.directory, tier)
        if first:
            for k, v in first.items():
                assert np.array_equal(v, tracks[k]), k
            print("Communications WAVs identical across rendering backends" if args.radio else
                  "Room WAVs identical across rendering backends" if args.crew else
                  "Fixed location WAVs identical across rendering backends")
        first = tracks


if __name__ == "__main__":
    main()
