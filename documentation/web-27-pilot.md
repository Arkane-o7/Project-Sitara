# Web-27 Pilot · 29 December 2026 UTC

[Fly](http://127.0.0.1:4363/flight.html) · [Low graphics](http://127.0.0.1:4363/flight.html?quality=low&backend=gl) · [Practice cutoff](http://127.0.0.1:4363/flight.html?practice=upper) · [First orbit](http://127.0.0.1:4363/flight.html?practice=orbit) · [Entry](http://127.0.0.1:4363/flight.html?practice=entry)

## Get flying

Extract the complete `.local/crew-loop/artifacts/package/Sitara-Web-27-Pilot.zip` on this Mac. Run `python3 serve_web.py` from the extracted folder. For Low use `python3 serve_web.py --low`. Keep the terminal open during play. The launcher uses Python 3.9 or newer and a loopback address. Use a browser with WebGL 2 or WebGPU. Keep the same browser profile and port for saves. Export a flight before moving between addresses.

From the main checkout the tested copy starts with `python3 .local/crew-loop/artifacts/verify/launch27-01/Sitara-Web-27-Pilot/serve_web.py --no-open --port 4363`. Follow a link above.

* **F** starts a launch. Use **R** to choose assistance. Steer with **W/S**, **A/D** and **Q/E**. Use **V** to take staging and **Enter** to release a ready stage. After upper ignition **V** hands you engine cutoff. Read [the pilot guide](piloting.md) for orbit controls.
* **P → 0 → Enter** puts you at the end of the upper burn. Watch the target orbit grow with **4**. Press **Enter** as speed error reaches zero, then **3** to coast. Repeat the [exercise](upper-cutoff.md) with an early cutoff. Check your low point and whether you complete a turn.
* **P → 1 → Enter**, **1**, then **N** starts the [return decision](return-map.md). Plan day three and use **4**. Move along the curve, select Landing, then return to orders with **N**. Cancel to try the earlier pass. A preview consumes no fuel. At splashdown compare where you touched down with the estimate.
* **P → 2 → Enter** starts [entry practice](entry-piloting.md). Tap **Q** three times. Fly it again with **R** at blackout. Compare distance from the recovery target and peak load.
* **F2** pauses for a photograph. **F3** starts or ends a movie while you fly. Read the capture warning if the browser falls behind. The PNG and movie omit the flight displays.

## Verify the local copy

The runtime came from `cadea6c692ca3fed8bf79bc95dd26c0931b886db` and model `62b83e9089d0`. The packaging checkpoint adds the new flight guides and tests. Generate the [inputs](../README.md) first. With both quiet holds and storage checked, run `python3 tests/browser_package.py`, `python3 tools/web_inputs.py` and `python3 tools/package_web.py NEW-NAME` in the development checkout. Reserve peak space for the temporary build, ZIP and extraction. Use a fresh name and a new port.

The local ZIP is 43,991,234 bytes. Its SHA-256 is `f7c2155c4702a14cb0d959278e94e12c749e3fe69a1d496096264bf5e0989d03`. Extracted 78 files, checked CRC and hashes, then checked all 65 site entries with both Mac launchers in verify-only mode. This archive is local only. Save the source, licences and recipes in Git.

## What ran on the extraction

Evidence is relative to `.local/crew-loop/artifacts/verify`. From web, set `BASE=http://127.0.0.1:4363` and a fresh `ART=../artifacts/verify/NAME` for each `node --experimental-strip-types test/FILE.mjs` below. Chrome 159 ran headless and muted on one 36 GB M4 Max Mac. Low was WebGL 2 at 1280×720 and High was WebGPU at 1920×1080 unless specified.

| Evidence | Test | Result |
| --- | --- | --- |
| launch27-red, check, 01 | browser_package.py, package_web.py | The first check caught the missing shortcut in the guide. Both guides now cover the exercise and map. Incomplete extracts were rejected. |
| launch27-02-package | package with INDEX pointing to the extracted build-info.json | Checked delivered scripts, pilot, coastline and pages, no outside requests. Opened, explored, boarded. Begin appeared in 477 and 476 ms at 1280×720. This excludes loading the pad. |
| launch27-02-upper, map | upper and return-chart with ONLY=gl,gpu,small,short | Cut, branched, saved, resumed and matched the native orbit. Reviewed return alternatives. Checked the map at 320×568 and 568×320. The day-three run predicted a 15.38 km miss at ignition and landed 14.73 km off target. |
| launch27-02-live | return-live | Pan, reset, cancel and back. One shore request. Both 39-interval samples had a 16.8 ms p95. |
| launch27-03, 04-photos, 07 | return-chart with ONLY=gl,gpu, then `python3 tests/return_photo.py artifacts/verify/launch27-04-photos` from the checkout | The first preview comparison included a UI gradient. Compared the unobscured central band, then every RGB pixel in the downloaded PNG with a full HUD-free frame. Exact on both paths. |
| launch27-06 | flight-capture, capture-controls and `python3 tests/flight_capture.py artifacts/verify/launch27-06-capture` | Tested lenses, silent recording, touch stop, resize, unavailable video and resumed control. Two live VP8/Opus launches had 234 and 232 frames at 1024×640 and 1280×720. The roar followed light by 338 ms against a 312 ms propagation estimate. Longest frame gaps were 51 and 97 ms. |
| launch27-08 | upper-live, entry-contact with ONLY=gl,gpu,short and entry-live at both desktop sizes | Simulated controller and remapped key cut at tick 17508. Both reached orbit at 176467. A 1.5 s interval near cutoff took 6.030 s. Entry branches reached 280.12 and 19.95 km off target with 3.59 and 3.21 g. Restored the original. Two 240-interval entry runs had a 16.7 ms p95. |
| launch27-08-launch-cadence | launch-cadence | Two normal-clock runs per backend, 752 intervals each at 60 Hz. Each advanced 12.45 flight seconds over 12.508–12.511 wall seconds. Worst callback spacing was 22.5 ms. |
| launch27-09 | return with ONLY=gpu and FLIGHT=../artifacts/verify/cryo18-day/native at 1280×720, plus `python3 tests/portable.py` | Flew from the orbit save through return, ship operations, all three transfers and the flight log at tick 5146158. Matched the native final position and velocity. The separate nominal, hold and early cutoff cases cross-loaded on native and Wasm with zero state-vector differences at the checked edges. See launch27-recovery.jpg. |

Browser callback timing cannot establish GPU or end-to-end latency. The clips show uneven delivery. A physical controller, low-end PC, phone, Windows package, long recordings, listening quality and UE parity all need independent tests. The [upper stage](../research/geometry.md) and [landing prediction](../research/return.md) retain significant visual and modelling uncertainty. This fictional rehearsal is for play.
