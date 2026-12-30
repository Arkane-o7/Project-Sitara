"""Check paired live captures before joining them. No video is a source of state."""
from itertools import groupby
from pathlib import Path
import json
import subprocess
import sys


def check_movie(movie, count):
    info = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,nb_frames,r_frame_rate", "-of", "json", movie])
    track, = json.loads(info)["streams"]
    assert (track["width"], track["height"], track["nb_frames"], track["r_frame_rate"]) == (
        1280, 720, str(count), "20/1"), track


def compare(before, after, tier, insert):
    a, b = (json.loads((root / (tier + ".json")).read_text()) for root in (before, after))
    count = 240 if insert else 1029
    movie = tier + ".mp4" if insert else "Sitara-Flight" + ("-Low" if tier == "gl" else "") + ".mp4"
    for folder in before, after:
        check_movie(folder / movie, count)
    assert len(a) == len(b) == count
    for p, q in zip(a, b):
        # The new directed orbit deliberately changes only the optics and eye.
        changed = insert and p["name"] == "orbit"
        for field in p:
            if changed and field in ("optics", "eye"):
                continue
            assert p[field] == q[field], (tier, p["name"], p["tick"], field, p[field], q[field])
        if changed:
            assert p["eye"] != q["eye"] and p["optics"] != q["optics"]
    for name, frames in groupby(a, lambda p: p["name"]):
        ticks = [p["tick"] for p in frames]
        assert ticks == list(range(ticks[0], ticks[0] + len(ticks))), name
    print(tier, movie, count, "matched frames")


if __name__ == "__main__":
    if len(sys.argv) != 6:
        raise SystemExit("usage: mission_motion.py gpu|gl flightBefore flightAfter insertsBefore insertsAfter")
    selected = sys.argv[1]
    assert selected in ("gpu", "gl")
    old, new, first, last = map(Path, sys.argv[2:])
    compare(first, last, selected, True)
    compare(old, new, selected, False)
