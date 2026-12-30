# Fly your own rocket

[Fly by hand](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Controls](#first-orbit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Aaroh 01 → Fly by hand**. **C** advances to a decision and pauses. **W/S** change the pitch target or **R** sets the suggested pitch once. **Enter** drops the empty boosters and later the spent first stage. When the low point clears 150 km press **X** to cut power and **4** for the orbit. **Space** runs the clock. **F2** and **F3** open photo and video modes.

## First orbit

1. Use the stock survey rocket for your first try. **Fly by hand** starts paused just as the pad releases the vehicle. Both steering guidance and automatic staging are off. **Launch** is still the assisted route.
2. Use **Space** to watch the rocket rise. Try **V** for the ground camera and **Q/E** for roll. **C** will bring you to the next pitch change and pause. This also works at T+0. You have control throughout.
3. Check **Nose** and **Aim**. Nose is the measured pitch above the horizon and heading clockwise from north. A dash replaces heading within half a degree of vertical. Aim is the pitch and heading you command. If the next suggestion is 82°, three taps of **W** move aim from 90° to 81°. The vehicle will take time to turn. **S** raises aim. **A/D** change the bearing of the turn. **R** sets the suggested pitch once and leaves the heading alone.
4. Press **C** to fly on that aim. At a turn you can follow the new pitch suggestion or ignore it. If the controls say **Drop boosters**, press **Enter**. The liquid engines keep firing as the empty boosters drift away. Wait for the tank to empty, then use **Enter** again. Releasing this tank early throws away its propellant. The next stage can need a new pitch.
5. Aim for a low point above 150 km with a closed orbit. **C** pauses there if the vehicle makes it. Press **X** to shut down the liquid engines. In real time you have to watch and cut the thrust yourself. Use **4** to see the predicted coast and **P** to try a second burn. The low point can drift as you coast. An orbit just above the goal has little margin.
6. **[** and **]** change liquid power in five percent steps. **G** transfers pitch to guidance. Staging remains a separate choice. The controls work while paused. Open the flight log for retry, or return to your designs. In fleet mode other ships continue on the same clock, including during **C** advances.

## Read the horizon

The instrument looks along body +Z with +Y at the top. White wings mark your nose, the orange diamond marks aim and a mint ring shows velocity. The ring follows surface motion below 100 km, and inertial motion above that. It disappears below 1 m/s in surface mode. A chevron at the rim indicates a direction behind the nose. The line between blue and brown marks the local horizon. Rolling moves the globe. The letters mark cardinal directions. Map mode and the shortest layouts use the numerical readouts alone.

## How the stops work

The simulation computes a suggested turn from radial speed, altitude, gravity, horizontal speed, air velocity, pressure, vehicle mass and available thrust at the selected power. It uses the ascent controller's pitch law. The pilot keeps throttle authority, including at loads beyond the guidance limiter. This is a fictional uncrewed vehicle. The hints are fallible, especially with an unusual design, a large heading change, insufficient thrust or an already unsafe trajectory.

Each advance runs the flight integrator at 20 Hz. It checks for a six-degree pitch difference twice a second, with a four-second minimum if you already started outside the band. Each tick also checks for stage changes, burnout, orbit and failure. A single advance stops after at most 90 seconds. Time never advances on its own after a cue. Flight attitude responds to torque and inertia. Commands set a target and the simulated attitude controller moves toward it.

## Verify

From the crew worktree build the native and WebAssembly pilot targets. Run `python3 tests/handflight.py --wasm build/wasm/pilot.mjs`. It checks a manual orbit against a replay of ordinary ticks with the same steering and staging, including equality across both clients.

After staging the matching browser data, run from web with BASE set to the server and a new ART folder for each test. Use `ONLY=gl,gpu,small,short,wide,tablet,mid,phone,wideHD node --experimental-strip-types test/handflight.mjs` for layout, control, photo and restore checks. Use `ONLY=gl,gpu node --experimental-strip-types test/handflight-live.mjs` for a real clock with roll and individual pitch taps. The mobile layouts emulate touch in desktop Chromium.

## Local Web 42

[Play Web 42](http://127.0.0.1:4392/flight.html) · [Fly by hand](http://127.0.0.1:4392/hangar.html) · [Low graphics](http://127.0.0.1:4392/hangar.html?backend=gl&quality=low) · [Controls](play-42.md). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-42-Handflight/serve_web.py --port 4392`. Choose **Aaroh 01 → Fly by hand**. **C** advances to a decision and pauses. **W/S** change the pitch target or **R** sets the suggested pitch once. **Enter** drops the empty boosters and later the spent first stage. When the low point clears 150 km press **X** to cut power and **4** for the orbit. **Space** runs the clock. **F2** and **F3** open photo and video modes.

Extracted from `c4633ca35e000cdac911eee7a10d7606dd0d7e82`. The 121,186,753-byte ZIP has SHA-256 `cb858b9d07a5a5a6f2aae8fe28551fee9d96377fb4702069f00362daa1f4b8f5`. Use a new destination name when rebuilding. From the crew worktree use `python3 tools/package_web.py Sitara-Web-42-Handflight --zip-only --include ../.. --include ~/Movies/Sitara`. Check the extraction with `python3 tests/extracted_web.py ARCHIVE FOLDER` and `python3 FOLDER/serve_web.py --port 4392 --verify-only --no-open`. Set BASE to the server and INDEX to its extracted build-info.json for test/package.mjs. Run the pilot tests above with distinct evidence directories.

In crew helm10 the same paused burnout view as helm08 showed the two solid plumes stop, leaving the liquid plume. At empty core the liquid plume stopped too. See artifacts/verify/helm10-edge.jpg. helm12 repeated those pauses in the extracted browser package.

The annotated source tag `playable-m5-web-42-handflight` resolves to the archive commit. In artifacts/verify/helm12-* the two live flights rolled, used 62 pitch taps and separated twice. Both cut at tick 12,732 and restored after coasting. The orbit was 152.056 × 235.003 km. See helm12-flight.jpg for the pad, turn, booster separation and orbit. At the 26 pauses the separate cue exercise used 24 pitch changes. All nine layouts reached tick 12,735 with a 150.759 × 234.954 km orbit. The difference comes from the inputs.

The 35 completed checks include offline opening, boarding, guided controls, orbit, the Hangar and fleet, Sagar entry, chutes and failed return, Chandra, Indu, Lohit, Saathi, Vihari, the two history flights and muted capture checks. See helm12-offline.log, helm12-handflight{,-live}.log and the adjacent per-flight logs. This is headless browser coverage. Audio quality and physical low-end hardware still need separate testing.
