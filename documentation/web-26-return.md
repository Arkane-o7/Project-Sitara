# Web-26b Return · 29 December 2026 UTC

[Fly](http://127.0.0.1:4362/flight.html) · [Low](http://127.0.0.1:4362/flight.html?quality=low&backend=gl) · [First orbit](http://127.0.0.1:4362/flight.html?practice=orbit) · [Entry practice](http://127.0.0.1:4362/flight.html?practice=entry)

The local browser game adds [service jets](service-light.md), bank control, landing prediction, [flight through blackout](entry-piloting.md), moving air, [moonlight](../research/moon.md), first-contact scoring and retry. Capture timing warnings identify some interrupted clips. A restored flight waits for the first picture before exposing the flight controls. The short guide now covers flying, return and capture. The full flight manual and advanced camera instructions are separate.

## Run it

Extract the entire `.local/crew-loop/artifacts/package/Sitara-Web-26b-Return.zip` on this Mac. Run `python3 serve_web.py` there. For Low use `python3 serve_web.py --low`. Keep the terminal open. The game requires Python 3.9 or newer and a browser with WebGL 2. Use the same browser profile and port for saves. See the included flight manual for moving a flight between addresses.

To restart the tested copy from the main source checkout run `python3 .local/crew-loop/artifacts/verify/launch26b-01/Sitara-Web-26b-Return/serve_web.py --no-open --port 4362`. This local ZIP contains 42,573,488 bytes. SHA-256 `ff230a7875590ae62d9254535ffda2ed1d3768738e3b015b7b4a6292e7cc38db`. No public build.

- **F** starts at T−5. **W/S**, **A/D** and **Q/E** steer after ignition. **R** changes assistance. **V** selects manual staging. Use **Enter** when the next stage becomes available. Compare course and speed on **8**. See [piloting](piloting.md) for a complete manual insertion or to fly the service module.
- At the title try **P → 2 → Enter**. Tap **Q** three times for 45° left. Read the two landing estimates at blackout. Hold the bank to land outside the target. Try **Rewind entry → Branch → Fly from here**. Repeat the turn, then press **R** near blackout to level. Compare **Miss** and **Entry peak**. **2** speeds up. **1** returns to real time. **N** opens recovery.
- For a clean photo use **F2**. Drag, zoom, choose **Save photo** and return with **Esc**. **F3** starts or stops a real-time clip during flight. The browser omits the instruments. **U** hides or restores them on screen.

## Review

M1, M2, M4, M6 and M7. Q01, Q06, Q13–16, Q19, Q21, Q24, Q26, Q30, Q36 and Q40. Fictional crewed rehearsal, seed 271226, model 62b83e90. Mac arm64, M4 Max, 36 GiB unified memory, macOS 27.3, Apple clang 21. Chrome 159.0.8154.113 headless, device output muted. Default WebGPU and forced WebGL 2 Low. All timings describe this machine. No Windows or standalone Unreal claim.

Use the crew worktree. Check both quiet holds and forecast space with the main inventory including Unreal and the local movie folder. Store evidence in a fresh subfolder of artifacts/verify. Browser commands run from web with `BASE=http://127.0.0.1:4362` and a separate ART path for each `node --experimental-strip-types test/NAME.mjs`. For package.mjs set INDEX to the extraction's build-info.json.

| Check | Observed result and evidence |
| --- | --- |
| Build and source | **Pass** · 794c8fd, moon20 main rebuilt both pilots. Wasm module and loader matched the peer. Entry aim, sources, site inputs and kit passed. launch26-red caught missing guide sections. launch26-01 and launch26b-01 passed `python3 tests/browser_package.py` and `python3 tools/package_web.py Sitara-Web-26b-Return` with a fresh name each time and a 0.53 GB forecast. Verified all 77 files after extraction and both verify-only routes. |
| Earlier package | Web-26 at 4361 remains available. ZIP 42,573,330 bytes, SHA-256 `ed1c70409d8a94f8499abf55a0cc44cafedc8becdef25c8d6f32629375c475d7`. launch26-04-manoeuvre-live **failed** waiting for pause on High. launch26-06-red sampled three visible control frames while the loading screen still intercepted input. In 26b the single CSS visibility rule preserves layout until keyboard control opens. The first byte comparison also found hashed module name changes. launch26b-01-changes checked every renamed import and updated index entry. The other 69 files were byte-identical. |
| Startup | **Pass** · launch26b-02-package checked served bytes and blocked off-site requests, explored the vehicle and boarded. Begin appeared after 460 and 462 ms at 1280×720. These durations exclude loading the launch site. |
| Resume and controls | **Pass** · launch26-07 and launch26b-02-manoeuvre-live verified flight controls stayed hidden through the first draw. F2, save, reload, pause, unpause, cutoff and replay passed. Restored ticks 179520 and 178318. Both manual cutoffs delivered 0.1109 m/s. A comma filter in launch26-07-fly-live ran zero cases. Fixed the filter and rejected a bad value. launch26b-02-fly-live verified four real-clock cases including simulated controller loss and touch in ascent and orbit. |
| Same flight and pilot module | **Pass** · launch26-02-portable cross-loaded 76 nominal, 73 held and 42 early-cutoff samples with zero position or speed difference. launch26-04-fly, nav, insertion, orbit-stick and manoeuvre tested staging, map, inputs and burns. Direction changes separated trajectories by 584.054 m at T+40. Early cutoff failed insertion on Low. A branch reached verified orbit at tick 178142, as did the first High attempt. See launch26-04-look.jpg. |
| Entry comparison | **Pass** · launch26-02-entry-pilot covered seven screen sizes. launch26-03-entry-contact followed first contact through drift and branch recovery on Low, High, 393×852 and 568×320. Miss changed from 280116 m to 19952 m. Restored the original. See launch26-02-bank.jpg. Both launch26-03 water WebMs decoded through replay entry with continuous tracks. The late falling canopy looks too rigid in launch26-03-gpu-check.jpg. |
| Live photos and movies | **Pass for this run** · launch26b-03-capture, flight_capture, play and controls. Five layouts, changed lens and remote mount, clean PNG, return to play, camera selector, replay cockpit, resize, silent, touch and unavailable-video cases. Two VP8 clips with 234 frames and 374400 stereo Opus samples each. Flash to roar 340.4 and 336.4 ms against a 311.8 ms path. Longest frame intervals 52 and 42 ms. Browser seek, playback and completion at 7.837 and 7.834 s with zero reported drops. See launch26b-03-lenses.jpg. Repeat with flight-capture.mjs, `python3 tests/flight_capture.py FOLDER` from the checkout, flight-watch.mjs against that ART and capture-controls.mjs. |
| Entry after the fix | **Pass** · launch26b-04-entry-contact restored both branches. entry-input checked a simulated gamepad, remapping and disabled letters. return-light reproduced the unchanged camera and state comparison, including identical daylight pixels. launch26b-04-gl and gpu recorded splashdown through replay. 246 pictures over 8.164 and 8.166 s. Both first pictures at zero. No measured gap of 250 ms or more. Earlier intermittent losses remain open. |

## Launch and entry timing

From web run `BASE=http://127.0.0.1:4362 ART=../artifacts/verify/fresh node --experimental-strip-types test/launch-cadence.mjs`. It opens two ordinary flights per graphics tier in one browser context per tier. Each flight uses **F** and measures 12.5 seconds from the flight controls becoming available. The two passes share browser caches. A new tab cannot guarantee a cold driver cache. entry-live.mjs uses a separate run, advances the actual entry integrator to near peak heat, then measures 240 intervals on the running clock. See launch26b-05 under artifacts/verify.

| Graphics and phase | F to controls, ms | Browser intervals, ms · median / 95th / 99th | Callback arrival, ms · 95th / worst |
| --- | ---: | ---: | ---: |
| Low WebGL 2 · 1280×720 launch 1 | 1625 | 16.7 / 16.8 / 16.8 | 18.9 / 22.2 |
| Low launch 2 | 1320 | 16.7 / 16.7 / 16.8 | 18.8 / 20.7 |
| High WebGPU · 1920×1080 launch 1 | 1210 | 16.7 / 16.7 / 16.8 | 20.1 / 21.6 |
| High launch 2 | 1248 | 16.7 / 16.7 / 16.8 | 19.9 / 22.5 |
| Low entry · ticks 5093021–5093102 | — | 16.7 / 16.8 / 16.8 | — |
| High entry · ticks 5093017–5093099 | — | 16.7 / 16.8 / 16.8 | — |

All six samples ran at 60.0 Hz with zero intervals over 100 ms. Each launch advanced 12.45 s of flight in 12.51 s. Compare launch26b-05-tower.jpg and launch26b-05-peak.jpg. Browser frame timestamps and time of arrival at the callback measure scheduling in a headless tab. They give no direct measurement of GPU presentation or sustained peak memory. The launch probes sample JS heap at the endpoints. These short AC power checks on one M4 Max leave integrated graphics, low-end PC, mobile, extended play, physical controller and native client checks open.
