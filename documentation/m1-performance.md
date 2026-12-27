# M1 · Packaged flight performance

27 December 2026 · Q03, Q09, Q24, Q32, Q33 and Q40

**Pass** for active flight on this Mac. **Fail** for the strict whole-session stall check. In one of 30 timed flights the F5 action took a 158.38 ms frame. Retain the sample. The playable baseline is [the four controller flights](m1-demonstrations.md) at `playable-m1-flights-01` (`2fbb7c8`). These measurements precede the habitat and array changes.

## Reproduce

Use that build and both matching pilots with this checkpoint's `tools/flight_bench.py`, `tools/frame_report.py`, `tools/desktop.py`, `tests/flight_matrix.py` and `tests/demonstration.py`. For a later revision, rebuild all three targets together under a new archive name. Run at the repository root. The archive is a local Unreal Development build. The benchmark uses a private flight library. For manual play run `python3 tools/desktop.py --packaged --archive artifacts/package/isolated`, follow the [controller route](m1-demonstrations.md), close the map, press 1 for normal time, watch the exterior for six minutes and press F5.

```sh
python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo watch --size 1920x1080 --offscreen
for stage in proof time; do
  python3 tools/flight_bench.py "$stage" --archive artifacts/package/isolated --offscreen
done
for stage in proof time; do
  python3 tools/flight_bench.py "$stage" --archive artifacts/package/isolated --offscreen --coast
done
folder=artifacts/package/checks/isolated/offscreen
python3 tests/flight_matrix.py "$folder" --measurements
python3 tools/frame_report.py "$folder" --flights-only
python3 tools/frame_report.py "$folder"
```

### Conditions

- Rehearsal `gaganyaan.rehearsal.01` revision 1, seed 271226, model `9c0182d9f84e`. Executable SHA-256 `147c580064cab691a6f9719b6cb892b501e99efe2a72761e4c853d36838ace53`. Linked core archive identified by `11ae31fdef5e4998e78db6e1bf516f9b7a7d634662169597ecdbfc00d87bc17e`.
- Mac arm64, M4 Max, 14 CPU and 32 GPU cores, 36 GiB unified RAM, AC power. macOS 27.3 build 26C62 with its Metal 4 driver. Displays 3024 × 1964 Retina and 1920 × 1080. UE 5.9.0-61469031, Clang 17.0.0. Development with `-LLM`, muted mixer and instrumented game loop.
- Each active view was measured on the render thread. Native High 1920 × 1080 and Low 1280 × 720, internal and output equal. Metal offscreen rendering excludes display presentation. First capture passes and timed passes are separate. Timings use warmed assets, three fresh processes per route and tier with no screenshots. Some low-priority development and tests ran on this machine. This was not an idle lab.
- `visit` and `arc` have a 30 Hz input clock. `manual`, `hold` and `watch` have 60 Hz. One extra `visit` capture used 144 Hz. The solver advances on its own 20 Hz ticks. The driver feeds a fixed time per active update, holds at input checkpoints and keeps fractions in the time budget. No missing command, event or simulation tick was detected in checkpoint comparisons. Maximum accumulated budget 0.04848 s. Interactive wall-clock catch-up requires a separate test.

### How to read the table

FPS uses total completed views divided by sampled seconds across runs. Each other time column in ms shows the highest **per-run** value for that statistic. Percentiles use nearest rank. Maximum memory is the process peak in GiB sampled every 60 frames. Stalls are counts. Rows overlap. Each `session` includes `active` plus `actions`, with `startup` separate. These and the individual scenes use four standard routes. `long` rows cover the full extended visit and `watch` isolates the 21,600 active frames each run spent at 1× after closing the map. `coast` covers only the few exterior samples at the end of short routes.

