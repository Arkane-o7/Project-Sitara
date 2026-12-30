# Web-30 Drift · 30 December 2026 UTC

[Play Web-30 Drift](http://127.0.0.1:4366/flight.html) · [Low graphics](http://127.0.0.1:4366/flight.html?backend=gl&quality=low) · [Local copy](#local-copy). From main run `python3 .local/crew-loop/artifacts/verify/launch30-01/Sitara-Web-30-Drift/serve_web.py --no-open --port 4366`. Press **F** to fly HLVM3. Once airborne tap **W** to pitch. Press **V** to stage manually and **Enter** to release the spent boosters. **X** takes you to your seat. Try **P → 1 → Enter** from the title, then **B** to unbuckle, **W** to push off and **A** at the rail to cross the cabin. Use **Z** to look out, **B** to return and **R** to steer once secured. **F2** opens photo mode. **F3** records while you fly.

## Local copy

For another copy extract `.local/crew-loop/artifacts/package/Sitara-Web-30-Drift.zip` in full. From the extracted folder run `python3 serve_web.py` or `python3 serve_web.py --low`. Keep that process open. Use Python 3.9 or later and a browser with WebGPU or WebGL 2. Browser saves and qualifications belong to one profile, host and port. Use Flight files to move a saved flight. Keep your earlier address for its career logbook.

## Take the stick

- During [ascent](piloting.md), **W/S** control pitch, **A/D** turn and **Q/E** roll. Releasing the stick in Assisted lets the computer recover. **R** switches to Direct. Watch the actual pointing catch up to your command. **V** hands you the next separation. **Enter** sends a staging order. Try **Y** to follow the falling booster.
- At the title **C** opens the [five career exercises](career.md). **P** takes you straight to a phase. For a return try **P → 2 → Enter**. Tap **Q** three times and press **R** at blackout. Check first contact against the forecast with **F6**. Branch from before entry to try a different bank.
- In [First orbit](m3-mobility.md), try catching with **F** halfway between two seats. Watch the speed decrease before you stop. **A** continues toward 03 and **D** toward 01. At rest **W** lines up over your own seat, **S** descends and **B** fastens. **H** helps you cross. **Q** brings you home before switching crew.
- To look down at sunlit clouds, advance about 55 simulated minutes from First orbit **before** you release your restraint. Choose Drift and let the module settle. **B** restores real-time speed. Cross above 03, use **Z** to look through the side window and **F2** to frame a still without the HUD. **Esc** returns to play. Press **F3** to start and stop video on supported browsers.

## Build and check

Run inside the prepared crew checkout. Check quiet hours and forecast storage in main including the engine, all worktrees and Sitara movies first. Use fresh folder names. The streaming option creates the ZIP without a second full set of staged models. It checks the original data against the survey, reads all ZIP members through their CRCs and verifies each game file against the index. A local extraction is still needed to play.

```sh
python3 tests/browser_package.py
python3 tests/zip_only.py
python3 tools/package_web.py Sitara-Web-30-Drift --zip-only --include ../.. --include "$HOME/Movies/Sitara"
python3 -m zipfile -e artifacts/package/Sitara-Web-30-Drift.zip artifacts/verify/launch30-01
python3 tests/extracted_web.py artifacts/package/Sitara-Web-30-Drift.zip artifacts/verify/launch30-01/Sitara-Web-30-Drift
```

Local ZIP 44,518,328 bytes. SHA-256 `da2fe25f4de1967b1cd672598e48d578a7f662c3cbf31497a986b0468d540c6c`. Simulation `62b83e9089d09737a942acab156f27f683a1e61ceac02e5165a37ccf5d1fa51e`. ZIP timestamps can change on rebuild. Compare extracted members for equivalent content.

## Evidence

Paths below are under `.local/crew-loop/artifacts/verify/`. Browser tests ran from `web` with `BASE=http://127.0.0.1:4366`, a fresh `ART=../artifacts/verify/NAME` and `node --experimental-strip-types test/NAME.mjs`. The browser ran headless and muted. Controlled time uses the real Wasm simulation. Live tests run on the player clock.

| Evidence | Check | Observed result |
| --- | --- | --- |
| berth01–05 | zip_only.py, browser_package.py and check_kit.py | Started with missing streaming support. Fixed a stale cue and manual line width. The small streamed and staged games matched member by member. Rejected changed, duplicate and missing inputs. |
| launch30-01 | pack, extract, launcher checks and extracted_web.py | Production build and type check passed. Matched 78 extracted files and checked 65 site inputs with all four macOS launchers in verify-only mode. |
| launch30-02 | package, flight-start and fly-live | Opened the title, explored the rocket and boarded on both backends with outside requests blocked. Preserved 5.015 s to liftoff after an artificially slow opening draw. Exercised live steering, touch, simulated controller disconnect and replay at launch and in orbit. |
| launch30-02-mobility | mobility with ONLY=gl,gpu,small,short | Crossed, caught, looked outside, returned, fastened and resumed attitude hold. Included reduced motion, 320 × 568 and 568 × 320. |
| launch30-03-pilot-orbit | pilot-orbit with ONLY=gl,gpu,small | Failed ascent, rewind and corrected insertion. Reopened both branches. Corrected apsides 390.53 and 408.38 km. |
| launch30-03-mobility-photo | mobility-photo | Captured the moving crew and sunlit window and checked replay from the crossing on both backends. |
| launch30-03-entry-contact, mounted-pilot | entry-contact with ONLY=gl,gpu,short and mounted-pilot with ONLY=gpu,small,short | Compared 280.12 and 19.95 km misses. Restored the first result. Steered and separated a stage from mounted views. |
| berth06-roundtrip | tests/mission.py --crossing --restore drift --output artifacts/verify/berth06-roundtrip --wasm build/wasm/pilot.mjs | Native and Wasm agreed on 37 commands, 474 observations, all events and saves. Reloaded the moving crew in a fresh process and reached the same end. |
| launch30-07-crossing | return with CROSSING=1 ONLY=gl,gpu FLIGHT=../artifacts/verify/berth06-roundtrip/native | Started on the pad. Checked the complete orbit and moving crew states against native, caught the rail, fastened, scheduled the return and completed a radio call and a daylight observation. Both crews reached the ship at tick 5155740 with matching final positions and velocities. Opened replay and checked the first-contact report. |
| launch30-08-career | career with FULL=1 ONLY=gl,gpu | Five exercises on both backends through recovery. WebGPU opened Launch watch in 0.781 s. Resuming the saved hold at tick 79 took 18.584 s. WebGPU boarding took 13.228 s to open. |
| launch30-08-coast-live | coast-live | Paused, saved and restored a coast. Stopped at each predicted tick and completed the plane change with live controls on both renderers. |
| berth15-roundtrip and berth16-compare | tests/mission.py --restore orbit entry afloat recovered --output artifacts/verify/berth15-roundtrip --wasm build/wasm/pilot.mjs | New ordinary reference. Both pilots reloaded every save. Four saves were byte-identical to well08. Commands, stops, events and all earlier fields matched. Orbit now includes canUnbuckle. |
| launch30-09-return | return with ONLY=gpu,gl,tiny FLIGHT=../artifacts/verify/berth15-roundtrip/native | Ordinary return, ship and recovery. Passed a full WebGPU run, Low from entry and 320 × 568 from the recovered save at tick 5146158. |
| launch30-05-capture and controls | flight-capture and capture-controls | Lens change, remote cameras, clean stills, pause, flight save, map and replay. Tested touch stop, resize, silent clips, video unavailable with stills retained and two live stereo clips. |
| launch30-05-mobility-live | mobility-live | On each backend 974 live samples in 16.216 seconds with 16.25 seconds of simulation advance. Maximum arm transform error below 2 × 10⁻¹⁵ in the rig check. Each clip contained 489 video frames. Longest interval 36 ms. |

Launch30-05-launch-cadence measured two ordinary starts on each backend in muted Chrome 159.0.8154.113. Low 1280 × 720 opened in 1.504 and 1.195 seconds. WebGPU 1920 × 1080 opened in 1.829 and 1.924 seconds. Animation callbacks averaged 60 Hz after play began. These are short callback measurements on this Mac. They do not establish GPU throughput or uncached timing.

In launch30-05-movies, `python3 tests/flight_capture.py artifacts/verify/launch30-05-capture` decoded the live WebGL 2 and WebGPU recordings. Each contained 234 VP8 frames and 374,400 stereo samples at 48 kHz. The measured ignition delay was 0.3384 seconds. Simulated propagation was 0.3118 seconds. The largest video gaps were 49 and 42 ms respectively. Audio ended 60 ms after the last picture.

The first concurrent runs launch30-04 and 06 hit browser timeouts starting a career exercise and closing the flight log aboard ship. Reviewed launch30-06-pauses.jpg. Launch30-07 and 08 passed independently with the original click limits. The ordinary return comparison in 08 failed because well08 predates the orbital release gate. Checked the full updated snapshot against both pilots in 09 and compared with the older data in berth16.

Reviewed launch30-02-contact.jpg, launch30-02-crew.jpg, launch30-03-photo.jpg, launch30-05-tour.jpg and launch30-07-tour.jpg. The straight fingers and missing contact at an early catch remain visible limitations. The side window at 03 is dark at the first orbital bookmark. Give it time to reach daylight. See [moving in orbit](m3-mobility.md).

## Remaining checks

These results are from a development Mac. Physical gamepads, slower hardware, Windows launchers, other browsers, an entire mission at 1× and the corresponding native gameplay remain unverified here. The shared assembly bundle is 934 kB minified and Vite warns above 500 kB. Keep startup timing, capture stability, crew motion and sightlines under review. The package stays local.
