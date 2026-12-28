# Browser delivery week · 28 December 2026 to 4 January 2027

The owner has one week at most and will mainly play in the browser. Keep a tested local download ready every day. Aim to freeze on 3 January for a final check before the afternoon of 4 January, India time. Keep native Mac and Windows work moving on the same simulation. The [full roadmap](../ROADMAP.md) and its release criteria still apply. Report remaining gaps explicitly.

## Play the current rehearsal

Extract the whole ZIP. On Mac open **Start Sitara.command**. On Windows the corresponding launcher is **Start Sitara.cmd**. On Linux use `python3 serve_web.py`. The local launcher needs Python 3.9 or newer. Leave its terminal running, then stop it with Ctrl+C when done. Use **Start Sitara Low** or add `--low` to reduce rendering load. If Chrome is your preferred browser, open the printed link there.

- **Begin mission** takes you to the pad. Board, confirm ready and start the count. Press **P** for cinematic cameras, **U** to hide the display and **Space** to pause.
- **Choose phase → Pad escape** starts at T−7. Press **N**, then **Enter** twice to confirm escape. Press **N** again to watch. For a daylight recovery try **Parachute descent**.
- After orbit verification, press **N** to plan your return. Select a window and confirm dispatch. After splashdown select **Recovery team**. Follow the available actions through transfer. **F6** opens the log and **F8** reviews the flight.
- Use the same browser profile at [the package address](http://127.0.0.1:4179/flight.html) for checkpoints. Development previews have separate storage. Both graphics presets share the package address. The site serves only this computer.

## Work in priority order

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
- Remains open until both pilots and GLB tiers are rebuilt, every source check passes, the package is freshly extracted, `--verify-only` works there and the extracted game is exercised. The release matrix still needs hardware and performance measurements.

## Unattended browser checks

From the project root, run `python3 tools/quiet.py` before a job. For a script use `python3 tools/quiet.py --check`. An active hold exits nonzero. The local flag stays with the development checkout. It does not ship with the offline game.

All 44 Playwright suites import [the shared launcher](../web/test/browser.mjs). The first check runs before suite setup, the second immediately before opening a fresh headless Chrome with muted output. Neither check changes the system volume or the owner's hold. Browser audio tests can still examine the internal graph. They cannot prove audible quality.

On 28 December `python3 tests/quiet_hours.py` passed nine deferred Python jobs, coverage of the browser imports, automatic expiry and early end with a temporary marker. During the real hold, `node web/test/browser.mjs` exited before loading Playwright. The module alone never opens a browser. Syntax checks passed on all changed test scripts. See `artifacts/verify/quiet-web.log` and `quiet-node-check.log`. The next extraction will exercise the allowed path. A hold does not cancel a process that already started. Direct third-party commands still require a separate status check.