Frames are game-loop intervals. Render counts are differences of the render-thread post-view counter. Game, Render and GPU are p95 of the most recent engine cycle counters, which can overlap and lag. Core is p95 of the timed simulation advance within each frame, excluding the client and other simulation queries. Menu processing and file I/O stay in `actions`. No interpolated duplicates are counted toward rendered FPS.
| Tier | Workload | Runs | Frames | FPS | Median | p95 | p99 | Max | Game | Render | GPU | Core | GiB | >100 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| high | active | 12 | 97659 | 145.1 | 6.92 | 12.01 | 13.96 | 70.27 | 5.36 | 11.44 | 7.58 | 0.20 | 3.28 | 0 |
| high | actions | 12 | 3024 | 143.3 | 7.22 | 12.09 | 29.95 | 40.40 | 4.11 | 11.83 | 7.88 | 0.00 | 3.28 | 0 |
| high | session | 12 | 100683 | 145.0 | 6.94 | 12.01 | 14.12 | 70.27 | 5.32 | 11.46 | 7.59 | 0.09 | 3.28 | 0 |
| high | startup | 12 | 336 | 209.5 | 4.04 | 9.49 | 11.26 | 11.26 | 5.58 | 10.89 | 24.44 | 0.00 | 2.64 | 0 |
| high | walk | 6 | 6975 | 119.1 | 9.35 | 13.40 | 19.15 | 33.33 | 3.80 | 13.40 | 8.57 | 0.00 | 2.85 | 0 |
| high | inspection | 6 | 798 | 156.7 | 7.17 | 8.67 | 10.91 | 10.91 | 3.23 | 8.54 | 5.15 | 0.00 | 2.85 | 0 |
| high | cabin | 9 | 5124 | 139.6 | 7.04 | 12.84 | 13.76 | 19.25 | 5.18 | 12.89 | 6.92 | 0.01 | 2.86 | 0 |
| high | control | 3 | 7830 | 130.8 | 7.87 | 9.18 | 10.16 | 12.27 | 5.80 | 9.24 | 8.50 | 0.00 | 2.74 | 0 |
| high | countdown | 12 | 3843 | 113.9 | 10.54 | 12.88 | 13.63 | 17.45 | 3.57 | 12.93 | 8.13 | 0.01 | 2.86 | 0 |
| high | liftoff | 12 | 13500 | 127.0 | 8.57 | 12.31 | 13.38 | 13.82 | 5.12 | 12.29 | 8.56 | 0.01 | 2.86 | 0 |
| high | separation | 12 | 14493 | 157.4 | 6.72 | 10.25 | 10.71 | 22.57 | 5.63 | 10.21 | 7.07 | 0.02 | 3.28 | 0 |
| high | ascent | 12 | 23388 | 164.7 | 6.56 | 8.06 | 8.99 | 70.27 | 4.36 | 8.02 | 6.97 | 0.09 | 3.28 | 0 |
| high | transfer | 9 | 19170 | 172.9 | 6.08 | 7.73 | 8.84 | 30.10 | 4.54 | 7.73 | 4.94 | 0.43 | 3.28 | 0 |
| high | map | 9 | 2493 | 89.9 | 12.27 | 15.85 | 19.08 | 60.08 | 14.74 | 14.53 | 8.27 | 1.04 | 3.28 | 0 |
| high | coast | 9 | 45 | 222.5 | 4.95 | 7.47 | 7.47 | 7.47 | 3.75 | 7.46 | 4.94 | 0.83 | 3.28 | 0 |
| high | watch | 3 | 64800 | 150.1 | 7.58 | 12.09 | 17.51 | 63.27 | 4.17 | 12.27 | 6.23 | 0.01 | 2.87 | 0 |
| high | long active | 3 | 98853 | 139.5 | 7.46 | 12.34 | 16.73 | 63.27 | 4.28 | 12.32 | 7.30 | 0.02 | 2.87 | 0 |
| high | long actions | 3 | 912 | 123.2 | 7.29 | 14.87 | 23.96 | 43.95 | 3.56 | 14.65 | 8.51 | 0.00 | 2.87 | 0 |
| high | long session | 3 | 99765 | 139.3 | 7.46 | 12.38 | 16.74 | 63.27 | 4.28 | 12.34 | 7.32 | 0.02 | 2.87 | 0 |
| high | long startup | 3 | 84 | 235.0 | 3.73 | 8.78 | 9.12 | 9.12 | 5.16 | 8.88 | 24.37 | 0.00 | 2.66 | 0 |
| low | active | 12 | 97659 | 236.4 | 4.57 | 7.14 | 9.90 | 16.78 | 4.05 | 6.28 | 4.01 | 0.10 | 2.68 | 0 |
| low | actions | 12 | 3024 | 223.1 | 4.98 | 7.60 | 12.96 | 16.81 | 3.29 | 7.45 | 6.30 | 0.00 | 2.69 | 0 |
| low | session | 12 | 100683 | 236.0 | 4.57 | 7.35 | 9.93 | 16.81 | 4.05 | 6.28 | 4.04 | 0.06 | 2.69 | 0 |
| low | startup | 12 | 336 | 192.6 | 6.63 | 9.58 | 10.07 | 10.07 | 3.79 | 10.23 | 23.03 | 0.00 | 2.52 | 0 |
| low | walk | 6 | 6975 | 254.1 | 4.03 | 8.33 | 9.67 | 12.06 | 2.68 | 8.36 | 3.80 | 0.00 | 2.66 | 0 |
| low | inspection | 6 | 798 | 252.7 | 4.07 | 5.04 | 6.26 | 6.26 | 2.56 | 5.00 | 3.53 | 0.00 | 2.64 | 0 |
| low | cabin | 9 | 5124 | 242.3 | 4.14 | 8.67 | 8.97 | 9.78 | 3.65 | 8.60 | 4.06 | 0.01 | 2.66 | 0 |
| low | control | 3 | 7830 | 174.8 | 5.83 | 6.60 | 7.05 | 8.29 | 4.60 | 6.64 | 4.50 | 0.00 | 2.60 | 0 |
| low | countdown | 12 | 3843 | 205.8 | 4.98 | 5.94 | 6.53 | 7.22 | 2.54 | 5.86 | 3.90 | 0.00 | 2.66 | 0 |
| low | liftoff | 12 | 13500 | 221.8 | 4.79 | 5.91 | 6.42 | 7.36 | 2.77 | 5.90 | 3.90 | 0.01 | 2.67 | 0 |
| low | separation | 12 | 14493 | 246.9 | 4.90 | 5.83 | 6.22 | 10.91 | 3.68 | 5.82 | 3.88 | 0.02 | 2.67 | 0 |
| low | ascent | 12 | 23388 | 265.7 | 4.32 | 5.23 | 5.85 | 16.78 | 2.93 | 5.21 | 3.66 | 0.05 | 2.67 | 0 |
| low | transfer | 9 | 19170 | 286.4 | 3.70 | 4.40 | 5.02 | 6.85 | 2.63 | 4.38 | 3.10 | 0.22 | 2.67 | 0 |
| low | map | 9 | 2493 | 107.7 | 9.56 | 10.98 | 11.79 | 12.15 | 10.98 | 6.18 | 6.19 | 0.75 | 2.68 | 0 |
| low | coast | 9 | 45 | 265.3 | 4.43 | 4.91 | 4.91 | 4.91 | 2.80 | 4.94 | 4.50 | 0.74 | 2.68 | 0 |
| low | watch | 3 | 64800 | 270.8 | 3.74 | 6.34 | 7.06 | 55.15 | 2.86 | 6.34 | 3.66 | 0.01 | 2.69 | 0 |
| low | long active | 3 | 98853 | 242.6 | 4.23 | 8.05 | 10.21 | 55.15 | 2.97 | 7.84 | 4.41 | 0.01 | 2.69 | 0 |
| low | long actions | 3 | 912 | 187.4 | 6.02 | 13.64 | 18.10 | 158.38 | 2.37 | 12.79 | 6.28 | 0.00 | 2.69 | 1 |
| low | long session | 3 | 99765 | 242.0 | 4.24 | 8.08 | 10.25 | 158.38 | 2.97 | 7.87 | 4.43 | 0.01 | 2.69 | 1 |
| low | long startup | 3 | 84 | 201.0 | 5.03 | 8.98 | 9.23 | 9.23 | 5.27 | 9.21 | 5.87 | 0.00 | 2.53 | 0 |

