# Web-28 Tilt · 30 December 2026 UTC

[Fly](http://127.0.0.1:4364/flight.html) · [Low graphics](http://127.0.0.1:4364/flight.html?quality=low&backend=gl) · [Upper stage](http://127.0.0.1:4364/flight.html?practice=upper) · [First orbit](http://127.0.0.1:4364/flight.html?practice=orbit) · [Entry](http://127.0.0.1:4364/flight.html?practice=entry)

From the main checkout run `python3 .local/crew-loop/artifacts/verify/launch28-01/Sitara-Web-28-Tilt/serve_web.py --no-open --port 4364` and follow a link above. For a separate copy extract `.local/crew-loop/artifacts/package/Sitara-Web-28-Tilt.zip` in full. In that folder start `python3 serve_web.py` or use `python3 serve_web.py --low`. Leave its terminal open. The game needs Python 3.9 or later and a browser with WebGPU or WebGL 2. Keep the same port and browser profile to see your saves. Export before changing either.

## Try a flight

1. Select **Fly HLVM3** or press **F**. **R** changes assistance. Use **W/S**, **A/D** and **Q/E** to steer. **V** puts staging in your hands. Use **Enter** when a stage is ready. Try the West booster view as you release the booster. For the full flight see the [pilot guide](piloting.md).
2. Inspect your rocket with **I**. Choose **Cryogenic stage → Isolate → CE20 engine → Filter** and press **3** for a [section](live-sections.md). Drag the cutting plane through the [engine](ce20.md). **I** returns you to play. Pause with **Space** when you want to study it without losing time.
3. From the title, **P → 0 → Enter** gives you the [final seconds of upper thrust](upper-cutoff.md). Look back at the [exhaust](upper-light.md) against the sky. Use **4** to switch to the map and cut with **Enter** near zero speed error. Compare an early cutoff with a full turn in orbit.
4. **P → 1 → Enter → V → Q** lets you [tilt your orbit](plane-change.md). Flip the direction with **A/D**. Compare the two paths and press **Enter** to align. Try **2** to speed up the turn. Return to **1**, then **Enter** to ignite when ready. Press **4** to watch from space. **Enter** ends the burn early. Compare the tilt and fuel used with the full burn.
5. **F2** pauses for a photo. **F3** starts and stops video while you fly. The game keeps your flight displays out of the recording. **F5** saves, **F6** opens the log and **F8** opens replay.
6. For a [banked entry](entry-piloting.md) use **P → 2 → Enter**. Tap **Q** three times. Try returning to level with **R** at blackout on a second run and compare the landing miss.

## Local build

Built the runtime from `66d242051604d9a56b91cbf9279bc444e7db8684` with model `62b83e9089d0`. Follow the [setup](../README.md), check both quiet holds and forecast build, ZIP and extraction space. Use `python3 tests/browser_package.py`, `python3 tools/web_inputs.py` and `python3 tools/package_web.py NEW-NAME` in the development checkout. Choose an unused name and port. Only reviewed source goes to GitHub.

The local ZIP has 44,452,036 bytes and SHA-256 `a1bb4d673781bc378a3685e794e20beedcc16c5f979937d747f48d98e197d929`. Checked 78 files after extraction and 65 site inputs through both Mac launchers in verify-only mode.

## Reproduce the review

Evidence is under `.local/crew-loop/artifacts/verify`. From the crew checkout's web folder set `BASE=http://127.0.0.1:4364` and a new `ART=../artifacts/verify/NAME` on each `node --experimental-strip-types test/FILE.mjs` run. Use headless muted Chrome. Run the Python checks from the crew checkout.

| Evidence | Test | Observation |
| --- | --- | --- |
| tilt31, launch28-01 | Main rebuild, plane_burn.py --peer, package boundaries, ZIP, both verification launches | Native and Wasm positions and velocities matched. Checked 46 inputs, including shore and live audio. Rejected a changed input and an incomplete copy. |
| launch28-02-package | package with INDEX pointing to the extracted build-info.json | Reached Begin in 398 ms on WebGL 2 and 319 ms on WebGPU at 1280×720. Checked local files, no external requests, inspection and boarding. |
| launch28-02-plane | plane-burn | Seven layouts from 320×568 to 1440×900, both signs. Full burn used 42.731 kg and tilted the plane by 0.124°. The pilot cut at 10.5 seconds used 7.478 kg and reached 0.022°. |
| launch28-02-live | manoeuvre-live with PLANE_BURN=1 | Live alignment, ignition, photo pause, save, reload, pause, pilot cutoff and replay. Both backends reloaded at the saved tick. |
| launch28-02-cut, launch28-04-section-stress | section-live, section-stress | Restored flight input after a slider sweep. Four passes of 25 cuts per backend. Median 4.1–4.9 ms on Low, 9.5–10.2 ms on High. |
| launch28-04-upper-study, upper-live | upper-study, upper-live | Five layouts. Looked through the nozzle and mount on both levels of detail. A simulated controller and a remapped key cut at 17,508. Both passed an unpowered turn by 176,467. The final 1.5 s took 6.030 and 6.029 s at quarter speed. |
| launch28-04-manoeuvre, manoeuvre-live | manoeuvre with ONLY=gl,gpu,small and manoeuvre-live | Checked in-plane burns, the plan after a manual cutoff, pause, save, live reload and replay. |
| launch28-08 | flight-capture, capture-controls and `python3 tests/flight_capture.py artifacts/verify/launch28-08-capture` | Changed lenses and cameras, exported clean PNGs, resumed paused and live flights. Touch stop, silent clips, resize and unavailable media passed. See recording timings below. |
| launch28-09-entry-contact | entry-contact with ONLY=gl,gpu,short | Re-entry with an alternate input reduced landing miss from 280.1 km to 20.0 km, peak 3.59 to 3.21 g. Restoring the original branch restored the original result. |
| launch28-09-entry-live | entry-live | 240 intervals per backend in the bright plasma region. 60.0 fps with 16.7 ms p95 callbacks on the 1280×720 WebGL 2 and 1920×1080 WebGPU runs. No intervals over 100 ms. |
| launch28-12-launch-cadence | launch-cadence | Two normal clock launches per backend, 752 frames per run. Each advanced 12.45 flight seconds in 12.508–12.514 wall seconds. 60 fps with worst callback spacing of 22.6 ms. |
| launch28-12-mounted-pilot | mounted-pilot with ONLY=gpu,small,short | Passed taking control, manual staging, following a spent booster, its readings and the crown mount. |
| launch28-13-return | return with ONLY=gpu and FLIGHT=../artifacts/verify/cryo18-day/native | At 1280×720 continued the orbit save through entry, ship recovery and all three transfers. Reached recovered at tick 5146158, inspected log and replay. |
| launch28-13-portable | `python3 tests/portable.py` | Native and WebAssembly cross-loaded nominal, held and failed launches. Matched position and velocity at 76, 73 and 42 edge samples respectively. |
| launch28-15-escape-ref, escape | `python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/verify/launch28-15-escape-ref`, then escape with REF pointing to its native/flight.json and ONLY=gl,gpu,small | Matched 21 commands, 119 events and four reloads. All three browser runs fired at 1060, deployed the fins, separated and recovered at 93714. No shader program count increase on ignition. See launch28-17-escape.jpg. |
| launch28-15-fly | pilot-orbit with ONLY=gl,gpu,small | Leaving the rocket in Direct without steering exhausted the upper stage. Rewound to T+20 s, confirmed original position, switched to assistance and achieved an unpowered turn. At T+9030 s the low and high points were 390.53 and 408.38 km. Both outcomes restored. |

### Launch recordings

Decoded both WebM files from disk with FFmpeg. Compared the first apron illumination change and the first stereo rocket sound against the sound path from the game. The test isolates this source to measure the delay. The worklet measured 304 ms against a predicted 312 ms. Both movies had stereo 48 kHz Opus with 374,400 samples per channel and unclipped peaks.

| Backend | VP8 resolution | Frames | Flash to roar | Last picture to audio end | Longest interval |
| --- | --- | --- | --- | --- | --- |
| WebGL 2 | 1024×640 | 234 | 340 ms | 62 ms | 51 ms |
| WebGPU | 1280×720 | 233 | 338 ms | 60 ms | 65 ms |

Visual sheets are `launch28-review.jpg`, `launch28-engine.jpg`, `launch28-11-play.jpg`, `launch28-14-contact.jpg` and `launch28-16-recovery.jpg`. Keep the unscaled files in the individual checks for closer review. The service orbit panel stayed readable on the small screens. The Low engine interior is dark in section. Trees still form distinct clumps and the sky bands in the ignition shot. Entry light and flotation equipment remain estimates.

These are short local checks on an M4 Max under Chrome 159. Callback timing excludes input and display latency. Live video can miss frames. Long recordings, listening quality, a physical controller, actual touch hardware, integrated graphics, Windows and the updated Unreal game all need separate tests. No release candidate or external distribution.
