# Web-29 Career · 30 December 2026 UTC

[Play Web-29 Career](http://127.0.0.1:4365/flight.html) · [Low graphics](http://127.0.0.1:4365/flight.html?backend=gl&quality=low). From main run `python3 .local/crew-loop/artifacts/verify/launch29-01/Sitara-Web-29-Career/serve_web.py --no-open --port 4365`. Use **F** to fly HLVM3 at dawn, **C** at the title for five exercises or **P** to practise a phase. Try **P → 2 → Enter**. Tap **Q** three times and use **R** at blackout. After landing press **F6** to compare your flight with the forecast. Use **F2** for photo mode or **F3** to record while flying.

For another copy, extract `.local/crew-loop/artifacts/package/Sitara-Web-29-Career.zip` in full. From the extracted folder run `python3 serve_web.py` or `python3 serve_web.py --low`. Leave the server open. Use Python 3.9 or later and a browser supporting WebGPU or WebGL 2. A browser profile and port pair owns its progress. Keep the same address to continue career. Flight files can transfer an individual flight. They do not move the logbook.

## Choose your flight

- **F** starts five seconds before liftoff. After release use **W/S** for pitch, **A/D** to turn and **Q/E** to roll. Lift off in Assisted, release to recover or press **R** for Direct. **V** lets you choose when to release a spent stage. **Enter** sends the order. Try **Y** to watch the booster separate. See [flight controls](piloting.md).
- **C** opens [astronaut career](career.md) from the title. Start Launch watch, press **Enter** three times, then **H** for a countdown hold. After three simulated seconds press **H** again. Go on to board by hand, fire the escape motors, choose ignition and cutoff for orbit insertion, and bring the crew back from a day-three flight.
- **P → 1 → Enter → 1 → 4 → J** starts [coast navigation](coast.md) from orbit. Select the descending equator crossing with **A/D**, choose a four-minute approach with **W**, then press **Enter**. Prepare a [plane change](plane-change.md), align Normal and coast to the crossing before you ignite. Compare your measured inclination change with the estimate.
- [Entry practice](http://127.0.0.1:4365/flight.html?practice=entry) lets you [bank the capsule](entry-piloting.md) and try the same flight with different inputs. Check where you touched down before taking over the search boat. **P → 4 → Enter** starts [ship recovery](deck-performance.md) at the stern.
- Use **F2** to pause and compose a still. **Escape** restores the previous view. **F3** starts or stops a video. **U** hides the flight displays. **F5** saves, **F6** opens the log and **F8** opens replay.

## Build and repeat

The package uses runtime `dd3a9e6f1d0dc02c0e3fc62ed1fa94ca14cb997d` and model `62b83e9089d0`. After [setup](../README.md), check quiet hours and forecast from main with Unreal and local Sitara movies. In the development checkout run `python3 tests/browser_package.py`, `python3 tools/web_inputs.py` and `python3 tools/package_web.py NEW-NAME`. Use an unused name and destination. The ZIP is local only.

The original has 44,471,523 bytes and SHA-256 `79d2693aeb0063d2f1fd2fc039412e33251ed04f08e64d17d36418ec35fb6040`. Compared the ZIP against its staging folder and a fresh extraction, every one of the 78 files. The Mac launchers in verify-only mode checked 65 site files. Vite flagged a large JavaScript chunk. The assembly bundle measures 934.33 kB before gzip. No external requests were needed to launch, inspect, return and board.

Evidence lives under `.local/crew-loop/artifacts/verify`. In the web directory set `BASE=http://127.0.0.1:4365` and a fresh `ART=../artifacts/verify/NAME` per `node --experimental-strip-types test/FILE.mjs`. Use muted headless Chrome. Run Python checks from the development checkout.

| Evidence | Test | Observation |
| --- | --- | --- |
| launch29-01, launch29-02-package | package with INDEX pointing to the extracted build-info.json | Rechecked served scripts and selected assets. At 1280×720 Begin was visible after 475 ms on WebGL 2 and 458 ms on WebGPU. Observed 37.2 and 59.1 MB in resources respectively. |
| launch29-02-career | career with FULL=1 ONLY=gl,gpu | All five exercises, save, reload, 367 events through tick 5155977 and graduation on both backends. Checked the recorded landing and the independent native comparison. |
| launch29-04-career-live | career-live | Three-second hold, photo, stopped debrief, cancel and confirm retry, resume and replay on the normal clock. |
| launch29-04-flight-start, flight | flight-start, fly-live | The deliberately delayed launch gave 5014 ms of playable countdown. Handheld input, save, neutral reload, emulated controller disconnect, pause, resume and replay in launch and orbit. |
| launch29-04-coast-live | coast-live | Both reached tick 235939 for an approach to the descending crossing at 240739. Paused, reloaded, cancelled, replanned, turned, photographed a live burn and cut early. |
| launch29-04-capture, controls, movies | flight-capture, capture-controls and `python3 tests/flight_capture.py artifacts/verify/launch29-04-capture` | Five layouts, clean stills, lens changes, touch stop, resize, restoration, unavailable video and two stereo clips. |
| launch29-05-arm, launch29-06-measure, launch29-06-arm | arm-light with PATH_ONLY=1 | First WebGPU arm start exceeded the 12 s walk-control limit. On a separate timing run #forward appeared at 3030 ms on WebGPU and 7930 ms on Low. The unchanged test then matched the simulation, lens and pose across all 19 views through tick 966. Retry frames are in launch29-05-arm. |
| launch29-05-crew, mounted | flight-crew-cuts and mounted-pilot with ONLY=gpu,small,short for the latter | Exercised camera menu, clean photo and return. Took control from vehicle mounts, staged by tap and tracked the separated booster. |
| launch29-05-pilot | pilot-orbit with ONLY=gl,gpu,small | Failed an ascent, rewound, corrected the trajectory and restored both branches. The corrected orbit had apsides of 390.53 and 408.38 km. |
| launch29-05-entry | entry-contact with ONLY=gl,gpu,short | Steering changed the recorded miss from 280.12 km to 19.95 km. Reopened the original flight and its own first-contact numbers. |
| launch29-05-return | return with ONLY=gpu,gl,tiny and FLIGHT=../artifacts/verify/well08-roundtrip/native | Followed the native return fixture through blackout, water, boat and crew transfer. Reloaded the recovered crew at tick 5146158. |
| launch29-05-launch | launch-cadence | Two normal-clock launches per backend. Countdown from tick 1100 lasted 5.013–5.016 s. All four reached tick 1349 after 12.5 s on screen. |
| launch29-07-types, inputs, portable | tsc --noEmit and tools/web_inputs.py on main, tests/portable.py on the development branch | Type check, 46 prepared files, native and WebAssembly event edges, cross-load, nominal, hold and early-cutoff flights. |

## What the instruments measured

The tests used muted, headless Chrome 159.0.8154.113 on the development M4 Max. The flight test recorded two clips with browser MediaRecorder. Decoding each produced 374,400 stereo samples at 48 kHz. The pressure model predicted 0.3118 s of travel. The audio worklet reported 0.3042 s. We measured the first change from ignition light and sound in the actual VP8 and Opus files.

| Backend | Recorded picture | Measured lag | Longest picture interval | Audio end after last picture stamp |
| --- | --- | --- | --- | --- |
| WebGL 2 | 1024×640, 234 frames | 0.3371 s | 0.0420 s | 0.064 s |
| WebGPU | 1280×720, 232 frames | 0.3344 s | 0.1140 s | 0.057 s |

Each launch run measured 752 browser callbacks after opening with a mean of 60 Hz. WebGL 2 at 1280×720 took 1.797 and 1.449 s to open. Its longest interval was 20.8 ms. WebGPU at 1920×1080 took **18.448** and 1.436 s. Its longest interval after opening was 22.2 ms. A 17.466 s long task during the first opening warrants further profiling. These measurements do not count physical display refreshes. Capture can drop frames. Check the actual files before using a take.

Reviewed launch29-home.jpg, launch29-career.jpg, launch29-04-look.jpg, launch29-board.jpg, launch29-through.jpg and launch29-flight.jpg. Check the centre helmet on boarding, the first seat delay and cold starts again. High detail and Low share a flight. The compact log scrolls. The dark orbital view enters eclipse. The seat and hatch dimensions remain reconstructions.

This local playable build is still in development. Outstanding checks include real low-end PCs and controllers, a full-length performance matrix, long recordings, speaker output, physical display timing, the current native clients, Windows, the complete playable mission and the [release gates](../QUALITY_STANDARDS.md).
