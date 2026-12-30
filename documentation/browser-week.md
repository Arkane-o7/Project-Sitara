# Browser delivery week · 28 December 2026 to 4 January 2027

The owner has one week at most and will mainly play in the browser. Keep a tested local download ready every day. Aim to freeze on 3 January for a final check before the afternoon of 4 January, India time. Keep native Mac and Windows work moving on the same simulation. The [full roadmap](../ROADMAP.md) and its release criteria still apply. Report remaining gaps explicitly.

## Play the current rehearsal

[Fly the new capsule](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Cover and flight checks](capsule-cover.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 5 → Enter**, then **1** to watch the cover lift away at real speed. Try **P → 2 → Enter** from the title for night reentry. Use **U** for a clear view, **F2** for a photo and **F3** to record. Web-32 retains the earlier geometry.

[Fly the transfer](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low) · [Flight camera checks](transfer-view.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R**, stay outside and press **Enter** when the ignition clock reaches zero. Hold **W + D** briefly. Release to see the nose settle. Use **8** for Nav and **5** for Flight. Select **3** to speed up and press **Enter** at zero speed error. **F2** frames a photo and **F3** records as you fly. Web-32 has the earlier exterior view.

[Play Web-32 Pointing](http://127.0.0.1:4368/flight.html) · [Low graphics](http://127.0.0.1:4368/flight.html?backend=gl&quality=low) · [Steer into orbit](http://127.0.0.1:4368/flight.html?practice=burn) · [Offline guide](web-32-pointing.md). From main run `python3 .local/crew-loop/artifacts/verify/launch32-02/Sitara-Web-32-Pointing/serve_web.py --no-open --port 4368`. Press **F** to launch. Use **W/S**, **A/D** and **Q/E** for pitch, yaw and roll. Try **P → 9 → Enter → R → X** from the title to fly the service module from your seat. At zero seconds press **Enter** to ignite. Press **8** twice, hold **W** for five seconds and release. Check the jets bring the nose back on course. Press **8** for timing, **3** to speed up and **Enter** at zero speed error to cut. **F2** frames a photo and **F3** records while flying.

[Play Web-31 Cockpit](http://127.0.0.1:4367/flight.html) · [Low graphics](http://127.0.0.1:4367/flight.html?backend=gl&quality=low) · [Practise cutoff](http://127.0.0.1:4367/flight.html?practice=upper) · [Offline guide](web-31-cockpit.md). From main run `python3 .local/crew-loop/artifacts/verify/launch31-03/Sitara-Web-31-Cockpit/serve_web.py --no-open --port 4367`. Press **F** to fly and **X** to sit at the controls. Once airborne tap **W + A** and release. Watch the nose follow the command. Select **MAN SEP** and press **STAGE** when the boosters are spent. Use **8** to change instruments. To fly the last 20 seconds of the upper burn, choose **P → 0 → Enter → X** at the title. Aim for zero speed error and press **CUT**. **F2** pauses for a photo and **F3** records while you fly.

[Walk the access arm](http://127.0.0.1:4185/flight.html?arm=1) · [Low graphics](http://127.0.0.1:4185/flight.html?arm=1&quality=low&backend=gl) · [Checks](m1-ingress.md#keeping-the-turn-in-view). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Begin mission**. Hold **W** to approach the hatch and release. Press **O** and wait until the inner cover clears. Press **F** and follow the turn over the headrests into the seat. Press **B** to fasten and **O** to seal the hatch. **X** changes cameras, **F2** opens photo mode and **F3** records while flying. The offline Web-30 copy predates this timing change.

[Play Web-30 Drift](http://127.0.0.1:4366/flight.html) · [Low graphics](http://127.0.0.1:4366/flight.html?backend=gl&quality=low) · [Offline guide](web-30-drift.md). From main run `python3 .local/crew-loop/artifacts/verify/launch30-01/Sitara-Web-30-Drift/serve_web.py --no-open --port 4366`. Press **F** to fly HLVM3. Once airborne tap **W** to pitch. Press **V** to stage manually and **Enter** to release the spent boosters. **X** takes you to your seat. Try **P → 1 → Enter** from the title, then **B** to unbuckle, **W** to push off and **A** at the rail to cross the cabin. Use **Z** to look out, **B** to return and **R** to steer once secured. **F2** opens photo mode. **F3** records while you fly.

[Fly HLVM3](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Flight controls](piloting.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**. The launch guide shows the current controls. After liftoff tap **W** to pitch forward and release to follow guidance. Use **V** to stage by hand, **Enter** to release the boosters once spent and **X** for your seat. **F2** opens photo mode. **F3** records during flight.

[Move in First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Cabin guide](m3-mobility.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **B** to unbuckle. **W** pushes off. At the rail, **A** sends you across to 03. Try **F** to catch, then **H** for assistance. **X** changes the view, **Z** looks out above the seats and **B** brings you back. When secured, use **R** to steer the module. **F2** takes you to photo mode and **F3** starts or stops recording.

[Play Web-29 Career](http://127.0.0.1:4365/flight.html) · [Low graphics](http://127.0.0.1:4365/flight.html?backend=gl&quality=low) · [Checks](web-29-career.md). From main run `python3 .local/crew-loop/artifacts/verify/launch29-01/Sitara-Web-29-Career/serve_web.py --no-open --port 4365`. Use **F** to fly HLVM3 at dawn, **C** at the title for five exercises or **P** to practise a phase. Try **P → 2 → Enter**. Tap **Q** three times and use **R** at blackout. After landing press **F6** to compare your flight with the forecast. Use **F2** for photo mode or **F3** to record while flying.

[Astronaut career](http://127.0.0.1:4185/flight.html) · [Five exercises](career.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **C**, start **Launch watch**, then press **Enter** three times. Press **H**, wait at least three simulated seconds, then press **H** again. Each qualification opens another exercise. **F** still puts you at T−5 immediately and **P** opens all practice flights. Use **F2** for a still and **F3** to record while flying. Web-28 predates career.

[Climb through dawn](http://127.0.0.1:4185/flight.html) · [High cloud checks](../research/earth.md#dawn-cirrus). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, tap **W** after liftoff and release to let guidance recover. Press **F2** for a still against the horizon. **Esc** returns you to the rocket. For the climb, **C** changes the view and **U** clears the HUD. Web-28 predates this sky.

[Fly in the new light](http://127.0.0.1:4185/flight.html) · [Launch-site comparisons](m2-groves.md#light-on-the-tree-line). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Fly HLVM3** or press **F**. Hold **W** briefly at T+2, release, then press **F2** to frame the stack, the floodlit arms and the dark grove beyond. **Esc** returns to flight. **F3** records a clip in supported browsers.

[Fly to the equator](http://127.0.0.1:4185/flight.html?practice=orbit) · [Coast controls and checks](coast.md). From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → 1 → 4 → J**. Choose **Equator ↓** with **A/D**, then **W** for a four-minute approach. Press **Enter** to coast, or again to cancel. On approach choose **Orbit burn**, align **Normal**, return to the map with **V**, then use **J** and **S** to coast to the crossing. You decide when to ignite and cut. Web-28 below predates this control.

[Play Web-28 Tilt](http://127.0.0.1:4364/flight.html) · [Low](http://127.0.0.1:4364/flight.html?backend=gl&quality=low) · [Checks](web-28-tilt.md). From main run `python3 .local/crew-loop/artifacts/verify/launch28-01/Sitara-Web-28-Tilt/serve_web.py --no-open --port 4364`. Press **F** to fly. **P → 1 → Enter → V → Q** brings up a plane change. **A/D** sets direction, **Enter** aligns, then **Enter** ignites when locked. Try **4** for the outside view and **F2** for a photo.

[Tilt your orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Controls and tests](plane-change.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **V → Q**. Choose **Normal** or **Anti-normal** with **A/D**. Press **Enter** to align, **2** to turn faster, **1** for real time and **Enter** again to ignite. Press **Enter** to cut early. Compare your measured tilt with the planned one.

In the [development game](http://127.0.0.1:4185/flight.html?practice=upper), take [upper-stage cutoff](upper-cutoff.md). Press **Enter** to start. Cut at zero speed error with **Enter** or watch the moving high point on the map with **4**. From the title use **P → 0 → Enter**. This capability arrived after Web-26b.

[Web-26b Return](web-26-return.md) adds hands-on atmospheric entry and moonlit recovery. [Fly](http://127.0.0.1:4362/flight.html) or [start at 120 km](http://127.0.0.1:4362/flight.html?practice=entry). Press **Enter**, tap **Q** three times, then **R** near blackout. Compare your estimate and first water contact. **F2** frames a photo and **F3** saves a live clip. See the [entry guide](entry-piloting.md) for retry and controls. Web-26 at 4361 predates the loading overlay fix.

[Web-25 Orbit](web-25-orbit.md) adds Nav, player steering in orbit and finite burns. [Play](http://127.0.0.1:4360/flight.html) or [start in orbit](http://127.0.0.1:4360/flight.html?practice=orbit). Press **Enter**, **V**, compare the two 60 s previews, aim and ignite. **4** shows the exterior and **F3** records your flight. Use Low if High skips frames. The ZIP stays local.

[Web-24 Crew](web-24-crew.md) adds six crew cameras and protects the first recorded cockpit cut. Use **Shift+X** to cycle them and **X** to return to instruments. [Play on this Mac](http://127.0.0.1:4357/flight.html) or [open Practice insertion](http://127.0.0.1:4357/flight.html?practice=burn). Select fast time with 3. Use Enter for both the start and cutoff, following the two zero cues. For a full flight take control with V in Transfer.

Extract the whole ZIP. On Mac open **Start Sitara.command**. On Windows the corresponding launcher is **Start Sitara.cmd**. On Linux use `python3 serve_web.py`. The local launcher needs Python 3.9 or newer. Leave its terminal running, then stop it with Ctrl+C when done. Use **Start Sitara Low** or add `--low` to reduce rendering load. If Chrome is your preferred browser, open the printed link there.

- **Fly HLVM3** starts at T−5. Use W/S, A/D and Q/E to fly. R changes steering assistance. V enables manual stages and Enter fires a ready action. Open the map with 4. Use F2 for photos or press F3 to start and finish a video while flying. See [controls and limits](piloting.md).
- **Begin mission** takes you to the pad. Board, confirm ready and start the count. Press **P** for cinematic cameras, **U** to hide the display and **Space** to pause.
- **Launch control** opens on K. C selects Crew systems, W selects Weather, E selects Vehicle and D returns to the director. B toggles the room. Use [the exercise instructions](m3-room.md#weather-desk) to hold the count, track weather and poll again.
- **Choose phase → Pad escape** starts at T−7. Press **N**, then **Enter** twice to confirm escape. Press **N** again to watch. For a daylight recovery try **Parachute descent**.
- After orbit verification, press **N** to plan your return. Select a window and confirm dispatch. After splashdown select **Recovery team**. Follow the available actions through transfer. **F6** opens the log and **F8** reviews the flight.
- Use the same browser profile at [the package address](http://127.0.0.1:4179/flight.html) for checkpoints. Development previews have separate storage. Both graphics presets share the package address. The site serves only this computer.

## Web-22 Flight

Built from 3d911ac, annotated tag playable-m1-web-22-flight, on 29 December 2026 UTC. The tag object and peeled commit were verified on GitHub. The package stays local. Archive SHA-256 `82632546acd877d3cbd8cf1c0581954127a17633df3deb0cd1fb243dd9db02c9`, 42,526,496 bytes. The independent extraction serves [Web-22](http://127.0.0.1:4339/flight.html) on port 4339 and leaves Web-21 on 4338.

With the current data in the crew checkout, check quiet hours, forecast 0.53 GB from the main checkout, then use `python3 tools/package_web.py Sitara-Web-22-Flight`. Choose a new name when repeating. Use `unzip -q` into a fresh directory after another 0.16 GB preflight. From the extracted folder run `python3 serve_web.py --verify-only`, then `./Start\ Sitara.command --no-open --port 4339`. The launcher and the Low launcher each verified all 64 indexed site files. Vite still warns about bundle sizes. Windows and real low-end hardware remain open.

In the crew checkout, artifacts/verify/fly41-build.log and launch22-01 through launch22-05 hold the checks. For the browser scripts use `BASE=http://127.0.0.1:4339` from web with fresh ART directories and headless, muted Chrome. Use the same ART when decoding the output.

- launch22-02-peer ran `python3 tests/portable.py --wasm PATH/TO/site/pilot.mjs`. All 76 normal, 73 held and 42 early-cutoff samples and cross-loading passed. No position or velocity discrepancy against native.
- launch22-02-entry ran test/package.mjs with INDEX pointing at the extracted build-info.json, checked the served JavaScript, pilot and HTML hashes, blocked off-site requests and measured the opening screen, lab visit, return and boarding. Low WebGL 2 opened in 409 ms and WebGPU in 330 ms on this Mac. These are single observations.
- test/fly.mjs passed on WebGL 2, WebGPU and the 320 px layout. Active steering, hold, lost focus, release, stage, map and restart gave the same measured 584.05 m deviation at T+40. test/fly-live.mjs on Low covered the running clock, saved stick, reload, controller disconnect, pause and review. test/capture-controls.mjs passed the seven header sizes, replay view, selection, touch and fallback cases. See launch22-02-scenes.jpg.
- [Capture tests](piloting.md#capture-checks) with ONLY=gl,gpu recorded 234 pictures in each clip. Measured launch delays were 339 ms on Low and 337 ms on High against 312 ms of travel. Both loaded, sought and played to the end with zero reported playback drops. See launch22-02-playback.jpg. These clips use a controlled audio diagnostic and the game's own flight. Timing on a different device can vary.
- launch22-04-flight ran test/flight.mjs on Low and reached tick 178142 with 1.00000845 unpowered turns. launch22-04-film-movie exercised the optional offline WebM, image sequence and mix on Low. launch22-05-decoded ran `python3 tools/check_film_movie.py ART gl`. It decoded 140 frames at 960 × 540, the cut at frame 123 and 280,000 stereo sample frames. Correlation against the mix exceeded 0.99946 with zero sample offset on each block. test/film-watch.mjs played to 5.833333 s with no dropped pictures and sought across the cut. See [staging storage](../STORAGE.md#web-22-staging).

## Work in priority order

The latest 29 December direction puts [piloting the rocket](../ROADMAP.md#fly-a-mission) first. Test hands-on steering, staging and integrated photo and video modes in the same flight. Preserve existing editing and export tools. Keep the dates, daily playable fallback, graphics comparisons and clean extraction checks. Document any unfinished features at freeze.

| Target | Acceptance |
| --- | --- |
| 28 Dec | Preserve a fallback archive. Fly the extracted game from the pad through recovery. Exercise abort, replay, report, low graphics and touch layouts. |
| 29–30 Dec | Integrate verified pad work. Check the boarding route, escape hardware, crew and launch views against references. Retest ordinary flight and failures after shared changes. |
| 31 Dec | Walk through the mission as a new player. Fix unclear controls, lost progress, broken retries and camera obstructions. Inspect both detail levels. |
| 1 Jan | Test a fresh browser profile, long checkpoint restores, WebGL 2 and touch. Measure actual frame times on available machines. Keep hardware gaps open. |
| 2 Jan | Rebuild the native clients where supported. Compare commands and outcomes, address crashes, repeat the browser tests and capture real gameplay. |
| 3–4 Jan | Freeze the strongest passing build. Extract it to a clean directory, repeat the critical routes and document the exact launchers, known limits and evidence. |

Preserve all unverified work including additional roles, sites, campaigns, inspection tools, art reviews and hardware coverage. A local rehearsal does not satisfy the final M8 checks. Keep packages and captures off GitHub. No external publishing.

## Reproduce the browser checks

Follow [browser preparation](../README.md#fly-in-the-browser) first. Refresh the native and WASM pilots, assets and `python3 tools/web_data.py` together after changes. From the project root with quiet hours inactive, use a new package name for each run.

```sh
python3 tools/quiet.py
python3 tools/storage.py --extra-gb 0.7 --destination artifacts
python3 tests/browser_package.py
python3 tests/staged_terrain.py
python3 tools/web_inputs.py
python3 tools/package_web.py Sitara-Web-03
unzip -q artifacts/package/Sitara-Web-03.zip -d artifacts/check-03
python3 artifacts/check-03/Sitara-Web-03/serve_web.py --verify-only
python3 artifacts/check-03/Sitara-Web-03/serve_web.py --no-open
```

Use another terminal in the project root for the checks. Only one game server can own port 4179. Keep existing saves intact by using the isolated test profiles.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/check-03/flight
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/check-03/abort
cd web
export BASE=http://127.0.0.1:4179 D=../artifacts/check-03
INDEX=$D/Sitara-Web-03/build-info.json ART=$D/package node test/package.mjs
ART=$D/escape REF=$D/abort/native/flight.json node test/escape.mjs
ART=$D/return FLIGHT=$D/flight/native node test/return.mjs
```

For the new ground branch, also run the [flight file transfer](m2-flight-files.md) and [preparation](m2-ground-input.md) checks after extracting. Web-02 remains available separately.

Inspect the images. The start check uses ordinary time and blocks off-site requests. With `INDEX` it first compares the two web pages, pilot binary and JavaScript entries served on the fixed port to the expected extraction. It then checks the model reported by the live pilot. The `*-start.json` files include elapsed navigation time to the visible Begin button in a fresh profile. This includes automation overhead. The recorded body byte count only covers resources in the page timing buffer. The long flight checks advance the real simulation clock under test control. Touch layouts in headless Chrome cannot establish real phone performance.

## Input and extraction checks · 28 December

These checks apply to the next package. Web-02 still uses its original launcher. The previous package source checked the filenames and nonzero sizes. The older pad staging directory met all 35 conditions with no assembly crane, access decks or compatible effects. Reproduced with `artifacts/verify/inputs-before.log`.

The [package input check](../tools/web_inputs.py) compares copied bytes, the two export manifests, mesh names in both detail levels, the reference scenario and the Sriharikota data. It runs a [short flight comparison](../web/test/bundle.mjs) through the actual staged Emscripten module and native pilot. This includes issuing ground orders, a hoist motion, a hold and restoring the saved input stream. It checks the presence and sizes of the corresponding effects interfaces. A mixer export check plays no sound.

The terrain check compares the staged cutout and all shore stations to A08, checks expected dimensions and reads the First Pad position, height and image coordinates from both binary grids. It samples the west, centre and east of each row inside the 80 m foundation. A grid with the earlier height error passed the structural checks but failed this one in `artifacts/verify/terrain-stage-stale.log`. [The separate test](../tests/staged_terrain.py) perturbs copies of the actual stage.

The package tool also checks the assembled site against those original bytes after Vite finishes. It writes a local `build-info.json` with the model and a hash per site file. The launcher compares the extracted site with that list before serving anything. It reports the first affected name. The index detects incomplete and mixed extractions. It does not authenticate the publisher or certify that the visual result is correct. Keep that file next to the launcher.

- `python3 tools/web_inputs.py` correctly rejected the old stage in `artifacts/verify/inputs-stale.log`. Found an eight-entry pilot, missing acoustic and lighting interfaces, outdated credits and 13 absent assembly pivots. The section and mixer interfaces, registered terrain headers, atlas dimensions and all 6,915 Low stand locations, heights and variants within 15,889 High entries passed. Independent native pilot samples in `bundle-current.log` have 33 transport poses, three platforms, six hoist poses and three optics at tick 8625. The old module comparison failed before the matching half of the test.
- `python3 tests/browser_package.py` passed isolated small-file checks for absent and unexpected input, a truncated terrain grid, canopy mismatch, replacement between input and bundle, missing or changed script and incomplete index. The first run lacked the checker. Evidence is in `browser-proof-first.log` and `browser-proof.log`. No packages or browser launches during quiet hours.
- [Web-03b](m2-prepared.md) passed with rebuilt pilots and both GLB tiers, two verified extractions and actual flight checks. The release matrix still needs hardware and performance measurements.

## Unattended browser checks

From the project root, run `python3 tools/quiet.py` before a job. For a script use `python3 tools/quiet.py --check`. An active hold exits nonzero. The local flag stays with the development checkout. It does not ship with the offline game.

All 44 Playwright suites import [the shared launcher](../web/test/browser.mjs). The first check runs before suite setup, the second immediately before opening a fresh headless Chrome with muted output. Neither check changes the system volume or the owner's hold. Browser audio tests can still examine the internal graph. They cannot prove audible quality.

On 28 December `python3 tests/quiet_hours.py` passed nine deferred Python jobs, coverage of the browser imports, automatic expiry and early end with a temporary marker. During the real hold, `node web/test/browser.mjs` exited before loading Playwright. The module alone never opens a browser. Syntax checks passed on all changed test scripts. See `artifacts/verify/quiet-web.log` and `quiet-node-check.log`. The [Web-03b checks](m2-prepared.md) exercised the allowed path after expiry. A hold does not cancel a process that already started. Direct third-party commands still require a separate status check.

## Web-05 from an extraction

28 December 2026 UTC, M2 rehearsal with the M3 First Pad visit. [Play locally](http://127.0.0.1:4192/flight.html) or run `python3 artifacts/package/Sitara-Web-05/serve_web.py --no-open --port 4192` first if the port is free. The ZIP in the main checkout matches the tested one in .local/crew-loop. The 34,931,992-byte ZIP has SHA-256 `db68a398876f4146060ebf727b6500a40d78129d06f5a801a7170e31ce0befe0`. Model 62b83e9089d0, source 06d2cae. No public binary release.

- Repeat the preparation and package commands above using 05 for 03 and port 4192 for 4179. Keep earlier downloads and extractions. Verify the extracted build with `--verify-only`. The input contract now checks 37 names. The site inventory has 50 files.
- In the test checkout set `BASE=http://127.0.0.1:4192 D=../artifacts/check-05` in web and export them. Use the package, escape and return commands above. For phase and preparation tests use the native run folders from [ground verification](m3-first.md#joined-ground-verification) and [phase reconstruction](m2-prepared.md). See logs `artifacts/verify/b05-*.log` for the corresponding fresh native and Wasm flight, early exercise, escape, starts and resume runs. The core reached tick 5,146,158 with 381 events. It replayed the saved points through the same outcome.
- `INDEX=$D/Sitara-Web-05/build-info.json ART=$D/package node test/package.mjs` gave visible Begin after 263 ms WebGPU and 349 ms forced WebGL 2 in this single local cold-profile sample including polling. Both opened the laboratory and boarded with external requests blocked. Real low-end and physical touch timings remain open.
- `REF=$D/ground/native SCENE=../artifacts/verify/b5-scene.json ART=$D/ground/web node --experimental-strip-types test/ground.mjs` passed 12 preparations across PC and phone layouts, including the camera over the working bogie. The matched hall cover/floor red ratios were 0.927 and 0.932 in the browsers and 0.825 and 0.860 on Mac. For `tests/wheel_light.py` give only the shaded shots 08-0 and ground-42. It finds the corresponding sunlit shots itself. A second invocation incorrectly passed sunlight to the indoor floor test (web05-wheels-sun.log). The correct paired run and independent outdoor function both passed in web05-bogie and web05-openlight. The outdoor median sidewall red measured 217 and 226 respectively, with no clipped samples.
- The real browser worker flew from Begin through deorbit and crew recovery, using controlled simulation time. Additional layouts resumed previously generated points. The pad escape reached recovery at 93,714 on four configurations. The seven First Pad views, 31 survey frames, elevator and hatch, controller, keyboard, camera track, flight transfer and model rejection checks ran on the extracted game. For each UI check use `ART=$D/$suite node --experimental-strip-types test/$suite.mjs` with the inputs required by that suite. See `artifacts/verify/web05-*.log` and `artifacts/check-05`. Local comparison sheets `w05-labels.jpg`, `w05-flight.jpg` and `w05-operations.jpg` show home, both pads, escape, wheels and return. The night entry is hard to read. The perimeter lighting and registration issues in [the First Pad review](m3-first.md#night-work-at-first-pad) remain.

## Web-06 from an extraction

28 December 2026 UTC. [Play Web-06](http://127.0.0.1:4193/flight.html) or run `python3 artifacts/package/Sitara-Web-06/serve_web.py --port 4193` from the main checkout. Choose **Begin mission → Camera → Engineer** before boarding. Try **F** and **F** again to record a reading and advance. At the First Pad, walk around the trench or choose point 5. **C** returns to the pilot. See [the controls and source tests](m3-field.md). The existing packaged Mac player predates this work.

The source at `c852ea4` produced a 34,937,809-byte ZIP. SHA-256 is `386cd040ea3dd2567e464da6c69f70bb444381a52ce89007fa61c6cb5e31dafe`. The two ZIP copies compared equal and both extracted folders passed the 50-file check for model `62b83e9089d0`. The test server used a fresh extraction in `.local/crew-loop/artifacts/check-06`. Polling first observed the Begin action at 338 ms on forced WebGL 2 and 261 ms on WebGPU, one local observation per backend. Both opened offline and reached boarding after inspection.

Repeat the preparation, extraction and worker checks above with a fresh suffix and port. The ordinary readiness flight and starting cards use separate generators. From the project root in the test checkout use the commands below with fresh output paths. The first ground browser attempt, `web06-ground.log`, correctly stopped for a missing 9.json after the ordinary readiness test. We generated all three cards separately for each pilot, compared them byte for byte, then ran the full browser ground check into `ground/web-2`.

```sh
python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --full --output artifacts/check-06/ground
python3 tests/yard_starts.py build/native/pilot --output artifacts/check-06/ground/native
python3 tests/yard_starts.py build/wasm/pilot.mjs --output artifacts/check-06/ground/wasm
cd web
export BASE=http://127.0.0.1:4193 D=../artifacts/check-06
REF=$D/ground/native SCENE=../artifacts/verify/b5-scene.json ART=$D/ground/web-2 node --experimental-strip-types test/ground.mjs
for suite in field walking-resume first-visit survey controller ingress track keyboard-route flight-files walk control
do
  EARLIER=../../../artifacts/week-one/flight/native/orbit.sitara ART=$D/$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

The evidence is in `artifacts/verify/{b06,web06}-*.log` and the matching folders under `artifacts/check-06`. Shared-core runs matched the 381-event default flight (recovered at tick 5,146,158), the 154-event shorter exercise, the escape, the full readiness route, eight mission starts and the three preparation starts. The browser played to crew recovery and the escape exercise reached recovery on tick 93,714. Saved recordings, keyboard operation, ingress, hold and stale telemetry, seven First Pad views, 31 comparisons per graphics backend, all six survey layouts and the camera checks passed. Compare `w6-open.jpg` and `w6-return.jpg` locally. The entry shot still loses the capsule against dark water. Close First Pad detail, the physical mission room, actual handheld devices, Windows and low-end computers remain open.

## Web-07 from an extraction

28 December 2026 UTC. Use `python3 artifacts/package/Sitara-Web-07/serve_web.py --port 4194`. Enter the [live launch room](m3-room.md) with K then B. The early survey, preparation and missions are still available. Per-origin browser saves stay separate. The local ZIP is 36,283,335 bytes with SHA-256 `ae0068cbf197d5176c831fac575e644b268d94c1478ca923d38680d2ab5b5ab0`. The copies compared equal. Both extractions passed the 54-file site check for model `62b83e9089d0`. Generated downloads and test evidence stay local.

From the development checkout, repeat the Web-06 procedure with a fresh directory, port and label. Add the following checks with the current pilots. The packer test initially failed on the old count of 37 static inputs. The next check exposed an incomplete site index that could omit a room file. It now verifies all 40 inputs and checks each room file independently for deletion, damage and removal from the manifest.

```sh
python3 tests/browser_package.py
python3 tests/staged_terrain.py
python3 tools/web_inputs.py
python3 tools/package_web.py Sitara-Web-07
unzip -q artifacts/package/Sitara-Web-07.zip -d artifacts/check-07
python3 artifacts/check-07/Sitara-Web-07/serve_web.py --verify-only
# In another terminal serve that extraction with --no-open --port 4194.
python3 tests/yard_scene.py build/native/pilot --assets build/assets --output artifacts/verify/b07-scene.json
python3 tests/yard_scene.py build/wasm/pilot.mjs --assets build/assets --output artifacts/verify/b07-scene-wasm.json
cmp artifacts/verify/b07-scene.json artifacts/verify/b07-scene-wasm.json
cd web
export BASE=http://127.0.0.1:4194 D=../artifacts/check-07
INDEX=$D/Sitara-Web-07/build-info.json ART=$D/package node --experimental-strip-types test/package.mjs
for suite in room room-review field walking-resume first-visit survey controller ingress track keyboard-route
do
  ART=$D/$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
REF=$D/ground/native SCENE=../artifacts/verify/b07-scene.json ART=$D/ground/web-2 node --experimental-strip-types test/ground.mjs
```

On this Mac, the first observed Begin action took 343 ms on Low WebGL 2 and 260 ms on automatic WebGPU. Both opened offline, inspected the vehicle and returned to board. With the extracted room, 240 intervals per view in the gallery and aisle measured 16.70–16.80 ms at p95 at 1920 × 1080 WebGPU and 1280 × 720 Low WebGL 2. These are single headless desktop runs. The room controls passed all six layouts, including ingress, restraints, veto, pause and crew transfer. Inspect `artifacts/verify/web07-room-check.jpg` for the two camera heights, ascent, independent optical loss, radio loss and radio reacquisition.

The native and Wasm pilots matched through tick 5146158, 381 events, four restores, the shorter exercise, escape and phase entries. The first ground browser run compared against Web-05 states without optical observations (`web07-ground.log`). Fresh independent pilots produced identical 44-state traces. All 12 browser preparations passed against those traces (`web07b-ground.log`). Field, survey, walking resume, first visit, controller, ingress, 31 camera comparisons per configuration and keyboard routes passed. Evidence is under `artifacts/verify/{b07,web07}*.log` and `artifacts/check-07`. The earlier limitations around entry lighting, First Pad detail and untested physical machines still apply.

Full extraction follow-up against `1bda30b`. Run these additional routes with the same BASE and D and the fresh comparison files generated by the ordinary, shorter and escape missions above. The EARLIER path is a deliberately older model from the main checkout.

```sh
REF=$D/starts/native SAVED=$D/early/native/orbit.sitara ART=$D/starts/web node --experimental-strip-types test/starts.mjs
REF=$D/abort/native/flight.json ART=$D/escape node --experimental-strip-types test/escape.mjs
FLIGHT=$D/flight/native ART=$D/return-ui node --experimental-strip-types test/return.mjs
EARLIER=../../../artifacts/week-one/flight/native/orbit.sitara ART=$D/flight-files node --experimental-strip-types test/flight-files.mjs
ART=$D/walk node --experimental-strip-types test/walk.mjs
ART=$D/control node --experimental-strip-types test/control.mjs
```

The phase routes preserved the manual recording. Browser WebGPU, WebGL 2 and emulated touch reached the same recovered tick as the native pilot. Additional short layouts and final-state reload checks also reached the recorded conclusion. The escape ended at tick 93714. Portable recordings, old model rejection, checksum rejection, private storage, the walk, a 600-tick hold, launch, stale link, restore and the scrub branch all passed. See `web07-{starts,escape,return,flight-files,walk,control}.log`. The visual review in `artifacts/verify/w7-return.jpg` shows the dark entry, canopy descent, swimmer and three recovered players.

## Web-08 from an extraction

28 December 2026 UTC. Run `python3 artifacts/package/Sitara-Web-08/serve_web.py --port 4195`. Begin mission, finish the three ingress steps, use K to take the director's chair, then C for crew systems or W for weather. Open B to look around. In Weather, start the storm with I before the service arm moves. Follow the hazard and the separate launch objections. [How to check the storm](m3-room.md#weather-on-desktop).

The local archive built from `5933b4e` is 36,292,312 bytes, SHA-256 `d4f86d8621a17c3c30e9379241581af2bbc6d13a3548af7eb5bcd20949f64054`. The copy in the main checkout compared equal. Both extracted servers verified 54 files, model `62b83e9089d0`. Use the Web-06 and Web-07 procedures above with Web-08, port 4195 and fresh `artifacts/check-08` pilots and scene (`b08-scene.json`). Add these commands after the ordinary extraction tests.

```sh
cd web
export BASE=http://127.0.0.1:4195 D=../artifacts/check-08
for test in crew-desk weather-desk storm; do
  ART=$D/$test node --experimental-strip-types test/$test.mjs || exit 1
done
python3 ../tests/weather_contrast.py $D/storm
```

The Begin button appeared after 350 ms on 1280 × 720 Low WebGL 2 and 267 ms on automatic WebGPU in the offline opening test. Both entered vehicle inspection and boarded. Gallery and aisle each gave 60.0 mean fps and 16.70–16.80 ms p95 across 240 intervals at 1920 × 1080 WebGPU and 1280 × 720 Low WebGL 2. Both duties passed the six layouts. The remote camera's storm to clear contrast ratio measured 0.495 and 0.477 respectively. See `artifacts/verify/web08-desks.jpg`.

Native and Wasm reached tick 5146158 with 381 events, including checks from four saves. The short case reached 283650 with 154 events, and the escape reached 93714 with 119. All eight flight starts and three ground starts agreed. Browser preparation, phase cards, manual recording preservation, escape, full recovery on both backends and emulated touch, short layout reloads, portable files, checksum rejection, model boundary, private storage, walking, survey, field, camera tracking, controller, ingress, keyboard, hold, outage, replay and scrub passed. The capsule is still too dark in the night entry view. Inspect `artifacts/verify/web08-flight.jpg`, `{b08,web08}*.log` and `artifacts/check-08`. These results apply to muted headless Chrome on this Mac. Windows, physical touch, representative low-end machines and a current packaged UE build remain untested.

## Web-09 from an extraction

29 December 2026 UTC. Use the [local flight](http://127.0.0.1:4196/flight.html) or [Low](http://127.0.0.1:4196/flight.html?quality=low&backend=gl). The source was `c5bd607`, model `62b83e9089d0`. The local `artifacts/package/Sitara-Web-09.zip` weighs 36,307,126 bytes. Its SHA-256 is `993118e3f6f521a7dec6d099275d4ff62544b3eeb5cfdd01b32c6ecb4aeffeb2`. The two ZIPs, extractions and 54 site file hashes matched. Web-08 remains on port 4195. Keep using the same address when resuming a recording.

Try **Choose phase → Night splashdown → Start here → N → Recovery team → B**. Use **A** to look at the search chart, **Q** to select an order, **Enter** to send it and **B** to take the helm. Follow the actual fixes and bring all three crew aboard. The [desk exercises](m3-room.md) also cover the launch poll, crew readiness, rain hold, vehicle, trajectory and delayed communications.

From the main directory after extracting the ZIP, verify the files and start a private listener. In the test checkout, repeat the previous browser exercises with the new address, new evidence folders and `check-09` references. For the three new stations, use the saved Unreal inputs and run both comparisons. Choose fresh evidence names on reruns.

```sh
python3 tools/quiet.py --check
python3 artifacts/package/Sitara-Web-09/serve_web.py --verify-only
python3 artifacts/package/Sitara-Web-09/serve_web.py --no-open --port 4196
```

```sh
cd web
export BASE=http://127.0.0.1:4196 D=../artifacts/check-09
for tier in 0 1; do
  ref=room-1312x738/rc29
  if [ "$tier" = 1 ]; then ref=room-low-1120x630/rc30; fi
  for test in dynamics-parity comms-parity recovery-parity; do
    REF=../artifacts/ue/offscreen/$ref LOW=$tier ART=$D/paired-$tier/$test \
      node --experimental-strip-types test/$test.mjs || exit 1
  done
done
```

The High and Low comparisons each passed 28 tracking states, 37 communications states and 53 recovery states. Maximum numerical difference was zero across 8,843, 1,314 and 14,684 values respectively. The browser replayed timed commands using its own pilot. Native and Wasm reached 5,146,158 ticks and 381 events with four restores, 283,650 and 154 on the short flight, and 93,714 and 119 on escape. All eight phase starts, three preparation starts and scene transforms matched.

In muted headless Chrome on this Mac the offline Begin button appeared after 384 ms in Low WebGL 2 and 286 ms in WebGPU at 1280 × 720. Gallery, aisle and the three new duties each averaged 60.0 fps for 240 intervals per view at 1920 × 1080 WebGPU and 1280 × 720 Low WebGL 2. Median was 16.70 ms and p95 16.70–16.80 ms. The boat closed on its reported fix from 1,561 m to about 1,462 m during the recovery timing run. These observations do not establish performance on a low-end PC.

Phase starts and the recovery layout check were interrupted and passed on a fresh run. Preparation, field survey, crew walk, 37.53 m lift, boarding, control inputs, weather, tracking, communication, recording transfer, corrupt file rejection, checkpoint retention, orbital insertion, abort, entry, splashdown, recovery, pause, resume and replay passed. See the local `artifacts/check-09`, `artifacts/verify/{b09,web09}*.log` and `artifacts/verify/web09r-{journey,sea}.jpg`. The capsule is still very dark during night entry. Physical touch, other browsers, Windows, low-end machines and a current standalone Unreal build remain open.

The first full paired launch poll (web09r-control) stopped with ENOENT at the missing Low trace. I left the older pilot's recordings separate, captured 19 frames with `python3 tools/desktop.py --mute --offscreen --control --low` and reran `UE=../artifacts/ue/offscreen ART=$D/web09s/control node --experimental-strip-types test/control.mjs` from web with BASE as above. Tick 641 began a 600-tick hold, tick 773 paused and tick 1981 released the vehicle once. WebGPU, Low WebGL 2 and emulated touch matched their paired inputs including lost contact, restore and scrub. See the two `web09s-*.log` files and `artifacts/ue/offscreen/control-low` in the test checkout.

## Web-10 from an extraction

29 December 2026 UTC. [Play Web-10](http://127.0.0.1:4197/flight.html) or [start on Low WebGL 2](http://127.0.0.1:4197/flight.html?quality=low&backend=gl). Choose **Choose phase → Atmospheric entry → Start here** to see the [entry lighting and return camera](m2-entry-light.md). **N** shows the return desk. Close the desk and use **U** for a clean view. **Parachute descent** starts just before the daylight cover separation. The brightness of the gas and shield is estimated. The effect reads the live flight state.

The local `artifacts/package/Sitara-Web-10.zip` from source `93d956c` contains 36,312,214 bytes. SHA-256 is `2fea83d376ff87386e6044cce928f4627b4b068ce06ab204c54dcf07b1412700`. All 54 site files passed verification in separate extractions. The game model remains `62b83e9089d0`. The copies in the main and test checkouts compared equal. Use the launcher in the main checkout. Keep Web-09 on 4196 for its browser storage. A different localhost port has separate local saves.

```sh
python3 tools/quiet.py --check
python3 artifacts/package/Sitara-Web-10/serve_web.py --verify-only
python3 artifacts/package/Sitara-Web-10/serve_web.py --no-open --port 4197
```

Repeat the Web-09 commands with port 4197 and fresh folders under `artifacts/check-10`. For this run the second pilot was `artifacts/check-10/Sitara-Web-10/site/pilot.mjs` straight from the archive. Use the same file for both flight and yard comparisons. Generate each scene with `python3 tests/yard_scene.py PILOT --assets build/assets --output OUTPUT`. Run `tests/phase_starts.py` with `--day`, `--short` and `--escape` pointing at the new flight, early and abort directories. For the camera comparisons use the High and Low Mac captures from [the editor tests](m2-entry-light.md#mac-editor-checks).

```sh
cd web
export BASE=http://127.0.0.1:4197 D=../artifacts/check-10
INDEX=$D/Sitara-Web-10/build-info.json ART=$D/w10a/package node test/package.mjs
for route in entry-light entry-frame descent; do
  ART=$D/w10a/$route node --experimental-strip-types test/$route.mjs || exit 1
done
python3 ../tests/cover_frame.py $D/w10a/descent
python3 ../tests/entry_views.py $D/w10a/entry-light ../artifacts/ue/offscreen/reentry/rim29
python3 ../tests/entry_views.py $D/w10a/entry-light ../artifacts/ue/offscreen/reentry-low-1024x576/rim30 --low
REF=$D/ground/native SCENE=$D/native-scene.json ART=$D/w10c/ground node --experimental-strip-types test/ground.mjs
```

The test checkout preserves logs in `artifacts/verify` and captures in `artifacts/check-10`. The cold opening reached Begin in 352 ms on Low WebGL 2 and 249 ms on automatic WebGPU, both at 1280 × 720, with off-site requests blocked. Both opened vehicle inspection, returned and boarded. Web10 native and archive pilots matched the full recovery at 5,146,158 ticks and 381 events, short exercise at 283,650 and 154, and escape at 93,714 and 119. All four restores and all eight starts matched. Both yard runs and preparation starts passed. The independent scene dumps were byte-identical across 44 states, 33 movable pad transforms and 16 axle positions.

- W10a passed the entry and exact replay tests on both tiers. At peak the browser and Mac warm pixel counts were 4,431 and 4,638 on High, 4,473 and 4,825 on Low. All six common snapshots on both tiers reported zero position and velocity differences. The projected capsule cleared both portrait panels by at least nine pixels. Inspect the four daylight series and the night study.
- W10b covered return and recovery, escape, replay and branching, portable flights and rejected files, restart checkpoints, walking and ingress, keyboard and controller operations, orbit and attitude, launch control, both pad visits, survey and tracking cameras. The paired lift rose 37.53 m. See `artifacts/verify/web10walk.jpg` and `web10approach.jpg`.
- W10c checked the three preparation choices, starts, room and seven control duties, the weather front and its image contrast, radio, title and resume. View `artifacts/verify/web10control.jpg`. Each tier had zero maximum numerical difference against the corresponding earlier Mac room captures at 28 tracking, 37 communications and 53 recovery observations. See `web10h` and `web10l` logs. Those station checks reuse the same flight model and unchanged room. They are separate from the freshly built Mac return tests.

W10d passed control reload during a hold, tracking, communication and the 1× entry profile. On this Mac each room camera and entry averaged 60.0 fps across 240 intervals. At 1920 × 1080 WebGPU, entry median, p95 and p99 were 16.70, 16.70 and 16.80 ms. On 1280 × 720 WebGL 2 Low they were 16.70, 16.80 and 16.80 ms. Neither had an interval above 100 ms. Headless, muted Chrome on the same computer cannot establish low-end or physical phone performance.

The live recovery check in W10d **failed** with a seven-tick chart age against a four-tick maximum. Web-10 remains available for comparison. Use the corrected build below.

## Web-10b and the live clock

Open [Web-10b](http://127.0.0.1:4198/flight.html) or [Low](http://127.0.0.1:4198/flight.html?quality=low&backend=gl). For a stopped server use `python3 artifacts/package/Sitara-Web-10b/serve_web.py --port 4198` in the main checkout. Try **Choose phase → Night splashdown → Start here**. Press **N**, select **Recovery team**, open the [room](m3-room.md#recovery-chair) and choose **Search plot**. Launch and follow after the interlock clears.

W10-age-red sampled the previous extraction in a browser animation callback and again 8 ms later. In all 24 pairs the first observation used a plot no more than four steps old. The second could compare an updated flight reply with the preceding frame. At 10×, a flight step of 50 ms occupies only 5 ms of wall time. A worker advance of three ticks after a chart age of four produced the observed seven.

The flight display now updates the HTML instruments for live advances at the start of the same draw as the room. The text view retains the actual presented state and its matching event prefix. The most recent worker tick is separately observable in `workerTick`. The actual room renderer records `room.renderedTick` after submission. Measured packet times, chart sampling period, ship positions and the dynamic flight law are unchanged. The [test](../web/test/recovery-live.mjs) retains its original age and exact chart and sea level tests. It checks 24 further pairs outside the timing sample against the room render, approach step, worker and event count.

W10-frame1 on port 4185 gave ages of zero or three in the 96 readings across the two tiers. Worker replies led the draw by up to four ticks. The original age assertion passed too. W10e passed live replay, live control, both replay branches, the keyboard and controller exercises, entry and recovery desks. The phase test lost its Vite page while the source was being formatted. Repeat it on an immutable extraction. The Mac fallback signature passed before and after reclaiming [old intermediates](../STORAGE.md#superseded-editor-compilation).

The 36,312,420-byte `Sitara-Web-10b.zip` has SHA-256 `a809c594069b052db16cbfe80f79b16b783384adc816689950bc3597887d1eb3`. Both independent extractions passed the 54-file verification and matched by recursive comparison. The opening test boarded on WebGL 2 Low and WebGPU after 343 and 260 ms to Begin respectively. All flight, effects and mixer binaries match Web-10 byte for byte. Use its native reference files with the new package manifest and listener.

```sh
cd web
export BASE=http://127.0.0.1:4198 D=../artifacts/check-10b REFROOT=../artifacts/check-10
INDEX=$D/Sitara-Web-10b/build-info.json ART=$D/clock1/package node test/package.mjs
ART=$D/clock1/recovery-live node --experimental-strip-types test/recovery-live.mjs
REF=$REFROOT/starts/native SAVED=$REFROOT/early/native/orbit.sitara ART=$D/clock1/starts node --experimental-strip-types test/starts.mjs
```

### Extracted route checks · 29 December

All the following runs used the local ZIP contents at 4198. Evidence folders below are relative to `artifacts/check-10b` in the pad worktree. Retain the Web-10 native comparison files named in the commands above. The clock change affects only rendering, input observation and tests.

- `clock1` exercised all eight phase choices against the native starts, including one reload with an existing recording. The poll resumed with the count held. Live replay paused, restored the original seat and continued the held mission. Descent, cover, entry light and small-screen framing checks passed. Inspect `entry-light/gpu-peak.png` and `gl-peak.png`.
- `clock1/recovery-live/{gpu,gl}-age.json` contains 24 pairs per renderer. All 96 readings had a plot age of zero or three ticks against a limit of four. The worker led the rendered tick by at most four. At 10×, range from boat to fix fell from 1,560.82 m to 1,425.39 m and 1,425.87 m respectively. In 240 frame intervals each, WebGPU at 1920 × 1080 and WebGL 2 Low at 1280 × 720 averaged 60.0 fps with p95 16.70 and 16.80 ms on this Mac. No speed claim for a physical low-end PC.
- `clock2` reached recovery at 5,146,158, reproduced the saved finish, recovered the abort crew at 93,714 and checked sea rescue through three assisted transfers. Both replay branches, the lift and arm, ingress, keyboard focus and held controls, walking save, gamepad disconnect, flight exchange, rejected files, restarts, control, room review and search desk ran in isolated profiles. Both room views gave 60.0 fps at the two desktop sizes. Controller and touch inputs are simulated.
- `web10bh` and `web10bl` each matched Unreal across 28 dynamics states (8,843 numbers), 37 communications states (1,314) and 53 recovery states (14,684), maximum absolute difference zero. These are comparisons to recorded editor runs at the matching tier. No commercial operating procedures or flight telemetry are implied.
- `clock3` checked ground preparation, ascent, six attitude views, both pad visits, remote tracking, crew, weather, dynamics, communications, radio and the title. All three live tests (entry, dynamics, communications) averaged 60.0 fps over 240 frame intervals per tier. Rain core to clear luminance ratios were 0.495 and 0.477. Both entry comparisons with Unreal passed across six states each, with zero difference in position and velocity. The visible entry glow remains an illustration of simulated heating. See the [paired views](m2-entry-light.md).

For each named browser check use its own folder. For instance, from `web` with the environment above and the matching local editor captures available, run

```sh
ART=$D/clock2/walk node --experimental-strip-types test/walk.mjs
ART=$D/clock3/entry-live node --experimental-strip-types test/entry-live.mjs
ART=$D/web10bh/recovery-parity LOW=0 REF=../artifacts/ue/offscreen/room-1312x738/rc29 node --experimental-strip-types test/recovery-parity.mjs
ART=$D/web10bl/recovery-parity LOW=1 REF=../artifacts/ue/offscreen/room-low-1120x630/rc30 node --experimental-strip-types test/recovery-parity.mjs
```

Run the [browser checks](#reproduce-the-browser-checks) with the new BASE, separate capture paths and the existing native traces for the full exercise. Remain on a loopback interface. No ZIP or restricted imagery is part of the public source.

## Web-11 crew rehearsal

29 December 2026 UTC. [Play on 4201](http://127.0.0.1:4201/flight.html) or [use WebGL 2 Low](http://127.0.0.1:4201/flight.html?quality=low&backend=gl). **Begin mission → Suit up** adds the optional three-person rehearsal. Try O before the pressure check, correct the leak, switch seats with Q or delegate with D. **Join the van**, cycle C, ask the driver to stop with H and resume. Wait for the sliding door, **Leave van**, pause the guide with H and look at the steps. Enter at the deck hands over to the normal lift route. Jumping straight to boarding remains available.

Extract `artifacts/package/Sitara-Web-11.zip` outside an existing build. Start with either launcher or use `python3 serve_web.py --no-open --port 4201` from the extracted Sitara-Web-11 directory. This port has independent saves. Transfer a compatible recording through Flight files. It is a local development package, built from the integrated lighting and crew sources through b1683fc with the added controls in the launcher guide. It predates the separate regional night-lights and cloud update on main.

ZIP 37,922,416 bytes. SHA-256 `5d3914eac42c78edfa0c06e5e5e44462ea856aa7994846831435627cb5aca6e3`. Site model `62b83e9089d09737a942acab156f27f683a1e61ceac02e5165a37ccf5d1fa51e`. The 54 site files passed integrity checks and the fresh extraction matched the local folder recursively. On the test Mac, offline Begin was visible at 403 ms on Low and 394 ms on automatic High. Both entered, explored and boarded. Results are machine-specific.

### Repeat against the ZIP

Use new paths for each pass. The review checkout used the following after the ordinary build steps, packing and extraction. Check quiet hours and space first. Keep the separate server running. Use the extracted pilot when comparing the package.

```sh
D=artifacts/check-11
P=build/native/pilot
W=$D/Sitara-Web-11/site/pilot.mjs
python3 "$D/Sitara-Web-11/serve_web.py" --verify-only
python3 tests/mission.py --native "$P" --wasm "$W" --restore orbit entry afloat recovered --output "$D/flight"
python3 tests/mission.py --native "$P" --wasm "$W" --exercise --restore orbit entry afloat recovered --output "$D/early"
python3 tests/abort.py --pilot "$P" --compare "$W" --output "$D/abort"
for engine in native wasm
do
  exe=$P
  if [ "$engine" = wasm ]; then exe=$W; fi
  python3 tests/phase_starts.py --pilot "$exe" --day "$D/flight" --short "$D/early" --escape "$D/abort" --output "$D/starts/$engine" || exit 1
  python3 tests/yard_starts.py "$exe" --output "$D/ground/$engine" || exit 1
  python3 tests/yard_scene.py "$exe" --assets build/assets --output "$D/$engine-scene.json" || exit 1
done
cmp "$D/native-scene.json" "$D/wasm-scene.json"
python3 tests/preparation.py "$P" "$W"
python3 tests/van_motion.py "$W"
cd web
export BASE=http://127.0.0.1:4201 D=../artifacts/check-11
INDEX=$D/Sitara-Web-11/build-info.json ART=$D/review/package node test/package.mjs
REF=$D/starts/native SAVED=$D/early/native/orbit.sitara ART=$D/review/starts node test/starts.mjs
FLIGHT=$D/flight/native ART=$D/review/return node test/return.mjs
REF=$D/abort/native/flight.json ART=$D/review/escape node test/escape.mjs
REF=$D/ground/native SCENE=$D/native-scene.json ART=$D/review/ground node --experimental-strip-types test/ground.mjs
for suite in preparation fit-reference road stairs crew-live recovery-live control-live replay-live keyboard-route walk ingress walking-resume checkpoints controller room room-review crew-desk replay flight
do
  ART=$D/review/$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

### Observations from the extraction

- `pass11-tests.log` shows 100/100 native CTests. In `artifacts/verify/pair11-*.log` the nominal 5,146,158 ticks, 381 events and four fresh bookmark restorations agree. The early exercise ends on tick 283,650 with 154 events. Pad escape reaches recovery at tick 93,714, checks 16 transitions at actual speed and reports zero path disagreement. Launch site scene files match. Both engines pass 125 preparation samples and the extracted pilot passes 115 moving poses with eight door positions.
- `extract11a` in artifacts/check-11 holds the offline package, 88 responsive preparation states, 22 fitting, 32 road and 42 stair views. The first phase test accidentally used old default 900e8c69 references instead of 62b83e90. The observed orbit ticks were 176,437 and 176,595. A guard now checks the native reference and recording identities first. `extract11-stale.log` reproduces the diagnostic. After generating both reference sets again with the same model and the ZIP pilot, `extract11d-starts.log` passed all 16 phase selections with recordings preserved.
- `extract11b/crew-live` measures 78 gauge, 140 road and 120 stair intervals for each of 1920 × 1080 WebGPU and 1280 × 720 WebGL 2. The worker, presented clock, gauge, displayed speed, completion and actual actor poses were checked during motion. The 2,333 ms bend covered 2,350 ms of simulation at 1×. Both tiers gave 16.7 ms median and 16.7–16.8 ms p95. See `artifacts/verify/verify11-live.jpg`. The brake, stop, restart, door interlock and arrival passed. Both live recovery charts rendered 240 intervals at 60.0 fps. The live poll reloaded and a hold stopped the count. Replay preserved the parent flight.
- `extract11c` and `extract11d` cover the keyboard, controller emulation, cabin, walk, resume, flight file transfer, checkpoint isolation, control hall, vetoes, flight, six completed return layouts, four escape layouts, fields, First Pad, 31 paired survey comparisons per backend and 31 flight mounts on three layouts. For portable file revision checks use `EARLIER` with a verified recording from the earlier model. On 320 × 568 the return test verifies cancellation rather than completion. Test evidence is local. The address, ZIP and source tag are independent of the older launchers.
- Still unverified on physical Windows, touch, controller and minimum-spec machines. The native game does not yet expose the new preparation. The live path uses a simulated pressure, an inferred vehicle and an estimated service-stair interior. See [crew controls](m3-prep.md), [open issues](../KNOWN_ISSUES.md) and [storage](../STORAGE.md).

## Web-11b integrated rehearsal

29 December 2026 UTC. Source f0064e3 combines the Web-11 crew rehearsal with the 10b-Sky light and cloud changes. From the main checkout:

```sh
python3 artifacts/package/Sitara-Web-11b/serve_web.py --verify-only
python3 artifacts/package/Sitara-Web-11b/serve_web.py --no-open --port 4202
```

Open [Begin mission](http://127.0.0.1:4202/flight.html) or [Low graphics](http://127.0.0.1:4202/flight.html?quality=low&backend=gl). Choose Suit up. Try a loose ring with O before the pressure test. Use Q for the next seat, Enter for the indicated action or D to delegate. Cycle through the dial, side and wide views with C. Ask the driver to stop with H and resume with H. Continue from the launch deck or skip the exercise. At launch watch the coastline recede under the moving cloud layer. Local browser saves are port-specific. Use Flight files to transfer them. Keep the Web-11 comparison build on 4201.

The local ZIP has 39,248,522 bytes. SHA-256 is `316ccb3e47a312ff22d3e4048822589a557f3de9c501b1d27111ad3d9c6ff9f8`. Both checks of 55 served files passed. The freshly unzipped tree, the original package folder and the separate extraction in main matched. The pilot scripts and WASM matched Web-11 byte for byte. Binaries, local evidence and the NASA input tile stay outside Git.

Use the [Web-11 recipe](#repeat-against-the-zip) with name Sitara-Web-11b, port 4202 and fresh folders. In the crew worktree the evidence is in `artifacts/check-11b` and `artifacts/verify`. `launch11b-*` covers input validation and `python3 tools/package_web.py Sitara-Web-11b`, extraction, comparison and the launcher. `pair11b-*` covers native and extracted WASM histories, ground and pose comparisons. `main11b-*` covers the clean second extraction. Use these browser test names from web, setting BASE, ART, INDEX and the matching fresh references as above.

- `extract11ba` covers package, sky-crossing, fit-reference, road, stairs, ingress, preparation, crew-live, optical, surfaces and keyboard-route. Offline Begin became visible in 388 ms on WebGL 2 and 242 ms on WebGPU at 1280 × 720 on this Mac. Equipment and timings vary. The 78 pressure, 140 van and 120 stair frame intervals per backend had p95 at most 16.8 ms. Compare `verified11b.jpg` with the [matched light review](visual-overhaul.md#coastal-light-and-the-crew-route).
- `extract11bb` covers starts, return, escape, replay, flight, survey, track, ground, recovery-live, control-live, replay-live, crew-desk, first-visit and field. Restored and continuous recovery reached tick 5,146,158. The escape rehearsal reached recovery at tick 93,714. Both boat views measured 240 intervals with p95 16.7 ms. The command hold survived a reload. The two consecutive reviews, crew veto, ascent, seven First Pad camera stations, six field measurements, 31 flight cameras, limb colours and crown-shadow controls passed.
- Both mission lengths and the escape route preserved native/WASM histories through restore. Eight phase starts per pilot, 125 preparation samples, 115 shuttle poses and the 44 ground snapshots passed. Package corruption and missing-input checks passed. The browser tests used headless Chrome, muted audio and simulated touch. Physical Windows, controller and minimum-hardware coverage remains open. The Mac package listed above remains a separate earlier flight build. The new preparation controls in Unreal are still in development.
