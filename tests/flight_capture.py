"""Check the recorded flight on disk, independent of the page and renderer.

Use with web/test/flight-capture.mjs. The isolated test holds the camera on a
stationary stack until ignition. Only the rocket bus reaches the recorder.
"""
import argparse
import json
from pathlib import Path
import subprocess as sp

import numpy as np


def media(*args):
    task = sp.run(args, capture_output=True, check=True)
    assert not task.stderr.strip(), task.stderr.decode()
    return task.stdout


def examine(folder, tag):
    info = json.loads((folder / f'{tag}-movie.json').read_text())
    file = str(folder / (tag + '-clip' + Path(info['movie']).suffix))
    probe = json.loads(media(
        'ffprobe', '-v', 'error', '-show_streams', '-show_packets', '-of', 'json', file))
    streams = {s['codec_type']: s for s in probe['streams']}
    assert len(probe['streams']) == 2
    v, a = streams['video'], streams['audio']
    assert [v['width'], v['height']] == info['resolution']
    assert a['channels'] == 2 and int(a['sample_rate']) == 48000

    def packets(kind):
        times = np.array([float(p['pts_time']) for p in probe['packets']
                          if p['stream_index'] == streams[kind]['index']])
        assert len(times) > 20 and np.all(np.diff(times) > 0), (kind, times)
        return times

    def decode(*args):
        return media('ffmpeg', '-v', 'error', '-threads', '1', '-i', file, *args, '-')

    video_pts, audio_pts = packets('video'), packets('audio')
    frames = np.frombuffer(decode(
        '-map', '0:v:0', '-vf', 'scale=180:112', '-fps_mode', 'passthrough',
        '-enc_time_base', 'demux', '-f', 'rawvideo', '-pix_fmt', 'rgb24'), np.uint8
    ).reshape(-1, 112, 180, 3)
    stereo = np.frombuffer(decode(
        '-map', '0:a:0', '-ar', '48000', '-ac', '2', '-f', 'f32le'), np.float32
    ).reshape(-1, 2)
    assert len(frames) == len(video_pts)
    assert frames.std((1, 2, 3)).min() > 5, 'Blank frame'
    levels = np.abs(stereo).max(axis=0)
    assert np.all((levels > .01) & (levels < 1)), levels
    # Median backdrop excludes the first key frame's compression noise.
    apron = frames[:, 84:104, 53:123].astype(float)
    delta = np.abs(apron - np.median(apron[:20], 0)).mean((1, 2, 3))
    flash = float(video_pts[np.flatnonzero(delta > 10)[0]])
    audio_start = float(a.get('start_time', audio_pts[0]))
    roar = audio_start + np.flatnonzero(np.abs(stereo).max(axis=1) > .001)[0] / 48000
    distance_delay = info['path'][14]
    trace = info['meter']
    game_delay = (trace['first'] - trace['start']) / info['audio']['rate']
    end = audio_start + len(stereo) / 48000
    wall = info['stop'] - info['startTime']
    print(f"{tag} {v['codec_name']} {v['width']}x{v['height']} {len(video_pts)} frames,"
          f" {a['codec_name']} {len(stereo)} stereo samples, peak {levels.max():.3f}")
    print(f"Flash {flash:.4f}s, roar {roar:.4f}s, lag {roar-flash:.4f}s,"
          f" path {distance_delay:.4f}s, worklet {game_delay:.4f}s")
    print(f"Last picture {video_pts[-1]:.4f}s, audio ends {end:.4f}s, wall {wall:.4f}s,"
          f" largest frame interval {np.diff(video_pts).max():.4f}s")
    assert abs(flash + info['met']) < .15
    assert 0 < distance_delay and abs(game_delay - distance_delay) < .055
    assert abs((roar - flash) - distance_delay) < .100
    assert abs(video_pts[-1] - end) < .15
    assert abs(wall - end) < .15 and abs(wall - video_pts[-1]) < .15


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('tags', nargs='*', default=['gl', 'gpu'])
    args = parser.parse_args()
    for tag in args.tags:
        examine(args.folder, tag)