## Findings

- **Pass, active flight.** Both tiers met their 16.7 / 33.3 ms medians and 1.25× p95 ceilings. No active sample exceeded 100 ms. High's map used up to 14.74 ms game-thread p95. It merits profiling before adding more tracks. The Low tier stays below the initial process budget here. Its RHI texture counter peaked at 201,256,960 bytes. High reached 376,493,056. The separate local-memory counter always returned zero. Metal resource residency is unmeasured.
- **Fail, actions.** In `watch-60-low-1280x720-run2/frames.csv`, point 74, tick 185300, frame 33272, the F5 menu had 158.38 ms wall time, 157.89 game, 3.23 render, 2.57 GPU and zero simulation advance. The same action peaked at 6.96 and 7.42 ms in the adjacent Low repeats. The maximum in the other 27 flights was 15.13 ms. The file was verified and played back. F5 performs synchronous serialization, write, full flush, readback and rename. This trace cannot attribute the delay to any one step. Instrument these operations before changing durability. `frame_report.py` rejects the full sample, marking both rows that include this single event.
- **Variation above 10%.** High first visit active medians were 5.86, 6.55 and 6.92 ms with render-thread means 6.42, 7.08 and 7.42. Low first visit p95 ranged from 6.42 to 7.14 ms. The long steady exterior had High p95 7.76, 7.35 and 12.09 with mean game time 2.11, 2.15 and 2.12 and mean render time 6.16, 5.78 and 8.01. Low p95 was 4.42, 4.67 and 6.34. Same binaries, inputs, sampling and output sizes. The third run slowed mainly on the rendering side. No thermal warning was observed when checked. These measurements cannot isolate scheduler, GPU contention or power limits. Use repeated camera tracks and an idle machine for comparisons.
- **Memory.** Six exterior intervals lasted 74–173 real seconds. High first-quarter medians were 2834–2838 MiB and final medians 2807–2810. Low went from 2707–2745 to 2707–2718. Low run 3 rose by about half a MiB end to end with a larger temporary second-quarter increase. No sustained linear growth is apparent over the four quarters. This is a short observation. Repeat with the full multi-day mission.
- **Load.** UE startup reported 1.56–2.20 s across these launches. Package 955,712,914 bytes by file size, main UCAS 267,891,696 bytes. Vehicle High/Low streams 10,787,483 / 4,584,384 bytes, pad 6,965,597 / 4,056,182, terrain 1,240,216 / 339,676. A cold machine start, time to first interactive frame, actual Windows hardware, Ultra and Cinematic remain untested.
- **Pass, state.** Negative comparisons rejected damaged evidence and the original passed. Six timed coasts and the Low proof matched the High proof at 49 hashes and in the entire saved recording. The spacecraft moved 2,744,974 m in inertial chord distance from ticks 178100 to 185300. Clock advanced 360 seconds. The exterior remains visible and the horizon drops out of the frame. The final silhouette loses contrast in shadow. Both samples still have the pre-correction service module. Reframe and compare after the wing rebuild.
- **Local evidence.** See `artifacts/pass/{watch.jpg,short.log,report.log,matrix.log}`, the two measurements CSV files in the benchmark folder, and each run's `machine.json`, `profile.json`, `probe.log`, `frames.csv`, `views.jsonl`, `events.json`, `warnings.json` and `final.sitara`. Retain captures separately from timing. No third-party material added.

### Windowed regression

Repeat `python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo manual --size 1280x720 --low`, then `hold` at that size and `manual` at 1920x1080 without `--low`. All three completed with native and WASM playback. Low manual and High manual had 83 observations, 40 events and 53 hashes each. Low hold had 69 observations, 53 events and 45 hashes. Every saved recording and named hash matched its corresponding offscreen proof. No unexplained stop in these repeats. The earlier cause remains undetermined. Viewport input isolation applies only during automated demonstrations.

The windowed Low hold capture shows a stopped count with a live feed. At separation the lit stack clears the lower-left edge and both final reports show verified orbit. The two manual runs show the expected pad framing and visible Earth limb. See `artifacts/package/checks/isolated/proof-*.log` and `artifacts/pass/window{,-high}.jpg`. These capture runs establish functionality only.
