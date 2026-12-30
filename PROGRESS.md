# Progress · What actually runs

Original prompt: Build SITARA. Follow [MASTER_PROMPT.md](MASTER_PROMPT.md) and [AGENTS.md](AGENTS.md) through the tested release. Report playable builds and keep working.

## 2026-12-30 UTC · M5 · Lunar transfer and capture in the shared core

- Crew checkout, feature/flight-controls. [Lunar flight notes](research/lunar-flight.md) give the source requests, equations, estimated hardware and checks. The finite departure burn from a player-built evening rocket reaches 201.244 km for a 200 km aim. A −0.5 m/s correction causes contact. Braking at the pass achieves 196 × 552 km, leaving 605 m/s. The same flight survives another revolution.
- In artifacts/verify, lune17-debris.log exposed a frozen dropped tank. Gave every discarded stage its own time step under gravity and drag. Rebuilt both pilots. `python3 tests/lunar_sortie.py --wasm build/wasm/pilot.mjs` matched all 71 commands including cancellation, breakup of the coast into unequal pieces and independent discarded-stage motion. lune18-{native,flight,wasm,match,adj,reference}.log show those builds, six passing CTests and `python3 tests/cislunar_benchmark.py artifacts/verify/lune03-src/geometric.txt` with a separate 8.0 m numerical residual over four days. lune17-table.log matches regenerated lookup bytes. Forecast 112.710 GB, 61.19 GB free before the build.
- Copied pilots to crew build/web-data. The flight is still reached via the pilot command interface. Browser mission selection, lunar visuals, live controls, camera and journal restore are next. Web 35 stays available.

## 2026-12-30 UTC · M5 · Web 35 offline

- Built `python3 tools/package_web.py Sitara-Web-35-Saathi --zip-only` with the extra monitored locations. Extraction, audit, verify-only, both offline renderers, First flight, construction, save recovery, fleet and docking passed at 4385. See [package, evidence, exact source and hash](documentation/saathi.md#web-35). Verified the annotated tag and its peeled commit against origin after correcting a shell refspec.
- Rebuilt both pilots, effects, mixer and section in main, refreshed the prepared inputs and rechecked all 46. Crew worktree logs `artifacts/verify/sathi20-*` include 36 matching fleet commands and 77 for Saathi. Native satellite visuals and Windows remain open.

## 2026-12-30 UTC · M5 · Saathi in the browser

- [Fly Saathi 01](documentation/hangar.md#dock-a-pair) at 4185. The first check failed on the missing mission. Space also activated the last power button after a pointer click. Fixed pointer focus. Reframed the shell release, rebuilt the wings and open docking mechanism, and repeated both [registered views](documentation/saathi.md).
- In web on port 4185, `ONLY=gl,gpu,small,short node --experimental-strip-types test/rendezvous.mjs` passed including 10.001 mm/s capture, 0.600 Wh delivered and exact state on resume. Evidence in `artifacts/verify/sathi15-rendezvous`. TypeScript and `sathi16` tests saathi-views, rendezvous-live, workshop, workshop-orbit, programme and workshop-control passed. Both desktop renderers flew the live mission. Each muted WebM and both earlier audible launch recordings passed `python3 tests/workshop_movie.py` with the corresponding mode. See `sathi17-media.log` and `sathi17-launch.log`.
- Both models use original geometry and textures. Measured 19 landmarks per view on both tiers. Local comparisons in sathi12 and sathi14. No claim for physical port internals, unrestricted fleet docking, Windows, native satellite art or hardware performance. Prepare and test the offline build next.

## 2026-12-30 UTC · M5 · Saathi in the shared pilot

- Built the native and WebAssembly pilots. `python3 tests/rendezvous.py --wasm build/wasm/pilot.mjs` agreed on 77 commands including a 15 m station, 10 mm/s capture, two-way battery transfer, release and recapture, 435 mm/s damage and a second launch. Rejected carrier commands after release and checked all five masses, positions and momenta. Fixed a 60 mm discontinuity on release and a stale payload mass readout.
- In the crew worktree see `artifacts/verify/sathi01` for the independent film and brochure checks, `sathi05-regress.log` for the mass failure and `sathi06-{pair,all,web,kit}.log` for reruns. Five focused CTests passed. `python3 tools/check_kit.py` and `python3 tools/web_inputs.py` passed with X01–X04.
- See [assumptions](research/saathi.md). The shared core runs this exercise. Browser controls, both detail levels and saved replays are next. The Web 34c package is unchanged.

## 2026-12-30 UTC · M5 · Fleet in the browser

[Fly on 4185](http://127.0.0.1:4185/hangar.html) with [Fleet](documentation/hangar.md#share-a-mission-clock). Start a shared programme, leave Aaroh in orbit, launch Pragati and switch with L. The first programme test lacked a Fleet button. In yard37 the time was inside a hidden panel on a 320 px screen. Moved it beside Launch and removed stale messages. In the crew checkout artifacts/verify/yard38-programme, desktop Low and High, 320 × 568 and 568 × 320 restored both spacecraft, burned with one, recovered the complete states, flew an independent solo and returned to the same programme clock 172447. Reviewed yard37-desk, yard38-mobile and yard38-side. TypeScript, orbit and control passed. yard40 rechecked the kit, inputs and four workshop layouts. yard41 rechecked both Fleet and retry after keeping solo retries distinct.

Main at 938edad failed web_inputs on older pilot, mixer, effects and source metadata. Rebuilt native pilot and WASM pilot, mixer, effects and section in main. Preserved replaced generated inputs under yard36-prior. Updated only the capsule export pair and matching assembly manifest from the checked source after verifying both hashes. Earlier generated versions are in yard39-prior. Main passed asset.py, 46 inputs and the new programme comparison. These are generated data only. The tagged Web 33 is unchanged.

## 2026-12-30 · Daybreak Web 34c and Mac Daybreak-2

[Play](http://127.0.0.1:4383/flight.html) · [Hangar](http://127.0.0.1:4383/hangar.html) · [29 matched views and two films](http://127.0.0.1:4382/) · [Launch commands](README.md#local-playable-package) · [Scene audit, methods and measurements](documentation/daybreak.md). Verified the peeled GitHub tags playable-m6-web-34c-daybreak at 920b149 and playable-m6-mac-daybreak at d011233. The browser release predates the new finite burns and programme work on main.

- From .local/mission-light, built the browser package with tools/package_web.py. See artifacts/light/web-c-build.log. The 44,723,398-byte ZIP in the primary artifacts/package has SHA-256 `7b19c58ec7a0c73abadf1b4f5afc4281615529ef17cdd021d6e626e91cd84ac3`. Verified the extraction with ditto and tests/extracted_web.py, 83 files including 70 site assets. Retained previous candidates separately. Served the release with `python3 ../../artifacts/package/Sitara-Web-34c-Daybreak/serve_web.py --no-open --port 4383`. No external assets needed for the opening and boarding checks.
- With BASE on 4383 ran the packaged tests from web via `node --experimental-strip-types test/NAME.mjs`. See artifacts/light/deliver-* for package, earthlight, mission-shots (PACE=1), mission-inserts, flight-motion (--full --both-movies), entry-audio, workshop, water, film-cuts and replay-live. All passed. `python3 tests/workshop_light.py artifacts/light/deliver-workshop` passed on both. The WebGPU entry and transfer errors from 34b did not recur. Browser median 16.7 ms for each 100-interval sample in orbit, entry, splash and recovery. These held views omit full-flight load.
- `python3 tests/mission.py --native build/mission-native/pilot --wasm ../../artifacts/package/Sitara-Web-34c-Daybreak/site/pilot.mjs --restore orbit entry afloat recovered --output artifacts/light/daythree` passed. Identical C++ and WASM reports, 28 accepted actions, 20 critical events at 1×, 381 events and four fresh loads through tick 5146158. CTest fabric and workshop passed. See daythree.log and verify-fabric.log. The native render demos exercise a separate 383-event route. Both returns verified 4,829 state samples with digest f461f81de22501e7aee9f1bee1f0a482cb24e367e3c1ae7cc6279b6d2e787028. Long native stalls remain open.
- Compared base-flight-motion (High) and first-flight-motion (Low) with deliver-flight-motion, and prior-mission-inserts with deliver-mission-inserts, using tests/mission_motion.py. Both films matched 1,029 + 240 logged frames each under the documented sunset exception. Inspected sampled frames and ffprobe output, 1920 × 600, 20 Hz, 63.45 s. In the main checkout, artifacts/review/Sitara-Daybreak includes the two silent films, Review.jpg and 116 stills. Checked every pair and both videos in muted Chrome at 1450 px over HTTP and 390 px via file. All image sizes matched within pairs and neither viewer overflowed.
- Read storage from the nested checkout with `python3 tools/storage.py --include ../.. --include ~/Movies/Sitara`. 112.072 GB counted, 62.11 GB free. Phone-size checks are emulated. No physical phone, Windows, new audio recording or final crew and vehicle fidelity approval.

## 2026-12-30 UTC · M5, M7 · Horizon and depth integration

Merged the split hull and cabin depth targets and horizon corrections from 920b149. With the updated pilot and both browser renderers on 4185, workshop and flight-school passed. `python3 tests/workshop_light.py artifacts/verify/yard34-workshop` measured the first bright row at .343 High and .339 Low, identical before and after reopening the flight. See yard34-horizon.jpg against yard23 and yard34-types.log in the crew checkout. The strict earthlight on versus restore comparison reproduced the known 13-pixel WebGPU difference, this time at 19000 after toggling light. Twelve codes differed by one and one by two at peak channel. See yard34-earthlight. No tolerance change. Flight results are unaffected. Continue the separate held-pose investigation.

## 2026-12-30 UTC · M2, M5 · Three launches in one world

The initial `python3 tests/programme.py` failed on depart 1. Added a roster to the pilot. Both pilot builds, the [new native and WASM comparison](research/workshop.md#a-common-mission-clock) on 36 commands and both launch and burn regressions passed. The first pair were 4,746,792 m apart when control switched. The third vehicle broke up in the background. In the crew checkout see artifacts/verify/yard28-* and yard33-*. CTest programme, workshop_burn, workshop, mechanics and fabric passed. Copied the new pilot pair to build/web-data and verified the 46 inputs. The programme browser test still fails at the missing Fleet button. Integrate the updated 920b149 depth buffers and horizon before the browser changes.

## 2026-12-30 UTC · M5, M7 · Seek while the previous pose is queued

Integrated 92adcc4 with 5a4eca4. On 4185 the two orbital flights, kit, tsc and 46 input checks passed. The strict earthlight check failed at GPU 11000 twice. In artifacts/verify/yard24-earthlight and yard30-earthlight, two codes maximum and 13 pixels changed. See yard25-hold through yard29-matrix. The colour difference persisted when removing shadows, AO or texture finishes separately. The matrix samples did not change across a 76-frame hold. A manual WebGPU advance now waits for preceding work before changing tick. No wait on the live loop. Ran `node --experimental-strip-types test/earthlight.mjs` from web with BASE on 4185. All three complete gl and gpu passes in yard31-earthlight, yard32-a and yard32-b met the exact assertions. TypeScript passed. Keep long repeated holds open. The three suites alone cannot exclude intermittent variation. Local programme code is separate.

## 2026-12-30 UTC · M2, M5 · Change orbit in the game

[Fly on 4185](http://127.0.0.1:4185/hangar.html) using the [two-burn guide](documentation/hangar.md#change-orbit). The initial browser check on 6d3d580 found no Change orbit button. In yard20 a delayed dialog close event cleared a newly reopened forecast. Tied cleanup to the current panel and added a rapid Escape and P test. In yard21 the sticky actions covered advice at 568 × 320. Compressed the fields, made space above the panel on phones and recomposed the map. Reviewed the eight sizes in yard22. Native and worker checks are in yard18.

With the development server, `node --experimental-strip-types test/workshop-orbit.mjs` in web checked the current and predicted curves, edit, fuel refusal, arm, fly, cancel, saved commands, reload and a 400 km low-point goal. At 40 s and 85 m/s the first preview and actual state matched, then Round brought the craft to 479.776 × 514.966 km. In artifacts/verify/yard23-workshop-orbit, Watch burn ran to 12 s before ignition and resumed at 1×. Checked the complete state against the forecast on WebGL Low at 320 × 568, 568 × 320 and desktop plus WebGPU High desktop. TypeScript, workshop-control on both renderers and workshop on both plus 320 × 568 passed. Emulated sizes on this Mac. Web 33 on 4373 stays unchanged.

## 2026-12-30 UTC · M2, M5 · Fuel-limited manoeuvres

The remote main tip 82f6128 now contains the hangar, first flight and recovery changes. On that source the new test rejected the first valid preview. After the [finite burn work](research/workshop.md#finite-burns), native and WASM agree on the 48 burn commands and the 65 previous launch commands. The 85 m/s preview, one-shot execution and individual steps produced identical final states. CTest workshop, workshop_burn and mechanics passed. Rebuilt both pilot targets, copied the WASM pair to build/web-data and checked 46 inputs. See artifacts/verify/yard18-* in the crew checkout. Controls and map preview still need browser integration.

## 2026-12-30 · Preserve depth bindings during camera changes

The first combined ZIP exposed a WebGPU texture binding failure. The renderer attached single-sample depth to a pipeline compiled for multisampling while moving from the exterior to a crew shot. The 34b mission-inserts and entry-audio tests failed. A dedicated, lazily allocated close-up target now keeps the two depth layouts separate. On 4380 `ONLY=gpu node --experimental-strip-types test/mission-inserts.mjs` reached handover and entry-audio passed both backends and narrow screen. See artifacts/light/isolated-*. The earlier combined run also reproduced a 13-pixel, two-code difference at tick 19000. Keep that pressure test open.

Also corrected the custom Follow view with the local horizon angle and corrected an extra length product in workshop cloud motion. Both clients now use a dimensionless latitude cosine. `python3 tests/workshop_light.py artifacts/light/finalzip-workshop` failed with the first blue row at 0.736. After the camera change, `node --experimental-strip-types test/workshop.mjs` with ART=../artifacts/light/horizon-workshop and the image check passed at 0.343 on High and 0.339 on Low. The view survived a library restore at 232,013.76 m. TypeScript passed. Replace the affected package with 34c and rerun both transitions before delivery.

## 2026-12-30 · Close-up sampling, film and hangar integration

- Merged forward to 82f6128 retaining workshop, guided recovery and control changes. Built native and WASM pilot plus effects, refreshed build/web-data and ran tests/workshop.py with both clients (65 commands matched). tools/web_inputs.py checked 46 prepared inputs. tests/browser_package.py passed. CTest in build/tape passed ocean, fabric, rig_mechanics, hull_profile, splash_api, well_deck, well_api and recovery_scene.
- In .local/mission-light, the strengthened `node --experimental-strip-types test/earthlight.mjs` failed on the first browser package. After advancing 4598 → 4600 within the same display interval, 958 pixels differed, up to 45 codes. An animation-frame wait failed at 19000. Give manual and film poses a separate renderer frame at zero delta. Isolated shadow filtering and depth shading. Retained four-sample coverage with a 2 × 2 linear resolve in close hull views through 2.07 MP, MSAA at larger sizes. Did not adopt the tested nine-tap shadow filter or full-resolution AO. Two complete ssaa and ssaa2 runs passed the stricter byte comparison. In the longer diagnostic at 11000 the supersampled hull varied by at most two codes across up to 13 pixels. Keep the exact assertions and report this limitation. Study passed High, Low and touch. Film-cuts passed 19 moments on each. Optical passed both at a 16.7 ms median.
- Alternate order well-live passed on Low. On High the first pass timed out waiting for the Equalize pressure button to stabilise while other jobs ran. The packaged repeat passed tick 5146205 with seat order 3,1,2 and replay restored. No timeout changed. The two films and 28 comparison pairs in artifacts/review/Sitara-Daybreak capture the light and revised recovery mesh before this final sampling change. Both 63.45 s films matched 1,269 samples each. Water states matched all 44 captures over both tiers, a narrow viewport and night.
- New native archive Sitara-Mac-Daybreak-2 from d011233 passed strict verification, High and Low survey, launch, cabin, 58 directed checks, airlight and the Low return demo. 33,186 timed frames, 4,829 state samples and identical mission digest to the earlier High return. See artifacts/light/mac2-*.log. The archive predates the browser hangar. The combined offline package and timing checks are next.

## 2026-12-30 UTC · M2, M5 · Recovery and custom flight together

Verified the remote annotated playable-m5-web-33-hangar tag and peeled source 662fe6f. Merged d011233 into the development checkout and rebuilt native pilot and fabric_test plus WASM pilot and effects. Replaced both pairs under build/web-data. On 4185, RECOVERY=1 ONLY=gl,gpu node --experimental-strip-types test/flight-school-orbit.mjs in web completed both flights at tick 3021775. The sampled reports matched byte for byte. Reviewed the water contact, tow, seats and orbital frames. workshop-control passed breakup, retry, booster and core release, cutoff and restart on both paths. See artifacts/verify/yard17-* in the crew checkout. CTest workshop, mechanics and fabric, 65 native versus WASM commands, tsc, 46 web inputs and kit passed. Existing Web 33 on 4373 stays at the tagged source. Rebuild generated web inputs in other checkouts before testing there.

## 2026-12-30 UTC · M2, M5, M7 · Web 33, Hangar

[Play Web 33](http://127.0.0.1:4373/flight.html) · [Build rocket](http://127.0.0.1:4373/hangar.html) · [Low graphics](http://127.0.0.1:4373/flight.html?backend=gl&quality=low) · [Offline notes](documentation/web-33-hangar.md). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-33-Hangar/serve_web.py --port 4373`. Start **First flight** and press **Space**, or **Build rocket**, launch Aaroh 01 and look back along the stack with **V** twice. Use **4** for the map, **F2** for a photo and **F3** to record.

Combined f9211f3 and 8aa2525. TypeScript, kit, native vs WASM pilot, all 46 prepared files and seven home layouts passed. With RECOVERY=1, flight-school-orbit on gl and gpu reached crew recovery tick 3021775 with identical sampled JSON. The workshop recovered the same orbit after reload. See artifacts/verify/yard14-* and yard14-trip.jpg. The quick-start length check initially caught a 69-line guide. Moved detail into the manual and retained the 64-line limit. browser_package.py and zip_only.py pass. [Build and checks](documentation/web-33-hangar.md) cover all 83 extracted files, their hashes, external-request blocking, a fresh custom launch and boarding on both backends, the guided opening and workshop through insertion. New recovery cloth on the parallel checkout is not in this package.

## 2026-12-30 UTC · M5 · Guided launch meets the hangar

Integrated flight school 2152dc4 with f476dc2. Preserved First flight, Quick launch, Build rocket, career, mission, exploration and Resume. The two-row portrait grid now covers both save states and retains quality flags. TypeScript, title on 320 × 568 and the first steering lesson on WebGL Low and WebGPU High passed in artifacts/verify/yard13-*. Compare yard13-both.jpg. Recheck the guided path to recovery on the combined main tree.

## 2026-12-30 UTC · M1–M5, M7 · Hangar to orbit and back to a new design

[Build a rocket](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Hangar guide](documentation/hangar.md). From the project root run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Launch Aaroh 01. Press **W** to nose forward and **G** to hand back to guidance. Use **3** for 20×, **1** for 1×, **4** for the map and **Space** to pause. Press **V** to change views, **F2** to take a photo or **F3** to record. See both boosters leave at T+135.

The workshop uses pilot commands, the same atmosphere, terrain, vehicles, wake and acoustic solver with original new adapters. Rebuilt the native and WASM pilot. See [exact commands and limits](documentation/hangar.md#what-was-tested). Typecheck, ZIP-only Vite build and kit passed. yard11-workshop passed six layouts on two renderers through direct 3D selection, actual launch inhibition, launch, manual attitude, separation, orbit, screenshot and identical restored state. The two-engine case without boosters can still lift slowly at 1.01, so the interlock test uses one engine. The initial portrait view hid the rocket behind the parts list. Inspect yard09-mobile.jpg and yard11-design.jpg. yard12-workshop-control passed both backends through a 12 g loss, retry, stage reordering, manual drops, throttle cut and restart. yard10-workshop-live and yard10-movies.log document short live recordings and independent decoding. Web-32 remains the previous offline fallback. Next integrate guided flight and retest the combined home.

## 2026-12-30 UTC · M1–M3 · Fly the player's own design

The owner's expanded game brief puts free vehicle construction, mission choice and learning from failed launches ahead of further camera work. Built the [shared flight model](research/workshop.md). The previous pilot failed the new command test. After building both pilot targets, `python3 tests/workshop.py --wasm build/wasm/pilot.mjs` passed 65 native and WASM requests. Scout reached a 190.573 × 240.853 km osculating orbit in the sampled run, while a single stage rose above 100 km and broke up on return. The 5 g limit extended the Scout core beyond T+200, so the test checks actual residual fuel and later separation. The 55-command precursor, build logs, ten native regression cases and 46 prepared inputs are in artifacts/verify/yard03-*. The crew tree has the refreshed pilot. Other worktrees must rebuild their inputs. No custom-stack browser claim yet. Keep using the cockpit link below for the playable rehearsal.

## 2026-12-30 · Contact wash, moving wheel shade and lit flotation hardware

- [Daybreak review and exact tests](documentation/daybreak.md). On f9211f3, `ctest --test-dir build/mission-native -R '^fabric$'` failed the new lightable strap check. The first conformal strips passed but `node web/test/bag-survey.mjs artifacts/light/tape1` and `python3 tools/compare_floats.py artifacts/light/tape1` failed the outer radius. Moved the fabric inward and strengthened the radial check. Rebuilt fabric_test and pilot in build/mission-native, effects in build/wasm, copied effects.mjs and effects.wasm to build/web-data. CTest passed in build/tape and build/mission-native. Both comparisons passed on tape2. The six-bag check has 22,548 opaque and 300 ribbon triangles High, 8,372 and 220 Low. No forces, clocks or gas logic changed.
- On 4380 the water test covered both tiers, night and a phone viewport. Compare artifacts/light/lifeboat-water and tape2-water. Compared the splash and wake at steps 45 and 130 in wash-water. Boat-beam, tsc, both deck-crew-finish runs and the 46 file web input test passed. See research/recovery.md for residual projection errors.
- The first Mac package completed the alternate arc on Low in 6.07 ms median, 7.97 ms p95 and 15.67 ms maximum. The earlier Low stall did not repeat. The High return route matched the shared seed, events, commands, recording and flight state over 33,186 measured frames and 4,829 state samples. See artifacts/light/mac-return.log and artifacts/package/checks/Sitara-Mac-Daybreak/offscreen. The new shared mesh requires a separate recook. The packaged rerun, new web playback and alternate seat order are in progress.

## 2026-12-30 · Matched shots and orbital sunset

On 4380, `tsc -p web --noEmit`, `python3 tools/web_inputs.py`, `python3 tools/check_kit.py`, mission-shots, earthlight, assembly-light, site-light, flight-motion --full --both-movies and mission-inserts passed. Use `cd web && BASE=http://127.0.0.1:4380 ART=../artifacts/light/run-<test> node --experimental-strip-types test/<test>.mjs` with the local native PILOT. For the before side, built fde9528 in isolation with its mission files and served it on 4384. In .local/mission-light run `python3 tests/mission_motion.py gpu artifacts/light/{base,last}-flight-motion artifacts/light/{prior,final}-mission-inserts`, then repeat with gl. Both matched all 1,029 flight frames and 240 new insert frames. One automatic sunset setup deliberately changes camera and optics. Tried four earlier framings, rejected the lost wing and the absent horizon. The accepted Sun direction cosine at tick 176595 went from −0.646 to +0.435. The review uses a living egress sequence instead of the finished bookmark or an empty chair view. Output at artifacts/review/Sitara-Daybreak on main. Checked all 96 originals, both 63.45 s films and navigation at 390 and 1450 px. First wet and dry comparisons showed the float tapes disappearing. Check this next.

An early Earth toggling run had a 45-pixel RGB return mismatch. The original build also showed a one-channel difference in a separate sample. No thresholds changed. Seven repeat checks per instant in artifacts/light/hold and the full two-tier rerun passed. `python3 tests/airlight.py artifacts/light/{base,last}-site-light` measured tree values 7.50 → 18.90 High, 6.75 → 20.54 Low. All six muted offscreen packaged Mac suites at 1280 × 720 passed, 152 captures. The directed test selected the expected lens in 58/58. See artifacts/light/mac-*.log. Low had one 162.69 ms frame on the first measured arc. Keep the repeat separate.

## 2026-12-30 · Integrated entry controls and the new lighting

Joined 1b5e10c to 9946c39. Keep the seat forecast repaint on each estimate, branch, run and pause change, then downsample the same canvas for the three shield reflections. Ran tsc --noEmit, bezel-entry and flight-crew-cuts on 4380. Nine entry sizes passed, including manual control, blackout and splash. Both sets of six crew cuts and instrument return passed. See artifacts/light/merge-*.

Built the native Mac Development package from e52f035 with `python3 tools/package_game.py --output artifacts/package/Sitara-Mac-Daybreak` in the lighting checkout. Moved the verified folder to main's artifacts/package and repeated --verify-only there. Use the generated Launch SITARA.command to keep UE 5.9 memory tracking active. Count after packaging 107.076 GB including Unreal and movies. Offscreen packaged checks in progress. Next compare orbital sunset framing, then capture full matched motion.

## 2026-12-30 · Mission lighting, sealed displays and structural shade

- A first live visor reflection at 96 × 19 was too strong at close range. Filtered to 60 × 12 and lowered the radiance. Compare artifacts/light/facecheck{,2}.jpg. The installed web game client adapted for the local X key passed the shift from Fly to instruments at tick 1102 (artifacts/light/skillGlass). Glass runs passed flight-crew-cuts, crew-finish and launch-instruments. The shade rerun passed flight-crew-cuts, including all six lenses and the phone cuts. The coast in optical.mjs formerly failed at 1.568896 against a stale constant of 1. The exact earthshine exposure, all other manual lens exposures, replayed cuts and Continuous now pass. Warm coast median 16.7 ms on both.
- Ran tsc --noEmit and node --experimental-strip-types test/{launch-look,mission-shots,site-light}.mjs separately on 4380. Both tiers passed after the steam, cloud shading and reflected sea changes. PACE=1 sampled 100 held-state intervals at each of four bookmarks per tier. Median 16.7 ms, p95 16.7–16.8 ms. These are headless browser intervals, not GPU timings. See .local/mission-light/artifacts/light/shine-* and steam1.jpg.
- Added the bay-shadows.mjs fixture before implementing the six directional visibility sweeps. The moving test deck leaves the bake unchanged. Shadow assembly-light passed all 18 matched views. First High sample 139,737 occupied cells, 1,031,328 persistent bytes, 79.3 ms for both light volumes. Low 38,315 cells, 187,392 bytes, 27 ms. See shadow-assembly-light and bayscan.jpg. Native packaging started separately at e52f035 with 15.5 GB projected allowance. Next merge the seat entry controls and check orbital framing.

## 2026-12-30 UTC · Flight and lighting integration

Combined e52f035 and 672c1c9. Typecheck, build, kit, site-light, tests/airlight.py and bezel-entry passed on the combined browser tree. Compared both boost and blackout renders in artifacts/verify/bank33-16-proof.jpg. The coastal depth test passed for all 29 views on each renderer and the seat controls reached splashdown on both. This check did not run the native client. Next build player-designed rockets in a separate hangar that shares the game’s simulation.

## 2026-12-30 UTC · M2–M4, M7 · Bank the capsule from the seat

[Fly reentry from your seat](http://127.0.0.1:4185/flight.html?practice=entry) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=entry&backend=gl&quality=low) · [Flight guide](documentation/entry-piloting.md#from-the-cockpit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → X**. Tap **LEFT** three times. Choose **2** for 10×. At blackout compare the two estimated misses and choose **LEVEL**. **8** changes instruments. Use **F2** for a photo, **F3** to record and **F5** to save. Web-32 predates this display.

- [Controls, limits, timings and repeatable checks](documentation/entry-piloting.md#entry-screen-checks--30-december-2026-utc). Under `artifacts/verify`, bank33-01, 04, 06–09 caught missing controls, caption overlap, footer collisions and an event masking the return button. Bank33-10 to 14 passed the cockpit comparison, 312 projected instrument views and three live video recordings. The two saved branches landed 280.116 and 19.952 km from the zone. Decoded both audio channels and inspected the frames. Also reran seated guidance, staging, manual engine timing, the mission desk and photo return.
- `npm --prefix web run build` passed with Vite's large chunk warning. The first `python3 tools/web_inputs.py` detected that the final capsule credits had changed since the earlier 46-input check. Copied the tracked credits through a separate checked file into the development data. All 46 then passed in bank33-15. `python3 tests/browser_package.py` caught the missing cockpit guide and passed after the update. The latest offline copy still predates the changes.
- Integrated fde9528 before the layout sweeps. [Storage checks](STORAGE.md) include the new working allowance. The desktop screen, physical controller and low-end hardware are untested.

## 2026-12-30 · Coastal aerial perspective and sealed cabin

At fde9528 the controlled launch at tick 1360 lost the trees. `python3 tests/airlight.py artifacts/light/{base,base}-site-light` failed at luma 7.50. The first repair exposed bright soil and failed the Low foliage limit with 1,749 disappearing edges. After limiting only the indirect response, both WebGPU High and WebGL 2 Low passed all 29 site views and nine assembly views. `python3 tests/airlight.py artifacts/light/{base,air2}-site-light` measured tree means 7.50 → 18.90 and 6.75 → 20.54, distance 33.84 and 33.42, rocket change under 0.15. Logs and comparisons in .local/mission-light/artifacts/light. Ran tsc --noEmit in web and python3 tools/check_kit.py.

- UE 5.9. Ran `python3 tools/desktop.py --build`, `SITARA_PLANET_ONLY=1 python3 tools/desktop.py --materials`, then `python3 tools/desktop.py --offscreen --mute --size 1280x720` with --cabin, --launch and --survey separately with and without --low. The material commandlet logged zero errors and warnings. 25 cabin, 20 launch and 31 survey probes passed per tier. Compare artifacts/light/ue-base with artifacts/ue/offscreen. `python3 tests/airlight.py --native artifacts/ue/offscreen` gave 5.71 and 6.10 on the sealed window. See artifacts/light/cabin-fix.jpg and ueair.jpg. No packaged UE test. Next check the occupied cabin and reflected light at launch.
- Before native writes, 101.790 GB counted including main, editor and Movies. 63.27 GB projected free with 9 GB requested.

## 2026-12-30 · Native crew playback and mission baseline

The owner added 50 GB. The total is 150 GB including Unreal, with the same drive safeguards. In .local/mission-light, joined the Web-24 native crew work to abec4e3. Before the cabin run, `python3 tools/storage.py --include ../.. --include ~/Movies/Sitara --extra-gb 8.5 --destination artifacts` counted 101.519 GB, 64.15 GB projected free.

- Built pilot, orbit, clouds, mist and ripples in build/mission-native. The first web data run lacked build/native/mist. Building both missing effects targets restored generation. Rebuilt pilot, effects, mixer and section with Emscripten. Ran web_data.py, web_inputs.py (46 inputs), desktop_data.py and `python3 tools/desktop.py --build` for UE 5.9.
- Ran `python3 tools/desktop.py --offscreen --mute --cabin --size 1280x720` and repeated with `--low`. All 25 views per tier passed the controller and state checks. Reviewed artifacts/ue/offscreen/cabin{,-low} and artifacts/light/ue{base,low}.jpg. Covered port 10 is much brighter on Low. No packaged Unreal, speaker or physical controller test.
- On port 4380, ran web/test/site-light.mjs, assembly-light.mjs and flight-motion.mjs --full --movie under node --experimental-strip-types. Both tiers passed. Baseline frames, logs and movie in artifacts/light/base-* show crushed distant trees, a hard horizon in climb and little shape in the recovery fabric. Next compare lighting at identical ticks.

## 2026-12-30 · Guided flight to recovery

The [first flight](documentation/first-flight.md) continues through upper cutoff, transfer, an orbit check and recovery prompts. Help can open orbit readings. Fast forward requests the existing simulation rate. After an ocean landing, the return console identifies enabled actions without issuing orders or approving the landing. The compact layout keeps the recovery choice visible and measurements available through Readings.

Verified on the isolated port 4491 checkout after merging d600593. The first source checkpoint 1ae1580 was confirmed on origin/feature/flight-school. From web, with BASE set to http://127.0.0.1:4491, run `RECOVERY=1 node --experimental-strip-types test/flight-school-orbit.mjs`. The four reports in `artifacts/learn/orbit2/gl.json` and `artifacts/learn/dock2/{gpu,small,side}.json` have the same SHA-256 aeafb8428a64695a31ce3fe8d56164805c2c5b3272e15a3f92cbf80e8ff75d3b. They record selected readings and order ticks, not every flight frame. The half-second pitch input yielded a verified lap between 389.4 and 411.0 km. After a confirmed early return and individual crew transfers, all reported recovered at tick 3021775 and a received mask of 7. Manual stepping used the ordinary simulation with no inserted states. The WebGPU test initially tried to select Begin tow before the new scene had been presented. Waiting for frame submission after offline jumps passed with unchanged click deadlines. Compact runs also verify Recovery team without a scroll and expanded readings. See the screenshots beside the reports. The earlier four lesson cases passed again under `artifacts/learn/regression`.

An older return fixture disagreed about access geometry. Regenerated locally with `python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --output artifacts/learn/mission`. The independent day-three run completed at tick 5146158 with exact native and WASM agreement on frames, commands, checkpoints, stops and events. Set FLIGHT to ../artifacts/learn/mission/native in web, then run `node --experimental-strip-types test/return-controls.mjs "$FLIGHT/flight.json"` and `ONLY=tiny,wide,gl node --experimental-strip-types test/return.mjs`. Restores from entry through recovery and compact report loads passed. Evidence in `artifacts/learn/mission.log`, `recheck.log` and `recheck/`. No low-end hardware or live controller certification.

## 2026-12-30 · First flight and controls

In feature/flight-school, [First flight](documentation/first-flight.md) starts paused at tick 1100, uses real assisted steering and shows contextual instructions. The ordinary quick flight still runs immediately. The HUD keeps simplified climb and thrust readings during the lesson. Full panel and Help restore advanced access. Keyboard settings keep all 26 letter swaps and group their secondary uses. A click on pause used to catch the next Enter instead of staging. Fixed that while retaining Tab focus.

From the isolated checkout run the [documented commands](documentation/first-flight.md) on port 4491. Prepared files passed 46 checks, TypeScript and the brief passed. Headless muted Chrome passed the new lesson in WebGL 2 desktop, 320×568 and 667×375 plus WebGPU desktop, with steering remapped to I and letter keys disabled in separate cases. Verified steering, neutral, map return, time rate, Help, photo return on WebGL and booster release after a pointer interaction. The five existing flight cases passed, as did the seven title, motion and resume cases. The 320 px title initially crossed the Earth margin and now passes. Keyboard route passed touch and high, with the high run repeated after a final screenshot timeout. Seat and bank remapping passed. The live comparison on this Mac recorded 239 callback intervals between T+1 and T+5 in each of four runs. Median 16.7 ms, p95 16.7–16.8 ms. Both launches reported 9,586,101.99 N at T+5. This is a short local sample.

Local evidence is under `artifacts/learn/` in `school`, `fly`, `title-all`, `keyboard`, `keys-high` and `live`. Read [known limits](KNOWN_ISSUES.md) for hardware and coaching coverage. The separate hangar and broader sandbox remain in progress.

## 2026-12-30 · M4 · Native occupied cabin source

Native branch `feature/native-crew-cameras` starts at playable Web-24, 9b5f9cf. ASitaraMode reads SI_COUCHES once, keeps the 36 joint transforms in vehicle coordinates and lets the transfer supply the whole rig when its first joint appears. Only the current instrument view hides the pilot's upper body. The closed visor uses the clear shell material until handoff. Six Shift+X lenses use the CM pivot in centimetres and 16:9 horizontal FOV. The replay remembers the parked lens. The instrument and profile cameras use a 1.8 cm near plane.

- Ran `python3 tests/cabin_actors.py build/mission-native/pilot`. Both detail levels agreed within one micrometre. The prior root UBT recipe had a stale generated class header, with PROLOG on line 32 instead of 37. Verified a byte-identical starting header in the crew checkout and used its UBT flags with this branch's sources, the corresponding generated header and textual shared include. `python3 artifacts/cut/ue-syntax.py SitaraMode Cabin SitaraHUD Timeline Recordings` under the mission-light checkout ran five successful Clang syntax checks with no object or dependency writes. See `artifacts/cut/{native-base,native-final,actors}.log`. `python3 -m py_compile tests/desktop_cabin.py tools/desktop.py` passed.
- Actual editor build and 25-frame cabin playback on both quality levels remain untested. The 4 GB build projection reached 103.562 GB including the installed editor and Movies. The offscreen cold run needs a separate 8 GB forecast. Keep the native changes on this branch pending verification.

## 2026-12-30 UTC · M1–M3, M7 · A new capsule profile

[Fly the new capsule](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Cover and flight checks](documentation/capsule-cover.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 5 → Enter**, then **1** to watch the cover lift away at real speed. Try **P → 2 → Enter** from the title for night reentry. Use **U** for a clear view, **F2** for a photo and **F3** to record. Web-32 retains the earlier geometry.

- [Reproduction and results](documentation/capsule-cover.md). The cover and anchors previously intersected on both tiers. The first new skirt interfered with the floats. The final design clears all six and passes the straight sweep and 151 poses through live extraction per tier. The measured 3.50 × 3.00 m retained hull, fuel and flight inputs remain unchanged. The new outer band leaves 4.66 mm minimum joint clearance on Low. See [evidence and estimates](research/geometry.md#capsule-and-protective-cover--lv-10).
- Evidence under `artifacts/verify/om33-26/{before,satin1,satin2,satin3}`. Compare `flight-cover.jpg`, `low-seams.jpg` and `om33-35-seam.png`. The two G1 views meet the sampled contour limits. G31 rear, G214 pins and bench flotation offsets remain open. Inspection, attachment, materials and desktop parity limits in [issues](KNOWN_ISSUES.md).
- Passed 16 native and matching WebAssembly CTests, the 46 web input checks, TypeScript and both browser renderers for heating, opening, return, backup floats, cutaway and steering. Checked the final Low ring fix separately at 320 × 568. Captured fresh consistent flotation poses and vertices after older evidence failed a strict radius check. Kept the old files. See [recovery](research/recovery.md#retained-flange-and-floats--30-december) and [storage](STORAGE.md).

## 2026-12-30 UTC · M1–M3, M7 · Watch the service burn

[Fly the transfer](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low) · [Flight camera checks](documentation/transfer-view.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R**, stay outside and press **Enter** when the ignition clock reaches zero. Hold **W + D** briefly. Release to see the nose settle. Use **8** for Nav and **5** for Flight. Select **3** to speed up and press **Enter** at zero speed error. **F2** frames a photo and **F3** records as you fly. Web-32 has the earlier exterior view.

- The chase lens now eases toward the service engines over ten seconds, fits the unfolding wings against the instrument layout and adapts to the light from Earth. Changed button placement on short screens. Left the pilot, thrust and fuel model intact. See [commands, earlier failures and evidence](documentation/transfer-view.md) and [G214–G217](research/orbit.md#transfer-view--30-december-2026-utc).
- In the crew checkout, `artifacts/verify/om33-22-transfer-view` and `23-transfer-view` passed 336 sampled views across twelve layouts. Crew height at ignition grew from 12.4% to 20.9% on desktop. A 108.2 pixel jump at release on the smallest portrait display is gone. The worst checked adjacent release or handover displacement was below 0.79 pixels across the set. Inspect `om33-17-change.jpg`.
- The upper stage, reflected light, first lap, reentry, recovery and failed insertion checks passed. Both live keyboard flights in `om33-24-insertion-live` reached a free lap with apsides of 391.92 and 407.87 km. Inspected cockpit and exterior frames and measured audio from both F3 files. No listening test, hardware phone or native parity claim. Web-32 remains the pinned offline build.
- Verified earlier render copies and retained evidence paths under the [storage rules](STORAGE.md). Next compare both cabin meshes against the new G1 shaker photograph and an independent angle, including the upper collar and seams.

## 2026-12-30 UTC · M1–M4, M7 · Web-32 Pointing

[Play Web-32 Pointing](http://127.0.0.1:4368/flight.html) · [Low graphics](http://127.0.0.1:4368/flight.html?backend=gl&quality=low) · [Steer into orbit](http://127.0.0.1:4368/flight.html?practice=burn) · [Offline guide](documentation/web-32-pointing.md). From main run `python3 .local/crew-loop/artifacts/verify/launch32-02/Sitara-Web-32-Pointing/serve_web.py --no-open --port 4368`. Press **F** to launch. Use **W/S**, **A/D** and **Q/E** for pitch, yaw and roll. Try **P → 9 → Enter → R → X** from the title to fly the service module from your seat. At zero seconds press **Enter** to ignite. Press **8** twice, hold **W** for five seconds and release. Check the jets bring the nose back on course. Press **8** for timing, **3** to speed up and **Enter** at zero speed error to cut. **F2** frames a photo and **F3** records while flying.

- [Build, tests and evidence](documentation/web-32-pointing.md). The ZIP built from `203815b` is 44,513,015 bytes. All 78 files matched the fresh extraction. All four macOS launcher verification modes passed. Ignore the generated ZIP and test media in Git.
- Launch32-03 checked WebGL 2 Low and WebGPU offline, including the vehicle lab, boarding, first controls, handovers, steering, save, controller disconnect, an off-axis miss and a successful branch. Launch32-04 flew the exercise twice on the player clock. Both cut at tick 65788 and reached 391.9 × 407.9 km. Each recording had 320 frames and audio. Checked six frames and a still per renderer. Both arm starts and the delayed Low countdown passed.
- Launch32-05 checked manual cockpit stages and cutoff through orbit on both backends, two compact screens, photo, recall, drift and recovery of a save. Inspected `artifacts/verify/launch32-03-{start,watch}.jpg`, `launch32-04-guides.jpg`, `launch32-04-insertion-live/{gl,gpu}-film.jpg` and `launch32-05-{scenes,phones}.jpg`.
- [Space report](STORAGE.md). The older package check histories remain unchanged after a metadata comparison stopped the storage trial. The exterior on approach is dark and hides the capsule. Continue with matched views and reachable controls. Physical low-end machines, Windows launchers, listening and the Unreal update remain open.

## 2026-12-30 UTC · M1–M4, M7 · Fly the service module

[Steer into orbit](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low) · [Flight guide](documentation/service-steering.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R → X**. At zero seconds press **Enter**. Press **8** twice and hold **W** for five seconds. Release to align the nose with the orbit. Press **8** for timing and **3** to speed up. At zero speed error press **Enter** to cut. **F2** frames a still and **F3** records during flight. Web-31 predates this steering mode.

- [Commands and measurements](documentation/service-steering.md) · [sources and estimates](research/orbit.md#pointing-the-service-module--30-december-2026-utc). Crew pointing is independent of engine timing. The original automatic trajectory still matches service01. Taking authority switches insertion to paired physical jets sharing service propellant. Both clients ran `insertion_jets`, `python3 tests/insertion_stick.py --peer` and the earlier launch, upper engine, service timing and orbital control comparisons. The earlier timing-only servo remains. The HUD now shows the fraction along the orbit. The seat guide shows command, attitude and reaction jet use.
- A six-second direct input missed at 376 × 419 km. The service burn delivered 19.8 m/s inward. Burnstick17 caught incorrect advice to burn longer. Burnstick18 reported the actual direction and preserved the parent through a successful assisted retry with a full coast. The independent manual correction trial also reached orbit. Eight viewport checks included a short landscape overlap fixed after burnstick11–12.
- Evidence starts under `.local/crew-loop/artifacts/verify`. Service01–05, burnstick06–21, `burnstick10-four.jpg`, `burnstick18-correction.jpg` and `burnstick20-insertion-live`. Both live F3 takes, F2 stills, manual timing, active steering, neutral save recovery, simulated gamepad, pause and full lap passed. Maximum video packet intervals were 59 / 56 ms. No claim for physical controllers, phones, low-end PCs, UE or other browsers. Next package will use this source checkpoint.

## 2026-12-30 UTC · M1, M3, M7 · First stick input and returning to the crew

[Fly HLVM3](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Opening and handover checks](documentation/first-input.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F → X** from the title. After ignition tap **W** and watch the nose follow the white command marker. **Shift+X** shows the crew. **F2** opens photo mode and **F3** records. On a fresh start the game can prepare the pad while you read the title. You can press **F** straight away.

- [Measured opening, experiments and commands](documentation/first-input.md). Waiting 2.2 s at a fresh title opened the launch in 648–898 ms on Low and 800–1,015 ms on High across input12a, b and d. All six retained the complete initial state and input12d matched the title images byte for byte. A previous Low launch took 1,779 ms. Input13 pressed immediately, reached the seat in another 10 / 9 ms and measured pitch response in 33 / 32 ms after liftoff. This records the first observed input, independent of the vehicle's later angular response.
- Input05 deferred the reverse crew camera and incurred 43 / 46 extra pipelines on the first switch. Rejected. Input06 and 13 return from the actual restored vote to both prepared crew views without new pipelines. Fixed the lingering resume warning. Compared saved state, remapped launch, touch, disconnect pause, crew views and photo. `python3 tools/check_kit.py` and `cd web && node_modules/.bin/tsc --noEmit` passed. Evidence in `.local/crew-loop/artifacts/verify/input01*` through `input15*`.
- Input15 reran `RUNS=1 node test/launch-cadence.mjs` from `web` with the same base and a fresh ART destination. Immediately launching took 1,512 ms Low and 2,205 ms High. During that opening each recorded a stall, respectively 201 and 134 ms at worst. Once flying there were 752 callbacks per run, with median / 95th / 99th percentile intervals of 16.7 / 19.5 / 19.8 ms Low and 15.7 / 19.8 / 20.2 ms High. The simulation advanced 12.45 s over 12.51 s of wall time on both. No post-opening callback exceeded 22 ms in these two short runs. See `input15-launch-cadence` and the visual comparison `input15-check.jpg`. These are browser callbacks on one Mac. Display latency and sustained frame rate on the target PCs still need direct measurement.
- [Storage](STORAGE.md) records 287,884,148 bytes saved by losslessly compressing one superseded Clang header. Full expansion verified against SHA-256 before and after. Current total 99.606 GB. No new native executable or packaged web build in this change.

## 2026-12-30 UTC · M3 · Fit a flight glove

[Catch the rail](http://127.0.0.1:4185/flight.html?practice=orbit) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=orbit&backend=gl&quality=low) · [Cabin controls](documentation/m3-mobility.md#catch-the-rail). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → B → W**. At the rail use **A** to push off, **F** to catch halfway and **H** to finish crossing. **Z** looks out. **B** returns to your seat. **F2** opens photo mode and **F3** records. Web-31 predates the new gloves and finger movement.

[Measured fit and references](research/cabin.md#glove-shape-and-wrist-clearance). Local proof in `artifacts/verify` in the crew checkout. Neither desktop runtime nor hardware outside this Mac was exercised.

- Grasp26 found up to 7.365 mm of sleeve outside the inscribed lock radius on Low. Cuff01 ran Blender 5.1.2 with `--background --factory-startup --threads 2 --python-exit-code 1 --python blender/rescue.py -- FRESH_FOLDER`, the cuff, suit_room, launch_boat, chest_fit, van_mesh and well_mesh Python tests on that folder and `python3 tests/rail_grip.py build/native/pilot FRESH_FOLDER`. The original two bulges are now a tapered hand with three strips. Cuff02 lost a grip quadrant. Cuff06 restored it by moving the fingers and thumb.
- With the candidate folder as GLOVES, cuff07 ran Blender on `tests/rail_fit.py` and `tests/mobility_fit.py` with the native pilot. Checked 1,480 animated passage samples, 1,082 whole-body poses per tier and 387 mm minimum eye clearance to the animated gloves. `python3 tests/crew_fit.py build/native/pilot FRESH_FOLDER` checked all six extraction orders with at least 36.66 mm of edge clearance and no rack collision.
- Cuff08 packed and verified the two desktop streams. Cuff10b used the Mac xattr command after Python lacked listxattr. Replaced generated development models only after comparing the former GLBs with the Web-31 extraction. Verified each served file against the new export. `tools/web_inputs.py` validation and `python3 tests/desktop_data.py` passed. In web, `node_modules/.bin/tsc --noEmit` passed. Cuff12 ran `python3 tests/cuff.py` with minimum margins +0.857 mm Low and +2.680 mm High. From web, `node --experimental-strip-types test/rail-hand.mjs` passed all 18 catches including individual finger, thumb, tape seam, reverse and release checks.
- On port 4185, cuff11 ran `test/mobility.mjs` on gl, gpu, small and short plus `test/mobility-photo.mjs` on both renderers. Inspected `cuff11-matched.jpg`, `cuff11-{gl,gpu}-review.jpg` and `cuff11-crew-and-window.jpg`. Cuff11 WebGL and cuff13 WebGPU ran `test/mobility-live.mjs`. The first WebGPU attempt lost its page when a source comment refreshed the dev server. The fresh test passed without changing the assertions. Both captured 16.2 seconds of simulated movement with audio and video. Each measured a 16.7 ms median browser frame interval. This is a cabin sample.
- Cuff13 ran `test/crew-finish.mjs` through tick 5146158 on both tiers and `test/ingress.mjs` through launch and orbit on both tiers and an emulated touch layout. Inspected `cuff13-in.jpg` and `cuff13-recovery.jpg`. Cuff14 ran Blender on `tests/rail_view.py -- build/assets artifacts/verify/cuff11-mobility`. Clear rays ranged from 43.5% to 65.4% across the windows. [Cuff15](STORAGE.md) recovered 103,656,557 bytes from superseded generated inputs by lossless compression.

## 2026-12-30 UTC · M3 · Plant both hands on the rail

[Catch the rail](http://127.0.0.1:4185/flight.html?practice=orbit) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=orbit&backend=gl&quality=low) · [Cabin controls](documentation/m3-mobility.md#catch-the-rail). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → B → W**. At the rail use **A** to push off, **F** to catch halfway and **H** to finish crossing. **Z** looks out. **B** returns to your seat. **F2** takes a still and **F3** records. Web-31 predates the finger movement.

Evidence under `artifacts/verify` in the crew checkout. [Grip comparison and references](research/cabin.md#closing-the-glove). Tests used the following commands from this checkout after the storage and quiet checks.

- Grasp19 and 21 ran `cmake --build build/native --target pilot -j2`, `python3 tests/rail_grip.py build/native/pilot build/assets`, the same build in build/wasm and `python3 tests/mobility.py --both`. Same 0.114164 m/s impulse speed and 0.017125 m braking distance. `python3 tests/mission.py --crossing --restore drift --wasm build/wasm/pilot.mjs` matched bookmarks, frames, actions, critical stops and all events through tick 5155740. No change to the force model.
- Grasp20 used Blender in background factory mode with `--python-exit-code 1 --python tests/rail_fit.py` and separately `--python tests/mobility_fit.py -- build/native/pilot build/assets`. Both sweeps passed. Grasp24 reran TypeScript and `node --experimental-strip-types test/rail-hand.mjs` from web including hashes of positions, normals and morph weights on reverse seek. Grasp25 checked the 432-entry source index, build inputs and kit.
- Grasp22 ran `test/mobility.mjs` with `ONLY=gl,gpu,small,short` and `test/mobility-photo.mjs` with `ONLY=gl,gpu` from web on port 4185. Verified release, crossing, catch, look, return, recall, save during movement, stills and replay. Grasp23 ran Blender on `tests/rail_view.py -- build/assets artifacts/verify/grasp22-mobility`. The three views retained 43.5–65.4% clear rays across the two graphics paths.
- Grasp03–05 recovered 43,392,968 bytes by sharing identical older test files. See [storage](STORAGE.md). Grasp26 exposed a cuff defect in the close-up. Address this next. The native finger animation, contact below the rail, untested grasps, physical controls and slower PCs remain open.

## 2026-12-30 UTC · M1, M3 and M7 · Web-31 Cockpit

[Play Web-31 Cockpit](http://127.0.0.1:4367/flight.html) · [Low graphics](http://127.0.0.1:4367/flight.html?backend=gl&quality=low) · [Practise cutoff](http://127.0.0.1:4367/flight.html?practice=upper) · [Offline guide](documentation/web-31-cockpit.md). From main run `python3 .local/crew-loop/artifacts/verify/launch31-03/Sitara-Web-31-Cockpit/serve_web.py --no-open --port 4367`. Press **F → X** to pilot from the seat or **P → 0 → Enter → X** for cutoff. Press **F2** for a still and **F3** for video.

The [build recipe and browser evidence](documentation/web-31-cockpit.md#flight-checks) cover `artifacts/verify/launch31-01` through 12 in the crew checkout. The first package stopped on the old research index. Verified the updated source copy, built the local ZIP from 8b85648, compared all 78 files after extraction and served it on loopback. Rechecked manual flight from launch and late practice. An early service cutoff left a 225.216 km perigee. Rewind and branch kept the original save and verified a 389.016–410.572 km lap on nine layouts. On both live clocks the displayed cues led to the same three switch events, a PNG, a nine-second recording with sound and a qualifying orbit. The restored control desk test now waits for the console before pressing K. Its original warning and hold checks passed.

The fresh site passed isolated load and live input checks on both graphics paths. Kept all packages and compacted 18 obsolete automated traces losslessly under [the storage policy](STORAGE.md). Windows launch, low-end physical devices, uninterrupted normal-speed mission, startup variance and native parity remain open. Next inspect the grip at rail catches and revisit first-control timing and launch visuals.

## 2026-12-30 UTC · M1, M3 and M7 · Take control of both burns

[Fly the last 20 seconds of the upper burn](http://127.0.0.1:4185/flight.html?practice=upper) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=upper&quality=low&backend=gl) · [Orbit from the seat](documentation/cockpit.md#reach-orbit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Use **Enter → X**. Cut at zero speed error. In Transfer, press **V** for manual control and **3** to speed up. Press **Enter** at zero seconds and again at zero speed error. To replay a missed attempt choose **Rewind burn → Branch → Fly from here**.

The previous source checkpoint 0b9d4da was verified on both branches. The cockpit now uses the existing pilot commands for upper cutoff, service ignition and service cutoff. Manual control ends separately for each engine. [Flight evidence](documentation/cockpit.md#cutoff-and-insertion-checks) · [Limits and sources](research/cabin.md#timing-an-engine-burn--30-december-2026-utc) · [Storage](STORAGE.md#closed-instrument-and-flight-tests--30-december-2026-utc).

From web, run `node_modules/.bin/tsc --noEmit` and `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/NAME.mjs`. Quiet hours inactive. New pilot checks in motor01–14 caught the missing switch, hidden rewind, blocked radio, a race with photo readiness and key collisions. The first test used the wrong spelling for the renderer. Matched the actual report. Motor12 bezel-burn passed nine sizes. Motor14 bezel-guide with `HAND_ORBIT=1` flew from T−5 to orbit with opposite inputs, all manual stages, both manual burns, photo mode and a full native restore. See motor14-flight.jpg. Motor20 flagged a second key during hold. Kept the original assertion and restored the single resume control. Motor21 needed to wait for probe readiness at exercise start. Motor22 passed bezel-modes, bezel, bezel-guide and bezel-burn. Motor23 upper and insertion on WebGL validated the map, chase, missed burns and recovery. TypeScript and `python3 tests/browser_package.py`, `python3 tests/zip_only.py` and `python3 tools/check_kit.py` passed. 429 indexed sources.

Motor15–19 shared 178,176,563 bytes of older identical screenshots, rechecked the files and brought the count to 99.749 GB. Motor23 forecast at 99.757 GB before its images. Portable build, native cockpit parity, physical devices and real-time manual timing remain open.

## 2026-12-30 UTC · M1 and M3 · Steer by the instruments

[Try cockpit guidance](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Read the instrument](documentation/cockpit.md#fly-the-reference). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F → X**. Once airborne, briefly hold **W + A**. Watch the white command move ahead of the amber nose. **8** switches between guidance and data, **Shift+Q** changes seats and **Q/E** roll under pilot control. **F2** opens photo mode and **F3** records the flight. Web-30 predates these cockpit changes.

The preceding controls commit 53be3f2 was verified on both remote branches. This increment links the seated display to the same pitch, yaw and stage gates as the flight panel. [Technical comparison](research/cabin.md#ascent-instrument--30-december-2026-utc) · [Flight evidence and limitations](documentation/cockpit.md#guidance-and-staging-checks).

Both quiet checks were inactive. From web use `node_modules/.bin/tsc --noEmit` and `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/NAME.mjs`. `cmdpanel06–11` exercised bezel-guide and keyboard-route. Compared cmdpanel08-phases.jpg with the smaller ignition and hold views. The first narrow run obscured the key edges, fixed and rerun. All three manual decisions from the seat reached a verified 388.963–410.520 km orbit after automatic upper cutoff and service burn. The calculation comes from the simulated coast. Off-scale cue tests use mathematical inputs only. `cmdpanel11` ran keyboard, bezel and bezel-live, with the recorded guidance visible in two clean clips. `cmdpanel13` repeated bezel-modes and seat-binding through saved hold, replay, still, loss and recovery of bus power, roll, bank, Shift+J and disabled letters. `cmdpanel14` checked the two dial radii. Real devices, short landscapes, native work and release evidence remain open.

The offline source check now compares both directions. It first failed on G206–209 and nine earlier R13–21 entries documented only in the Markdown table. Registered their primary links and original scope limits. `python3 tools/check_kit.py` passed on 428 records and 41 decisions. It does not recheck external availability.

[Storage](STORAGE.md#earlier-automated-test-logs--30-december-2026-utc) keys19–23 verified 222 compressed, obsolete main-checkout UE test log rotations. The count dropped to 99.863 GB including UE and Movies. A later forecast before cmdpanel13 counted 99.888 GB. Preserve the manifest and original paths beside their compressed data.

## 2026-12-30 UTC · M1, M3 and M7 · Operate the cockpit

[Fly from the cockpit](http://127.0.0.1:4185/flight.html) · [Start at the hatch approach](http://127.0.0.1:4185/flight.html?arm=1) · [Instrument guide](documentation/cockpit.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, then **X**. Use **HOLD** under the display to stop the countdown. **RESUME** continues. Tap **W** after release, select **MAN SEP** and wait for **STAGE** at booster burnout. **F2** opens photo mode. **F3** records your flight. The offline Web-30 package predates the clickable keys.

Source e1eea7a for manual boarding was verified on both remote branches. The new controls use the live seat and projected cap centres. The key actions go through the same flight handlers as the standard buttons. The [control guide](documentation/cockpit.md) lists replayable commands, [evidence](research/cabin.md#instrument-controls--30-december-2026-utc) and cockpit limits.

From the crew worktree both quiet checks were inactive. Use `cd web && node_modules/.bin/tsc --noEmit` and `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/NAME.mjs` there. In `artifacts/verify`, the normal `keys10-bezel` run passed on Low GL, desktop WebGPU and narrow WebGPU, including actual turns, hold, crew veto, received reply, poll, manual steering and HS200 separation. See the covered labels in keys08–09 and corrected 360 × 740 view in keys10. The diagnostic return click after the first WebGPU tracking feed went from 9,184 to 37 ms in separate runs. The receiver now queues the shaders before starting the clock again. Cache state was uncontrolled. In keys11 `crew-desk` passed with `ONLY=gpu,phone,gl` and `hatch-live` with `ONLY=gl,gpu`. A WebGL turn skipped one intermediate display tick.

`bezel-modes` in keys12–13 restored the exact held state at tick 1132, exported a still, reviewed the flight and checked orbit and free movement. keys15 failed on recording. In `keys16-bezel-live`, F3 kept RESUME and DIRECT usable. Three downloaded movies contained 199 frames and stereo audio each. FFprobe counted the streams. FFmpeg decoded the last second and measured audio around −33 dB mean. Reviewed `keys14-review.jpg`, `keys17-monitor.jpg` and the portrait frame. The new keys exist in the development browser only. Short screens, actual finger contact, full-length recordings, cold caches, real entry-level hardware, native builds and other release checks remain open.

## 2026-12-30 UTC · M1 and M7 · Keep control through boarding

[Walk the access arm](http://127.0.0.1:4185/flight.html?arm=1) · [Low graphics](http://127.0.0.1:4185/flight.html?arm=1&quality=low&backend=gl) · [Checks](documentation/m1-ingress.md#keeping-the-turn-in-view). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Begin mission**. Hold **W** to approach the hatch and release. Press **O** and wait until the inner cover clears. Press **F** and follow the turn over the headrests into the seat. Press **B** to fasten and **O** to seal the hatch. **X** changes cameras, **F2** opens photo mode and **F3** records while flying. The offline Web-30 copy predates this timing change.

Source and annotated tag playable-m3-web-30-drift both read back as cede297 on the authorized remote. The changes below are in development.

[Timing and comparison paths](documentation/m1-ingress.md#keeping-the-turn-in-view). Gate01–08 profiled the first frame of the supervised pad and the arm approach. In gate07 the browser queued 52 of 64 WebGPU pipelines for the walk and 43 of 43 on WebGL 2 with parallel linking. Without the extension, both starting cameras and the first controls passed. Arm-start passed with a deliberately stale timestamp. The arm-light comparison matched all 19 views on both backends. Reviewed gate04-compare.jpg, gate07-compat.jpg and gate08-passage.jpg. Gate09 and 10 investigated reversible storage. Gate14–17 recovered 51,658,575 bytes from eight verified prior cabin exports. See [the archive record](STORAGE.md#earlier-cabin-exports--30-december-2026-utc).

Gate11 delayed the first seat draw by 650 ms and skipped 40 ticks. Gate12 still jumped 26 at the change of lighting. Gate13 prepared the shaded turn and endpoints. A seven-tick skip in gate20 prompted an explicit WebGL submission check. Gate21 then showed all 43 sampled ticks on both renderers and another Low repeat. No new programs during those turns. Both doors and restraint commands passed. See gate13-after.jpg and gate21-hatch-live. This check excludes recording during the crossing.

Corrected the Web-30 timing attribution. The long wait occurred on resume at tick 79. Gate18 measured a 16.478 s gap. [Gate19 and 21](documentation/career.md#resume-a-hold--30-december-2026-utc) queued launch views when resuming. Recovered the exact held flight and finished the exercise. The live hold, photo, debrief, retry and replay passed. The touch lift screenshot in gate21 exceeded 6500 ms. Gate22 counted 46 new pipelines at the landing. Gate23 and 24 prepared that view from real assembly sockets and counted one on the same viewport. Touch, Low and WebGPU passed the original 16-view deck-to-orbit test in gate23–25. Gate25 repeated the three walk configurations, preserved 5.016 s to liftoff after a delayed first draw and passed the kit checks. Checked gate23-pair.jpg. The touch simulation jump from landing toward the arm still has a long wait.

## 2026-12-30 UTC · Web-30 Drift · Fly, cross the cabin and recover

[Play Web-30 Drift](http://127.0.0.1:4366/flight.html) · [Low graphics](http://127.0.0.1:4366/flight.html?backend=gl&quality=low) · [Offline guide](documentation/web-30-drift.md). From main run `python3 .local/crew-loop/artifacts/verify/launch30-01/Sitara-Web-30-Drift/serve_web.py --no-open --port 4366`. Press **F** to fly HLVM3. Once airborne tap **W** to pitch. Press **V** to stage manually and **Enter** to release the spent boosters. **X** takes you to your seat. Try **P → 1 → Enter** from the title, then **B** to unbuckle, **W** to push off and **A** at the rail to cross the cabin. Use **Z** to look out, **B** to return and **R** to steer once secured. **F2** opens photo mode. **F3** records while you fly.

[Package commands, test matrix and limitations](documentation/web-30-drift.md). The earlier double copy forecast exceeded the 100 GB target. Added a verified ZIP-only path. Berth01–05 and 17 covered damaged, incomplete and changing packages and guide checks. Launch30-01 streamed 44,518,328 bytes and matched all 78 files on fresh extraction. Launch30-02–03 opened both graphics paths offline, tested live controls, a failed climb and corrected orbit, mounted staging, photo mode in motion and the effect of bank on first contact. Reviewed launch30-02-contact.jpg, launch30-02-crew.jpg and launch30-03-photo.jpg.

Berth06 produced matching C++ and Wasm runs after releasing the restraint at tick 176596. Launch30-04 and 06 timed out on two overlapping browser checks. The same limits passed separately in 07 and 08. Both browser renderers matched the native snapshot in motion at tick 176806 and returned all three crew at 5155740. Reviewed launch30-07-tour.jpg. All five career exercises and live plane changes passed. The earlier well08 fixture lacked the new canUnbuckle field at orbit. Berth15 generated the updated ordinary flight and restored all four bookmarks on both pilots. Berth16 confirmed byte-identical saves plus unchanged earlier fields, commands, events and stops. Launch30-09 passed on the complete current snapshot and carried the ordinary mission through recovery at tick 5146158.

Launch30-05 covered in-flight stills, return to the same flight, touch recording and loss of video support. Decoded both 234-frame launch clips. The recorded roar lagged the flash by 338.4 ms for a simulated 311.8 ms acoustic path. Live rail crossings on both renderers kept the measured arm transforms within tolerance across 974 samples each. The separate quick-launch trials averaged 60 animation callbacks per second during play on this Mac. Reviewed launch30-05-tour.jpg. These timings do not establish low-end performance.

Berth09–14 saved 57,316,303 bytes on verified superseded offscreen game logs. See [storage checks](STORAGE.md#web-30-drift-and-closed-test-logs--30-december-2026-utc). No client release, controller hardware, Windows run or low-end performance claim. WebGPU first views still need work.

## 2026-12-30 UTC · M3 · Reach the rail and come home

- [Play and repeat](documentation/m3-mobility.md#check-the-journey-home). See [geometry, sources G203–205 and commands](research/cabin.md#reaching-the-rail). In the crew checkout built both pilot targets with CMake. Grip01 measured a 206 mm miss. Grip04 found the nearer glove within 3.76 mm for nine stops in both suit tiers. Grip07 passed `python3 tests/mobility.py --both` and the complete three-day mission with a transfer, rewind and drift restore on both pilots.
- Grip08 confirmed the arms were hidden. Restoring them obscured the side view. The grip11–20 trials informed the camera and stowage changes. Grip21 failed the hatch check due to my angular reference error. The corrected exports at grip23 passed profile, manifest, cabin, 65-step cover sweeps and 1,082 poses on each tier. Grip25 refreshed and validated the pilot, data and assets. TypeScript, control, photo and ray tests passed. Inspect `artifacts/verify/grip27-before-after.jpg`.
- Grip30 exposed a one-frame race in the live test. Grip31 now waits for the displayed pose, passed the recording checks and measured joint transforms on both backends. See `grip31-mobility-live/gpu-pass.jpg`. Repeated the four compact cases, 172 boarding samples and the early return with restore. Kit checks pass with 415 sources. No solved finger wrap or native input yet. [Storage](STORAGE.md) records the superseded history archive and readback, 263,025,133 bytes saved.

## 2026-12-30 UTC · M3 · From the stick to the window and back

- [Controls, results and commands](documentation/m3-mobility.md). Browser flight reads all twelve moving parts from the shared pilot, replaces only that seat and follows the helmet. Crew wide, the side windows, panel, remapped keys, touch and standard controller actions use the live flight. Seat changes queue a return. The development command is `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force` from main.
- In the crew checkout `cd web && node_modules/.bin/tsc --noEmit` passed. Drift32 restored a saved moving view and passed F2 and F8 on both backends. Drift33 recorded in real time with audio on both and drift37 compares stills. Drift34 exposed an obscured solar wing. Drift35 passed 172 mounted boarding samples with both motion settings. Drift36 passed the new control loop at six sizes and the adjacent orbital turns at five compact sizes. See `artifacts/verify/drift{32,33,34,35,36,37}*`. The offline kit checks passed with 412 indexed sources.
- [Storage](STORAGE.md) records 189,653,465 bytes saved across identical earlier comparisons. Counted 99.762 GB before drift36 including the engine and movies. The offline ZIP is still Web-29. Glove reach, return after a crossing, physical controller and UE checks remain open.

## 2026-12-30 UTC · M3 · Inertial transfers in the shared core

- [Sources, assumptions and clearance tests](research/cabin.md#moving-between-the-couches-in-orbit). Added G199–202. In the crew checkout, the unmodified native pilot rejected command 67 at 176596. `cmake --build build/native --target pilot -j2` and the corresponding build/wasm target in the SDK shell now pass `python3 tests/mobility.py --both`. The two clients agree at 0.114164 m/s, 0.171245 m free travel over 1.5 s, 17.125 mm braking and no residual orbit impulse. The tests cover shifted mass properties, crew recall, same-tick cancellation, early reversals, thrust interlocks, review and mid-flight restore. See artifacts/verify/drift12-*.
- Drift07–13 compare the two generated suit sets with the actual CM. Corrected thigh, cushion and webbing intersections and added overhead grips in the shared authoring source. Both tiers passed 1,082 moving poses each plus the separate hatch tests. Refreshed the two vehicle exports, manifest and pilot in place. Drift15 flagged the stale source list. Refreshed that too. Drift16 passed check_kit, web_inputs.validate and 11 targeted native CTests. The adjacent orbit_stick and coast_to cross-client option is `--peer` (drift06 after a bad flag at drift05).
- The branch stays separate pending browser validation. Drift14 failed its first UI expectation on the previous pilot. No interactive transfer, grasp animation or UE integration is claimed here. Storage forecast 99.919 GB for the copy, including Movies and Unreal. The verified [launch](http://127.0.0.1:4185/flight.html) and Web-29 package remain the playable references.

## 2026-12-30 UTC · M1 and M7 · Flight controls during launch preparation

[Fly HLVM3](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Flight controls](documentation/piloting.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**. The launch guide shows the current controls. After liftoff tap **W** to pitch forward and release to follow guidance. Use **V** to stage by hand, **Enter** to release the boosters once spent and **X** for your seat. **F2** opens photo mode. **F3** records during flight.

- [Timing, reproduction and comparisons](documentation/piloting.md#before-liftoff). Rise01–03 compared normal and asynchronous WebGPU preparation. Longest opening callback gaps dropped from over one second to 227 ms or less in the repeated measurements, with some additional overall wait on a warm cache. Rise04 restored and checked 1,260 earlier test snapshots before replacing 28 superseded logs with [lossless copies](STORAGE.md#older-automated-rescue-logs--30-december-utc). Freed 38,552,070 bytes before metadata. Measured 99.858 GB after rise10.
- Rise05 caught the missing guide. Rise06 showed narrow control groups too close together. Rise07 and rise10 checked default and swapped keys, touch, WebGL 2 Low, WebGPU Low and WebGPU High. Compared 32 images, including rise07-compare.jpg. Rise08–09 timed three launches per configuration. All reached ascent at 1×, with 60 Hz mean browser callbacks in play here. No low-end hardware claim.
- Rise10 passed live flight and orbit controls, save, disconnect, pause, replay, stereo decode, 26 shortcuts and tsc. The longest recorded WebGPU picture interval was 150 ms. Revisit that and first lift use. Next continue controlled movement in microgravity. The local drift01–03 pose scans are exploratory only.

## 2026-12-30 UTC · M1 and M3 · Take your seat

[Manual boarding](http://127.0.0.1:4185/flight.html?arm=1) · [Checks](documentation/m1-ingress.md#the-turn-into-the-seat). Start the development server with `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force` from main. Choose **Begin mission**, hold **W** to the hatch, then press **O**. Once the inner cover is clear press **F**. Turn back with **T**, change seats with **Q** and compare the views. Use **B** to buckle and **O** to close the hatch. The offline Web-29 ZIP retains its earlier cameras.

- Both branches and the peeled Web-29 tag verified at `f8dd17b17aaf6c2c39bb372a29deeab8ede3e444`. The first tag command had a shell expansion error. The explicit tag ref verified tag object `d9e2c53de86795993331106c0602c572fbb62ca2`. No builds published.
- [Commands and observations](documentation/m1-ingress.md#the-turn-into-the-seat). Measured the rendered camera against the two GLB crew rigs, opening and cabin triangles. The old turn came within 26 mm of the centre suit envelope. The revised turn clears 223 mm. The headrest blocked three rays per seat on the first rear revision. With the estimated lean all 27 sightlines clear per tier. Compared sight02, sight03 and sight04 with sight04-before-after.jpg and sight04-rear.jpg. Checked exact backend poses, reduced motion and 36 installed joints. sight11 repeated with the rendered near plane and all 27 target rays inside each field of view. TypeScript, kit and diff checks passed.
- [The live clock](documentation/m1-ingress.md#opening-the-live-view) advanced 57 ticks in a 0.915 s delayed frame test. Now both backends advanced 18 in 0.913 s. The countdown lasted 5.015 s after a slow first render. Desktop and touch retries reached orbit, 16 snapshots per run. Reviewed sight09-team.jpg. Both first-use lift timeouts and a long WebGPU opening remain live issues. Next profile cold graphics submission and continue M3.

## 2026-12-30 UTC · M1 and M5 · Web-29 Career

[Play Web-29 Career](http://127.0.0.1:4365/flight.html) · [Low graphics](http://127.0.0.1:4365/flight.html?backend=gl&quality=low) · [Checks](documentation/web-29-career.md). From main run `python3 .local/crew-loop/artifacts/verify/launch29-01/Sitara-Web-29-Career/serve_web.py --no-open --port 4365`. Use **F** to fly HLVM3 at dawn, **C** at the title for five exercises or **P** to practise a phase. Try **P → 2 → Enter**. Tap **Q** three times and use **R** at blackout. After landing press **F6** to compare your flight with the forecast. Use **F2** for photo mode or **F3** to record while flying.

- Built locally from `dd3a9e6f1d0dc02c0e3fc62ed1fa94ca14cb997d`. [Reproduction, checks and observations](documentation/web-29-career.md). Verified the ZIP, all 78 extracted files, site and launcher. On main `cd web && node_modules/.bin/tsc --noEmit` and `python3 tools/web_inputs.py` passed. In the development tree `python3 tests/portable.py` passed native and WebAssembly edges and cross-loads. Counted 99.731 GB including UE and movies. Preserved all serving extractions.
- launch29-02 through launch29-07 covered graduation on both backends, launch, mounted control, early cutoff, failed ascent and correction, orbit, entry, crew recovery, clean photos, replay and real-time stereo video. Inspected the frames and decoded both clips. See launch29-flight.jpg and launch29-04-look.jpg under artifacts/verify.
- WebGPU once missed the 12 s arm deadline and opened one flight in 18.45 s. A timing probe initially used an incorrect import. After correction both arm starts met the limit and both original boarding runs matched through tick 966 on retry. The centre helmet fills much of the frame during boarding. Next measure the camera against both rigs. Physical low-end hardware, cold-start consistency, recording gaps and full release coverage remain open.

## 2026-12-30 UTC · M1 · Open and seal the hatch

[Board the capsule](http://127.0.0.1:4185/flight.html?arm=1) · [Boarding checks](documentation/deck-performance.md#on-the-access-arm). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Begin mission**, hold **W** to the hatch and use **O** to open both covers. When the passage clears press **F** to board, **B** to buckle and **O** to seal. **Enter** confirms readiness. The same procedure qualifies for the second exercise in **Career**.

- Verified the flight log and career checkpoint `68711a068cfd5d4253d452d5e700f877a7d92445` on both remote branches. The subsequent lighting pass leaves controls, model, power and timing unchanged.
- See [approach and checks](documentation/deck-performance.md#on-the-access-arm). `sill01-boarding-cost` and `sill02-boarding-cost` failed at cover release with 50 links and 60 pipelines. `sill03-cost` removed the release rebuild but still linked 15 programs at seal. Reserving dark cabin and port lamps and keeping tower floods outside the seated view left zero at both commands. `sill04-cost` passed. `sill05-pairs.log` compared the same clocks, zones, positions in the door stroke and modes. Fifteen of 18 PNGs matched byte for byte, the others differed by at most one channel value. See `sill05-gl.jpg` and `sill05-gpu.jpg`.
- TypeScript and the kit passed. The same graphics probe in `sill05-well` passed both backends through receipt at tick 5146158. The High seat transition still took up to 6.85 s in the instrumented test. Continue with full motion and cold device checks. Main including Unreal and movies counted 99.433 GB during the last test.

## 2026-12-30 UTC · M2 and M5 · Read the landing

[Try a banked entry](http://127.0.0.1:4185/flight.html?practice=entry) · [Read your landing](documentation/entry-piloting.md#flight-log). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, tap **Q** three times, then **2** for 10×. At blackout press **R** to level. After splashdown **F6** compares your first contact with the target and the forecast made at ignition. **Rewind entry → Branch → Fly from here** lets you try another bank. Web-28 predates the new log.

- Verified `01f5342ca7c309bcbeb296be59c850adeb4c34e6` on the feature branch and main. Corrected a remaining director-first resume link to follow the owner's gameplay priority. No change to optional capture or flight physics.
- `aim01-return` missed the new target reading at 320 × 568. The first working log in `aim02-entry` still showed instantaneous orbital elements while afloat. The new report keeps the first contact coordinates, measured speed and elapsed time instead. See [the entry tests](documentation/entry-piloting.md#verify), `target04-compare.jpg` and `target04-entry` in the crew verification folder. High, Low and two touch layouts passed. The two bank commands produced contact 280.116 and 19.952 km from target and 61.53 and 0.07 s early.
- `target03-unit` exercised stale and missing input, role guards and drift. `target04-return` checked both renderers and two small layouts with `FLIGHT` set to the native directory of `well08-roundtrip`. The on-duty search team had its own readings. Final F8 replay and the pilot's F6 report agreed with the restored data. A further run in `target05-return` also checked the secured capsule message after latching.
- `python3 tests/career_rehearsal.py` recomputed both errors and checked the flight after recovery. `FULL=1 ONLY=gpu,small node --experimental-strip-types test/career.mjs` passed with all five qualifications and restored the summary. See `target04-career`. Boarding on High included a 17.568 s stall at tick 769. Measure that separately before packaging.
- TypeScript, `python3 tools/check_kit.py`, `python3 tools/web_inputs.py` and `python3 tests/browser_package.py` passed. The 99.388 GB count leaves room for a 0.535 GB package allowance. Desktop reporting and real low-end hardware remain open.

## 2026-12-30 UTC · M2 · Faster recovery lighting

[Bring the crew aboard](http://127.0.0.1:4185/flight.html) · [Recovery checks](documentation/deck-performance.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 4 → Enter**. Transfer to ship, haul in and latch the fixture. Close the gate, drain the well and equalize pressure. Open the hatch, choose the seats in any order and wait for each transfer. **F8** opens replay. **F** at the title still launches HLVM3.

- Verified career `d5b8cf902da464ab5e4f15022ca34eaa49410547` on the feature branch and main. Main types and inputs passed. The pilots matched and 27 cross-checks read the career saves.
- See [deck performance](documentation/deck-performance.md) for commands and counts. `well01` exposed 40 High pipelines and 37 Low links on hatch opening. Retained work lamps at zero before use, independent cabin lamps and linear HDR tagging brought both to zero by `well07`. Seventeen of 18 frames matched byte for byte, one differed by a single channel value at one pixel. TypeScript, boat beam and crew views passed. Cold first-use costs still exist.
- The older replay fixture lacked current Moon and cirrus fields. Regenerated `well08-roundtrip` from the real native and Wasm pilots, matching four restores, 381 events and 20 critical samples through 5146158. `well08-return` passed High, Low and tiny. `well11-well-live` used the normal clock through all ten orders, pause, resume and replay, finishing right, left and centre at 5146217 High and 5146282 Low. See `well11-crew.jpg`.
- `PYTHONPATH=tests python3 artifacts/verify/well16-distance.py` recorded `well16-aim.log`. The 562.128 m separation followed the optional duties. Assistance and changing approval by a tick had no effect. The no-duty flight landed 14,727.064 m from zone centre and 1,336.174 m from the burn forecast. With duties those values were 14,597.058 and 942.341 m. Both were within the 150 km target radius and the 3 km forecast check. No physics change.
- [Two closed-test audits](STORAGE.md#closed-test-comparisons--30-december-utc) saved 406,898,158 bytes of duplicate outputs without removing any paths. Main with Unreal and movies counted 99.324 GB after `well15` and live verification. Projected 99.859 GB with package allowance. Web-29, editor build and low-end hardware remain untested here.

## 2026-12-30 UTC · M5 · Astronaut career

[Astronaut career](http://127.0.0.1:4185/flight.html) · [Five exercises](documentation/career.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **C**, start **Launch watch**, then press **Enter** three times. Press **H**, wait at least three simulated seconds, then press **H** again. Each qualification opens another exercise. **F** still puts you at T−5 immediately and **P** opens all practice flights. Use **F2** for a still and **F3** to record while flying. Web-28 predates career.

- Both GitHub tips matched `b8704bff38cf19aa8baf8865ccf8ce129d512582` at the sky checkpoint. The main native and Wasm rebuild, pilot comparison, cloud wind peer check and TypeScript passed under `artifacts/verify/veil10-*`.
- The new `SI_CAREER` assessment evaluates ordered events and accepted pilot commands against one live recording. The optional browser logbook keeps first awards, latest attempts and an explicit restart. It warns on storage failures and cross-tab conflicts. It does not change the model, flight clock or save format. [Controls, commands and limits](documentation/career.md).
- Red checks in path01, path06 and path08 covered the missing assessment, logbook and title path. `python3 tests/career.py --peer --full` passed 28 reads per pilot with zero measured position and velocity difference (path04). `ctest --test-dir build/native -j1 --output-on-failure` passed 113/113 (path05). TypeScript, profile and seven-size title checks passed in path16. Keyboard and browser package guards passed in path18 and path20 after moving extra instructions into the flight manual.
- The first web pass exposed an assisted boarding shortcut. The manual hatch prompt now keeps the restraint exercise on track. Slow first WebGPU arm and seat frames prompted a presentation wait outside the flight clock. Path11 exercised 320×568, 393×852 and 667×375 through four awards and the last briefing. Path13 reached the boat too early using a different fixture's timetable. `tests/career_rehearsal.py` now derives the command ticks from the corresponding native T−5 flight. Investigate its 14.727 km target miss separately.
- Path17 passed both browser backends through five qualifications. A 59-tick hold fell short, 60 succeeded. Save and reopen, a failed escape and retry, manual insertion and a day-three return reached crew transfer at tick 5155977. All 367 event names and ticks matched native. See `artifacts/verify/path17-overview.jpg`. First WebGPU dry deck and hatch steps including queue completion took 10.379 and 11.879 seconds. No real-time performance claim.
- Path20 caught a stale display behind the live debrief. Presentation now waits for the released-count frame. Path21 repeated the hold, photo freeze, debrief, cancelled and confirmed retry, reload and replay on a normal clock. A separate WebGL 2 test retained 5.016 s after an injected 1.25 s first-draw delay. See `artifacts/verify/path21-live.jpg`. Path22 repeated the full five-course run after this fix on both backends. WebGPU took 811 and 863 ms at the two same transitions on this run. The much slower first run remains open. Controller hardware, native logbook, historical vehicles, Windows and low-end acceptance remain open.

## 2026-12-30 UTC · M1 and M6 · Dawn cirrus

[Climb through dawn](http://127.0.0.1:4185/flight.html) · [High cloud checks](research/earth.md#dawn-cirrus). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, tap **W** after liftoff and release to let guidance recover. Press **F2** for a still against the horizon. **Esc** returns you to the rocket. For the climb, **C** changes the view and **U** clears the HUD. Web-28 predates this sky.

- Confirmed the previous foliage checkpoint on GitHub at `a66cb149bc0fd2658df06f3ccd34cfe5252a8e47`. Main source index and typecheck passed in canopy22. All paths below are local in .local/crew-loop/artifacts/verify.
- [Method, repeat commands, evidence and limits](research/earth.md#dawn-cirrus). G196–198 informed the height and appearance. veil01 isolated the upper layer. Missing advection failed veil02. veil06 caught both the old stripes and a held subframe. Rebuilt and staged native and Wasm in veil03–05. Wind integration agreed to 8.60e−9 m, including a restored flight. All 112 native tests passed.
- veil07 typecheck, film-motion, canopy and mounted climb checks passed. Compared canopy19 to veil07-sky.jpg and veil07-look.jpg. Upper sky 99th percentile row step fell from 11.62 to 4.06 on Low. Inspected 16 frames per renderer through both crossings, daylight and eclipse in veil08-sky-crossing and veil08-rise.jpg. veil08-launch-look passed. Three held-count runs per path at 720p averaged 60 fps each with worst p95 17.5 ms High and 17.6 ms Low on this Mac.
- veil09-cloud_veil checked changes across 13.7 and 14.5 km. flight-capture passed paused and flying photo return at 1024 × 640, 1280 × 720 and 320 × 568, plus live clips on both desktop paths. No Windows, integrated GPU or native sky parity claim. Budget remains tight for another package.

## 2026-12-30 UTC · M1, M2 and M6 · Light on the tree line

[Fly in the new light](http://127.0.0.1:4185/flight.html) · [Launch-site comparisons](documentation/m2-groves.md#light-on-the-tree-line). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Fly HLVM3** or press **F**. Hold **W** briefly at T+2, release, then press **F2** to frame the stack, the floodlit arms and the dark grove beyond. **Esc** returns to flight. **F3** records a clip in supported browsers.

- Verified Coast on both GitHub branches at `789bedd44acb26547a3626a8f8d6f50caa6fa446`. In coast28 rebuilt the main native and Wasm pilots, compared hashes, reran the peer clock check and TypeScript. Position and velocity differences were zero. The Web-28 archive remains independent.
- [Evidence and exact repeat steps](documentation/m2-groves.md#light-on-the-tree-line) in .local/crew-loop/artifacts/verify/canopy01–21. Inspected G15, G34 and [G190–195](research/earth.md#tree-line-at-first-light--30-december-2026-utc). Corrected glowing clumps and camera-facing shading. Fixed an elevated Low regression and a startup timeout on a per-material haze experiment. The final packed revision retained all eight flight samples. At T+3.4 the bright green excess dropped from 27 to 11 on High and 22.5 to 9.5 on Low. The elevated four-patch error fell to 8.06 and 7.40 pp respectively. The held-out G15 left corner still lacks growth.
- The final packed launch, wake and 62-frame survey passed. `canopy17-{original,revised}` and `canopy20-site-cost` measured three held-count passes each way. The extra branch attribute uses 247,752 bytes on High and 7,884 on Low. Both achieved a 60 fps median here. Still need physical low-end hardware, native integration and a closer match to the low angle. Inspect `canopy21-high.jpg`, `canopy21-low.jpg` and `canopy21-sky.jpg`. Next check cloud bands and advance playable training.
- [Archived the failed Mac shell](STORAGE.md#failed-mac-shell--30-december-utc) after verifying two complete replacements and a byte-exact tar round trip. Saved 375,393,488 bytes before metadata. Counted 99.493 GB with UE and local movies, 75.34 GB free. Forecast before packaging. The kit and browser inventory checks passed.

## 2026-12-30 UTC · M1, M2 and M4 · Choose when to coast

[Fly to the equator](http://127.0.0.1:4185/flight.html?practice=orbit) · [Coast controls and checks](documentation/coast.md). From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → 1 → 4 → J**. Choose **Equator ↓** with **A/D**, then **W** for a four-minute approach. Press **Enter** to coast, or again to cancel. On approach choose **Orbit burn**, align **Normal**, return to the map with **V**, then use **J** and **S** to coast to the crossing. You decide when to ignite and cut. Web-28 below predates this control.

- Source and tag verification for Web-28. The last checkpoint reached origin/main and origin/feature/flight-controls at `d9815ef5637b256e9c9779f7ccebb2c049646136`. Annotated tag `playable-m1-web-28-tilt` object `05df3522ac95e7d53cf3cc53b20fe97a1c07dc04` peeled to that commit on GitHub. The local ZIP stays off the remote.
- [Coast evidence and commands](documentation/coast.md) under `.local/crew-loop/artifacts/verify/coast01–31`. Independently solved 12 event times in Python using DOP853, with the same drag and J₂ estimates. The initial 51.39 μs discrepancy missed 50 μs, so the requested orbital path uses ten substeps per interval. The worst discrepancy was then 6.67 μs and 5.13 cm. The native and WebAssembly clock stops agreed with ordinary 1× flight. Tested interruptions, fuel and life support, pause, save, rewind, replay and alternate orders. 111/111 native tests passed in 161.35 s.
- Two muted browser backends and seven viewport layouts. Fixed the 320×568 panel collisions, stale framing after dismissal, missing countdown and reverse selection after reload. See `coast27-compare.jpg` and `coast27-look.jpg`. The timed run reopened a paused save, cancelled the original deadline and arrived at the southbound crossing with Normal held. Firing, opening photo mode and stopping by hand reduced inclination by about 0.0060° against the unpowered comparison. Tilt and tangential controls passed four layouts each. Real phones, gamepads, UE and lower-spec timing remain open.
- The project, UE and Sitara movies together reached 99.65 GB before coast31. Check storage before the next package. Preserve the Tilt, Pilot and Dawn fallbacks. Next inspect first-light trees and the sky against ground references. Run `python3 tools/check_kit.py`, `python3 tests/browser_package.py` and the [browser checks](documentation/coast.md) on a matching pilot.

## 2026-12-30 UTC · M1, M2, M4 and M7 · Web-28 Tilt

[Play Web-28 Tilt](http://127.0.0.1:4364/flight.html) · [Low](http://127.0.0.1:4364/flight.html?backend=gl&quality=low) · [Checks](documentation/web-28-tilt.md). From main run `python3 .local/crew-loop/artifacts/verify/launch28-01/Sitara-Web-28-Tilt/serve_web.py --no-open --port 4364`. Press **F** to fly. **P → 1 → Enter → V → Q** brings up a plane change. **A/D** sets direction, **Enter** aligns, then **Enter** ignites when locked. Try **4** for the outside view and **F2** for a photo.

Verified 66d242051604d9a56b91cbf9279bc444e7db8684 on both GitHub branches. Rebuilt the main pilots and matched the 46 inputs. [Commands, evidence and limits](documentation/web-28-tilt.md). The new local archive is 44,452,036 bytes. launch28-01 checked 78 extracted files and 65 site inputs. launch28-02 and 04 passed both directions, lock and live cutoff, saves, earlier burns, upper controls and section sweeps. launch28-08 decoded both video and audio tracks from disk. Measured 338–340 ms from ignition flash to roar. Largest video gap 65 ms. launch28-09 restored two landing outcomes. launch28-12–15 checked timing, mounted controls, crew transfer, native cross-loads, escape, steering failure and a successful branch. Inspected launch, nozzle, map, descent, escape and recovery. Sky bands, trees, hearing quality, devices and Unreal remain open. launch28-18 rechecked the kit and extraction.

[Storage](STORAGE.md#web-28-staging-and-closed-exports--30-december-2026-utc) saved 149,735,762 counted bytes and preserved all earlier staging paths or lossless model copies. launch28-07 lacked Python os.listxattr here. launch28-10 used the platform reader and found different older Mac executables. Left all of them untouched. Counted 99.586 GB with Unreal and Movies/Sitara and 75.29 GB free. Keep Web-27 and Dawn. Next, coast to orbit events. The independent coast01 forecast found equator crossings at 441.743 and 3207.172 seconds from tick 176596. The current forecast lacks these times.

## 2026-12-30 UTC · M1, M2, M4 and M7 · Fly a plane change

[Tilt your orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Controls and tests](documentation/plane-change.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **V → Q**. Choose **Normal** or **Anti-normal** with **A/D**. Press **Enter** to align, **2** to turn faster, **1** for real time and **Enter** again to ignite. Press **Enter** to cut early. Compare your measured tilt with the planned one.

Verified da0766c4858e4eb1b7c1eb8a198e591cb4c3da2d on both GitHub branches and the blade22 native and Wasm sections, input checks, charts and types on main. [Commands and results](documentation/plane-change.md) · [G186–187](RESEARCH.md). In .local/crew-loop, tilt01–09 proved the previous build lacked normal targeting, the bundle guard caught the old pilot and the first browser probe found the missing Tilt switch. tilt10–16 added the synchronous coast for live angular comparison. A 60 s Normal burn changed inclination by +0.121° while Anti-normal gave −0.121°. A later burn reversed the effect. Verified preview, achieved inclination, remaining fuel, controlled early cutoff, both signs through deboost, return reserve, pilot restore, replay, branch, independent DOP853 and 110/110 native tests.

tilt15 and tilt21 tested both burn modes with the live worker, reload and manual cutoff on WebGPU and WebGL 2. tilt19 found the Earth sight wrap now passed through another row. tilt21 checked the new focus order and old flight assertions on four layouts. tilt27–29 checked guides, graph, peak, native range and seven screen sizes. See artifacts/verify/tilt29-plane-burn, tilt15-plane-live and tilt21-attitude. Physical input, real low-end performance and UE operation are open.

tilt17–26 found mismatched attributes on older Mac proofs and left them unchanged. Shared only byte-identical closed browser outputs with matching metadata, rechecked all 1,233 paths and recovered 215,410,054 bytes. Next verify the offline extraction of Web-28 Tilt.

## 2026-12-30 UTC · M1, M4 and M7 · Cut through HLVM3 and return to the stick

[Slice the rocket](http://127.0.0.1:4185/flight.html) with [faster live sections](documentation/live-sections.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, **Space**, **I**, **3**. Drag the cut through the propellant tanks, use the arrows on the slider, press **I** or **Esc** to return and **Space** to resume. Steer with **W/S** after ignition.

Verified 11b761e5b3aec7b64c8b0912c7547bab4037a6b7 on both GitHub branches. vapour31 staged the upper light on main and passed input and type checks. [Commands, results and caveats](documentation/live-sections.md). In .local/crew-loop, blade03 and blade19 compared indexed cuts with expanded triangles, surface charts and cap areas on both tiers. blade04 passed the 46 prepared inputs and kit. blade10 reproduced a stale shadow on the previous renderer. blade12-red caught retained buffers. blade13 repeated every paused image exactly, with fourth sweep medians of 10.0 ms High and 4.3 ms Low against 45.0 and 12.4. The old and new High images have small shading differences. See blade16-cuts.png and blade13-pix.log.

blade14 ran flight inspection, upper stage, controls and lab. blade17 passed 109/109 native tests in 154.16 s. blade18 caught the focused range swallowing I. blade20 passed TypeScript and key guards, then attempted to steer a restrained rocket. blade21 passed both headless live pointer and keyboard routes, including neutral before ignition, a fresh pitch input after launch and release. The two graphics paths each saved one view in blade21-section-live. blade15 shared exact closed captures. Counted 99.492 GB including UE and Movies/Sitara. Benchmark on modest physical hardware, physical touch and a new Unreal run remain open. Next, pilot a plane change from First orbit.

## 2026-12-30 UTC · M1, M4 and M6 · See the upper burn and pilot from a mounted camera

[Watch cutoff](http://127.0.0.1:4185/flight.html?practice=upper) with the [revised upper light](documentation/upper-light.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, drag to frame the engine against space, **F2** for a photo and **Enter** in flight near zero speed error. To ride a departing booster, **F** from the title, choose **West booster**, **V** for manual stages and **Enter** at T+136 s.

Verified fce26611efb1125bdde969c32938e2db452fa06b on both GitHub branches. bell36 staged the two checked GLBs and companion data on main. Asset checks, 46 web inputs, kit, TypeScript and both 50-plane section runs passed there.

[Evidence and commands](documentation/upper-light.md) · [Sources and uncertainty](research/upper-light.md). In .local/crew-loop, vapour02 caught an offset jet, vapour06 reproduced the old cutoff photo excess on the offline Web-27 build and vapour15 caught angle-dependent loss. The revised shared C++ module, compiled for native and Wasm, passed. vapour23 reached 109/109 in 143.73 s, matched 378 solar elevations and measured 0.0375% maximum weighted-area difference. The paired photos on both renderers no longer darkened the backdrop beyond three codes. The three flight samples matched bell29 exactly. The controller run used an emulated port.

vapour14–28 fixed the mobile mount selection test, a real 54 px takeover overlap and smaller issues with captions and clipped controls. Seven touch-capable viewports passed assisted steering mode, handoff, manual separation and detached readings. Also ran track and launch-look. vapour29 reran cutoff against native and checked the inspection view. vapour30 checked the kit, links and 46 prepared inputs. vapour13 verified lossless storage of the superseded iterations. Next measure and improve the High section response. Desktop application parity, hardware input, new archive, flight radiance and low-end hardware are open.

## 2026-12-30 UTC · M1 and M4 · Inspect a CE20 reconstruction during upper flight

[Practice upper cutoff](http://127.0.0.1:4185/flight.html?practice=upper) with the [revised CE20](documentation/ce20.md). From main use `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **I**. Pause for a closer look. Choose **Cryogenic stage → Isolate → CE20 engine → Filter** and select **Section**. **I** returns you to the ship. Resume and cut near zero speed error. The ship keeps flying in inspection unless paused.

The Web-27 source checkpoint 702c9beb39c253775f70c10a3fcb1fe1cf6c3e5c reached both remote branches. Verified annotated tag playable-m1-web-27-pilot object 67899f9c3e1afddecc1aab87d5728dcf439f54c7 and its peeled commit with ls-remote. Local archive only. Main browser package and kit checks passed again. [Storage](STORAGE.md) records the verified staging deduplication.

Ran `python3 tools/assets.py --out artifacts/verify/bell22-pack`, `python3 tests/cryogenic.py build/assets`, `python3 tools/ce20_survey.py build/assets artifacts/verify/bell32-results --check` with the prior package and local reference switches, and the [neutral, browser and flight checks](documentation/ce20.md). New wall residuals were 0.255–0.559% median in two camera registrations. The high and low exports have 377 and 107 connected closed solids from the engine to the case. Fixed shared pipe ends. Checked the adjacent cabin, escape, pad and service sweeps. Stage envelope and flight remained consistent with Web-27. No change to the pilot or its inputs.

The Node section script initially could not resolve surface-uv. The TypeScript extension now resolves in its declared no-emit project. After Vite lost the optimized dependency cache, its local Three imports returned HTTP 504. Restarted only the affected Vite process with --force. Fixed hidden mobile descriptions and a narrow selector. Lab, upper-study, upper-look, study, section-stress, sections, types, 46 inputs and kit passed. See bell22 through bell34 under artifacts/verify. Repeated section redraws still take around 45 ms High and 13 ms Low. The stern goes dark in some views. The old jet exceeds the outlet. Desktop parity, physical device and low-end checks remain open.

## 2026-12-29 UTC · M1 and M2 · Fly Web-27 Pilot from an extracted copy

The [playable archive and evidence](documentation/web-27-pilot.md) bring manual upper cutoff and the return map together. From main use `python3 .local/crew-loop/artifacts/verify/launch27-01/Sitara-Web-27-Pilot/serve_web.py --no-open --port 4363`. The guide check first caught missing practice instructions. Fixed both guides. Built with `python3 tools/package_web.py Sitara-Web-27-Pilot`. Verified the ZIP, extracted 78 files, checked both Mac launchers and ran the actual game from the extraction. Runtime source cadea6c. The local ZIP and logs stay ignored.

On port 4363 a remapped key and a simulated controller cut at 17508 and both flights reached orbit at tick 176467. The day-three recovery test matched native vectors after the last crew transfer at 5146158. Branching at entry changed a 280.12 km miss to 19.95 km, then restored the original. Downloaded map stills matched the HUD-free frame at both desktop resolutions. WebM lagged flash by 338 ms against a 312 ms acoustic estimate. The worst gap was 97 ms. Four launch cadence runs centered on 60 Hz on this Mac. See launch27-01 through 10, launch27-recovery.jpg and launch27-upper.jpg in the development verification folder. The 46 inputs, kit, guide links, package guard and `python3 tests/portable.py` passed. [Storage](STORAGE.md) was 99.334 GB before the final input checks. Physical controller, phone and low-end testing, repeatable capture timing, native parity and the [upper-stage hardware review](research/geometry.md) remain open.

## 2026-12-29 UTC · M1 and M2 · Compare return opportunities from the pilot seat

[First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Controls, commands, failed checks and evidence](documentation/return-map.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185`. Enter, 1, N, Plan day three and 4. Check Landing, close the preview or cancel the order. Reopen and compare the early pass. Fresh traces derive from the native or Wasm forecast. The view cannot approve a burn. The same geographic input drives flight classification and on-demand landing outlines.

chart04 and chart24 passed 109 native tests. The repeat took 138.33 s. chart26 passed TypeScript, the kit and 46 web inputs. chart07 added two complete scheduled returns to return_path.py and compared native and Wasm through splashdown. chart13 verified adjacent orbital play and recovery. chart21 passed eight sizes. chart22 checked the input list and the western coast against MODIS. chart25 verified the running clock on Low and High and repeated both plus short landscape through contact. chart27-red found a camera jump when hiding the interface. chart29 passed the projection comparison for U and F2 and returned to the same flight. [Geography](research/earth.md#return-chart-registration--29-december-2026) and [trajectory](research/return.md#plot-a-return-before-flying-it) retain uncertainty. No fresh packaged build or UE controls yet. Next include the upper cutoff and return chart in a verified extraction.

## 2026-12-29 UTC · M1 and M6 · Time upper-stage cutoff

[Play the last 20 s](http://127.0.0.1:4185/flight.html?practice=upper) · [Controls, measurements and limits](documentation/upper-cutoff.md). Run `npm --prefix .local/crew-loop/web run dev -- --port 4185` from main. Enter starts, Enter cuts, V delegates, 4 shows the trajectory and 3 accelerates coast. Automatic cutoff remains the default in Fly. Rewind the failed engine, branch and fly again. Verified the Web-26b source tag and its peeled commit dbca9df. Evidence paths below start at .local/crew-loop/artifacts/verify.

- cryo01–09 used `cmake --build build/native --target pilot -j2` and the same for build/wasm. Missing cue, phase and crossing checks first failed. cryo10 caught stale inputs. cryo11 passed `python3 tools/web_inputs.py` and kit after pilot staging. cryo12 passed all 108 CTest cases. cryo24 passed upper_cut.py, insertion.py and piloting.py with --peer. A manual stop at tick 17509 matched the guided orbit. One second early or late moved the high point to 368.8 or 441.8 km. A turn past vertical correctly withdrew the ETA.
- cryo11-red opened First orbit with key 0. cryo13–17 drove the practice, including a save, reload, clean photo pause, opposite misses, rewind and orbit. Found and repaired compact layout collisions and clipped buttons. cryo18 reproduced normal, early-return and escape flights across both pilots, then the eight existing flight starts through recovery in native. cryo19 retested fly, practice insertion and service burns. cryo20 timed out on the controller activation press. cryo21 passed the release interlock, simulated gamepad, remapped keyboard, Chase and map on normal clocks. Both reached orbit at tick 176467. See cryo21-sequence.jpg. cryo23 passed type checks and 16 browser starts against the new continuous references with manual saves preserved.
- cryo25–28 verified and consolidated 50 duplicate static files in inactive package staging. See [storage](STORAGE.md). No packaged release yet for this new command. Real controller, handset, low-end PC, UE control parity and long recording tests remain open.

## 2026-12-29 UTC · M1, M2, M4, M6 and M7 · Web-26b Return

[Play](http://127.0.0.1:4362/flight.html) · [Controls, ZIP, hashes and verification](documentation/web-26-return.md). From main use `python3 .local/crew-loop/artifacts/verify/launch26b-01/Sitara-Web-26b-Return/serve_web.py --no-open --port 4362`. F to fly, P → 2 → Enter for entry. M4 Max Chrome, muted headless. Evidence in the crew checkout under artifacts/verify.

- moon20 rebuilt main from 794c8fd. Native and Wasm entry checks, hashes, 45 web inputs and kit passed. launch26-red exposed missing quick guide sections. launch26-01 ran `python3 tests/browser_package.py` and `python3 tools/package_web.py Sitara-Web-26-Return`. launch26-02 through 04 tested the extraction on 4361. Orbit insertion, a miss and branch, mixed controls, opposite entry approaches and two water recordings passed. A live High reload failed pause. launch26-06-red caught controls exposed behind loading. The fix retains layout during preparation and exposes the panel when keyboard control opens. launch26-07 passed manoeuvre-live on both backends. Its separate fly-live filter selected nothing. Corrected selection and checked explicit case counts.
- launch26b-01 repeated the forecast, build and verification with Sitara-Web-26b-Return. All 77 files matched extraction and 64 site checks passed. A first diff found changed module names. All source changes in those files were the generated import references. Verified the single CSS change and updated HTML and index. launch26b-02 passed offline launch, resume, pause, cutoff and input checks. launch26b-03 and 04 passed photo, record, seek, control, entry, retry and landing light comparisons. See the [review](documentation/web-26-return.md#review) for exact limitations. No actual low-end PC, phone, physical controller or UE feature parity tested.
- launch26b-05 ran launch-cadence.mjs twice per tier and entry-live.mjs once per tier. On the AC-powered M4 Max, controls opened in 1.21–1.62 s. Six short headless samples sustained 60 Hz browser callbacks. Inspected launch26b-05-tower.jpg and launch26b-05-peak.jpg. See the [timing table](documentation/web-26-return.md#launch-and-entry-timing) for percentiles and scope.

## 2026-12-29 UTC · M1, M2 and M6 · Fly home by moonlight

[Entry](documentation/entry-piloting.md) and [light model](research/moon.md) on feature/flight-controls after 2fd2926. From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185`. Use [practice](http://127.0.0.1:4185/flight.html?practice=entry), Enter, Q three times, 2 and U. Inspect the shield and parachutes. Evidence in the crew checkout under artifacts/verify. Headless muted Chrome on this Apple silicon Mac. New package, physical controller, other hardware, UE lighting parity, lunar disc and absolute illumination unverified.

- moon01-red failed on the missing lunar model. moon02, moon03 and moon18 built native mechanics and both pilots. Five P60 geocentre directions within 0.0066°, maximum range error 40.51 km. Recovery target elevation 66.09187° against 66.09783°. Boundary checks passed. moon04 ran `python3 tests/mission.py --wasm build/wasm/pilot.mjs --output artifacts/verify/moon04-flight --restore entry afloat`. Bookmarks, commands, events, frames, stops and two fresh restores matched. Four saves were byte-identical to touch10 and earlier fields unchanged.
- moon05 held the same pilot before renderer changes. moon06-red through moon08 failed the interface shield brightness test. Corrected the pad spill, night sky, adapting exposure and the existing water and shadow passes. Compared both tiers against P63, P64, G10 and G11. See moon09-entry-before-after.jpg and the limitations in the recovery notes. moon15-red found residual direct light at a dark disc. moon16 passed `node --experimental-strip-types web/test/moon.mjs` after correction.
- moon10 ran entry-light, water on night and Low, entry-contact on Low, High and 568×320, and earthlight. The retries still ended 280116 m and 19952 m from target. moon11 built native and ran `ctest --test-dir build/native -j1 --output-on-failure`, 107/107 passed in 143 s. moon12–14 verified inactive package assets and [recovered space](STORAGE.md#inactive-static-sites--29-december-utc).
- moon17 ran tsc and from web `node --experimental-strip-types test/return-light.mjs` with BASE and ART for a new folder. `python3 tests/return_light.py artifacts/verify/moon05-return-light artifacts/verify/moon17-return-light` checked 14 views. Same states and optics, identical daylight pixels and identical held frames. Interface p90 rose from 10.5 to 70.5 on Low and 10.4 to 68.3 on High. Heat p90 changed less than four levels. See moon17-dawn.jpg from ascent-dawn.
- moon17 flight-capture covered five layouts. `python3 tests/flight_capture.py artifacts/verify/moon17-flight-capture` decoded 234 and 233 frames, 374400 stereo samples each, flash to roar 340.4 and 336.4 ms against a 311.8 ms path. This short run cannot clear intermittent recording loss. moon18 found the missing research index rows. moon19 passed `python3 tools/check_kit.py` with 384 sources and `python3 tools/web_inputs.py` with 45 prepared files after refreshing the metadata.

## 2026-12-29 UTC · M1 and M6 · Resume and live clip timing

touch18 rebuilt both main pilots from 9e73494. `python3 tests/entry_aim.py --brief --peer`, the staged hashes, all 45 web inputs and kit passed. [Video checks](documentation/entry-piloting.md#verify-the-recorded-frames) use the crew checkout's artifacts/verify directory. On resume the clock waits for the initial draw. During live WebM indexing the player gets an explicit timing warning if a track starts late, goes missing, stalls or ends early.

- take01-red failed on the missing monitor. take02 and take06 ran `node --experimental-strip-types web/test/clip-timing.mjs` with the four paths in touch14 through touch17. It reported a 4.27 s late picture for touch15 and accepted the other three. take03 passed TypeScript. The fresh High capture with `TRACE=1` returned to the interface, decoded, kept all 242 pictures and 134 audio packets and matched every packet's original data and timestamp.
- take04-gl used `DROP_PICTURES=1 TRACE=1 ONLY=gl node test/entry-contact-record.mjs` from web. The recorder saved the original data, reported a 1.00 s picture gap and decoded through the end. The fault only affected picture requests. take05-gl and take05-gpu repeated without a fault. First pictures at zero, 245 and 242 pictures. The original intermittent cause remains uncertain.
- take05-flight-capture and take05-capture-controls covered photo framing and returns on five sizes, seven headers, touch stop, silent and unavailable recording, and size changes. `python3 tests/flight_capture.py artifacts/verify/take05-flight-capture` decoded the two launch clips. Roar lag measured 340 and 338 ms against a 312 ms propagation estimate. Largest video intervals 51 and 79 ms. take06-watch independently opened, sought and played both. No reported drops in this run. All tests used headless muted Chrome on one Mac. Other machines and containers remain untested.

## 2026-12-29 UTC · M1, M2 and M6 · First contact, another approach and return to flight

[Entry practice](documentation/entry-piloting.md#read-the-result-and-try-again) now shows the measured miss, normal contact speed and peak entry load on the live pilot view. Rewind entry → Branch → Fly from here creates a new approach. The original flight can be restored. See the crew checkout under `artifacts/verify`. flow18 previously rebuilt main's native mixer and acoustics, passed both CTests and checked the staged WebAssembly mixer from 233620b.

- touch01-red reproduced the missing miss distance. touch02 rebuilt both pilot targets with CMake. touch03 checked the staged web pair, assets and kit, then reproduced the absent contact panel. touch04 ran `python3 tests/entry_aim.py --peer` and nine adjacent CTests. Observed a fixed contact while drifting, no target for an unplanned landfall, no distance in the active search role, consistent rewind and restore, and matching native and WebAssembly trials.
- touch05–08 diagnosed controls over instruments, scrolling, clipping of the capsule during the pull-in and the wrong camera on parent restore. `BASE=http://127.0.0.1:4185 node --experimental-strip-types test/entry-contact.mjs` from web passed 59 samples at seven viewport sizes in touch09. Smallest clearance was 19 px. The child branch requesting level at blackout reached 19,951.52 m and 3.21 g. Its 45° left parent measured 280,116.43 m and 3.59 g. touch15-drift-pair.jpg compares first-hit reports after more than two minutes of drift.
- touch10 ran `python3 tests/mission.py --output artifacts/verify/touch10-flight --restore entry afloat recovered`. All three restores matched. touch11-red found an incorrect ascent retry after inland, hard water and shield failures. touch12 passed TypeScript, entry-outcomes, entry-frame (36 samples), entry-input, entry-pilot (gl, small, short) and pilot-orbit (gl). touch13 repeated all three failures against real native saves and checked return-controls, return (gl, touch, tiny, short) through tick 5146158 and entry-contact (gl, small, short) after the contrast change.
- `ONLY=gl node test/entry-contact-record.mjs` in touch14 closed and decoded a 230-picture clip when Rewind entry opened. touch15-gpu started pictures 4.270 s late. touch16-gpu and touch17-gpu repeated with `TRACE=1 ONLY=gpu`. Timestamps and packet hashes for 365 and 360 packets matched raw Chrome output. Both began pictures at zero, spanned at least 7.69 s, decoded and returned to tick 5088110. First failure unresolved. [Storage readbacks](STORAGE.md#reversible-test-sequences--29-december-2026-utc) preserved two earlier test archives. touch17 projected 99.502 GB with a 0.050 GB allowance.
- All browser runs were muted, headless Chrome on this Mac. Night contrast, other browsers, hardware input, real low-end performance, native UI parity, a new package and release criteria remain open.

## 2026-12-29 UTC · M1, M2 and M6 · Airflow in chase and live recording

aim32 refreshed main's entry pilot from 256f417. Native and WebAssembly matched the brief forecast check and both web data hashes. [Listen from the capsule or the chase camera](documentation/entry-piloting.md#listen-during-blackout) at 1×. [Evidence and assumed microphone response](research/acoustics.md#entry-chase-microphone). Registered G161–G174 in the offline source index. All logs below are under `artifacts/verify` in the crew checkout.

- flow01-red decoded zero samples above silence during both real-time windows in the old aim30 movie. flow02-red failed on the absent listener. flow03 compiled native acoustics and mixer and passed both tests. flow04 rebuilt WebAssembly effects and mixer. flow05 passed TypeScript and UE Mac clang syntax for SitaraSound.cpp. No Unreal runtime result.
- flow06-gl and flow06-gpu contain `Entry.webm`, `checks.json`, choices and end screenshots. Both ran real-clock with a hidden HUD in the take. Each had 422 video frames and 234 audio packets. FFmpeg measured a real-time RMS near 0.011 per channel, stereo difference above 0.005 and silence in the accelerated interval. R was acknowledged in 23.45 ms and 21.86 ms here. The files decoded and the contact sheets were inspected. System playback was muted.
- flow07 caught a mistaken expectation of real-time captions during 10×. flow08 explicitly checked both speeds at the same tick on gl, gpu and phone. Fixed cameras, map, sealed seat and window had zero chase gain. Returning to Chase restored the identical reading. The afloat view had no flight hiss. flow08 also exposed 38×44 px of caption overlap with the bank panel. flow10 passed all seven layouts after repositioning. A new independent hull check in flow14 caught a remaining 0.44 px gap. flow15 passed all seven entry-pilot profiles, TypeScript and 36 projection samples with extra vertical room on short displays. Compared `flow08-entry-pilot/short-blackout.png` with `flow15-short/short-blackout.png`.
- flow09 passed eight adjacent CTests. `python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/verify/flow09-roundtrip` completed both flights at tick 5146158 with 381 events and 28 commands. Both flight.json hashes were ed136187275577e87ea7994ab5dcf4478bc4b65c9f9dec49426aca959cef0a63. flow10-sound checked tower and remote delays within one sample at the worklet. flow16 lacked the assembly in the intentionally stale fixture. flow17 caught the old silent mixer with matching pilot and assembly. `python3 tools/web_inputs.py` and `python3 tools/check_kit.py` passed with 45 prepared files and 379 references. See [flow11–13 storage](STORAGE.md#reversible-history-storage--29-december-2026-utc).
- Open items include actual hardware input, listening, offline entry stems and visual review of first contact. No calibrated pressure or audio latency claim.

## 2026-12-29 UTC · M1, M2 and M6 · Compare landings during a turn

From the crew checkout, `python3 tests/entry_aim.py --peer` in aim28-full agreed across native and WebAssembly. The new read-only landing request includes both bank choices and their separation from the committed target. See [the controls, red cases and limitations](documentation/entry-piloting.md) and [the physical assumptions](research/return.md). The controller copy reduced the two large reversal errors to 0.48 and 0.28 km. A late half turn and a nearly spent shield exposed separate false answers. aim28-weather checked wind and density from 0.75 to 1.25 times nominal and a predicted breach. All ten targeted CTest cases passed. For 11 local Node queries per case median cost was 1.19–13.35 ms, maximum 13.46 ms in aim28-cost.

In `artifacts/verify` aim21 includes type checking, all seven entry-pilot profiles, entry-input and 36 entry-frame cases. Minimum margins were 7 px at entry and 5 px during deployment. Inputs included emulated controller, letter restrictions, rebinding, clamps, branches, restore, replay and cache age. aim29 restaged the WebAssembly pilot, checked the kit and web inputs and repeated entry-pilot on gl, gpu, short and small. In web run `BASE=http://127.0.0.1:4185 node --experimental-strip-types test/entry-pilot.mjs`. aim31-entry-live measured 240 frame intervals per backend at 60 Hz here. No low-end hardware claim.

`test/entry-record.mjs` produced `aim30-entry-live/Entry.webm` on Low WebGL. R registered after 22.5 ms in that run and the video carried 422 frames in about 14 s. The first part played at 1× and later at 10×. The 233 audio packets decoded to a silent peak of −91 dB using FFmpeg volumedetect. Check the moving exterior listener before accepting sound. The local contact sheet is `aim30-view.jpg`. The [storage audit](STORAGE.md) kept room for this work. Native UE play, physical controllers, audio listening and release testing remain open.

## 2026-12-29 UTC · M1, M2 and M6 · Bank through blackout

[Fly atmospheric entry](documentation/entry-piloting.md) on 4185 with **P → 2 → Enter**. Headless muted Chrome ran the real pilot. The revised practice link, step buttons, queued bank changes, power and altitude limits from the existing core, measured roll, heat and load, live capsule framing and camera return are in development. [G170 and G171](research/return.md#steering-the-entry) provide context. Flight rules are rehearsal choices. Main's effects pair and pilot contract passed service12, including the 1,579-double probe, native plumes, inputs and kit.

- The original missing bank control failed heat02. heat03 used a different, early inland return. heat05 measured the nominal pass in the native pilot. heat06 corrected the comparison for a round-off in the radian conversion. heat07 found a 6 px cue overlap on a short phone. heat08 found the capsule extended 34 px into its panel. heat09 passed 36 entry and rig projections with at least 7 px on entry, 4 px over the entire sequence.
- From `web` run `BASE=http://127.0.0.1:4185 node --experimental-strip-types test/entry-pilot.mjs`. In the crew checkout `artifacts/verify/heat10-entry-pilot` has the desktop outputs on both backends. A one-pixel overlap at 820 × 580 prompted a further CSS correction. heat11 passed that width and 393 × 852, 320 × 568, 667 × 375 and 568 × 320. Tests independently project four rings, measure six channels, verify the lateral lift fraction, exercise both signs, photo return, level, pause, bank closeout and water contact across the suite. See `heat12-comparison.jpg` and `heat09-entry-frame`.
- heat10 `entry-input.mjs` passed stick release, primary level, remapped letters, letters disabled, ±90° clamps, F5, F8 and two restored branches. First contact missed the nominal site by 280 km holding 45° left and by 20 km after requesting level at tick 5091110. Proof in `heat10-entry-input/branches.json`. heat12 TypeScript and `entry-light.mjs` passed, including pixel-identical clean replay on WebGPU and WebGL 2. Hardware controllers, phones, in-flight forecast, native UI parity and night exposure remain open. [Heat01](STORAGE.md#entry-controls--29-december-2026-utc) regained about 63 MB from two archived generated builds. Forecast before more captures.

## 2026-12-29 UTC · M1, M2 and M6 · Visible service pulses

Web-25's [remote tag and commit](documentation/web-25-orbit.md) verified. In development [service01 through service10](documentation/service-light.md) corrected the wide main plume and visualized the signed steering pulses. Native, packet, browser, Low and High outlet, timing, plume, insertion and booster checks passed. UE adapter syntax passed. The running UE picture remains open. See [sources and estimates](research/service-light.md). Next sync the effect and extend piloting into entry.

## 2026-12-29 UTC · M1–M6 · Web-25 Orbit

[Play the checked extraction](http://127.0.0.1:4360/flight.html). [Rebuild, launch and capture review](documentation/web-25-orbit.md) covers arc29 and launch25-01 through launch25-04. Main 638217e matched the crew pilot. A new offline package passed startup, steering, manual insertion and orbit change on both renderers. Both recordings sought and played to the end. Two drops on the first High playback and a 112 ms capture gap remain documented. Next compare the engine visuals against independent evidence. No native integration or low-end hardware claim.

## 2026-12-29 UTC · M1–M4 · Fly an orbit change from the browser

[Open First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) and press Enter then V for the [burn controls](documentation/piloting.md#change-your-orbit). [Checks through arc26](documentation/piloting.md#orbit-change-browser-checks) in the crew checkout compared the two altitude curves, adjusted duration, turned, fired, compared automatic and early cutoff and reopened a proposal. Verified across seven layouts. Flight camera changes during a proposed burn now return to that proposal. arc26 also checked live saves, photos and video, rewind, corrected launch and the orbital map against the native pilot. Physical controllers, actual phones, Unreal runtime and Windows are open. [arc24 and arc28](STORAGE.md#orbit-exercise-checks) saved 263,804,546 bytes while retaining all comparison images and lossless archive copies of the stale model exports.

## 2026-12-29 UTC · M1–M4 · Finite orbit changes in the shared simulation

The main checkout rebuilt fc87db9 in orbit22. Native and WebAssembly control, stick, portable and 45 prepared inputs passed. In the crew checkout the [orbit change checks](documentation/piloting.md#orbit-change-checks) describe the commands, rehearsal limits and artifacts/verify/arc01 through arc11. Native and WebAssembly matched in both directions, through invalid orders and after cross-loading a firing engine. DOP853 checked the preview independently. Two burns followed by a deboost left 715.8783 kg service propellant. The full native suite passed 106/106. arc11 failed at the missing browser control. The game interface, native client interaction and hardware tests remain open.

## 2026-12-29 UTC · M1–M4 · Hand steering in orbit

[Fly the orbital module](http://127.0.0.1:4185/flight.html?practice=orbit) with R then W/S, A/D and Q/E. The [flight notes](documentation/piloting.md#orbital-control-checks) record commands and failures through orbit21 in the crew checkout. A four-second pitch request and 20 s hold used 0.5939 kg of simulated propellant. Save exchange, seek, replay, role and power interlocks passed. Native and WebAssembly positions and velocities matched. The native suite passed 104 tests. After inspecting 54 camera variations and correcting the portrait overlap, seven browser layouts passed through unpowered retrograde tracking. Compare artifacts/verify/orbit21-pair.jpg. Live time, emulated touch, controller disconnect and neutral resume passed on both renderers. Physical devices and native client controls remain open. [Archived obsolete pad exports](STORAGE.md) after a byte check. The 0.29 GB sync forecast reached 99.88 GB including Unreal and Movies.

## 2026-12-30 · M1–M6 · Web-24 Crew local package

[Checks, original captures and commands](documentation/web-24-crew.md). Forecast the whole project, Movies and engine at 99.403 GB plus 0.52 GB. Ran `python3 tools/check_kit.py`, `python3 tools/web_inputs.py` and `python3 tools/package_web.py Sitara-Web-24-Crew` from .local/mission-light. Moved the folder and ZIP to main's ignored artifacts/package directory. Rechecked all 75 files and the ZIP hash. Served it with `python3 artifacts/package/Sitara-Web-24-Crew/serve_web.py --no-open --port 4357`. Main and the peeled playable-m6-web-24-crew tag verified at 9b5f9cf. Later main integrated navigation at 1e9bc14.

Package checks under .local/mission-light/artifacts/cut include zip-package, zip-flight-crew-cuts, zip-flight-capture, zip-practice, zip-replay-live, zip-mission-shots, zip-flight-motion, zip-film-crew, warm-{gl,gpu}-preparation, zip-crew-finish, zip-{low,high}-sound and portable.log. Cold preparation timed out on one screenshot. Both unchanged isolated reruns passed. Visor and cabin geometry passed in visor-clearance.log and clearance.log. Confirmed 110 matching ground samples, 1,029 motion ticks per tier, 16.7–16.8 ms p95 in warmed held shots and sound arrival within one sample. Reviewed and retained the original High F3 take, silent motion clip, comparison and contact sheets in artifacts/review/Sitara-24-*. Main plus engine and Movies counted 99.518 GB at the last audit.

Clang syntax checks passed five translation units on the separate native camera branch. Its remote tip was verified at 0aff6c3. No editor build, device test or UE capture. The 4 GB build forecast exceeded budget. Keep runtime acceptance pending for that branch.

## 2026-12-29 · M1 and M4 · Attitude and velocity in the pilot view

[Open the countdown](http://127.0.0.1:4185/flight.html?fly=1), press **8**, roll and tap the dial. [Commands and evidence](documentation/piloting.md#nav-checks) cover known orientations, seven player layouts, a keyboard and camera pass, a service burn approach, map and cabin return, failure and correction. Printed numbers and the marker match independent inertial calculations. Low and High passed after one High startup timeout. Hardware and native checks are open. Last storage forecast counted 99.638 GB and 75.77 GB free. Integrated 9b5f9cf locally. nav09 passed TypeScript, the vector suite, all seven Nav layouts and both live crew cuts with an independent SVG check and photo restoration. [Details](documentation/piloting.md#nav-checks) include first chase, crew cuts and the remaining cold start question. Next fly the orbital module with jet feedback.

## 2026-12-30 · M1–M4 · Crew finish and framing

Merged insertion practice from 54a1eff, rebuilt the source-matched Release pilot and WASM pilot, mixer, effects and section targets and rechecked 45 web inputs. The armature and core were unchanged. Compared T+138.4 across both preparations after the manual stage command. The original narrow port shot was an empty wall and the wide shot clipped the outer helmets. The face had triangular patches at the cap, beard and nostrils. Registered a continuous surface across those materials, revised normal-incidence visor returns and linked small facial and glove motions to simulation time and load. Moved the film cache to visual revision 14. View the [references and assumptions](research/cabin.md#live-flight-close-ups--30-december-2026).

- Under `.local/mission-light/artifacts/cut`, compare `{initial,phone-before,finish,detail}-flight-crew-cuts`, including the profile crops. TypeScript, `test/flight-crew-cuts.mjs`, `test/film-cabin-light.mjs` and `test/film-cabin.mjs` passed on WebGL 2 Low and WebGPU High. The last run submitted the first seat in 13 ms and the return in 8 ms on both. The narrow test holds the same camera origin, turns toward the head and preserves the tick. The muted Playwright skill client reached cockpit from Fly in `skill01`.
- From web use `BASE=http://127.0.0.1:4350 ONLY=gl SEAT=1 node --experimental-strip-types test/record-ascent.mjs`, and `ONLY=gpu CREW=1` on High. `final-{low,high}-record-ascent/Dawn.webm` ran 39.029/39.033 seconds and decoded 1,171/1,170 frames. Maximum video interval across the cut 50/50 ms, full take 52/50 ms. Maximum audio packet interval 63 ms on each. High cut to instruments, then wide, centre and instruments. Reviewed `motion-check.jpg`. The native editor flags in the older root checkout refer to a stale generated UCLASS header. Use the header-matched crew checkout for a separate compiler check. No UE playback result from this work.

## 2026-12-30 · M1–M4 · Live crew cameras and the first cockpit cut

Worked in `.local/mission-light` at bd0af5c. Checked quiet hours, forecast storage from the parent with Movies/Sitara, refreshed the native pilot and WASM builds from this tree and ran `python3 tools/web_inputs.py`. The earlier pilot disagreed at starts. Use `npm --prefix web run dev -- --port 4350` with the matching builds. The evidence below is local under `artifacts/cut`.

- Before changing the renderer, `cd web && BASE=http://127.0.0.1:4350 SEAT=1 ONLY=gl node --experimental-strip-types test/record-ascent.mjs` exposed a 2.216 s video hole on X after manual booster separation. High reached 133 ms. See `before-{low,high}-record-ascent`. The new camera test failed on missing cabin access.
- Reused the director mounts and isolated lighting configurations, drawing both sides of the cabin before the first live frame. Camera selector, Shift+X, F2 and X are linked to the same flight. Typecheck and `test/flight-crew-cuts.mjs` passed on both engines. T+138.4 chase, seat and reverse were JPEG byte matches with the baseline. First seat command to draw submission went from 191/94 ms to 14/14 ms on Low/High in the first controlled pass. See `{before,initial,warm,first}-flight-crew-cuts` and logs.
- Cold first chase took 16.1/28.2 s on this Mac. A warmed repeat took 1.68/1.13 s versus 1.24/0.74 s before. `test/flight-start.mjs` included a synthetic 1.25 s stall and gave 5.014 playable seconds. The 39.031 s Low F3 repeat in `first-low-record-ascent` delivered 1,171 frames, maximum gap 52 ms overall and 35 ms in the cockpit cut, with monotonic audio and full decode. Native UE, mobile crops, revised surface work and the High recording still need separate evidence.

## 2026-12-29 · M1, M2, M4–M6 · Web-23 Insertion

[Play](http://127.0.0.1:4340/flight.html) · [Review, evidence and commands](documentation/web-23.md). Verified source 54a1eff and the annotated tag playable-m1-web-23-insertion. The 42,538,821 byte ZIP remains local. launch23-01 to -04 checked the fresh extraction and offline startup, manual and live steering, missed ascent, manual burn and recovery, photos, both in-game recordings, sound delay, decoding and playback. pilot79 also rebuilt and checked the main pilots and prepared inputs. See [storage](STORAGE.md#web-23-review-storage). No low-end hardware or standalone game result from these tests.

## 2026-12-29 · M1, M2, M4 and M5 · A one-minute insertion exercise

Q06, Q13–15, Q19, Q21, Q24, Q30 and Q40. **feat(flight): start a hands-on insertion exercise from the phase picker**. [Choose the exercise](http://127.0.0.1:4185/flight.html?practice=burn), or use P, 9 and Enter. Press 3 and fly both cues with Enter. [Commands, machine and checks](documentation/piloting.md#insertion-practice-checks).

pilot65 rebuilt and tested the previous paired pilots and exhaust on main. pilot66–77 in the crew checkout proved the start at tick 60357, the mid-burn save and the same final orbit as uninterrupted flight. pilot72-views.jpg shows the revised picker. A live emulated gamepad and keyboard run reached orbit in under 56 s each. The independent complete rehearsal and early and abort routes agreed across native and Wasm. All eight prior named starts continued to their correct outcomes. Title.cpp passed Mac syntax only. The new start has no Unreal UI yet.

## 2026-12-29 · M1, M2 and M4 · Manual service burn

Q06, Q13–15, Q19, Q21, Q24, Q30 and Q40. **feat(flight): let the pilot time orbital insertion**. [Play](http://127.0.0.1:4185/flight.html) from the crew Vite preview. In Transfer press V, open the map with 4 and use Enter for ignition and cutoff. Try missing the band and rewinding the burn. [Instructions](documentation/piloting.md#time-the-service-burn) and [commands, evidence and limits](documentation/piloting.md#service-burn-checks).

pilot46–64 added the shared operation, independent inertial checks, manual and automatic comparison, failure and retry. Matched command times consumed 161.523 kg and reached the identical verified orbit in native and Wasm. The browser passed both backends and four touch sizes. pilot57-jet-proof.jpg shows the service exhaust restored beyond the pad. All 103 native cases passed in pilot63. The older Unreal orbit capture failed its model check in pilot59. pilot61 checked the browser against the current CLI independently. New Mac and Windows engine paths, physical devices, game timing at live rates and optical validation remain open. Web-22 is still the previous package.

## 2026-12-29 · M7 · Keep earlier desktop captures intact

**fix(desktop): isolate replacement evidence on repeat checks**. A reproduced write into a linked copy damaged the historical proof too. Replaced copies through a fresh file on the destination volume. In the crew checkout, `python3 tests/desktop_suites.py` failed on the sibling bytes in artifacts/verify/pilot43-copy-red.log before the fix. The same test passed in pilot43-copy.log, including a missing source, successful replacement, cleanup, 11 suites and 55 conflicting selections. No UE launch in this test. The separate pilot44-audit.json identified repeated metadata but did not change it. [Storage](STORAGE.md#repeated-desktop-checks).

## 2026-12-29 · M1, M4 and M6 · The visible countdown and staging shot

Q06, Q13–15, Q21, Q24 and Q40. **perf(flight): keep booster release in the recorded take**. [Launch, reproductions, failure analysis and retests](documentation/ascent-dawn.md#countdown-and-separation-retest). From main use `npm --prefix .local/crew-loop/web run dev -- --port 4185`. F, V, request 2, resume 1 before sunrise and press F3. Enter releases both boosters when ready. F3 stops. The warm High live take in pilot37-record-ascent/Dawn.webm retained the release. Video packet gaps peaked at 38 ms, down from 6.473 seconds. pilot38-record-ascent shows the Low seat switch, audible at 31.622 seconds with a 234 ms picture gap. G160 and the actual emission history explain the quiet exterior. The delayed remote arrival and Earth lighting passed on retest. The startup regression test preserved the five seconds and the normal boarding path passed after a command refresh fix. Current native and Wasm escape histories matched and Low returned the crew. pilot41-flight reached tick 178142 and 1.00000845 unpowered turns on Low. pilot41-fly-live repeated touch and controller emulation there. Commands and evidence under artifacts/verify use pilot31–42. pilot42 ran `python3 tools/check_kit.py` and `python3 tools/web_inputs.py` with 41 decisions, 365 sources and 45 prepared files. Cold loading, the first seat switch, sustained modest-hardware performance, real controller, Windows and a fresh linked Mac run remain open. Web-22 remains the prior package. About 32.1 GB free before the next proof consolidation.

## 2026-12-29 · M1, M4 and M6 · Sun through the atmosphere

Q06, Q13–15, Q21, Q24, Q30 and Q40. **feat(light): filter the rising sun through the atmosphere**. [Commands, evidence, figures and failure](documentation/ascent-dawn.md). pilot15 matched a brightening of over 80 display levels in a single tick. pilot26 reduced it to 0.03 on both browser backends with no change to the centre-visible flag. pilot25 passed C++, the 378-point ray comparison, TypeScript and Mac Landscape syntax. pilot26 passed sky, reflected light, optics, replay, Low capture boundaries, and all 45 staged inputs. Rejected the stale module. pilot23 deferred the full Unreal build at 28.41 GB projected free. pilot24 read-only census found possible duplicate evidence. pilot27 controls and stream creation worked, but pilot28 measured a 6.473 s gap in the take. FLY-04 is open.

## 2026-12-29 · M1, M3 and M4 · See why a flight missed orbit

Q06, Q19, Q21, Q24, Q30 and Q40. **feat(flight): show climb, propellant and the orbital target**. Use `npm --prefix .local/crew-loop/web run dev -- --port 4185` from main. Choose Fly HLVM3 and 5, 6 or 7. [Retry, measurements, exact checks and limitations](documentation/piloting.md#instrument-and-retry-checks). Direct vertical flight exhausted the upper stage at +955.65. Rewound through ordinary UI to +20, resumed assisted steering on branch 2 and completed the orbit check. Both states restored exactly. Corrected clipping and obstruction on compact screens. pilot10 passed TypeScript, instruments and retry with six layouts plus capture boundaries. pilot11 checked adjacent piloting, live controller and automatic flight. The first replay comparison used old main fixtures and failed. pilot12 used the matching crew checkout's Unreal data. All 16 GL replay views passed, as did live review, `python3 tools/check_kit.py` and `python3 tools/web_inputs.py` (45 files). No new Unreal run. Hardware touch and low-end performance open. 99.25 GB counted with 32.45 GB free before pilot12. Storage warning active.

## 2026-12-29 · M1, M4, M6 and M7 · Web-22 Flight

Q13–15, Q19, Q21, Q24, Q30 and Q40. **docs(browser): verify the local Web-22 Flight package**. [Launch, exact inputs and tests](documentation/browser-week.md#web-22-flight). The 3d911ac archive launched at 4339 from a clean extraction. GitHub feature, main and peeled playable-m1-web-22-flight refs matched at the release checkpoint. fly41 and launch22-01 through launch22-05 checked package identity, startup, lab access, hands-on launch, live and replay capture, the normal orbital demonstration and optional offline export. The extracted Wasm agreed with native on automatic, held and failed flights. [Staging](STORAGE.md#web-22-staging) preserved fallback sites and 81.14 MB of shared storage. No public package, native parity claim or hardware certification. Extend flight feedback next.

## 2026-12-29 · M1, M4 and M6 · Keep flying while recording

Q06, Q13–15, Q21, Q24, Q30 and Q40. **feat(capture): take photos and record video while flying**. From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185`, open /flight.html, press F, F2 for a photo or F3 for a video. [Controls and evidence](documentation/piloting.md#capture-checks). fly23-main rebuilt and cross-checked 5beb223 with 45 prepared files. The SHA on main, feature/flight-controls and the peeled playable-m1-pilot-01 tag matched. fly24–fly35 reproduced and corrected a missed Escape, an unseekable recording, incomplete WebM lengths, replay focus and a 320 px collision. fly36 compared 720 original and indexed packets. fly37 passed on both graphics tiers with clean stills, direct steering, game audio and browser playback. fly38 covered controller, replay, save and launch. fly39 passed the final compact layout, Low clip, playback, TypeScript, kit, inputs and package checks. [fly40](STORAGE.md#repeated-flight-views) conserved 38.39 MB of duplicate test views. See FLY-02 for recording limits. 98.9 GB including Unreal, about 33 GB free. Preserve the last packaged build during extraction tests.

## 2026-12-29 · M1, M3 and M4 · Fly HLVM3

Latest owner direction puts hands-on rocket flight first and keeps photo and video modes in the game. Updated the brief and order while preserving Q01–Q41. Earlier sea34-main rebuilt the b6ff7f5 native and Wasm pilots and checked 45 prepared files. The unfinished equipment survey stays on feature/recovery-gear at e5a5a5f with an expected failing geometry check. film255 storage recovery is documented in [Storage](STORAGE.md#repeated-mission-checks).

Q03, Q06, Q19, Q21, Q24, Q30, Q35 and Q40. **feat(flight): put the player at the controls of HLVM3**. [Reproduce and inspect](documentation/piloting.md). Run `npm --prefix .local/crew-loop/web run dev -- --port 4185` from main. Open /flight.html and select Fly HLVM3. fly02-red reproduced unsupported command 12. fly04 and fly06 rebuilt native and Wasm. `python3 tests/piloting.py --peer` (fly13-core) measured 250.61 m separation, 75° hold, manual stage release, a failed vertical flight and a successful branch. fly06-portable and fly20-before-after preserved the automatic path across both targets and 68 baseline samples. fly09–fly18 used browser fly, fly-live, title and flight tests. Corrected the small-screen controls and [dawn](research/earth.md#wide-dawn-view--29-december-2026). fly19 and fly21-earth checked 28 orbital frames. fly20 verified controls, inputs and kit. Remaining [issues](KNOWN_ISSUES.md) include integrated capture, physical devices, performance and native controls.

## 2026-12-29 · M4 and M6 · A continuous recovery turn and reversible camera

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. The camera landed at 40d65fc. sea27 rebuilt both pilots. The greatest single swimmer turn fell from 164.74° to 5.85° and the greatest vertical step from 192 to 25 mm across 652 transitions. Both pilot reports agreed and the prior save, events, flight state and other transforms matched. sea29 passed 10 checks per pilot. sea30-data checked 529 subframes. sea31–33 covered both renderers, touch emulation, undo, reload, the warning for crossing keys and all 16 scene jumps. [Verification](documentation/director.md#switch-sides-and-turn-back).

## 2026-12-29 · M4 and M6 · Follow the swimmer

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Both branches verified 0e60a16. A new recovery insert follows the live swimmer with two editable keys and a radial horizon. sea23 saved and reopened a reverse shot in WebGPU, WebGL 2 and a 390 × 844 touch emulation. sea21 matched 16 scenes against native on each tier. sea24 retained the night wide and sea26 observed both cuts without a missed tick. The close shot exposes a 192 mm pose jump and an abrupt turn in sea25-red. film254 recovered 389 MB of logical storage across exact duplicates. [Verification](documentation/director.md#alongside-the-swimmer).

## 2026-12-29 · M2 and M6 · Night recovery light

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Web-21 evidence synced at 4fe3742. REC.Boat 2 adds an estimated rotating lamp at the aft beam with the actual pilot sighting, coupled lighting on the ocean and matching native data sockets. sea02–15 passed both GLB and packet sizes, a 37-angle clearance sweep, 11 frame pairs, 188 distinct playback ticks per tier and five hardware angles per revision per tier. The daylight rescue test passed before the diffuser correction. Three High pixels varied by one level on reverse seek. Native lighting, rigid arms, close action, full day rerun and low-end checks remain open. film253 matched and shared 269 duplicate shots. [Verification](documentation/m2-boat-view.md#night-recovery).

## 2026-12-29 · M4 and M6 · Web-21 India verified

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Tag playable-m6-web-21-india verified on 4ab2072. Built and extracted Sitara-Web-21-India, verified 64 files and tested both tiers offline. launch21-03 presented all 740 ticks, launch21-04 decoded 888 frames and seven WAV files. Zero drops in the fresh player and engine onset within one sample. pair21 matched through recovery, exercise and abort. launch21-05 passed starts, ground, return, replay-live and escape. film251 and film252 retained matched archives and reduced staging. 34.62 GB free before sea reference checks. sea02 verified poses across 11 dark views. Three High pixels varied by one level on a reverse seek. Desktop, listening, low-end and long 4K checks remain open. [Verification](documentation/director.md#web-21-india).

## 2026-12-29 · M3 and M6 · The peninsula at daylight and after dark

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. 5037ba2 verified on main. Replaced blurred India, the 10° N lighting step and distant square highlights with A05 and A06 maps. shore50 checked two independent geographies, both backends, A47 shoals, A24 city locations, a dark sea control, cloud crossing and hardware bounce. Measured texture allocations and reviewed shore32-side.jpg and shore50-world.jpg. The 37-second edit retains the 23-second version and the regular start. 45 inputs, 357 sources and 41 decisions passed. Geographic fidelity and individual lights are limited by resolution and historical composites. The editor launch switch now selects India. Extraction and local launch tests follow. [Verification](research/earth.md#flight-rendering-checks).

## 2026-12-29 · M4 and M6 · Surface tracking and two recorded India passes

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. With Web-20 3a9fd30 and its peeled tag verified, added the 37-second India edit and kept the 23-second window cut. Compared NASA photographs, native states and A24 settlement projections with both backends. Both showed 740 distinct pilot ticks. Inspected all six movie cuts, decoded 1,776,000 stereo samples with zero lag and found the first engine sample within one sample of the wind solution. Reopening now preserves clean screening. Removed an unnecessary resize redraw during a seek after a 5,292 ms delay on repeat. shore25 repeat preview passed the lighting and gap checks. See shore15, shore17, shore21-2, shore22-cuts.jpg and shore25. The regional boundary, mixed source dates and independent hardware review remain open. [Verification](documentation/director.md#india-from-orbit).

## 2026-12-29 · M4 and M6 · Web-20 Window offline launchers

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. 313034a verified on main and film-director. The --film launcher and both Mac command variants passed local checks. The 39,680,746-byte ZIP is local. launch20-04 through 09 verified extraction, both renderers, 460-tick screenings, cancellation, a 23-second synchronized Low movie, phase starts, return and escape. pair20 matched the mission, early and abort flights between native and the extracted pilot. See launch20-08-watched.jpg, launch20-10-sea.jpg and launch20-13-abort.jpg. Old duplicate package data consolidated under STORAGE. Now 98.458 GB counted. Windows and physical low-end hardware pending. [Verification](documentation/director.md#web-20-window).

## 2026-12-29 · M4 and M6 · Prepare real cut points before rolling

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified 758407a on both branches. The replay cursor saves bounded jump points. Clean playback prepares actual cut views. clean13 passed seven native tests, clean14 staged 41 files, clean16 and 17 checked the plan and types. clean21 and 22 passed cancellation and all 460 distinct ticks on two screenings per tier. The biggest cut gap was 51 ms. One High image in clean19 and another in clean24 differed. The 3973 comparison changed 57 pixels. clean25 and 26 matched all 20 originals again. See clean23-look.jpg. Count 99.05 GB with about 36 GB free. [Verification](documentation/director.md#prepare-the-camera-views).

## 2026-12-29 · M4 and M6 · Watch the live edit without controls

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified dbf4f36 on main and film-director. clean03 passed keyboard, touch, guide, focus and framing checks on both backends, plus seven control viewports. clean04 and 05 reached all five shots. First-play cut gaps peaked at 506 ms Low and 383 ms High. Repeat play still compiled some lighting changes. 98.976 GB counted, 36.22 GB free. [Verification](documentation/director.md#screen-the-edit).

## 2026-12-29 · M4 and M6 · Full cut and compact movie export

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified 3afbf58 on both branches. Added a direct WebM output. Compact08 High and compact12 Low exported all 23 s. Fresh players decoded 552 and 460 pictures without a reported drop. Native replay matched the first engine sample within one sample. All seven WAVs matched across the two tiers. Compact14 passed cancellation, failed readback, retry and bundle comparison on both backends. The project counted 98.964 GB with 36.25 GB free. [Verification](documentation/director.md#direct-webm).

## 2026-12-29 · M4 and M6 · An editable launch short

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified 89bad9b on both branches. The new flight link proposes independent two-key cameras from actual events. Short02, 06, 08 and 09 passed shifted native markers, undo, save and reopen, screen sizing and direct play. Checked the 5.220612 s range delay against pier distance and wind. At 1× the 23 s edit spanned 24.150 s on Low and 23.824 s on High. The project counted 98.773 GB with 36.54 GB free. [Verification](documentation/director.md#flight-to-orbit).

## 2026-12-29 · M4 and M6 · Shield crew lighting through escape release

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified 85d2e30 on both branches. Refreshed both main pilots and the asset set. The fixed cabin wall now changes by zero at ignition on High and Low. The live shroud and an independent native projection agree on the partly open window. All 39 reel boundaries and both regular game camera sequences passed. First use still stalls. Cabin17–23 and the storage audit are local to the crew checkout. Reclaimed 924,797,032 bytes of superseded editor objects after verification. [Verification](documentation/director.md#window-light).

## 2026-12-29 · M4 and M6 · Frame three occupied couches and the orbital observation

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Shared the handover rig with the seated crew, added six original camera angles and corrected a 103 mm overlap at a cabin support. Native and Wasm passed the handover, both mesh tiers cleared both covers, and both web backends restored keyed shots and matched all 39 tested orbital reel boundaries. The 5 s Earth lead-in is playable on 4185. See cabin01–16 in the crew checkout. Shader linking contributed to preview stalls. Longer stalls, ignition light leaks, native installation and independent visual validation remain open. [Verification](documentation/director.md#crew-in-the-window).

## 2026-12-29 · M4 and M6 · Choose a camera for each occurrence

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Replayed ignition twice and held two different angles through a source cut. The independent sound solver predicted the first audible sample within 0.63 samples. Corrected a three-sample bass offset after measuring the encoder, preserving all WAV and PNG payloads. Both movie decodes passed, including fresh playback without drops. Verified 38 orbital boundaries including stern handoff on both renderers, the original 26 ground boundaries, controls and a single-range movie. See film224–239. Storage 99.571 GB and 35.46 GB free before the small seat review. [Verification](documentation/director.md#alternate-angles).

## 2026-12-29 · M4 and M6 · Verify the isolated reel editor

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Web-19 Reel runs on 4336. Verified 60 site files, both offline clients, four-clip round trips and native comparisons at 26 ground and 35 orbital boundaries per renderer. One initial Edit click timed out. Two measured reruns passed with the same input deadline. Timings and archive restoration in film217–223. Annotated source tag playable-m6-web-19-reel resolves to 2f09599 on origin. Shared 97.25 MB of identical stage files and compacted redundant decoder trials by 358.43 MB with lossless, byte-tested patches. Last full estimate 99.228 GB with 35.83 GB free. [Verification](documentation/director.md#web-19-reel).

## 2026-12-29 · M4 and M6 · Cut and replay separated intervals

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. The browser now combines repeated and reordered moments of one recorded flight. Native event timing, arbitrary rates, shutter, branch trim, undo, save and reload passed. A 6.25 s reel rendered in 10.07 s on WebGL 2 Low and 12.08 s on WebGPU High. Both fresh players showed 150 frames without drops. All 36 repeated pictures were identical per renderer and seven WAVs matched across renderers. The original seven-viewport controls check passed after fixing the hidden selector. Local evidence film200–216. Storage 99.425 GB at film216 with 35.68 GB free before checks. Shared 96.59 MB of verified inactive staging. No package archives changed. [Verification](documentation/director.md#build-a-reel).

## 2026-12-29 · M4 and M6 · Check the extracted campaign

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified all 60 Web-18 files, both offline players, six direct entry cases per renderer, the restored launch view and shuttered half-speed export. The Low six-second turnback cut played with zero dropped frames in a fresh process. Verified playable-m6-web-18-campaign and the origin main commit ad2ec9b. Inspect film197–199. Counted 99.285 GB including Unreal and movie files. Free space was 35.84 GB. [Verification](documentation/director.md#web-18-campaign).

## 2026-12-29 · M4 and M6 · Link to a movie scene before its cue

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. After the verified main sync at 209ba51, compared the two web-data directories and confirmed identical inputs. The new scene and preroll parameters passed six links on each renderer in film196-link including the native command comparison. The package instructions include the turnback. The long mission links are not all timed. [Verification](documentation/director.md#open-an-event-with-preroll).

## 2026-12-29 · M4 and M6 · Direct the launch campaign from the first lift

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Added 17 event-led operations and 51 editable survey views in Director. Both renderers checked 110 poses at 51 distinct ticks against the independent full native command series, including camera reload, cancellation and crew handoff. Fixed a missing southern canopy, dark terrain, clipped pedestal and a new telescope occlusion. Check film172–film194 in artifacts/verify. The six-second sound and video comparisons passed. Tested TypeScript, the kit, terrain and storage thresholds. Shared inactive identical archive files after full verification, see STORAGE.md. Mac and weak-PC image checks remain open. [Verification](documentation/director.md#ground-to-flight).

## 2026-12-29 · M4 and M6 · Check the extracted shutter build

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Built and extracted the Web-17 archive from d8d7190, verified the peeled source tag on origin and started port 4334. Both player backends passed the offline launch, measured shutter and half-speed edit checks. A new muted player dropped zero of 140 frames on the extracted Low movie. See film168–film170 in artifacts/verify. Native ground probe film167 reached ascent at tick 634742. Check storage before the next run. The last total was 99.531 GB and 39.23 GB free. [Verification](documentation/director.md#web-17-shutter).

## 2026-12-29 · M4 and M6 · Match shutter exposures with the marine horizon

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Integrated Web-16b with the offline optics and verified both cache revisions. Repeated shader, visual and motion checks in film166. The independent ground-to-ascent trial in film167 reached ignition. UE and Metal need a full build. [Verification](documentation/director.md#marine-light-integration).

## Web-16b · Final radio and sync check

Verified the tag playable-m6-web-16b-cobalt at 9b15098190e6ac98f5f562ad72255c56f4dcf952 and main through e811750. Repeated the entire RADIO=1 test/film-mix.mjs pair on the 4356 extraction without parallel renders and ran tools/check_film_mix.py --radio. No timeout. Both backends produced byte-identical tracks and peaks of 2010, 0 and 0 for cabin, muted and orbital monitoring. See artifacts/cold16b-film-mix in mission-light. Final outer storage check including the engine and movies reported 99.129 GB and 39.65 GB free.

## 2026-12-29 · M4 and M6 · Integrate motion inside each exposure

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Offline frames and movies average real replay subframes in linear light. Release, cut, focus and speed boundaries are protected. film154–165 covered both backends, editor layouts, two 399-picture movies, a one-degree pan and 4K cancellation and repair. The last budget check counted 99.108 GB with 39.65 GB free. See STORAGE.md for 705,020,719 counted bytes recovered from verified duplicates. [Verification](documentation/director.md#shutter-timing).

## Web-16b Cobalt · Playable mission lighting release

Ran tools/check_kit.py, tools/web_inputs.py and tools/package_web.py Sitara-Web-16b-Cobalt for 9b15098. Verified all 60 files and the extracted server on 4356. [Release, repeatable checks, measured intervals and unverified targets](documentation/cobalt.md#web-16b-cobalt). Both tiers passed the seven mission starts and 31-pose camera run, including ordinary control handoff. A replay of the last three seconds resolves the attempted capture past terminal handover. Radio export initially timed out when clicking Export. The isolated High run and both backend WAV checks passed unchanged. Review artifacts/review/Sitara-16b-comparison.mp4, Sitara-16b-mission.mp4, Sitara-16b-{gpu,gl}.jpg and Sitara-Cobalt-sound.mp4. The 99.302 GB count includes UE and the local movies. The full native build remains above budget.

## Cobalt · The horizon at recovery

The extracted Web-16 build also passed the radio, movie and live replay checks. The 144-frame departure export had 288,000 audio samples, zero per-second lag against its mix and cuts at 12 and 120. See artifacts/new16-movie in the worktree and artifacts/review/Sitara-Cobalt-departure.webm in main. Verified the Web-16 tag at 3fbab09 and integrated radio stems from main. Rebuilt the native and browser mixers. Pilot, acoustics and mixer passed. The new sea layer passed tsc and the 4350 mission-shots checks for descent and splashdown. Rechecked all three UE translation units with syntax-only Clang. [Visual trials and the separate DXC shader test](documentation/cobalt.md#a-marine-horizon). Budget precludes a new full editor run.

## Web-16 Cobalt · Extracted release

Ran tools/check_kit.py, tools/web_inputs.py and tools/package_web.py Sitara-Web-16-Cobalt. Verified all 60 site files, both offline launches, tests, replay, manual control and comparative flight capture from 4355. [Motion method, SHA-256 and evidence](documentation/cobalt.md#web-16-cobalt). See artifacts/zip16-* under mission-light and artifacts/review/Sitara-Cobalt*.mp4 in main. Storage including UE and local movies stood at 98.716 GB. Another 0.85 GB fits the budget. The horizontal haze break at recovery needs additional work.

## Cobalt · Assembly through clearance

Added cached diffuse bounce from the assembly light fixtures, wider High hall contact shadows, motor joint finish, load-dependent frost and wind moving across the grove. The dev build on 4350 passed tsc --noEmit and test/{assembly-light,launch-look,film-motion}.mjs with the mission-native pilot. Inspect artifacts/{before16,bay16,tall16}-assembly-light, bay16-{surfaces,cinema} and vertical16.jpg under the mission-light worktree. The narrow telephoto trial obscured a motor at 1288. Both engines passed after shortening the portrait hold. [Costs and inferred details](documentation/cobalt.md#assembly-and-scale). Latest 1.2 GB forecast totals 99.307 GB, 40.87 GB free before writes. Native packaging still blocked.

## 2026-12-29 · M4 and M6 · Separate the crew receiver from flight sound

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Confirmed a same-tick automatic readback in the real rehearsal. Fixed the missed call, preserved the acquisition tail and added a seventh WAV and independent fader. Native, Wasm, browser and waveform checks passed in film152 and film153. Physical playback and the UE receiver are untested. [Verification](documentation/director.md#crew-receiver).

## 2026-12-29 · M4 and M6 · Check Cobalt across camera cuts

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Integrated dd52325 into the editor. Three shared tests passed natively and in Wasm. The browser matched 31 pilot states on each backend, four radio layouts, the full scene tour, grading and four flight variants. See film148 and film149 under artifacts/verify. Automatic readback can skip the sound trigger at tick 195527. New desktop camera and sound changes remain unbuilt here. [Verification](documentation/director.md#cobalt-with-the-editor).

## 2026-12-29 · M4 and M6 · Key and compare the camera grade

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Added per-camera looks, bypass and three framing guides. The initial extra pass differed on 78 High pixels after undo. Moved the operation into the existing output transform. At 4185, film144–147 passed the pixel, reload, guide, focus, layout and 4K interruption checks. Five fresh High sessions matched on all 110 repeated captures. Rechecked the kit and the 41 inputs. Recorded colour references T23–24 and shutter research T25–26. [Verification](documentation/director.md#colour-and-framing).

## Cobalt · Launch to recovery

[Results and commands](documentation/cobalt.md#validation). Rebuilt the matching WASM pilot, effects and mixer plus build/mission-native. Passed ctest -R '^(preparation|pilot|dynamics|plumes|acoustics|mixer)$', web tsc --noEmit, plume 20 per backend, dispatch16-radio 8 views each and dispatch16-film-scenes through tick 5146158. The first telephoto test left too little headroom. Adjusted the aim and added projected mesh checks. old16-cinema and bounds16-cinema passed 31 native comparisons each on both renderers. shear16-direction stops on stale Unreal state keys. The UE header check used artifacts/native16.py and the arm-bounce generated includes after comparing all public headers. See artifacts/*-compile16.log. A full UE rebuild and GPU checks are outstanding. Current count 97.638 GB, 41.63 GB free. Next compare the SVAB wall response and apron details with before16-assembly-light.

## 2026-12-29 · M4 and M6 · Keep the same flight under crew and capsule detail

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Merged af3fe84. Incremented the picture revision for export resume. On 4185 ran TypeScript, film-crew, preparation and water on both backends and repeated Low variants. Inspected film133-combined.jpg. The next grade test first failed at the missing controls in film134-before. Grading is outside this checkpoint. [Verification](documentation/director.md#cobalt-integration).

## 2026-12-29 · M4 and M6 · Save and revisit separate scenario outcomes

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Added physical branches in Scenes and independent local saves. At 4185 ran TypeScript, film-variant-data.mjs, film-variants.mjs and film-variant-flow.mjs (film132). Verified four recordings, repeated native checks at separation, parent recovery, file import, a failed storage write and retry on emulated touch. Fixed the ground view losing its subject and the escape time origin. Reviewed film130-end-compare.jpg and film132-review.jpg. Inspection at a past tick and more fault families remain open. [Verification](documentation/director.md#flight-variants).

## Cobalt · Crew and capsule

In mission-light with BASE=http://127.0.0.1:4350, ./node_modules/.bin/tsc --noEmit from web using its local bin, then node --experimental-strip-types test/{preparation,crew-finish,water}.mjs separately. Both browser profiles passed 20 preparation states, 116 expression samples, transfers and the water drill including night. See [comparison and visual limits](documentation/cobalt.md). Matched Horizon motion baseline in artifacts/stock15-flight on 4354. Rebuilt the 44-field mixer and effects with emcmake and cmake --build build/wasm. The first integrated test failed at the hatch on tick 5181. Isolated animated geometry, bound the walking glove, then node --experimental-strip-types test/film-crew.mjs passed both profiles against build/mission-native/pilot, including the restored edit. See artifacts/clone15-film-crew and retake15-film-crew/gl-incomplete-5181.jpg. No new native result here.

## 2026-12-29 · M4 and M6 · Verify Web-15 Departure

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Rebuilt main and checked 41 files. Ran tools/package_web.py Sitara-Web-15-Departure from ab67296 and verified the 60-file extraction on 4333. Compared all 18 WAV files across backends. The three packaged movies played without reported drops. Both backends passed scene, crew and native comparisons (film119–125). Tagged the source and verified the peeled remote commit. Separate working files for physical variants remain outside this package. [Verification](documentation/director.md#web-15-departure).

## 2026-12-29 · M4 and M6 · Keep escape lights ready on a camera cut

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Integrated f5e05d8 and tested the 44-field build. After TypeScript, all four escape layouts reached the native recovery tick with unchanged shader counts through ignition (film117 and film118). The main preparation check failed on the older crew model and source index, logged under film118-main-inputs. Backed up 29 generated files in film119 before synchronizing. [Verification](documentation/director.md#escape-branch-integration).

## 2026-12-29 · M4 and M6 · Listen across the room, launch and sea cuts

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Integrated the Horizon lighting and water changes at 1b2c761 with the 44-field room mixer. Changed the export cache keys. In the crew checkout ran TypeScript, sea, orbit and motion checks (film108), then web/test/film-movie.mjs with --departure, --splashdown and no option, tools/check_film_movie.py and web/test/film-watch.mjs (film109–111). Inspected decoded cuts. Across 452 frames, zero reported player drops, maximum RGB frame error below 3.39 and audio offset within two samples. Crew mixes, crew checks and scene reloads passed on both backends in film112–114. The seven cinematic starts on each backend returned live control at unchanged ticks (film115). The kit, all 41 transferred assets and a new native/Wasm abort tape passed in film117. All evidence is under artifacts/verify. Storage stayed under 100 GB after consolidating 11 exact archive duplicates. The integrated build still needs the latest pad lamps and a new packaged check. [Verification](documentation/director.md#cut-from-the-suit-room-to-the-road).

## 2026-12-29 · M4 and M6 · Film the crew before launch

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. The development build on 4185 now records a separate departure exercise, real pressure-test and vehicle controls through ignition, keyed cameras, suit airflow, fans and motion between ticks. Tested 100 native and 96 Wasm cases, 33 exercise positions per backend, room WAVs, launch arrivals, optics, timeline and cut boundaries. The kit, web pack and TypeScript passed. See film85–106. Recovered 1,289,067,272 logical bytes from redundant closed pictures. No Unreal or Windows run in this checkpoint. [Verification](documentation/director.md#film-the-departure-exercise).

## 2026-12-29 · M4 and M6 · Web-14d Horizon

On Web-14c ran test/escape.mjs on four layouts, test/return.mjs on eight including cancellation and replay, and test/film-store.mjs on both backends with the injected quota failure and damaged frame. The Web-14c capture showed a stall at escape ignition. Reproduced the change from 88 to 92 rendering programs before reserving the four flash lamps. The new test failed on 4353. Built Web-14d after TypeScript, tools/check_kit.py and tools/web_inputs.py with `python3 tools/package_web.py Sitara-Web-14d-Horizon`. Matched extracted files, started the offline copy on 4354 and passed package, launch-look, escape on all four layouts and SCENE=splashdown mission-shots on both backends. Compared both settled escape views at tick 1065 with Web-14c. Pixel differences were zero. See .local/mission-light/artifacts/reserve-* and [measurements](documentation/mission-light.md#web-14d-horizon).

Repeated both High movie exports with independent decode. WAV mixes matched Web-14c exactly. Across 308 PNGs the largest mean absolute difference was below 0.000046 channel values. See artifacts/review/Sitara-Ignition.webm and Sitara-Splashdown-14d.webm in the main checkout. The Low export with the same flight and sound binaries was tested on Web-14c. Storage and hardware limits remain as documented. Keep the older releases.

## 2026-12-29 · M4 and M6 · Web-14c Horizon

Fixed the silent exterior splash on the live and Director cameras and isolated the cached audio revision. Reproduced on Web-14b before the change. WebAssembly output from a concurrent room sound build no longer matched three prepared sound files. Built fresh Release targets mixer, effects, section, pilot, mixer_test and acoustics in this worktree. CTest mixer and acoustics, sea-sound.mjs, TypeScript, film-mix, tools/check_film_mix.py, tools/check_kit.py and tools/web_inputs.py passed. Packaged with `python3 tools/package_web.py Sitara-Web-14c-Horizon`. Compared the extraction before serving it from the main checkout on 4353. Both settings passed package, site-light, film-scenes, mission-shots with PACE=1, film-movie, film-movie --splashdown and the matching independent tools/check_film_movie.py checks. Playback and audio remained muted during tests. See .local/mission-light/artifacts/release-* and [review and performance](documentation/mission-light.md#web-14c-horizon).

Built the independent native pilot in build/mission-native. Compared it with the extraction's site/pilot.mjs using `python3 tests/abort.py --pilot build/mission-native/pilot --compare "$W" --output artifacts/14c-abort` and `python3 tests/mission.py --native build/mission-native/pilot --wasm "$W" --output artifacts/14c-flight` in the feature checkout. All events, controls and end states matched. The 84 s reel and two separate Director movies are in artifacts/review in the main checkout. Native rendering, calibrated audio and modest hardware remain open.

## 2026-12-29 · M4 and M6 · Full Director with Horizon

Integrated ed8ec6a. Ran tools/package_web.py Sitara-Web-14b-Horizon, compared the extraction byte-for-byte and served it on port 4352. Both tiers passed package, mission-shots, film-scenes, film-controls, film-movie and tools/check_film_movie.py. See .local/mission-light/artifacts/final-*.log. The 13 rehearsal scenes include entry and handover. The 140-frame ignition movies decode with ≤2 samples of lag. The 84.25 s silent Web-14 game capture in artifacts/review/Sitara-Horizon.mp4 uses arm-motion, flight-motion --full and rescue --movie, with cuts between separate rehearsal starts. A new seven-second night export reproduced silence in all six stems in .local/mission-light/artifacts/night-movie. Fix and test that camera next.

## 2026-12-29 · M4 and M6 · Web-14 Horizon

Ran tools/check_kit.py, tools/web_inputs.py, TypeScript, launch-look, optical, ground-wake (g-final pose comparison), arm-light, surfaces, ingress, arm-motion and descent. Added seven clean camera bookmarks and corrected a dotted ocean at tick 242938. Passed ocean, fabric, entry, entry_light, mixer and return native unit binaries and tests/{water_return,boat,well}.py against both pilots. Rejected the older packaged Mac fingerprint in tools/desktop.py even though tests/launch.py passed. Ran tools/package_web.py Sitara-Web-14-Horizon, compared the extraction byte-for-byte and served the copy in the main checkout on 4351. Passed package with INDEX, mission-shots with PACE=1, arm-light with TIMING=1, launch-look, earthlight, sky-crossing, entry-light and water on the extraction. See .local/mission-light/artifacts/{beam,blend,swell,zip}-* and [measurements](documentation/mission-light.md#web-14-horizon). Follow up on the motion and movie checks, full rehearsal director from ed8ec6a and native gap.

## 2026-12-29 · M4 and M6 · Mission lighting with Director

Integrated 6604ae7 and kept independent format and visual revision keys. Matched research/sources.json in build/web-data. Passed tools/web_inputs.py (41 files), TypeScript, film-store and film-movie on both backends. In .local/mission-light/artifacts/sync-film-movie, tools/check_film_movie.py decoded both 140 frame VP8 movies, each with a cut at 123 and maximum timestamp error 0.034 ms. Minimum audio correlation 0.9938. Also see sync-film-store.log for interruption and quota checks. Retest movie output after the next launch lighting change.

## 2026-12-29 · M4 · Entry through recovery

TypeScript, entry-light, earthlight, water, crew-finish and rescue passed in the mission-light checkout. Reworked spray shading and sub-millimetre coverage after image inspection. Repeated water, crew-finish and rescue and passed recovery-live at 1920 × 1080 WebGPU and 1280 × 720 WebGL 2. Each had a median 16.7 ms and p95 16.8 ms over 240 recovery room intervals. See artifacts/{hull,sea,well}-* and [comparison notes](documentation/mission-light.md#return-and-retrieval). Verify the added floor pixel assertion in the next run. Physical phones, Windows and native parity remain open.

## 2026-12-29 · M4 · Clouds and reflected Earth light

In .local/mission-light from 7338c44, captured before-{optical,launch-look,sky-crossing,water,crew-finish}. The new earthshine check first failed on missing code. Passed node --experimental-strip-types web/test/earthshine.mjs, TypeScript, earthlight, sky-crossing, survey, track, tests/limb.py and tests/web_limb.py. Inspect artifacts/bank2-* and reg-sky-crossing. The [measurements and limits](documentation/mission-light.md) include the exposure correction. Native rendering, entry and retrieval comparisons remain open. Preserve parallel director work.

## 2026-12-29 · M4 and M6 · Direct a flight through recovery

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Director on 4185 opens live pilot recordings and the full nominal rehearsal. Corrected the Earth-facing camera and night exposure after visual inspection. Ran TypeScript, kit, web input, film-scenes, film-controls, film-shots, film-cuts and the WebGL phase chooser. Both backends matched native state and events at 13 scenes, including recovery at tick 5146158. See film69–80 under artifacts/verify. Storage returned to 96.990 GB after retiring one verified duplicate Mac test archive. Crew preparation and later offline motion and sound checks remain open. [Verification](documentation/director.md#film-the-full-rehearsal).

## 2026-12-29 · M4 and M6 · A launch film with separate sound tracks

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. The local Web-13-Movie ZIP and extraction are ready on 4332. Tested the VP8 and Opus movie, six PCM tracks, range arrival, moving listener, both cuts, frame checks, duration, capture cancellation and browser fallback. See film47–68 in artifacts/verify. Original VP9 decoded in FFmpeg but failed Apple VideoToolbox playback. Corrected colour encoding and verified fresh playback in Chrome. film62 recorded 399 frames, 798,798 stereo samples, six seeks and zero reported drops. film67 checked both packaged paths. film68 checked graceful fallback and resume. Use the documented npm or extracted Python command, and fresh ART names. Housekeeping linked 246 verified closed duplicates, reclaiming 397,167,009 bytes. Later footprint 97.047 GB with extra movie folder, 44.81 GB free. No Windows, hardware-low, actual listening or complete flight film claim. [Verification](documentation/director.md#web-13-movie).

## 2026-12-29 · M4 and M6 · Frame export with DawnCut

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Merged main 754f6e4 in the crew checkout. A new deep-focus test failed before the exposure fix. Reran TypeScript, film-focus, film-export, film-listener, launch-look, PATH_ONLY=1 arm-light and film-store. Both independent ZIP checks passed. See film44–46 in artifacts/verify including film45-stops.jpg, film45-join.jpg, film45-boarding.jpg, film45-film-export-verify.log and film46-verify.log. Keep 4330, 4331 and the earlier Dawn and Ground fallbacks. Profile switching and video still need checks. [Verification](documentation/director.md#dawncut-integration).

## 2026-12-29 · M4 and M6 · Independent frame export and recovery

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified a new player export on 4185. In web run node --experimental-strip-types test/film-export.mjs with BASE=http://127.0.0.1:4185 and ART=../artifacts/verify/film37. Run film-store for gl and gpu in film38 and film39. Python tools/check_film_frames.py checked the images and ledgers. Fresh 24 fps half-speed runs at two preview speeds matched. Both tiers stopped after two 4K frames, recovered on reload, detected a damaged PNG and matched fresh pictures. film40–43 cover adjacent checks, undo correction, 65,536 ZIP members and seven layouts. Inspected film36-roll.jpg, film37-roll.jpg, film38/review.jpg and the narrow dialogs. Counted 95.38 GB including the engine before the last small checks. No discrete low-end machine, physical disk exhaustion, multi-GB stress run or motion blur check. [Verification](documentation/director.md#offline-frame-sequences).

## 2026-12-29 · M3 and M6 · DawnCut

Merged the concurrent Director 7d3915c into the verified ArmSound 74c6453. Restored both seek resets and kept the film composition pass ahead of the flight draw. Refreshed only the isolated copy of research/sources.json. From .local/arm-bounce ran TypeScript, film-time and python3 tools/package_web.py Sitara-Web-12-DawnCut. Compared the extraction and verified all 57 files. Development previews and the earlier extracts remain separate. See [DawnCut](documentation/arm-light.md#web-12-dawncut) and artifacts/merged.log. The light checks, motion and mix comparisons are separate from the measured Unreal baseline. No new native lighting is claimed.

Ran the browser suites with BASE=http://127.0.0.1:4330, node --experimental-strip-types and separate ART folders under artifacts/merged-*. The 20 arm poses, arm-motion, live replay, package, sound, launch-look, optical, sky-crossing, surfaces, film-listener, film-focus, film-cuts, film-shots, film-controls and film passed. All four boarding motion logs matched the 4329 run byte for byte. The lift screenshot in ingress timed out at 6.5 seconds while another browser was running. Alone it passed unchanged, 48 views across both renderers and touch. See artifacts/serial-ingress.log. The first cut benchmark hid its own selector. Left the controls visible and repeated test/cabin-cut-cost.mjs in isolation, see artifacts/cut-test.log. First Low cut still slow. Total storage with UE and clips 95.15 GB with 46.89 GB free. The 4329 and fresh 4330 extracts are independent and browser saves are port-specific.

## 2026-12-29 · M3 · ArmSound, launch and return

Web-12-ArmSound on 4329 is the [current browser checkpoint](documentation/arm-light.md#web-12-armsound). From .local/arm-bounce, ran TypeScript, python3 tools/check_kit.py and python3 tools/package_web.py Sitara-Web-12-ArmSound. First build correctly rejected sources.json from a changing film checkout. Isolated web-data with the 41 matching inputs from the verified Web-12-Arm site. Revalidated and compared extraction against build, 57 files checked. Preserved both packages and the film worktree. Chunk-size warning remains.

In web with BASE=http://127.0.0.1:4329 and per-suite ART directories, ran node --experimental-strip-types test/NAME.mjs for sound, launch-look, optical, sky-crossing, plume, package, ground-wake, arm-light, arm-motion, apron-motion, site-light, surfaces, ingress, flight-motion and atmosphere-cost. All passed. See artifacts/end.log, end-*, end-motion and end-pace. For package set INDEX=../../../artifacts/package/Sitara-Web-12-ArmSound/build-info.json. For plume set UE=../artifacts/ue/offscreen. For ground-wake set REFERENCE=../../launch-light/artifacts/g-final. Pilot and camera poses match at all 765 sampled flight ticks. The meter originally picked up ambience at world second 68 before a distant pressure wave after a hold. The isolated test now gates on mission time. The normal mix retains wind and vents.

A second test held for more than ten simulated seconds. Ignition occurred after world second 71 in all three cases. Pressure arrivals matched within 0.02 ms. The initial High cabin readback took 3,297 ms under simultaneous test load. See artifacts/long-hold.log. Both neutral Continuous runs retained the same lens through 11 points including 1359, 1360, 1361, 2185 and 124000 in artifacts/neutral.log. The 38.25 s flight review in artifacts/flight-capture joins 765 frames. The 15.1 s boarding review in artifacts/f-movie has 302. Movies/Sitara/2026-12-29-Arm contains the local copies. Storage including the clips reached 94.68 GB, with 46.78 GB free before final sync.

On 4328, earlier ingress timed out on a cold first readback. Added deck, landing and arm samples to check the full original walk. Repeated 16 views for each of three viewports on both builds. Verified abort, replay, recovery, film, entry and descent on both builds with f-* and end-* logs, including 9 px minimum overlay clearance at 320 × 568. tests/abort.py matched 119 events and 4 restored states against both packages. The live recovery check repeated 240 intervals at 1920 × 1080 High and 1280 × 720 Low. See artifacts/end-ref.log and end-recovery-live.log. Rebuilt Unreal 5.9 and repeated tools/desktop.py --offscreen --mute with --launch, --launch --low and --cabin. See artifacts/ue12-build.log, ue12.log and ue/offscreen. This checks shared state, native rendering and plume counts. The new light grid runs in the browser only. No physical phone, Windows or budget PC verification.

## 2026-12-29 · M3 and M6 · Combined Director and Arm candidate

Merged f632563 with ffa17f6 in the arm checkout. Preserved both projects' notes and the original extracts. Checked the Director pilot, wasm, assets and web-data with `python3 tools/web_inputs.py`. All 41 prepared inputs passed. `python3 tools/package_web.py Sitara-Web-12-Arm` produced 39,488,614 bytes. Verified the ZIP against the build and the launcher's checks on all 57 files from a fresh extraction in main. The large chunk warning remains. The two matched arm regressions passed at 4328 in artifacts/f-arm-light. Cold start to the walking controls was 9,595 ms High and 4,080 ms Low including the launch commands. The first observer is on Apple silicon. No physical phone or entry PC result.

`python3 tests/abort.py --pilot build/native/pilot --compare ../../artifacts/package/Sitara-Web-12-Arm/site/pilot.mjs --output artifacts/ref` matched the 119 events and four saved recoveries. `python3 tests/yard_scene.py build/native/pilot --output artifacts/yard.json --assets build/assets` and the ground-motion test passed 44 states and 2,904 poses per tier. See artifacts/abort.log and yard.log. Continue the browser suites and retest Unreal with the merged pilot.

## 2026-12-29 · M3 · Pad, deflection and the coastal pass

At 4327, TypeScript and `ART=../artifacts/site5 node test/site-light.mjs` passed 29 matched views per backend including manual takeover at the starboard window. See [paired survey](documentation/arm-light.md#from-the-pad-to-the-first-pass), artifacts/fades, wet1 and site5. The first test exposed a clearance error from using centre-of-mass altitude. Fixed against the actual deck. Focus the flight canvas before keyboard pan.

In .local/arm-bounce, packaged the current meshes with desktop_data, verified the six local terrain files and reused generated Unreal planet materials. `python3 tools/desktop.py --build` then `python3 tools/desktop.py --offscreen --mute --cabin` passed 18 views to orbit. Substituting --launch passed 20 views each High and --low. Evidence in artifacts/ue/offscreen and ue-*.log. This verifies the pre-Director branch's UE client, not the new browser lighting. Integrate f632563 next and repeat package checks.

## 2026-12-29 · M3 · Arm bounce and hatch seal

The [local light review](documentation/arm-light.md) on 4327 passed `cd web && ./node_modules/.bin/tsc --noEmit && ART=../artifacts/sill node test/arm-light.mjs`. First run without the switch failed. The original two overlapping bridge lamps have been removed. Compared 20 poses per tier and inspected the glove, reverse angle, crossing, rail and underfloor. The High warm sill fell from 46,196 pixels to 12,530 then zero. Low went from 46,928 to 12,798 then zero. Sealed frames identical with local power cut. Evidence under .local/arm-bounce/artifacts/{bench,hand,sill}. Storage dipped below 50 GB free. No new package, low-end hardware or Unreal result yet. Keep Ground.

## 2026-12-29 · Access arm preview

Ground e05bca8 on 4325 passed the original surfaces review and remains the packaged fallback. From .local/launch-light, python3 tools/web_inputs.py passed. The new test/arm-light.mjs initially timed out because the route did not exist. On 4326 it reached tick 709 on the 37.53 m arm and verified the return to sealed instruments at 966 in both tiers. Artifacts in arm-ground, arm1 and arm-skill. Inspected all crossing angles. Crossing switches abruptly from exterior to cabin fill. A local lighting comparison is next. No UE verification for this checkpoint.

## 2026-12-29 · M4 and M6 · Focus pulls, shot library and microphone timing

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Verified the three-shot launch, reusable moves, project transfer, depth focus, exposure, cut-aware sound and the live ignition clock fix on 4185. Run python3 tools/check_kit.py and python3 tools/web_inputs.py, then node_modules/.bin/tsc --noEmit from web and node --experimental-strip-types test/NAME.mjs with BASE=http://127.0.0.1:4185 for sound, film-listener, film, film-focus, film-shots, film-cuts, film-controls, film-time, flight and replay-live. All passed, see artifacts/verify/film34-*.log, film34-timing.jpg and earlier red/green captures. The first plume had sent 800 ms of simulation in 27 ms of sound. Retesting the tower gave 0.124958 s and both Director backends measured 5.220625 s for the range microphone. No audible device evaluation. No final cinematic render yet. [Verification](documentation/director.md#focus-saved-shots-and-sound).

## 2026-12-29 · M4 and M6 · Three angles and two cuts

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. On 4185 verified the wide, range and onboard sequence, easing, earlier single-camera checks and a 14,501-tick speed round trip. film17 to film20-clock include the failed entry check, both tiers and angle comparison. The next lens test stops at the missing iris. [Verification](documentation/director.md#camera-cuts-and-speed).

## 2026-12-29 · M4 and M6 · Web-12-Director

Q01, Q02, Q03, Q06, Q11, Q12, Q15, Q24, Q33, Q38 and Q40. Built the player path at ignition and the separate keyed take. Fixed stale haze on static trusses, checked identical PNGs, two staging seeks, module and save identity, bad recording rejection and seven widths. Validated the local archive in film15, repeated the player tests and verified the normal flight and replay after a competing load timed out. See film02 through film16 under artifacts/verify. Multiple cameras and export remain open. [Verification](documentation/director.md#web-12-director).

## 2026-12-29 · M3 and M6 · Ground continuity

Q02, Q06, Q11, Q15, Q33 and Q38. Integrated e05bca8 into the crew and director worktree. TypeScript and 38 matched views passed. Inspected the launch and wake after the merge. The public entry test still stops at the missing Direct a film link. [Verification](documentation/director.md#ground-in-the-crew-checkout).

## 2026-12-29 · M3 and M6 · Launch comparison before editing

Q02, Q06, Q10–15, Q17, Q24, Q33, Q35 and Q38. Integrated Dawn and the owner revision 93bc4ac with the fitted crew. Verified the merged brief and TypeScript. Checked six launch times on each backend and the revised crew across all 45 recovery views at each UE quality. The editor, cut tests and export still need implementation. [Evidence and limitations](documentation/director.md#launch-continuity).

## 2026-12-29 · M3 · Web-11b-Ground from the extracted ZIP

From .local/launch-light, `python3 tools/web_inputs.py` verified both pilots and 41 inputs. `python3 tools/package_web.py Sitara-Web-11b-Ground` built the [archive](documentation/ground-wake.md#web-11b-ground) now in artifacts/package in main. Inspected the extraction on 4325. Offline startup, vehicle inspection, boarding, flight to tick 178142 on three layouts, 31 survey views, portrait cuts, plume and sky crossing passed. See artifacts/g-final*, g-build.log and g-field.log. The previous development run passed all six on-foot layouts before the last change to foliage lighting. The track and web_limb checks passed on a1bf111 with 31 camera comparisons per layout, no empty sky and restored crown mean 185.81.

The 4325 and Dawn 4323 comparison matched all state hashes and lenses across 19 views on both backends. A 90-sample warm 720p run on an Apple M4 Max gave 60 fps across the pad, rise and trail segments on High WebGPU and Low WebGL 2. The worst 95th percentile was 17.6 ms. See artifacts/g-pacing-{0,1}. No physical phone, low-end PC or UE visual parity result. The large bundle warning persists.

The first escape comparison used the old check-10b-sky tape. That tape lacks the recovery crew upper arms. `python3 tests/abort.py --pilot build/native/pilot --compare ../../artifacts/package/Sitara-Web-11b-Ground/site/pilot.mjs --output artifacts/g-recovery` matched 119 events and all four restorations. With the fresh native recording, test/escape.mjs passed through recovery at 93714 on four layouts. Normal booster smoke remained off during pad escape. Evidence in g-pilots.log and g-final-escape.

Captured test/ascent-reel.mjs --trail --movie from each ZIP. Inspected g-trail-movie.jpg and clip-review.jpg at the cut. ffprobe verified 200 frames, 20 fps, H.264 on both. Movies/Sitara/2026-12-29-Ground-and-Wake includes the 900 × 1600 silent clip, 1440 × 1440 comparison, stills and caption with credits. These are local test captures. In-game film editing and export remain open. Storage after cleanup measured 91.766 GB including UE and Movies, with 50.85 GB free.

## 2026-12-29 · Owner direction · Filmmaking first

Documentation review only. Checked main 6f346be, crew 623c785 and launch-site a1bf111 with their active edits. The Dawn extraction remains the browser fallback. The crew worktree's artifacts/verify/pose31.log reports 45 Low views and 1,644 poses. The ground and wake preview remains under review. Existing mounted cameras and web/test/ascent-reel.mjs provide a starting point. The [editable take and offline export](ROADMAP.md#direct-a-launch-film) require player-facing implementation and verification. No runtime checks were repeated for this direction change.

## 2026-12-29 · M3 · Ground and wake preview

Compared the [site and booster wake](documentation/ground-wake.md) to Dawn 6f346be on 4323. In .local/launch-light, python3 tools/web_inputs.py and TypeScript passed. On 4324, node test/ground-wake.mjs matched all 19 state hashes and camera records per tier in artifacts/dawn-before and wake3. Visual iteration caught elevated trunks, ground stripes under the wide shadow camera and a swollen Low trail. The first survey failed the original verge test. After the vegetation and shadow adjustments, node test/survey.mjs passed 31 views on each backend with verge fractions 0.63 and 0.53 at lens 9. See artifacts/gs/reg-survey, g-survey.log and ground-skill. The headless smoke test reached the pad. Packaging, flight and pacing checks remain.

## 2026-12-29 · M3 · Web-11b-Dawn from the extracted ZIP

First package at e7fdf50 passed offline start, orbit and 31 fixed views per backend. The optical tracking checks matched native across 31 frames in each of three profiles. python3 tests/web_limb.py artifacts/reg-track passed with 0.52 plane step, 0 empty sky, and lit, shaded and restored crown means of 185.81, 29.67 and 185.81. A rapid-cut review exposed old glow that those checks missed. Switched the WebGPU film bloom to update per render. Reproduced the fault on the previous package and verified the fix with the [extended portrait test](documentation/visual-overhaul.md#web-11b-dawn-verification).

Final 4323 extraction passed the manifest and offline start, vehicle inspection and boarding checks, the portrait cuts, reversible P camera and launch to one orbit at tick 178142 in desktop High, desktop Low and a touch viewport. In .local/launch-light/artifacts see quick-4322, compare-cut.jpg, dawn-package.log, dawn-launch-look, dawn-optical, dawn-flight, dawn-pacing and the corresponding logs. One warm 90-sample run per backend at 720p returned a 16.5–16.7 ms median over ascent, release and coast on this Mac. Vite still warns about large chunks. Survey and manual tracking tests ran on the first candidate. No physical phone, low-end laptop or separate UE lighting build tested.

Recorded the 4323 extraction with node test/ascent-reel.mjs, then --movie. Inspected dawn-stills, dawn-compare.jpg and dawn-film.jpg including every cut. ffprobe verified the silent 16-second H.264 clip, 900 × 1600 at 20 fps, 320 frames. Local delivery folder 2026-12-29-Launch-Light in Movies/Sitara includes stills and a caption with credits. The temporary dip below 50 GB free during candidate packaging ended before these captures. The second packaging forecast left 50.09 GB free. No social upload.

## 2026-12-29 · M3 · Camera, plume and light review

In .local/launch-light on d0a105c, cloned the 41 checked Web-11b inputs, built the matching Release pilot with CMake and passed python3 tools/web_inputs.py. Used npm --prefix web run dev -- --port 4321 with muted Chrome. [Launch review](documentation/visual-overhaul.md#launch-light-and-framing) gives the comparison, commands and scope. Web-11b on 4202 failed the new portrait check. The replacement passed on WebGPU High and WebGL 2 Low. The optical, sky-crossing and plume checks passed both tiers, with 12 coastal and cloud views and 20 plume samples per tier. The separate game client used installed Chrome because the cached headless shell was absent. Under artifacts see before, after, compare.jpg, sweep3.jpg, final-optical, crossing, jet-test, skill and check-after. The muted 320-frame render passed ffprobe and a contact sheet inspection. The overlay is hidden. No native rendering or physical budget PC tested here. Check the package next.

## 2026-12-29 · M3 · Separate leg joints and fitted webbing

Q02–06, Q15–20, Q22–24, Q28, Q33–41. Compared G135 and G144–146 to the original pose. Split the same suit into separate leg chains for fitting, van and ship. Rebuilt the foot supports, fitted the webbing to the knee surfaces and corrected sleeve and hose collisions. The fixed-crop boot top moved from 147 to 116 px on High against a 103 px photographic pick. Both exports passed 192 mesh samples. Both editor tiers passed 1,644 transforms each. Verified 100 native tests, native and WASM action histories, all six ship extraction orders, 88 browser preparation states, live timings and recovery on four layouts. The new editor ship poses and physical Windows are still pending. Local proof groups pose10–31 and storage groups house18–21 [Verification](documentation/m3-prep.md#individual-legs-and-fitted-webbing).

## 2026-12-29 · M3 · Suit room to the lift in Unreal

Q02–06, Q09, Q15–20, Q22–24, Q28 and Q33–41. Implemented the crew and preparation orders, live control handoff, clear moving visors, cabin and vehicle lighting, four indoor and six road views, gauge, stair, skip and guided deck arrival. The first paired exposure test failed. Isolating the fitting room cut the worst indoor brightness difference from 135.43 to 5.58 of 255. High and Low repeated 45 checks each, with 1,320 rendered transforms per run. The 132-shot ground routes passed independently before the visibility optimization. All 100 native tests passed. Check artifacts/verify/prepue01* through prepue14* in the test worktree. The editor is playable, separate from the older packaged executable. Standalone platforms, new ship rerun, posture and actual exit motion remain open. [Verification](documentation/m3-prep.md#unreal-preparation-route).

## 2026-12-29 · M3 · Web-11b from two extractions

Q02–07, Q09, Q15–20, Q22–24, Q28 and Q33–41. Packaged f0064e3 with tools/package_web.py. The ZIP and both extracted copies match. Port 4202 passed offline startup, crew and control-room actions, full return, escape, resume, both pads and live boat and crew timing. Compared both pilots, eight starts each, 125 preparation samples and 115 shuttle poses. Logs in artifacts/verify/launch11b*, pair11b*, extract11ba* and extract11bb* in the crew worktree. See STORAGE.md for 954,053,122 bytes recovered without losing paths. Hardware, remaining world fidelity and native preparation are open. [Verification](documentation/browser-week.md#web-11b-integrated-rehearsal).

## 2026-12-29 · M3 · One sky for approach, launch and orbit

Q02–06, Q09, Q15–20, Q22–24, Q28 and Q33–41. Combined the rehearsed crew route with coastal lighting and moving clouds. Checked Web-11 as a negative control for the regional light pattern on both backends. The updated sky, 31 flight shots, crew interactions and a repeat of all seven opening layouts passed on the development server. See artifacts/verify/sky11* in the crew worktree. Extracted integration and native preparation remain open. [Verification](documentation/visual-overhaul.md#coastal-light-and-the-crew-route).

## 2026-12-29 · M3 · Web-11 from an extraction

Q02–06, Q09, Q15–20, Q22–24, Q28 and Q33–41. Verified the local 37,922,416-byte ZIP and an identical extraction on 4201. 100 native tests passed. Recreated phase baselines after an obsolete model was caught. Two pilots agreed through nominal, early and escape recovery. Verified all 16 phase-picker cases, live crew controls, physical rooms, transfer, boarding, fields and replay. See the command matrix and scope below. The separate main sky revision still needs integration. [Verification](documentation/browser-week.md#web-11-crew-rehearsal).

## 2026-12-29 · M3 · Integrated crew and surface checks

Q02–06, Q09, Q22, Q33–37 and Q40. Combined main 891df51 with the 016581c stair route. Preserved the directed tower floods, lift and cabin suppression. All 58 paired surface and stair views retained matching ticks. The approach, three crew, fitting, boarding, optics and study tests passed. See the memory deltas before further maps. [Verification](documentation/visual-overhaul.md#m3-merge-at-891df51-and-016581c).

## 2026-12-29 · M3 · Service stairs and guide

Q02–06, Q09, Q19, Q22–24, Q28, Q33–37 and Q40. The two-tier export now connects the shuttle stop to the deck with an open door, turning well and guarded outer stair. G142/143 resolve the entrance and red rails. The inside route remains estimated. Cleared 486 support failures per tier and a guard through the walk. Verified 634 poses per tier, 125 paired samples, 42 browser views, holds, mouse, keys and handover. Preserved both Mac executables and reclaimed only 944,695,312 bytes of verified superseded compiler outputs. See [storage](STORAGE.md#closed-mac-game-objects). The main branch advanced to 891df51 during this work. [Verification](documentation/m3-prep.md#service-stairs).

## 2026-12-29 · M3 · Final approach shuttle

Q02–06, Q09, Q19, Q22–24, Q28, Q33–37 and Q40. Added a moving vehicle and three passengers to the final 98.447 m. Port door and individual wheels follow the shared core. Corrected tyre, pavement, obstruction, light and camera problems. Verified paired states at 115 road positions, four tyre contact samples per pose across 241 poses per tier, six camera modes on two renderers and five layouts. The missing service flights still interrupt the view on the walk. [Verification](documentation/m3-prep.md#shuttle).

## 2026-12-29 · M3 · Suit posture and extraction

Q02–06, Q09, Q19, Q28, Q33–37 and Q40. Raised the fitting cradle, separated all six shoulder and forearm pairs, corrected hand travel over bent legs and fitted the camera to the visible controls. Verified 125 paired core states, 100 native tests, 516 glove measurements, six transfer orders, five browser layouts and 45 Mac rescue views per tier. Consolidated 723 MB of exact historical image copies while preserving paths. Van, stair visuals, room audio and native prep remain open. [Verification](documentation/m3-prep.md#moving-shoulders-and-contact-checks).

## 2026-12-29 · M3 · Three-dimensional fitting room

Q02–06, Q09, Q19, Q28, Q33–37 and Q40. The browser fitting room passes 88 states across five layouts, including 3D pose checks. All six measured seat and detail combinations meet the corrected support tolerances on sampled cuts. Side pose, indoor sound and other clients remain open. [Verification](documentation/m3-prep.md#fitting-room).

## 2026-12-29 · M3 · Operate the suit exercise in the browser

Q03–05, Q09, Q16, Q19, Q22, Q24, Q28, Q30, Q36 and Q40. The optional checklist uses the same shared-core pressure, leak, handoff and transfer commands in five layouts. Controller-only and keyboard tests reached the existing walking route. The 3D room, van, stairs and indoor acoustics are still pending. [Verification](documentation/m3-prep.md#browser-controls).

## 2026-12-29 · M3 · Three independent suit checks and a final approach

Q03–09, Q19, Q22–24, Q28, Q37, Q39 and Q40. The optional pilot exercise follows the crew from donning to the existing lift route. Native and Wasm agreed at 115 states. All 100 native tests passed. The driver can stop and resume at every tick. The room and road clients, real model checks and hardware qualification remain open. [Verification](documentation/m3-prep.md).

## 2026-12-29 · M3 · Rebuild the Second Pad lift

Q02, Q03, Q04, Q06, Q09, Q10, Q18, Q19, Q28, Q30, Q33–37 and Q40. Main and the peeled playable-m3-web-10b tag verified at 5ca359f. G120 changed the car to six glazed openings and metal sides. Tests caught a stationary wall overlap and a 5.50 px miss. Final WebGPU and WebGL 2 renders each pass 48 edge checks. Both Mac editor tiers pass the same path. See artifacts/verify/lift-doorway-proof.jpg, lift-ue-pairs.jpg, g120g-paired.log and g120h–j. Corrected a stale guide elevation test and a missing zero-time draw on manual reload. Launch the development checkout on port 4185. The 4198 archive, standalone Mac app and Windows coverage are unchanged. No independent interior scale or second camera. [Verification](documentation/m3-lift.md).

## 2026-12-29 · Q07 · Full return, escape and reproducible capture

In the main checkout rebuilt `cmake --build build/native -j2 --target pilot` and after activating the Emscripten shell, `cmake --build build/wasm -j2 --target pilot effects`. All four wasm and mjs files matched the Sky inputs. Installed the changed generated asset and web inputs from the verified surface worktree after checking hashes against build-info.json. Earlier generated files were kept in build/backup-before-sky-d16a5a8. Ran `python3 tools/web_inputs.py`, `python3 tests/coastal_lights.py` and the production web build into a new directory. The entire resulting web/dist matched the 55 files in the extraction recursively. Verified archive SHA-256 ab7d51004e4251c7619fbec7f80c4a8314c6aa929a04339c209a14eb0879bbbb.

In main used `python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/check-10b-sky/abort` and `python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --output artifacts/check-10b-sky/flight`. Native and Wasm matched. The escape controls included four reloads and 119 events. The complete flight covered 381 events in 71.4578 simulated hours. The final landing forecast missed by 942.3 m and +1.449 s. With BASE on port 4320 and D=../artifacts/check-10b-sky in web, `ART=$D/escape REF=$D/abort/native/flight.json node test/escape.mjs` passed four layouts through tick 93714. `FLIGHT=$D/flight/native ART=$D/return node test/return.mjs` passed eight layouts including the complete WebGPU path to 5146158, WebGL 2 entry restore through receipt, touch recovery, cancellation, compact reports and replay. See logs in artifacts/check-10b-sky. These are controlled steps on the Mac, without real-time or physical phone guarantees.

The [capture procedure](documentation/visual-overhaul.md#repeat-the-vertical-capture) passed in .local/surface-light using record-stills and record-film. The checked-in procedure reproduces all 320 ticks and five camera choices, with small rendering or encoding differences. 14 of 15 stills matched exactly. FFmpeg decoded both videos. SSIM averaged 0.999960 over 320 frames with a minimum of 0.999128. The original reviewed clip stays in the social folder. Storage after verification including UE and social captures was 92.20 GB, 51.29 GB free. Continue the parallel crew integration and remaining art reviews independently.

## 2026-12-29 · Q06 · Playable Web-10b-Sky

At runtime commit 21110ba, `python3 tools/package_web.py Sitara-Web-10b-Sky` produced a 37,647,965 byte ZIP. Moved it to the main artifacts/package directory and ran `unzip -qn artifacts/package/Sitara-Web-10b-Sky.zip -d artifacts/package/`, `python3 artifacts/package/Sitara-Web-10b-Sky/serve_web.py --verify-only` and the [4320 command](README.md#play-the-browser-build). Verified 55 files. In .local/surface-light/web, set BASE=http://127.0.0.1:4320 and INDEX=../../../artifacts/package/Sitara-Web-10b-Sky/build-info.json. Ran `for test in package sky-crossing optical crew-finish flight; do ART=../artifacts/sky-zip-$test node test/$test.mjs || exit 1; done`. Both backends passed offline startup, lab return, boarding, sky and camera checks, and recovered crew views. Desktop High, Low and emulated touch each reached tick 178142. Evidence local under artifacts/sky-zip-*. The original Web-10b and Light builds remain intact.

Local 900 × 1600 gameplay capture via `node artifacts/ascent-local.mjs` on the surface branch using the extracted WebGPU build. FFmpeg encoded 320 native simulation frames at 20 Hz. ffprobe confirmed 16 s. Checked full decode and artifacts/clip-check.jpg. See Movies/Sitara/2026-12-29-Surface-and-Light for the silent clip, three stills, capture notes and credits. No media uploaded. Retired the 96,192,560-byte duplicate Sky staging folder after full directory comparison with the tested extraction. Counted 92.51 GB including UE and social library, 51.04 GB free. No active engine build here.

The package uses the Web-10b mission core. The newer preparation route in feature/pad-readiness is independent. This branch has no new desktop materials or hardware benchmark. Continue the [visual review](documentation/visual-overhaul.md), in particular the engine and pressure suit comparisons, after branch integration.

## 2026-12-29 · Q05 · Through the cloud layer

Ran `npm --prefix web run build`, then with BASE=http://127.0.0.1:4318 in web ran `node test/sky-crossing.mjs`, `node test/survey.mjs`, `node test/track.mjs`, `node test/storm.mjs` and `PASSES=1 SAMPLES=180 node test/atmosphere-cost.mjs`. ART folders in .local/surface-light/artifacts are sky-final, trim/reg-survey, trim/reg-track, trim/storm and trim/atmosphere-cost. Twelve fixed flight samples agreed on both backends. First sky-volume pass overexposed the sunlit clouds at tick 30000, with 13.8% and 17.5% of channels ≥245. After the correction, 1.25% High and 1.70% Low. The operating storm and held clocks passed. At 1280 × 720, warm mean 60 fps and worst p95 17.2 ms GPU and 17.4 ms GL across the three short tracks on this Mac. No stalls over 100 ms. Full-duration, hardware GPU timing and slower-machine checks remain open.

31 views per backend passed registration, including the 293 px apparent limb and 41.6 m coastal residual. `python3 tests/limb.py artifacts/trim/reg-survey/{gpu,gl}` passed. `python3 tests/web_limb.py artifacts/trim/reg-track` initially failed the pre-registration crown shadow and counted 105 edges on the Systems button. The 4198 and 4319 controls already had bright crowns at tick 3919 (188.71 and 185.56). See artifacts/shade-ref.jpg. After adding the [controlled shadow and full HUD-free check](documentation/visual-overhaul.md#crossing-the-cloud-deck), repeated track and web_limb passed, with lit, shadow and restored means of 185.56, 29.67 and 185.56, zero abrupt shoulder changes and a plane step of 0.52. See artifacts/shade-pair.jpg. No pilot state changed. The three layouts matched independent native camera transforms over 31 frames each.

 · Coastal light comparison

From .local/surface-light, tested `python3 tests/browser_package.py` (caught the missing new file, then passed), generated the A06 crop with regional_lights in tools/earth_data.py, updated the staged source and credit records, and ran `python3 tests/coastal_lights.py`, `python3 tools/web_inputs.py`, `npm --prefix web run build` and the [browser pair](documentation/visual-overhaul.md#coastal-ascent). Native and Wasm agreed. 41 inputs. A24 urban sample means 253.8, 255, 255 against zero offshore. The seven title layouts passed. The checked projected views located 8–10 of the 10 labels.

Before and after at tick 2200, WebGPU High went from 12,240 warm pixels and no local edges to 1,806 and 389. WebGL 2 Low went from 12,249 and zero to 1,808 and 390. The unmodulated raster was too bright and failed at 11,264 warm pixels. All 12 flight samples matched across backends after filtering. See artifacts/isolate.jpg, sky-old, sky-regional, coast, coast-comparison.jpg and coast-title. Only the browser preview at 4318 has this layer. Web-10b-Light stays available for comparisons on 4319. Still to check below-cloud and orbital shading and pacing.

## 2026-12-29 · Q03 · Playable Web-10b-Light

Built with `python3 tools/package_web.py Sitara-Web-10b-Light` at 9fef173. Moved just the new folder and tested ZIP (36,322,199 bytes) to the main checkout under artifacts/package. Ran `python3 artifacts/package/Sitara-Web-10b-Light/serve_web.py --no-open --port 4319` there, verified 54 files. In .local/surface-light/web ran `for check in optical recovery-live crew-finish; do BASE=http://127.0.0.1:4319 ART=../artifacts/pkg-$check node test/$check.mjs || exit 1; done`. Both backends passed six cameras and override, tick 19100, live recovery timing and transfer, front and side review and restore. Recovery delivered 60.0 mean fps over 240 intervals, p95 16.8 ms (1920 × 1080 WebGPU High and 1280 × 720 WebGL 2 Low, this Mac only). The local comparison artifacts/before-after.jpg places Web-10b on the left and the revised arm, deck and ascent on the right. Selected three unedited captures for Movies/Sitara/2026-12-29-Surface-and-Light. No external upload.

`python3 tools/check_kit.py` passed. Storage including the capture library measured 91.55 GB, 50.95 GB free. The package predates the concurrent lift and shuttle work. No physical phone, entry-level PC, Windows or Unreal validation of this revision. Follow [the review order](documentation/visual-overhaul.md) for the remaining checks.

## 2026-12-29 · Q02 · Cinematic and crew checks

Surface branch, Web-10b assets. Ran [optical, crew-finish, flight, ingress and study](documentation/visual-overhaul.md#surface-and-light-checkpoint) on port 4318 after the production build. Compare artifacts/crew-old, crew-light and crew-final. Front, side and normal view agreed on three seats at tick 5146158 for both backends. The six camera cuts in artifacts/old-lens versus timed retained identical state through each override. Reduced the glare from artifacts/lens1. Fixed-step 1280 × 720 advancing frames after tick 19000 measured p95 ≤16.8 ms, sampled allocations 253.4 MB GPU and 162.0 MB GL. Three layouts passed held countdown, boarding, doors, orbit at tick 178142 and cutaways in artifacts/final-{flight,ingress,study}. The sensitivity of optical timing to device and display refresh is untested elsewhere.

Reused the Web-10b package inputs after checking their build-info hashes and the independent recovery manifest. Built the Release pilot with `cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release` and `cmake --build build/native -j2 --target pilot`. `python3 tools/web_inputs.py` passed all 40 prepared files, 93 parts and pilot agreement. No UE client rebuild.

## 2026-12-29 · Q02 · Close lighting

Built on the surface worktree with Web-10b data. Ran `npm --prefix web run build`, preview port 4318, then `BASE=http://127.0.0.1:4318 ART=../artifacts/contact node test/recovery-live.mjs` in web. Recovery clock and moving plot passed 240 intervals on each path, 60.0 mean FPS on this Mac at 1920 × 1080 WebGPU and 1280 × 720 WebGL 2. WebGPU p95 16.8 ms, GL 16.7. Inspected the matched route at artifacts/contact-final against artifacts/before, including ticks 709, 758 and 838. Earlier artifacts/light still showed amber flooding. Reduced upper lamp spill, restrained the retainer halo from artifacts/cover, repeated both tiers. Close-up contact is screen-space and can miss hidden geometry. High reached about 232 MB sampled renderer allocation in the cabin. No native, real low-end, sustained memory or handheld certification.

## 2026-12-29 · Q02 · Mapped browser hardware

In the surface worktree used the Web-10b site data and ran `npm --prefix web run build` and `npm --prefix web run preview -- --port 4318`. In web ran `node --experimental-strip-types test/surface-uv.mjs`, then `BASE=http://127.0.0.1:4318 ART=../artifacts/study node test/study.mjs` and [the same route for surfaces](documentation/visual-overhaul.md#verification) into artifacts/mapped. Passed indexed hard corners, low slices, indexed colour transfer, detached layers and 1,592 High / 752 Low cut caps including phone Low. Inspected both tiers. Reduced the mottled cockpit deck after artifacts/finish. At 1280 × 720 both tiers retained ≤16.8 ms p95 warm intervals across the five measured views. Peak renderer-reported totals in these snapshots rose 192.1→209.7 MB High and 154.4→158.4 MB Low. These are sampled renderer counters, not hardware memory peaks. Full flight, native materials and real low-end hardware remain open.

## 2026-12-29 · Q02 · Browser surface baseline

On feature/surface-light, ran [the fixed-view route](documentation/visual-overhaul.md#verification) against Web-10b. Both backends passed eight shots each at 1280 × 720. Inspected artifacts/before including hatch at tick 758, the crew at 5146158 and the console at 176595. Hardware lacks texture coordinates and all four main GLBs lack embedded texture maps. Hatch lighting is flat and warm. Baseline 45-interval p95 values were 16.7–16.8 ms on this host. Live and low-end timing remain separate.

## 2026-12-29 · M3 · Verified Web-10b extraction

Q03, Q06, Q08, Q09, Q15, Q16, Q23, Q24, Q27, Q30, Q33, Q36 and Q40. The local ZIP on 4198 passed the 96 real-time readings, eight starts, lift to seat, both pads, recovery at 5,146,158, escape recovery at 93,714, alternate ascent branches, control room and seven duties. Three paired desks agreed with Unreal in 24,841 values on each tier. The phase-start test interrupted on Vite passed on the extraction. See clock1–3, web10bh and web10bl under artifacts/check-10b and corresponding logs under artifacts/verify. Inspected w10b-pilot.jpg and the earlier opaque car in old-lift-gpu.jpg. The lift and upper landing still need revision. Real Windows and low-end devices remain untested. [Verification](documentation/browser-week.md#extracted-route-checks--29-december).

## 2026-12-29 · M3 · Live chart and flight state timing

Q03, Q06, Q08, Q09, Q15, Q16, Q23, Q24, Q27, Q30, Q33, Q36 and Q40. Verified the Mac entry checkpoint 93d956c on the pad branch. Web-10 passed full flight, escape, restore, eight starts, low and touch operations, station comparisons, daylight and entry studies. A live search desk read failed by three ticks and repeated on the extraction. Matched the redraw and the flight reply, preserved the original assertion and added 96 observations. The revised browser passed those on both backends. Rebuilt Web-10b, checked its 54 files twice, compared the actual pilot bytes and opened both renderers from the local archive. Retest phase selection on the extraction after a Vite reload interrupted the development check. See STORAGE for 512,850,707 bytes shared across identical images and 1,122,513,128 bytes reclaimed from superseded editor compilation. The combined storage count before 10b was 90.821 GB. Tests on actual Windows, low-end and touch hardware remain open [Verification](documentation/browser-week.md#web-10b-and-the-live-clock).

## 2026-12-29 · M2 · Unreal entry lighting and parachute visibility

Q03, Q06, Q09, Q12, Q13, Q15, Q24, Q30, Q33, Q36, Q37 and Q40. Verified the preceding browser source at 457263c on feature/pad-readiness. Generated M_EntryLight, rebuilt the Mac editor game and compared both detail levels at eight native states each and six shared browser observations. Corrected clipped cover chutes and the small portrait view. The final Mac High and Low runs passed 23 daylight and eight night states each. The browser passed 80 daylight observations, both entry replay routes and all 36 portrait clearance checks. See rim25, rim28–rim30, rim32frame and rim33 in the linked commands and logs. Refreshed web data, tested staging and checked all 54 extracted Web-10 site files. Full extracted mission tests in progress. Windows, low-end hardware and new standalone desktop builds remain open [Verification](documentation/m2-entry-light.md#mac-editor-checks).

## 2026-12-29 · M2 · V11 in the browser

Q03, Q06, Q09, Q12, Q13, Q15, Q24, Q30, Q33, Q36, Q37 and Q40. Verified Web-09 main and the peeled tag at 67aacc8. I found the camera still tracking the width of departed arrays and zero visible heating. The revised camera, curved gas layer, independent surface and clean capture controls passed on WebGPU and Low WebGL 2. Seven native and seven Wasm checks passed. Five fresh replay checks per tier produced identical images after a single unresolved difference in 28 pixels. Rim15live averaged 60.0 fps on this Mac for 240 intervals per tier. Full browser return, escape, controls, replay and phase starts passed. The Mac editor and new extraction still need verification. [Verification](documentation/m2-entry-light.md#browser-checks).

## 2026-12-29 · M3 · Web-09 archive

Q02, Q03, Q05, Q16, Q22–24, Q30, Q33, Q36 and Q40. Both extractions verified 54 site files. Seven desks are playable. The three latest duties matched 24,841 numbers on each graphics tier against the Mac editor. I regenerated the missing Low comparison for the launch poll and verified the hold, release, link loss and replay. Native and Wasm matched full flight, short flight, abort and phase starts. The night entry rim is still dark. The [inactive browser archives](STORAGE.md#inactive-browser-extractions) now share 1.73 GB of verified identical static assets. Windows, other browsers, representative low-end devices and a new Mac standalone remain open. [Verification](documentation/browser-week.md#web-09-from-an-extraction).

## 2026-12-28 · M3 · Seven desks in both development clients

Q02, Q03, Q05, Q16, Q22–24, Q30, Q33, Q36 and Q40. The Mac editor passed 202 captures on each tier. Browser comparisons of 53 recovery states matched 14,684 numeric readings per tier, plus earlier radio and dynamics pairs. Reviewed the final held fix against the fresh direct fix in both renderers. Restored the last chart shortcut and disabled inapplicable terminal controls. The Mac build, six recovery layouts, room, keyboard, grid, weather and persistence checks passed. [Storage review](STORAGE.md#room-and-earlier-visual-checks) consolidated 2.189 GB of duplicate inactive test images with every path and hash preserved. Windows, hardware controllers, cooked builds and low-end devices remain untested here [Verification](documentation/m3-room.md#night-recovery-comparison).

## 2026-12-28 · M3 · A received position at the Recovery chair

Q02, Q03, Q05, Q16, Q22–24, Q26, Q30, Q33, Q36 and Q40. Both native and Wasm passed 11 targeted tests plus native boat and locator workflows. In muted Chrome six layouts covered 66 chair states and 16 chart views. Two ran through all three transfers. The other four retained a fixed assignment, held, resumed tracking and handed back to the crew. Two live runs checked measurement age separately from exact same-tick data and measured 240 intervals each. The chart avoids hidden capsule positions and reuses the existing texture. Unreal, packaged builds, physical phones, Windows and low-end hardware are outstanding for this change [Verification](documentation/m3-room.md#search-checks).

## 2026-12-28 · M3 · Matched radio exchanges in Unreal

Q02, Q03, Q05, Q16, Q22–24, Q30, Q33, Q36 and Q40. Mac UE and browser matched across 37 radio states and 1,314 numbers on each preset. Co21 and co22 passed 149 captures apiece and all 28 previous tracking comparisons. A new changed-to-settled screen test reduced 33.8% residual to zero in the sampled digits. Physical controllers, low-end devices and packaging remain open. [Verification](documentation/m3-room.md#matched-exchange).

## 2026-12-28 · M3 · Browser Communications chair

Q02, Q03, Q05, Q16, Q22–24, Q30, Q33, Q36 and Q40. WebGPU and Low WebGL 2 passed the Kourou loss and later delivery via Sriharikota on six layouts. A compositor check caught a blank compact display and now passes on 60 frames. A real-clock exchange averaged 60.0 fps on this Mac for each backend. No device or desktop parity claim yet. [Verification](documentation/m3-room.md#communications-browser-checks).

## 2026-12-28 · M3 · Dynamics in Unreal and direct browser comparison

Q02, Q03, Q05, Q16, Q22–24, Q30, Q33, Q36 and Q40. UE 5.9 Mac built and passed 112 offscreen checkpoints per setting. Two fresh browser flights matched all 8843 numeric comparisons at 28 shared epochs. Fixed an overbright grid and a test input race. Q and A choose tracks on both clients. Physical controllers, Windows and packaging still need verification. [Verification](documentation/m3-room.md#tracking-on-desktop).

## 2026-12-28 · M3 · Ascent comparison and tracking desk in the browser

Q02, Q03, Q05, Q09, Q16, Q22–24, Q30, Q33, Q36 and Q40. The shared core carries delayed body fixes, RTN differences from a separate nominal ascent, a coast estimate and acknowledged reports. A two-degree fault moved the vehicle 2281.095 m from plan at T+110 s. Both builds passed ten focused CTests, link dropout and reacquisition. The browser passed seven layouts and two timed live report runs. Fixed stale camera frames and the 39-pixel phone map. The current archive and Unreal interface predate Dynamics. [Verification](documentation/m3-room.md#dynamics-and-tracking).

## 2026-12-28 · M3 · Web-08 extracted missions and stations

Q03, Q05, Q23, Q30, Q33–36 and Q40. Verified the 54-file local build from 5933b4e. The three main browser paths reached tick 5146158 in recovery. Weather and crew passed six layouts each. Ground and mission cases agree between native and Wasm. Night entry visibility, Windows and physical device checks remain open. [Verification](documentation/browser-week.md#web-08-from-an-extraction).

## 2026-12-28 · M3 · Weather in Unreal and a shared optical path

Q02, Q03, Q05, Q09, Q12, Q16, Q22–24, Q30, Q33, Q36 and Q40. A fresh sky material added the training cell. wx19 and wx20 passed, but contrast at the distant camera differed. The new optical path passed independent integration and four image checks. wx26 and wx27 passed 84 frames each, including the room during the storm. Web-08 extracted, verified 54 site files, started offline, boarded and passed the browser weather desk. Complete distribution checks are still underway. [Verification](documentation/m3-room.md#weather-on-desktop).

## 2026-12-28 · M3 · Weather station and moving convective hold

Q02, Q03, Q12, Q13, Q16, Q22–24, Q30, Q33, Q36 and Q40. A seeded storm changes wind vectors, shear, the 20 Hz charge balance, launch readiness and local browser sky. A new sample, review and poll are required before release. See research/control.md for F36–F42. wx13 passed nine tests on each pilot and six browser layouts. wx14 measured fixed-state drawing at 720p. UE controls, thunder, full requalification and low-end hardware remain open. [Verification](documentation/m3-room.md#weather-desk).

## 2026-12-28 · M3 · Crew systems and independent launch objections

Q03, Q05, Q16, Q20, Q23, Q24, Q30, Q33, Q36 and Q40. Cabin switches, restraints, pressure, power and cooling now reach the station after transmission. The pilot can reply to a crew check. Its review cannot remove a separate vehicle veto. Native and Wasm passed eight tests each. The browser cleared six layouts, the live reload, hold, scrub and 11-size fit checks. Both Unreal presets passed the 58-frame seat and desk checks. The white monitor edge spill and short-screen pause occlusion reproduced and were corrected. See cd15-corrected.jpg, cd16-shots.jpg and cd9-crew-desk/phone-seat.png in artifacts/verify. The 1,346 redundant launcher PNGs are documented in [storage](STORAGE.md). The new duty is in source and the development preview, beyond the Web-07 ZIP. [Verification](documentation/m3-room.md#crew-systems).

## 2026-12-28 · M3 · Web-07 and a finite optical range

Q03, Q05, Q23, Q30, Q33–36 and Q40. The Web-07 extraction reached recovery at tick 5146158 and escape recovery at 93714. Saved games, phase starts, a 600-tick hold and a sibling scrub passed. The extracted room and desk pass at six layouts, with projector tracking independent of radio coverage. Three room files are mandatory. The shared core passed seven focused tests per target, including 13 limiting cases, and the complete native and Wasm flight. Unreal passed 46 frames on each preset. Compare the prior orbit image and new displays in [the camera report](documentation/m3-room.md#finite-tracking-camera). The assumed telescope, glare and cloud visibility remain open. [Verification](documentation/browser-week.md#web-07-from-an-extraction).

## 2026-12-28 · M3 · Real-time launch room in Unreal

Q03, Q05, Q23, Q30, Q33–36 and Q40. Mac developer player now renders an instanced training hall with 41 occupants and 203 screens and clocks. Two 44-stop desktop runs verified the shared core, receiver loss, reacquisition, cabin hold, release and cameras. The earlier 19-stop desk test passed. Median five-region image error 5.3 on both presets after a failed brightness comparison. See artifacts/ue/offscreen/room and room-low-1024x576, mh3–mh6 in artifacts/verify. Long-range optical resolution, first-entry cost, sound and packaged play remain open. [Verification](documentation/m3-room.md#unreal-room).

## 2026-12-28 · M3 · Lighting, seated operators and loss of contact

Q03, Q05, Q23, Q30, Q33–36 and Q40. Adjusted the lamp grid, indirect shading, chair and head fit against G49, F28–31. Re-exported and checked both mesh levels, six browser layouts, four timed camera runs and two contact losses. The five sample regions match within 8.9 display levels. Both rescue exports remain byte-identical. hc5 and hc6 evidence is under artifacts/verify. Unreal integration, hand detail and physical hardware checks remain open. [Verification](documentation/m3-room.md#diffuse-light-and-seated-fit).

## 2026-12-28 · M3 · Staffed launch room in Chrome

Q03, Q05, Q23, Q30, Q33–36 and Q40. The development player can enter the room from the desk with B. Six layouts passed a real crew-to-station handoff, hold and return. See `artifacts/verify/hall{4,5,8}-room`, `hall6-room-review`, `hall8-wall.log` and `hall10-*.log`. The first documentation attempt lacked the room page. Corrected and checked 48 guarded browser suites plus 40 staged web files. The temporary redundant UAT stage was verified against the preserved Mac app before reclaiming 967,495,620 bytes. Web-06 remains the tested download. [Verification](documentation/m3-room.md).

## 2026-12-28 · M3 · Web-06 rehearsal

Q03, Q05–06, Q16, Q23, Q30 and Q40. Verified the extracted survey build on 4193, including the default flight, preparation, abort, phase starts, controller inputs, reload and crew transfer. Both copies of the 34,937,809-byte ZIP passed the package check. See `artifacts/verify/{web06,b06}-*.log`, `w6-open.jpg` and `w6-return.jpg`. Consolidated 1,969 more duplicate browser captures with all paths retained. [Verification](documentation/browser-week.md#web-06-from-an-extraction).

## 2026-12-28 · M3 · Two-pad walk in Unreal

Q03, Q05–06, Q16, Q33–37 and Q40. Mac High and Low each passed 132 observations with six station readings, the walk, pause, desk handoff, return, boarding and manual save. Compared 72 walking cameras across both clients. See `artifacts/verify/fm2-{stations,small}.jpg` and `fm2-joint.log`. Consolidated 2,467 duplicate archived frames as hard links, preserving every path. After both runs, 91.744 GB including Unreal. The current Mac package predates this work. [Verification](documentation/m3-field.md#unreal-survey).

## 2026-12-28 · M3 · Ground engineer on foot

Q03, Q05–06, Q16, Q33–37 and Q40. Action 50 takes a ground engineer to either pad before boarding. The pilot resolves walking, six horizontal observations, limits, pause, recording and role transfer. Both mesh tiers passed 90,751 support samples including the documented 164 mm joint. Six headless browser profiles logged all six readings, opened the desk and returned to boarding. The walk is in the development preview on 4185. Keep Web-05 on 4192 pending a new package. Unreal field input and physical devices remain unverified. [Verification](documentation/m3-field.md#browser-and-core-evidence).

## 2026-12-28 · M2–3 · Web-05

Q03, Q05–06, Q10 and Q33–36. The local ZIP includes the seven First Pad viewpoints, work lamps, corrected wheels and the shared flight. It passed an extracted browser flight to recovery, restored starts, escape, walking, role controls and file exchange. High and forced WebGL 2 both opened from the indexed extraction. Model 62b83e9089d0. The download is in artifacts/package on the main checkout. Windows, low-end hardware and physical touch remain open. [Verification](documentation/browser-week.md#web-05-from-an-extraction).

## 2026-12-28 · M3 · First Pad work lights

Q03, Q06, Q10, Q33–36 and Q40. Three banks now light the exposed launch end according to the local Sun. Reference pedestal green was 164. Browser reached 164 and Mac 161. Both browser renderers and Mac tiers passed 31 review frames and the seven stops. The Mac perimeter is still black. The independent lamp top misses by 8.99 px. Reclaimed 442 MB of superseded export files. [Verification](documentation/m3-first.md#night-work-at-first-pad).

## 2026-12-28 · M3 · Seven First Pad views

Q03, Q05–06, Q10, Q33–36 and Q40. The player can see the exposed site in both clients. Five browser viewports, 111 Mac observations per preset and four 28-view surveys pass. Predawn work lighting is missing. [Verification](documentation/m3-first.md#unloaded-inspection-in-the-game).

## 2026-12-28 · M3 · First Pad fixed tower and open flame trench

Q03, Q06, Q10, Q33–36 and Q40. Eight held marks, the empty enclosure sweep, 84 passage rays, 56,000 terrain rays per tier and four 28-view surveys pass. F19 and F21 views expose the unloaded pedestal. Loaded motion, lighting match, ground cover and a player switch remain open. [Verification](documentation/m3-first.md#exposed-launch-end).

## 2026-12-28 · M3 · Service tower, running gear and five stations

Q03, Q06, Q10, Q33–36 and Q40. Two GLBs, 32 contacts each, a held F11/14 view, 26 silhouette landmarks per profile and four sets of 25 rendered views passed. Both 109-step Mac runs verify an unobstructed lower assembly. The tower is stationary and the launch end is unfinished. [Verification](documentation/m3-first.md#mobile-service-tower).

## 2026-12-28 · M3 · Three First Pad towers

Q03, Q06, Q10, Q33–36 and Q40. The C1 mast, support and line measurements pass in both streams. Four client profiles passed the 22-view survey and the sky patch returned to zero isolated wire pixels. The second aerial fit and low-detail contrast need work. F17–22 and the enclosure measurements are indexed. [Verification](documentation/m3-first.md#three-lightning-towers).

## 2026-12-28 · M3 · First Pad before boarding

Q03, Q06, Q10, Q33–36 and Q40. Five browser layouts including touch rotation, re-assigned controls, both Mac ground routes with 105 observations each, flight tracking, ingress and cabin checks passed. Scope is three camera positions, with launch structures and moving doors still open. [Verification](documentation/m3-first.md#visit-before-boarding).

## 2026-12-28 · M2–M3 · Transporter surfaces and hall exposure

Q03, Q06, Q10, Q33–36 and Q40. 32 faces and 24 bearing plates checked per tier. G34 P10 pivot now misses by 0.67 px. All twelve Chrome runs and both 96-state Mac drives passed. Mac High sampled wheel clipping fell from 84.9% to zero at the bend. The wheel shape and lighting are playable on the developer builds. No new downloadable build yet. [Verification](documentation/m2-carrier.md#running-gear-and-reflected-light).

## 2026-12-28 · M3 · First Pad through both players

Q03, Q06, Q10, Q33–36 and Q40. Three new survey poses passed in all 88 camera checks across Mac High/Low, Chrome WebGPU and WebGL2. Corrected solar horizon, position precision and Low shadow reach. Rebuilt and compared seven native streams after fixing the suit test. C56 P9 interior/wall reads 0.26 in Chrome and 0.40 on Mac against roughly 0.36 in the source. The lamp strips still need better contrast on Mac. Development cameras only. [Verification](documentation/m3-first.md#b7--player-registration-and-hall-lighting).

## 2026-12-28 · M2–M3 · Ground camera and First Pad integration

Q03, Q06, Q10 and Q40. After joining 091e5a8 and 36dc9e6, 90 native and 86 Wasm tests passed. Both Mac Editor presets completed the 92-frame ground script and five headless Chrome layouts passed 12 ground routes. [Checks and evidence](documentation/m3-first.md#joined-ground-verification). Direct First Pad views and the dark Mac wheel housing need attention.

## 2026-12-28 · M3 · Graded First Pad and the PSLV integration hall

Q03, Q06, Q10, Q33–36 and Q40. The exported approach and PIF pass 17,762 ground samples per tier, local canopy exclusions, 16 leaf measurements and three Blender comparisons in both tiers. A4 corrected the highest open pair in C56 and the two later aerial states. Rebuilt assets, checked both client packs and SLP rail contacts. The wide views still miss the crest. No player run on the new geometry yet. [Verification](documentation/m3-first.md).

## 2026-12-28 · M2 · Web-04d rollout camera

[Commands and setup](documentation/m2-ground-optics.md#web-04d--rollout-wheel-view). Local evidence under artifacts/bogie. Main and pad matched f42a5ab before the new First Pad work. Left the active worktrees alone.

- Verified Web-04, rebuilt both pilots and effects, restaged the verified Web-04 exports and terrain, retained prior generated inputs and ran `python3 tools/web_inputs.py` on all 35 files. The old view failed 168 foreground rays on Low (red.log). The first move crossed service hardware (try.log). New native and Wasm dumps matched for 159 snapshots. Both levels passed 471 centre rays plus wheel and framing checks. The camera projection suite passed 2,355 cases. The full yard run recovered at tick 5781828 with 441 events and four restores matching (continuous.log).
- Web-04b showed a covered hub at 320 × 568. The projection test caught the tyre below the controls (phone-red.log). Web-04c cleared the wheel but its sound caption still covered the rail (caption-red.log). Port 4190 failed Node fetch with bad port. Used 4191. Ran `python3 tools/package_web.py Sitara-Web-04d` and extracted the 32,640,442-byte ZIP. Verified 48 indexed files, both startup paths and 12 ground scenarios across five layouts. See package-04d.log, ground-04d.log, rollout-comparison.jpg and portrait-comparison.png.
- Repacked the seven meshes via desktop_data.pack and recovery using the same web terrain buffers, retained earlier desktop data and restored the two missing generated Grove assets. Ran `python3 tests/desktop_data.py`. The editor built. After the first capture the verifier could not find hall_lighting. Built that CMake target and verified the retained High run, then ran Low. Each passed 92 observations, 70 camera poses, 2,484 components and independent save restore. Inspected mac.jpg. See ue-verify.log and ue-low.log.
- Ran `ONLY=gpu,gl FLIGHT=../.local/crew-loop/artifacts/check-04/flight/native ART=../artifacts/bogie/return-04d BASE=http://127.0.0.1:4191 node test/return.mjs` from web on the final extraction. Both the WebGPU pad start and the WebGL 2 entry restore reached crew recovery at tick 5146158, with replay and flight report checked. Inspected complete.jpg and both comparisons.
- Storage including Movies/Sitara measured 88.178 GB with 68.12 GB free. Real phone and Windows tests and the updated Mac standalone remain open.

## 2026-12-28 · M3 · First Pad approach and separate hall cameras

Q03, Q06, Q10, Q34–36 and Q40. Five satellite dates, two different campaigns, a film and technical documents F09–F16 added. Reproduced a false fit before construction in flp-archive-red.log. The new whole-corridor check rejects that date and three synthetic controls. 2019, 2023, 2025 and 2026 fit radii from 261.9 to 266.9 m. Held ground residuals reached 5.84 px in C56 P10 and 6.58 px in C60 image 6. The door seams and roofline study remains provisional. See flp-history, flp-photos and flp-pose-final in artifacts/verify. Repeated tools/site_data.py --compare --output build/flp-compare. Both terrain and stand binaries and site.json matched Web-04 byte for byte. First grade, quiet hours and kit passed. No new flight hardware, terrain or buildings at this checkpoint [Verification](research/first-pad.md#comparing-the-two-aerial-views).

## 2026-12-28 · M2 · Web-04 and the matching Mac ground tour

Q03, Q06, Q10, Q33–36 and Q40. Two extractions checked the 48 indexed files. The full native and Wasm missions recovered at tick 5146158, the escape at 93714. All 12 extracted Chrome suites passed, including the scheduled return and manual file checks. Both Mac editor presets passed 92 observations. See the launch commands, comparison frames and logs in the linked record. Web-04 on port 4188 uses separate storage. Windows, an updated Mac package and physical low-end hardware remain open [Verification](documentation/m2-prepared.md#web-04--long-western-arms).

## 2026-12-28 · M2 · Longer western platform arms in the core lift

Q03, Q06, Q10, Q33–36 and Q40. Rechecked R07 and R13. The repositioned guides and reversed swing leave all four pins and six stack directions clear at the positive G05 corner. In artifacts/verify, inspected ten g05-final Blender frames and hall-change.jpg. Withheld brace errors fell from 10.88% median to 2.14% High, still outside target. Run the registered comparison, then repeat CTest, tools/assets.py, tests/yard_scene.py and tools/web_data.py with both pilots. r4-ctest and r4-wtest passed 90 native and 86 Wasm tests. r4-sweep checked each GLB rotation, minimum lower bound 0.1981 m. r4-sight checked 471 centres per tier. The previous browser data failed r4-stale as intended. r4-ready passed the 35 regenerated inputs. This evidence does not verify new gameplay or photometry [Verification](documentation/m2-platforms.md#registered-comparison).

## 2026-12-28 · M2 · Flight reports, inspection and replay on the assembly build

Q03, Q06, Q10, Q24, Q33–36, Q39 and Q40. Verified the Web-03b source tag at 48bc424. Two keyboard checks now exercise native range focus first and tab out before using flight shortcuts. Passed browser replay against Mac captures, mission control, failed inland escape, attitude, radio, transfer and recovery. Separated the escape propellant row from peak pressure in the Mac report. The regression saw eight lines before the correction and nine after, on both presets. [Verification](documentation/m2-prepared.md#inspection-branch-recovery-and-the-report).

## 2026-12-28 · M2 · Web-03b plays assembly, rollout and loading

Q02–06, Q10, Q19, Q24, Q33–36, Q39 and Q40. Native and Wasm matched through crew recovery at tick 5,781,828 with 441 events from ground work. All 90 native and 86 Wasm tests passed. Fixed a blocked High bay view, replay Home and small button targets. Extracted Web-03b passed startup, 12 ground routes across five layouts, recording transfer, playback, keyboard, gamepad samples and resumed walking. Six further browser routes passed through escape, recovery, phase starts, ingress, walking and checkpoints. Found and fixed a one-ULP difference after Mac replay. Repeated 92 observations and 70 camera poses per tier. A guard and foreground column still conflict with G05. [Verification](documentation/m2-prepared.md).

## 2026-12-28 · M7 · Defer the unattended browser checks

Q03 and Q39. The shared Playwright launcher checks quiet hours before suite setup and immediately before starting muted headless Chrome. Nine Python deferrals, the 44 suite imports and syntax passed. The real hold blocked the launcher module before Playwright loaded. No browser was opened. The allowed path awaits expiration. [Verification](documentation/browser-week.md#unattended-browser-checks).

## 2026-12-28 · M3 · First Pad registration and shared foundation

Q03, Q10, Q12, Q33, Q34, Q39 and Q40. F01–F08 distinguish the original enclosure from the later integration and transfer system. `tests/first_survey.py` locates G19 on both built meshes and checks two 10 m Copernicus scenes. `tests/first_grade.py` found a 0.335382 m High–Low gap inside the existing nominal grade. `--recipe` passes after a two-row constraint. Old exports still fail. The complete export, ground clearance, cost and visual checks are queued for after quiet hours. No First Pad structures or launch are claimed. [Verification](research/first-pad.md).

## 2026-12-28 · M1 / M2 · Local key profiles and tap movement

Q03, Q04, Q28, Q30, Q33, Q36, Q39 and Q40. `node --experimental-strip-types web/test/keyboard.mjs` and `web/test/walking-input.mjs artifacts/verify/works-pilot` passed. The real pilot reached the lift at 121, landing at 601 and hatch at 757. The corrected rebinding check asserts a full second from 20 to 40. Single-worker TypeScript, two browser script syntax checks and the gamepad and inspection camera checks passed. Screen layouts and input on a running browser are still queued under quiet hours. [Verification](documentation/m1-controller.md#keyboard-and-tap-movement--28-december).

## 2026-12-28 · M1 / M2 · Browser controller and inspection zoom

Q03, Q04, Q28, Q30, Q33, Q36, Q39 and Q40. `node --experimental-strip-types` passed the controller, walking and inspection checks with a native walking tape and the actual Three.js camera. A 300-sample stick sweep issued 91 headings within one tick before correction, then one. Both triggers now need to return to rest. Zoom-in from 50 m now moves to 43.10 m instead of 58 m. The Playwright route passes syntax checking only. Single-worker TypeScript and `python3 tools/check_kit.py` pass. No browser, physical controller, audio or GPU during quiet hours. [Verification](documentation/m1-controller.md).

## 2026-12-28 · M1 / M2 · Stop a recorded walk on live handover

Q03, Q04, Q28, Q30, Q33, Q34, Q36 and Q40. `node --experimental-strip-types web/test/walking-input.mjs artifacts/verify/works-pilot` reproduced a 1.4 m drift with no key after restore. The new binding sends one stop and passed replay isolation, pause, keyboard, pointer cancellation, blur, simultaneous inputs and lift checks with real pilot state. TypeScript and kit passed. Kept the [canopy study](https://github.com/Arkane-o7/Project-Sitara/tree/28838e577a0fda20dea474f7c0cabe086f652251) isolated. Browser, Wasm, physical input and camera checks pending. [Verification](documentation/m1-ingress.md#on-foot-continuation--28-december).

## 2026-12-28 · M2 · Distinguish line spread from projected skirt size

Q03, Q04, Q09, Q24, Q28, Q33, Q34, Q36, Q39 and Q40. Ran `python3 -Werror tools/cluster_projection.py --check artifacts/verify/projected-recheck.json` on retained High and Low runtime vertices. The original 17.96° cluster misses late held-out outlines by up to 56.6 px. Changing spread in the projection gives a best median of 2.24 px at 63.4 s with 8.46 px worst error. Scaling the chord alone conflicts with the independent side photos. Reproduced all 36 results byte for byte. Added P50–51. Camera, actual line length, temporal dynamics, gameplay recheck and visual acceptance remain open. [Verification](documentation/m2-flyout.md).

## 2026-12-28 · M2 · Reject mixed browser builds

Q03, Q04, Q09, Q24, Q33, Q34, Q39 and Q40. The previous 35 filenames passed with obsolete modules. The new checker identifies the outdated pilot, missing effects, credits and 13 assembly parts. Registered High and Low stand layers agree. Isolated tests rejected interrupted and mixed copies. The full positive path awaits new exports, rebuilt modules, extraction and gameplay. [Verification](documentation/browser-week.md#input-and-extraction-checks--28-december).

## 2026-12-28 · M2 · Portable browser flight recordings

Q03, Q04, Q24, Q33–37, Q39 and Q40. Added a local file picker, download controls and a view of earlier model recordings. The new reader preserved 12 ground and legacy recordings byte for byte. The native and previous WebAssembly pilots restored the held lift and transporter brake. Malformed data, damaged checksums, archival collision and write failure checks passed. Browser and desktop file interactions remain open. [Verification](documentation/m2-flight-files.md).

## 2026-12-28 · M2 · Browser package tools on the ground branch

Q03, Q04, Q24, Q33, Q39 and Q40. Integrated the main checkout at ae8968f into feature/pad-readiness. Both revisions of the progress and change records are retained. The standard and Low launchers, lab renderer selection and page return changes are in this branch. Compared the 51 files of Web-02 with the tested extraction and local bundle in the main checkout. Both agree with the 27,535,494 byte archive. See artifacts/verify/web-02-recheck.log. Single-worker TypeScript, kit, script syntax and the name and size check for 35 staged web inputs passed. The old staging directory passes that last check with stale models. No fresh builds or gameplay runs during quiet hours. [Verification](documentation/browser-week.md).

## 2026-12-28 · M2 · Return to an equipment decision

Q03, Q04, Q19, Q24, Q33–37, Q39 and Q40. The former Pad label omitted the current job. The pilot now retains the exact command prefix before starting each operation. Verified all 17 releases and eight full restores, plus rejection during replay. The extended 92-observation input run passed both native paths and the web transform checks. Rebuilt player checks are pending. [Verification](documentation/m2-checkpoints.md#before-the-equipment-starts).

## 2026-12-28 · M2 · Light on the assembly work levels

Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40. Fit a shared four and nine source interior to R18 and R19 analogues. Independent open-plane level means 304 to 344 lux. Checked 104 fixture corners using existing roof and west GLBs and the new east recipe, 471 camera positions and 12,246 web transforms. The old export fails the first east test as expected. Actual brightness, UE and WebAssembly runs remain open. [Verification](documentation/m2-bay-light.md).

## 2026-12-28 · M2 · Ground controls, saved stop and reversible camera

Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40. The native pilot matched 88 observations across direct and bounded time advances, with 24 events on their exact ticks. A braking carrier still moved at seven seconds and came to rest at tick 22027. Handover occurred at 621007. The Three.js routines passed 231 camera and 8,280 component checks against the authoring pivots. All eight corrupted copies were rejected. Added the isolated UE controller sequence and both lens restoration paths. Their live behavior, UE compilation and current exports await quiet hours. [Verification](documentation/m2-ground-input.md).

## 2026-12-28 · M2 · Interrupted upper-stage fill and residual mist

Q02–04, Q06, Q09, Q10, Q19, Q33–37, Q39 and Q40. The second discharge inherited 37.112 s of cumulative loss at 0.05 s of fresh vapour. It now follows the actual wet samples. Five saves survived seek and sliced restore. 18,432 pilot intervals, 36 cloud counts, 144 receiver paths, 36,864 transferred bits and 9,623,552 midpoint and boundary checks passed. Repeated both pilot walks natively. The 159 poses, camera checks, 44-state run, starts and web types passed. Full builds, Wasm comparison, actual visuals and listening remain pending during quiet hours. [Verification](documentation/m2-vent.md).

## 2026-12-28 · M2 · Opposing access platforms on six levels

Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40. Corrected guide count, arrangement, start elevation and stowed layout. Level two follows the pilot during the liquid-core and upper-stage approaches. The two recipes passed 361 angles per moving part and 1,521 sightlines each. The vehicle exports alone passed 165 sights each. Three starts, 2,355 camera projections, command grid and web types passed. Existing pad assets predate the change. Matched renders, whole bay visibility and both players still require verification. [Verification](documentation/m2-platforms.md).

## 2026-12-28 · M2 · Bridge, lifting frames and cable motion

Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40. The isolated pilot checked 880 cable pairs across 55 load states. Both recipe tiers agreed on ten pivots. Fixed the tower collar clearance and the two broad lid sightlines. Web transforms passed 321 forward and reverse cases on the authoring pivots. The G05 beam fit now gives at most 7.03 px residual on four calibration pins. Both old hall meshes obstruct all six trial rays at either fitted camera corner. The old pad has no moving cable geometry. Exports, live players and registered renders remain pending during the hold. [Verification](documentation/m2-hoist.md).

## 2026-12-28 · M2 · Ground optics and integration geometry

Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40. Repositioned blocked lenses and retested 471 sightlines in each exported tier. The web optics passed 2,355 CPU projections and desktop lens conversion passed. A separate fit of G05 against the real GLB hardware gives 9.26 px median and 21.49 px peak on seven High checks. This is preliminary. No registered render or live player was run during the hold. Browser flow test added, syntax checked only. [Verification](documentation/m2-ground-optics.md).

## 2026-12-28 · M2 · Three live preparation starts and the engineer controls

Q02–06, Q09, Q10, Q16, Q19, Q24, Q33–37, Q39 and Q40. Three candidate sessions matched the uninterrupted native command route including saves and handover at tick 620242. Fixed a rejected mid-withdrawal handback at tick 310910. The isolated panel test compared actual commands and readings. Checked 152 enabled web choices against 44 native snapshots, desktop controller increments and 180 button targets. Single-worker TypeScript passed. The hold continues. Both player interfaces are source only until rebuilt and exercised. [Verification](documentation/m2-ground-starts.md).

## 2026-12-28 · M2 · Moving assembly and load accounting

Q02–06, Q09, Q10, Q13, Q19, Q24, Q28, Q34, Q36–37, Q39 and Q40. The core reports 33 independent ground transforms and the actual charge on the hook. Ground vent effects now wait for vapor loss. Small native checks passed 44 states. Node verified 2,904 pad poses per tier using the client logic. The 1,408 tread contacts per tier exposed a 9.594 mm Low gap. Increased just the tread resolution. New export, Wasm and game tests are deferred during quiet hours. [Verification](documentation/m2-carrier.md#moving-the-exported-parts--28-december).

## 2026-12-28 · M2 · Pedestal seating and empty return

Q02–04, Q06, Q09, Q10, Q19, Q33–37, Q39 and Q40. Revised the deck datum from the G34 photo fit, gave the fixed channel and mobile pedestal separate meshes and added four working truck poses. The command pilot brakes and withdraws the unloaded transporter. Both cores agree through 441 events and recovery. Both seated builds passed launch and the walk. The final Low Unreal probe and refreshed terrain survey remain open after quiet hours began. [Verification](documentation/m2-carrier.md).

## 2026-12-28 · M2 · Browser delivery week

Q03, Q04, Q09, Q33, Q39 and Q40. Browser first for the owner's seven-day deadline. [Runbook and checks](documentation/browser-week.md). Current playable rehearsal is `artifacts/package/Sitara-Web-02.zip` (27,535,494 bytes). Keep the untested parts of M3–M8 open.

- Cooked `python3 tools/package_game.py --output artifacts/package/mission-4c7c3b5` from 4c7c3b5 and repeated with `--verify-only`. Ran `python3 tools/desktop.py --packaged --archive artifacts/package/mission-4c7c3b5 --offscreen --mute` separately with `--rescue-test` and `--escape-test`. Passed 45 recovery views and the escape check with 41 states, 119 events, all three transfers, replay and report. Inspected rescue-44 and escape-39 in artifacts/package/checks/mission-4c7c3b5/offscreen. Mac Development only.
- Ran the linked mission and abort commands into artifacts/week-one/flight and escape. Compared native and WASM at tick 5146158, including all events, commands and four fresh restores. The pad exercise also agreed through tick 93714. Logs at artifacts/week-one.log and artifacts/week-one/abort.log.
- Ran `python3 tools/package_web.py Sitara-Web-02`. Unzipped to artifacts/week-one/unpacked, started the extracted Low launcher with `--no-open` and compared all 51 files to the ZIP and local folder. Verified module and WASM types, duplicate name and port handling, and no directory listing. Web-01 failed the forced WebGL lab assertion. With Web-02, `node test/package.mjs` passed ordinary Chrome startup, lab, Back and boarding on both graphics paths with off-site requests blocked. See artifacts/week-one/start2.
- Ran web/test/escape.mjs on four layouts and return.mjs on eight with the extracted build. Full WebGPU flight, WebGL 2 entry through receipt, touch recovery, orbit cancellation, report layout and replay passed. Logs in artifacts/week-one/browser-escape.log and return2.log. Captures under escape2 and web2. Inspected the title, lab, pad, escape, parachutes and deck. Kept five 1920×1080 browser captures in Movies/Sitara/2026-12-28-Browser-Flight. Launch in Cinematic with U to hide the HUD at ticks 800, 1300, 3000, 6200 and 17000.
- Ran `python3 tools/check_kit.py` and `python3 tools/storage.py --include ~/Movies/Sitara`. Counted 83.978 GB including Unreal, 49.62 GB free. No physical phone, entry-level PC, Windows, Linux, alternate browser, Shipping or full Mac continuous run verified here. Pad branch assets await integration.

## 2026-12-28 · M2 · Fitted recovery suits on the current site

Q03, Q04, Q09, Q19, Q24, Q28, Q36, Q39 and Q40. Integrated the chest and harness revision from 4c7c3b5. All six masks failed on old meshes and passed on new ones. Compared 45 states per profile across two Unreal and four browser runs. Rechecked the six transfer orders and the terrain and wheel contact. The projecting valve can occlude the flag in oblique views. [Verification](documentation/m2-crew-yard.md#jacket-fit-in-the-graded-route-build).

## 2026-12-28 · M2 · Two integration halls, exit and rail grade

Q02–04, Q06, Q09, Q10, Q19, Q33–37, Q39 and Q40. Checked a second roof against both campaign views, corrected the original VAB position, rebuilt seven gate levels, removed two exit obstructions and kept the full junction level. Tested all 32 wheel loci at 4,019 stations per tier. Fixed the loss of web ground detail at orbital offsets. Reran all 157 core tests, continuous mission, two direct flights and abort, eight starts, editor imports, 19 survey views per profile, browser lab, walk, phase chooser and three held-count profiles per backend. WebGL 2 submission cost increased. SVAB still exceeds the photographic error limit. [Verification](documentation/m2-bay.md).

## 2026-12-28 · M2 · Ground rehearsal through crew reception

Q03, Q04, Q09, Q19, Q24, Q28, Q36, Q39 and Q40. Integrated d69c247 into the ground checkout. All 157 core tests passed. Reran readiness through recovery, ordinary flights, abort and all starts. Inspected Unreal at two settings and four browser profiles after pose checks. [Verification](documentation/m2-crew-yard.md).

## 2026-12-28 · M2 · Follow both rail approaches

Q03, Q04, Q06, Q09, Q10, Q33, Q34, Q36, Q37, Q39 and Q40. The native and WebAssembly rail and readiness checks passed. Tested 4,019 transporter positions and 27,251 ground samples per quality level. Replaced the misplaced VAB exclusion and retested both site meshes and tree contact. The command rehearsal reached recovery again. [Verification](documentation/m2-track.md).

## 2026-12-28 · M2 · Chest markings and harness

[Revision 6](documentation/m2-transfer.md#chest-markings-revision-6) fixes cloth cutting across the tricolour, original emblem and equipment. Proof in `artifacts/badges`.

- Rebuilt both recovery meshes using Blender 5.1.2 with `--python blender/rescue.py -- artifacts/badges/parts`. Updated build/assets, build/web-data and both Unreal packs. `python3 tests/chest_fit.py artifacts/visor/parts` rejected the earlier exports. The same check passed on build/assets. Repacking via desktop_data.recovery ran the new check and produced byte-identical results to the tested STRMs. See regression.log and guard.log. The complete authoring and web data pipelines were not rerun.
- Ran `python3 tests/desktop_data.py`, launch_boat.py and well_mesh.py on build/assets. Ran visor_fit.py and glove_fit.py with build/native/pilot and build/assets. Ran crew_fit.py and deck_fit.py with build/native/pilot and artifacts/badges/parts. Both tiers passed all six transfer orders. Minimum sampled hatch margin 36.66 mm, closest neighbour 25.51 mm and no rack hits. See crew.log and deck.log.
- Ran `npm --prefix web run build` and web/test/rescue.mjs on local web/dist with BASE on 4278. All four layouts passed 45 views and 21 commands each. Inspected 18 close-ups and survey views 14 and 15. Ran `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720` and repeated with `--low --size 1024x576`. Both matched all 45 pilot views. Inspected Unreal-high.png and Unreal-low.png. Standalone packaging, night and physical low-end performance remain untested. Storage after verification was 81.71 GB including engine and social output with 53.40 GB free.

## 2026-12-28 · M2 · Closed recovery visors

[Revision 5 fit, evidence and limitations](documentation/m2-transfer.md#recovery-visor-revision-5). Rebuilt both tiers with Blender 5.1.2 using `--python blender/rescue.py -- artifacts/visor/parts`. Refreshed build/assets, build/web-data and desktop_data.recovery. Evidence is local under `artifacts/visor`.

- Ran `python3 tests/visor_fit.py build/native/pilot build/assets` on the first export. The new 5 mm check failed. Retested the final export in `artifacts/visor/parts` after correcting the corner splits. All six lenses passed. See visor-test.log and visor-fixed.log. Ran crew_fit.py and deck_fit.py with the native pilot across all six orders. Minimum hatch margin 36.66 mm, no rack hits and 25.51 mm to the nearest neighbouring passenger or carriage. The final diagonal change leaves the swept vertices unchanged. See final-crew.log and final-deck.log. Also passed `python3 tests/desktop_data.py`, `python3 tests/launch_boat.py build/assets` and `python3 tests/well_mesh.py build/assets`.
- Ran `SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials --mute`, `python3 tools/desktop.py --build` and `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720`. Repeated with `--low --size 1024x576`. Both matched the pilot at all 45 views. Inspected frame 44 in both.
- Ran `npm --prefix web run build` with the existing bundle size warning. From web with web/dist served on loopback, `BASE=http://127.0.0.1:4198 ART=../artifacts/visor/rescue node test/rescue.mjs` passed 45 views and 21 commands each on WebGPU, WebGL 2 and two touch layouts. Inspected matched close-ups, the 240-frame 1600 × 900 clip and the Blender study from `--python blender/suit_study.py -- artifacts/visor/Sitara-visor.png 2400 32`. Night recovery, physical low-end performance and standalone packaging remain unverified.

## 2026-12-28 · M2 · Receiving motion and resting gloves

[Revision 4 geometry, motion and captures](documentation/m2-transfer.md#receiving-motion-revision-4). The three occupants now move their heads, forearms and knee panels. Replay uses the existing simulation time. The seat and pressure logic are unchanged. Local proof in `artifacts/suit-v4`.

- Ran `cmake --build build/native --target pilot` and `cmake --build build/wasm --target pilot` in the SDK shell. Rebuilt Blender `blender/rescue.py`, refreshed the STRM recovery packs with `desktop_data.recovery`, updated the browser assets and ran `npm --prefix web run build` with the existing bundle warning. The new suit_motion and glove_fit tests failed before implementation and tuning respectively. Both passed after corrections. See red.log, glove-red.log, motion.log and glove.log. Both tiers passed tests/crew_fit.py and tests/deck_fit.py on all six orders. See crew-final.log and deck-final.log. Ran tests/launch_boat.py, tests/well_mesh.py and tests/desktop_data.py successfully.
- Rebuilt the native egress target. `ctest --test-dir build/native --output-on-failure -R '^(recovery_scene|transfer_air|egress_api|recovery_records)$'` passed 4/4. `python3 tests/egress.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore` passed. See restore.log, checks.log and parity.log. Compared 45 original snapshots to the previous pilot from 7fdaf6e.
- Ran `python3 tools/desktop.py --build`, then `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720` and repeated with `--low --size 1024x576`. Both passed all 45 actor checks. From web with web/dist on loopback 4198, `BASE=http://127.0.0.1:4198 ART=../artifacts/suit-v4/rescue node test/rescue.mjs` passed 45 views and 21 commands per configuration on WebGPU, WebGL 2 and two touch sizes. Checked the matched browser views, Unreal frame 44 on both tiers and the 240-frame browser clip. Face and finger animation, night review, low-end hardware and a new standalone archive remain open.

## 2026-12-27 · M2 · Carry the assembled vehicle through recovery

Q03, Q04, Q05, Q06, Q09, Q10, Q16, Q19, Q24, Q34, Q36, Q37, Q39 and Q40. Manual and delegated routes agree at 29,350.50 s. A brake and pump hold moved handoff to 29,550.70 s. All three people recovered after a daylight splashdown. Native and WebAssembly match on 432 events and 477 observations. Verified 78 and 77 tests respectively, plus eight starting states. The ground commands are available in the pilot. Both 3D scenes still need this sequence. [Verification](documentation/m2-yard.md).

## 2026-12-27 · M2 · Compare the Sriharikota tree line

Q02, Q03, Q04, Q09, Q10, Q33, Q34, Q35, Q36, Q37, Q39 and Q40. Shared 15,866 / 6,899 clumps in Unreal and the browser from A08, A38 and A45. Tested terrain contact, independent date, shore, 15 lenses and times per profile, hold and escape, branch, retry, route and camera probes. Compared three ISRO views. All twelve short browser pacing runs averaged 60 fps on M4 Max. The lower photo and actual modest hardware remain open. [Verification](documentation/m2-groves.md).

## 2026-12-27 · M2 · Keep the receiving deck visible

Q02, Q03, Q09, Q16, Q24, Q30, Q36, Q39 and Q40. Both Mac tiers and seven completed browser layouts showed the crew above the readings. Tested report and replay after recovery and exact return to the original flight. Extended escape probes agree with 41 pilot states and all 119 events. [Verification](documentation/m2-receipt.md).

## 2026-12-27 · M2 · Fly the registered launcher with the revised recovery crew

Q02, Q03, Q04, Q09, Q10, Q11, Q19, Q30, Q34, Q35, Q36, Q37, Q39 and Q40. Rebuilt both vehicle and transfer rigs, checked STRM 3 and exercised all six seat orders. Verified 45 recovery views on each Mac tier, four browser layouts, live escape and 93 physical anchors. Both flight logs obscure a face in the final view. Review remains open. [Verification](documentation/m2-crew-merge.md).

## 2026-12-27 · M2 · Register the pedestal and launch attitude

Q02, Q03, Q04, Q06, Q09, Q10, Q11, Q13, Q15, Q19, Q24, Q34, Q36, Q37, Q39 and Q40. Two independent Sentinel-2 passes support a 45° corridor. The release, cameras, access route and sound now share that angle. The original canopy crossing reproduced at both levels and cleared after registration. 75 native and 74 WebAssembly checks, both return profiles and all eight phase starts passed. Mac and browser probes agreed with 93 pilot positions. Inland vegetation still disagrees between clients. [Verification](documentation/m2-registration.md).

## 2026-12-27 · M2 · Revisit the escape decision

Q01, Q03, Q04, Q09, Q10, Q16, Q20, Q24, Q34, Q36, Q37, Q39 and Q40. Both Mac presets and all four Chrome layouts reached the ordinary inland contact, canceled a retry, launched a new branch and restored all 65 original events. Native 75/75, WebAssembly 74/74, water recovery and replay passed. Confirmed a separate tower intersection in both canopy meshes. Registration remains open. [Verification](documentation/m2-inland.md).

## 2026-12-27 · M2 · Moving jets, microphone paths and twilight

Q02, Q03, Q04, Q06, Q08, Q09, Q11, Q16, Q20, Q22, Q24, Q34, Q36, Q37, Q39 and Q40. All 13 outlets follow the live bodies. Corrected the silent upper pulse, interrupted wake, shadowed shroud and a subsequent overexposure. Logged 845 effect samples per tier. Native 75/75, WASM 74/74, matching abort tapes and 35 live states in both Mac profiles. Four Chrome layouts, Mac sound, browser worklets, replay and the ordinary launch regression passed. Particle brightness and acoustic levels remain estimates. [Verification](documentation/m2-escape-light.md).

## 2026-12-27 · M2 · Moving escape lattice and revised flight references

Q02, Q03, Q04, Q06, Q08, Q09, Q11, Q19, Q22, Q24, Q34, Q36, Q37, Q39 and Q40. Corrected 50.02° to 31° after H05 and H07, added the pitch outlet, two dampers per fin and moving pressure area. Found hatch, hinge and bore interferences and corrected the feet. Both resolutions passed 91 angles, 46 live positions and 845 wing poses. Native 75/75, WASM 74/74, three identical flight logs and all eight starts. Mac High and Low matched 35 live states and 119 events, before the final internal seat change. Corrected exports and Chrome four-profile escape pass. Chrome return, rescue, descent, wings, daylight and radio passed. Mac repeat, exhaust, audio placement and shadow visibility remain open. [Verification](documentation/m2-grids.md).

## 2026-12-27 · M2 · Escape command, hold and three-seat recovery

Q03, Q04, Q05, Q06, Q08, Q09, Q16, Q19, Q20, Q22, Q24, Q30, Q36, Q37, Q39 and Q40. P → 8 starts five live commands and holds at T−7 s. N and two confirmations fire the escape system on internal power. Fixed one stale ground power sample and false steam from the restrained launcher. Native 75/75 and WASM 74/74. Matching flight tapes through 16 guarded transitions, splashdown and 3/3 receipts. Restored both sides of the decision and the inland failure. Chrome passed the escape route on two renderers and two touch layouts. Mac development passed both profiles, 35 flight states and all 121 events each. Fins, plume, sound and dark shroud still open [Verification](documentation/m2-escape-controls.md).

## 2026-12-27 · M2 · Pad departure and fairing fit

Q03, Q04, Q06, Q08, Q09, Q22, Q24, Q34, Q36, Q37, Q39 and Q40. Built the first pad escape in the real core. Corrected the thrust and support transition, double pitch event and a moving ring which clipped stowed panels in 39 poses. The new high and low geometry passed the sweep. Conservative wing margin above 15 mm on the pad case. 74 native and 73 WASM checks passed including nine pressure, wind and timing runs. Rehearsal impact 228.30 s at 8.765 m/s. Still air and onshore wind reached land. Both ordinary missions and all four restores match across engines. API, control desk, local retrieval after escape and visuals still to check. No claim of a delivered interactive abort. [Verification](documentation/m2-pad-escape.md).

## 2026-12-27 · M2 · Motor charges and physical jettison

Q03, Q04, Q06, Q08, Q09, Q22, Q24, Q34, Q36, Q37, Q39 and Q40. Applied the H13 static loads and corrected the folded area from 47,878 and 26,598 exported triangles. Simulated the detached motor and reserve. Repaired north wrap in the boat's helm dial. 72 native and 71 WASM tests passed. Both complete flights matched, plus seven starts, browser return and continuity, Mac probe and both Mac chase profiles. Full Mac controller rerun in progress. No new packaged build. [Verification](documentation/m2-jettison.md).

## 2026-12-27 · M2 · Escape reserve comparison and stern visibility

Q03, Q04, Q06, Q09, Q22, Q24, Q34, Q36, Q37 and Q40. Compared an 8.6 t escape allocation against the original ascent at fixed stack mass. Updated the normal transfer, release tracking, recovery inputs and actual gate occultation. 71 native and 70 WASM tests, both recorded flights and seven starts passed. The Mac return proof matched 117 points and 383 events including pause and resume. Browser returns passed five layouts. The later H13 qualification table rules out 2.1 t total reserve for powered escape. Keep this branch comparison out of main. Previous recovery-world main and playable tag verified. [Verification](documentation/m2-escape-mass.md).

## 2026-12-27 · M2 · Pressure garment revision 3

[Model review and reproduction](documentation/m2-transfer.md#pressure-suit-revision-3). Compared against the prior matching survey views, G115–119 and the supplied studio benchmark at approximately 350 pixels of figure height. The new pattern changes folds, webbing, fasteners, waist, arm equipment, knee panels, leg laces and soles. The closed, dark shield and relaxed stance are exclusive to the Blender studio. The in-game dry transfer retains visible faces and fixed upper-body poses.

- Local evidence in `artifacts/suit-v3`. Ran Blender 5.1.2 with `--python blender/rescue.py -- artifacts/suit-v3/parts`. Ran `python3 tests/crew_fit.py build/native/pilot artifacts/suit-v3/parts` and `python3 tests/deck_fit.py build/native/pilot artifacts/suit-v3/parts`. Six orders passed on both tiers in crew.log and deck.log. The source-index re-export had identical binary data, mesh descriptors and accessors. Refreshed both development clients. Ran `python3 tests/launch_boat.py`, `python3 tests/well_mesh.py` and `python3 tests/desktop_data.py`. The packet test failed on the old format and passed after the STRM 3 recovery pack and fabric shading update.
- Ran `python3 tools/desktop.py --build` then `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720` and again with `--low --size 1024x576`. Each agreed with 45 native views and actor positions. See ue-high.log, ue-low.log and Unreal.png. After `npm --prefix web run build` and the existing chunk warning, served web/dist on loopback 4198. In web ran `BASE=http://127.0.0.1:4198 ART=../artifacts/suit-v3/rescue node test/rescue.mjs`. All four browser configurations passed 45 views and 21 commands. Compared compare-game.jpg, fitted-15.jpg, the deck view and both Unreal frame 44 captures. No timing, night, standalone or physical Windows test.
- Rendered the full body with `blender/suit_study.py` and the settings in the review. The initial camera was sideways in the suit frame. Corrected the up vector, deck edge, tread shape, sleeve lines and helmet coverage. Local studio output is separate from the web and Unreal captures. Verified Sitara-study.mp4 with ffprobe at 720 × 900, 24 fps, 96 frames. Inspected the first, middle and last frames. The 1728 × 2160 still and clip stay outside Git.

## 2026-12-27 · M2 · Recovery crew and receiving deck revision 2

[Visual review and measurements](documentation/m2-transfer.md#receiving-deck-revision-2). Rebuilt the seated figures, two attendants, carriages and platform details. Fitted the original gear around a CC0 neutral head subset. Kept the simulation and tested clearance thresholds unchanged. Training analogy only. Face and hand poses are fixed and the materials still need work.

- Ran Blender 5.1.2 on `blender/rescue.py` into `artifacts/suit-v2/parts`. Ran `python3 tests/launch_boat.py artifacts/suit-v2/parts` and `python3 tests/well_mesh.py artifacts/suit-v2/parts`. Both tiers passed. Ran `python3 tests/crew_fit.py build/native/pilot artifacts/suit-v2/parts` and `python3 tests/deck_fit.py build/native/pilot artifacts/suit-v2/parts`. Six orders per tier passed. See `crew.log`, `deck.log`, `compare-deck.jpg` and `compare-suit.jpg` in `artifacts/suit-v2`.
- Refreshed the recovery assets under build/assets, build/web-data and desktop/Content/FlightData using the Blender outputs and `desktop_data.recovery`. Ran `npm --prefix web run build` with the existing bundle size warning. Served web/dist on loopback 4198. From web, `BASE=http://127.0.0.1:4198 ART=../artifacts/suit-v2/rescue node test/rescue.mjs` passed 21 commands and 45 images each for WebGPU, WebGL 2 and both touch sizes.
- Ran `python3 tools/desktop.py --build`, then `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720` and again with `--low --size 1024x576`. Both runs agreed with all 45 native pose checks. Reviewed `artifacts/ue/offscreen/rescue/rescue-44.png` and its Low counterpart in rescue-low-1024x576. No fresh standalone archive, Windows hardware, frame-time or night visual test in this pass. `python3 tools/check_kit.py` passed.

## 2026-12-27 · M2 · Automatic recovery checkpoints

Q03, Q04, Q08, Q09, Q22, Q24, Q27, Q30, Q36, Q39 and Q40. J on Earth opens local live and pre-transition recordings. The manual slot survives rotation and the crew and event history come back at the original tick. CTest passed 71 native and 70 WASM. Protected and baseline flights agreed through 282488 and 5148587. The 18 boundary files matched byte for byte on each flight. Fresh processes resumed at all 18 daylight transitions, two on day three. Verified three browser sizes and Mac High and Low, including an interrupted write and a damaged entry. The first menu order broke upward shortcuts. Grouped save choices and reran the recording and replay suites. Both 48-frame file suites, both 50-frame replay suites and 51 browser replay views passed.Power loss, packaged Mac, Windows and physical low-end hardware remain open. [Verification](documentation/m2-checkpoints.md).

## 2026-12-27 · M2 · Assisted transfers through the side port

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. Three original suits, attendants, deck and moving transfer chairs follow the shared recovery state. Corrected the outer seat trajectory, occupied centre clearance, deck travel and toe contacts. Well pack 3 uses digest 3e0b7977. Previous recordings need the previous build. Both full and daylight flights, seven resimulated starts and the prior-file refusal passed in both cores. CTest 70 native and 69 WebAssembly passed. All six seat orders passed the two geometry sweeps. The browser passed 45 operator views at four sizes, and Unreal passed 45 views and transform comparisons at each tier. The training analogue, transfer hardware and assisted motion are provisional. [Verification](documentation/m2-transfer.md).

## 2026-12-27 · M2 · Live recovery vessel, five winches and draining well

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. Added the rehearsal vessel and stern operation. Corrected first-pass bridge station, lighting, approach crop and dry-deck leakage. Actual desktop probes on High and Low, 32 matched views each, 36 live frames in four browser configurations, 70 native and 69 WASM tests, both full and shortened flight logs with four fresh restores and seven reconstructed starts passed. See the commands and local images in the review. G109 discrepancy 1.31% median and 2.56% maximum, G108 door and lighting, night and crew extraction remain open. Title proof running separately. [Verification](documentation/m2-ship-view.md).

## 2026-12-27 · M2 · Through-water running attitude and spray

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. The response craft now rises 7.7 cm at the surveyed speed. Improved the forward strip residual from 38 px low to 4 px high against a class analogue. Trim remains estimated. Ran both missions, all seven resumes, 70 native and 69 WASM checks. `python3 tools/desktop.py --rescue-test --offscreen --mute` and `--title-test` passed on both tiers. Verified 31 views on each of four browser configurations plus the phase chooser. Evidence in `artifacts/trim-{full,early,starts}`, `artifacts/rescue` and `artifacts/ue/offscreen`. Ship, night lighting and physical extraction still pending. [Verification](documentation/m2-trim.md).

## 2026-12-27 · M2 · Boat, diver, waterline and tow

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. Both clients follow the real recovery orders. Fixed the long-range sea, the tracking reversal, the instruction overlay and a one-step mismatch at the line endpoints. Both exports of the 7 m craft passed the mesh survey. The active actor positions matched the pilot. Ran 70 native and 69 WASM tests, both complete routes and all seven resumes. Run `python3 tools/desktop.py --rescue-test --offscreen --mute` or `--probe --offscreen --mute`, repeat with `--low --size 1024x576`. Inspected both Unreal tiers and four browser combinations in `artifacts/ue/offscreen` and `artifacts/rescue/web`. The boat still rides too flat against a class analogue. Ship, night and physical extraction remain open. [Verification](documentation/m2-boat-view.md).

## 2026-12-27 · M2 · Moving water, tested flotation geometry and recovery starts

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. Water pack 3 fixes overlapping displacement volumes. Sealed hull clearances now measure 31 and 29 mm. Both floating banks drive visible cloth. The surface follows the pressure solver. CTest passed 69 native and 68 WASM cases, including the inversion controls. Two mission routes, four restores per pilot per route, all seven reconstructed starts, 46 Unreal descent and 140 title checks, 80 browser descent views, 44 water views and 13 browser phase loads passed. Earlier saves require their matching build. The camera fit exposes remaining crown error. Vessel, crew and spray are outstanding. [Verification](documentation/m2-water-view.md).

## 2026-12-27 · M2 · Live descent cover, ten parachutes and suspension in both clients

Q02, Q03, Q04, Q06, Q09, Q15, Q16, Q18, Q19, Q24, Q34, Q37 and Q40. Verified the merged e958cdb in the main checkout with both pilot suites (133), a rebuild of both development clients, the 70-view title test and narrow starts. Logs are in the main artifacts/verify/merged-* and ctest-merged* files. On feature/recovery-world, both CMake builds, the new C++ geometry test and all 68 native / 67 WebAssembly checks passed. `python3 tools/desktop.py --descent-test --offscreen --mute` at 1280 × 720 and `--low --size 1024x576` each matched 20 live states. The seated cap check rejected the earlier Low build during the transition. Both clients were rebuilt and retested. `node test/descent.mjs` from web passed 80 browser observations. Checked the neutral camera fit with `node web/test/canopy.mjs` and `python3 tools/compare_canopy.py`. The film shows real motion our current spread law misses. Read the measurements before changing it. No night appearance, package refresh, Windows or low-end hardware claim. [Verification](documentation/m2-fabric.md).

## 2026-12-27 · M2 · Seven repeatable starting points and cancellable title loads

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q28, Q37 and Q40. Compared each start with the uninterrupted mission in both pilots. The remaining commands produced the same recovered recording each time. `python3 tools/desktop.py --title-test --offscreen --mute` passed 70 observations at each of 1280×720 High and 1024×576 Low. Headless Chrome passed seven opening sizes and 13 phase starts across five layouts. Inspected the picker, loading progress, cancellation, day and night arrivals. Kept `artifacts/before-descent`, `artifacts/starter`, `artifacts/starts/web` and `artifacts/ue/offscreen/title*` locally. Restore still costs several seconds. The standalone package and new physical hardware tests remain pending. [Verification](documentation/m2-phase-starts.md).

## 2026-12-27 · M2 · From the opening screen through the third handover in both clients

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q28, Q37 and Q40. Ran `python3 tools/desktop.py --demo return --offscreen --mute` at High 1280×720 and Low 1024×576. Both matched all 117 observations, 383 events and the final recording. Inspected both reports and the boarding log, entry, mains, water, boat and fixture. Chrome WebGPU and WebGL 2 passed the visible orders and four separate recording loads. Fixed a false chute warning, an overlapping report, touch contrast and a sight offset. Radio, pointing and cabin checks passed on four browser layouts. Local proof in `artifacts/ue/offscreen/return-*`, `artifacts/return/web` and `artifacts/verify`. The setup, commands and limitations are in the review. New package, abort, player phase picker and the exterior at sea remain open. [Verification](documentation/m2-return-interface.md).

## 2026-12-27 · M2 · Certified orbit through three crew receipts on the same timeline

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q28, Q37 and Q40. After the quiet hold, CMake Release, CTest and tests/mission.py proved the continuous day-three return on native and WASM. Matched 381 events, 445 observations, 28 commands, 20 critical transitions at 1× and all four fresh loads per build. The short flight, no-duty arrival and three desk comparisons also passed. CTest 67 native including the standalone return grid and 66 WASM. The editor game compiled. Checked the attitude demonstration in Unreal. The return interface, target footage and Windows remain open. Evidence in artifacts/bounded-flight, validated-short, homeward, verify and ue/offscreen. [Verification](documentation/m2-flight-agreement.md).

## 2026-12-27 · M2 · One short flight and a shared return panel

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q28, Q37 and Q40. The isolated pilot reached the ship using 21 accepted commands. All 20 critical event stops returned 1×. Orbit, entry, sea and recovered restores reproduced the 154 events. Three shared panel checks passed. The nominal test ran through the early duties only. Complete cross-runtime tests and player-facing controls are open. [Verification](documentation/m2-throughflight.md).

## 2026-12-27 · M2 · Three occupants out of the supported capsule

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q28, Q37 and Q40. One isolated native pilot carried the short launch through water entry, recovery, pressure equalization and three handovers. The deck load fell from 46.34 to 43.85 kN. A second order worked without cabin power. All four egress cases passed with restore. The C++ gas checks and pack validation passed. Full flights, both rebuilt clients and animation remain open. [Verification](documentation/m2-egress.md).

## 2026-12-27 · M2 · Crossing and draining the well deck

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q37 and Q40. Five pilot cases plus C++ loads and alignment passed. Five tension-only lines brought two different drifting arrivals into the fixture. The short command flight reached dry support at 281744 after 1,283 m³ pumped. Slack, excess drift, premature commands, branch and restoration passed. A public class data book supplies scale. Direct PDF request returned 403, so the specific table was read through the indexed copy. Layout and times remain estimates. [Verification](documentation/m2-well.md).

## 2026-12-27 · M2 · Swimmer, recovery buoy and coupled tow

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q37 and Q40. The response boat brought the capsule to the stern after 1,102 s of towing in the short command flight. Five isolated pilot cases and C++ checks covered gas envelope displacement, combined mass, rope loads, holding, weakened link, resource drain, replay and restoration. Holding leaves the capsule free to drift on slack line. No client or package jobs during quiet hours. [Verification](documentation/m2-tow.md).

## 2026-12-27 · M2 · Operating the recovery desk

Q04, Q05, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q23, Q24, Q37 and Q40. The assigned boat found the capsule after 155 s and held a stable stand-off after 184.35 s. Delay, blind search, rough-water lockout, helm, collision, recall, authority, rewind and restore passed in eight isolated pilot checks. Confirmed guidance ignores the unseen CM and corrected a turn that stranded the crew. Calibrated resistance to a public Navy class envelope. Live clients await the end of the hold. [Verification](documentation/m2-boat.md).

## 2026-12-27 · M2 · Vessel deployment and first contact

Q04, Q06, Q07, Q09, Q16, Q20, Q22, Q24, Q37 and Q40. The short sea flight placed the ship 1.8 km south of forecast. Optical contact at +3.0 s and radio at +3.45 s survived a power cut between them. Separate outages, no receiver, rewind, restore, switch guards and charge accounting passed focused Clang and pilot checks. A missed search fails after ten exercise minutes. Corrected an immediate vessel reversal. Interactive response and full clients remain open during quiet hours. [Verification](documentation/m2-beacon.md).

## 2026-12-27 · M2 · Choosing and flying a return window

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q26 and Q40. The forecast from certification yields a candidate at MET 70.90 h over the Arabian Sea. Halving its integration step preserved ignition tick 5053356. The separate timed short flight missed the forecast by 875 m and 0.55 s. Checked explicit consent, disarm, power loss, stale location, accelerated approach, saves and replay. Compared entry duration across eight bank angles and lighting against NOAA. The continuous long flight is still untested until after quiet hours, along with matched full builds and client work. [Verification](documentation/m2-window.md).

## 2026-12-27 · M2 · Return above actual terrain

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24, Q26 and Q40. Both pads, the return preview, collision and final rate guards use an offline height pack. The compiled grid agreed with 5,000 independent interpolations. Local filter comparisons used 6,384 Copernicus GLO-30 measurements. The inland flight stopped 41.86 s earlier at tick 231881. The sea case retained tick 245999. Found and corrected a zero in the incoming load recorded at sea. Landing, power-independent hard-impact telemetry, restore, canopy and time checks ran in focused native harnesses. Full suites, live visuals and long missions pending after quiet hours. [Verification](documentation/m2-terrain.md).

## 2026-12-27 · M2 · Splashdown and uprighting in flight

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. The early open-ocean return struck a moving wave at tick 245999. Halving the step changed the peak from 4.969 to 4.970 g. The cover stayed under its own pair of parachutes after the three mains released. I checked healthy, jammed, manually fired and unpowered valves, triple swell, a hard-water failure and the alternate inland impact. Two fresh restores and a rewind across fault onset agreed. Isolated native checks, scenario validation and the brief check passed. The inland run uses a spherical datum. Long mission, full builds and both client checks remain pending during quiet hours. Storage 72.532 GB counted and 78.37 GB free. [Verification](documentation/m2-splash.md).

## 2026-12-27 · M2 · Wave contact and six uprighting floats

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. The standalone pressure integral at equilibrium supported 4,701.976 kg for a 4,702 kg reference. The faulty inverted test stayed at 118.65° while each bank alone finished below 4°. Geometry and packing moved the estimated CM station 46 mm. Rechecked the affected flight, attitude, telemetry and radio cases in focused Mac tests. Quiet hours are active. Flight integration, runtime rendering, recovery and continuous mission checks remain pending. [Verification](documentation/m2-buoyancy.md).

## 2026-12-27 · M2 · Predicted landfall and a second short flight

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. The early burn predicts an inland miss. Waiting 700 s past lock predicts ocean, reaching 7.63 m at 5.023198° N and 56.370201° E in the actual simulation. Twelve ignition estimates split six and six. All 4,860 global reference probes agreed and the corrected beach passed 81 independent Sentinel profiles. Focused Mac checks included restore and seek. Quiet hours continue. Physical contact, full builds, the three-day pass and player interfaces are pending. [Verification](documentation/m2-shore.md).

## 2026-12-27 · M2 · Ten independently deployed parachutes

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. The nominal command sequence reached the last metre with 8.562 m/s of vertical speed, a 26.85° hang and 3.724 g peak during deployment. The smaller-step check closed within 0.003 m. Failed and delayed openings, manual backup, wind, payload sensitivity, mass, warp, rewind and save checks passed in isolation. This early arc ends over Africa. Land and water response, connected client controls and live inspection remain open. [Verification](documentation/m2-parachutes.md).

## 2026-12-27 · M2 · Lifting entry, blackout and heat damage

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. Flight reached 7 km at 147.52 m/s after a whole simulated descent. The lift-up case peaked at 3.212 g. The rotating-frame check differed by at most 219 m over twelve snapshots. Bank, density, area, delayed radio, warp, branch, restore and a 5% shield fault passed local source tests. The failed-state reading now retains lift. Client controls, rendering and full builds remain untested during the hold. [Verification](documentation/m2-atmosphere.md).

## 2026-12-27 · M2 · Crew diameter and return accuracy

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22 and Q40. Corrected CM dynamics to the 3.50 m modelled envelope. The resulting miss of 4858 m exposed a control error during main thrust. Finite jet feedback reduced this to 197 m with a worst case of 423.39 m over twelve additional ignition times. The original 2 km test stands. Updated attitude and pointing checks, reference propagation, saves, accelerated time and alternate service release passed isolated tests. Quiet hours still defer full builds and rendering. [Verification](documentation/m2-inertia.md).

## 2026-12-27 · M2 · Deboost through the entry interface

Q04, Q06, Q07, Q09, Q16, Q19, Q20, Q22, Q24 and Q40. A finite deboost, independent CM flight and live heat-shield alignment reached 120 km. The 481.10 s main burn used 342.631 kg. The independent preview and the later live crossing were 267.94 m apart. Checked conservation at manual release, half steps, rate caps, refusals, power loss, replay and restart. Only isolated simulation checks during quiet hours. Immediate deboost misses the intended sea. Full client builds, entry, chutes and recovery remain open. [Verification](documentation/m2-return.md).

## 2026-12-27 · M2 · Right-window controls

Q03, Q06, Q09, Q16, Q19, Q20, Q24, Q30 and Q40. Added attitude and Earth observation controls in both clients. Two isolated 42-state core traces verified a 70-tick difference in the onset of daylight in mission time, interrupted exposure, a recorded surface position, service fuel, restoration and loss of power. The instrument test, shared C++ grid checks, controller plan and TypeScript passed. Live input, builds, captures and the new 134-point demonstration are pending during quiet hours. [Verification](documentation/m2-guide.md).

## 2026-12-27 · M2 · Commanded turns and a right-window duty

Q06, Q09, Q16, Q19, Q20, Q21, Q22, Q24, Q37 and Q40. Focused C++ tests measured pulsed RCS use, gravity-gradient sensitivity, control loss and acquisition. A separate command check passed role and power guards, a 9.95 s interrupted exposure, save and replay. The right-window ray and the daylight intersection at tick 248837 matched independent calculations. No live app was launched. Full native and WASM builds, long-coast refinement and presentation remain pending under local quiet hours. [Verification](documentation/m2-attitude.md).

## 2026-12-27 · M2 · Radio controls in source

Q03, Q06, Q09, Q16, Q19, Q20, Q22, Q23, Q24, Q37 and Q40. The two clients have a ground desk and crew reply panel in source. The native reference trace and browser display logic passed 35 named states, including a queued restore and an interrupted call delivered 1687.35 s after recording. Verified button geometry, route and command rules with a standalone C++ check, type-checked the browser and enumerated all seven desktop plans. The 121-point controller flight, web interaction test, rendering, listening and packaging are deferred under local quiet hours. The existing build is unchanged. [Verification](documentation/m2-radio-controls.md).

## 2026-12-27 · Local quiet hours

`python3 tests/quiet_hours.py` passed eight entry paths with subprocess creation blocked, automatic expiry and early cancellation. `python3 tools/quiet.py` confirmed the local hold. The timer stays in ignored .local storage. The capture schedule checks the timer before starting. No graphical sessions or heavy builds were used to test the hold. Live verification remains deferred.

## 2026-12-27 · M2 · Orbital contacts and a delayed readback

Q03, Q06, Q09, Q16, Q19, Q20, Q22, Q23, Q24, Q37 and Q40. Exercised queued uplink, receiver loss, route authority, missed contacts, actual sampled cabin response and retry. Pilot tests passed 25/25 for native and WASM. `tests/radio_parity.py` cross-loaded and rewound an interrupted report. The independent 72 h propagation matched 120 signal edges within a tick. A 5° mask reduced 60 ideal passes to 48. Evidence in artifacts/radio. User interface and blackout still pending. [Verification](documentation/m2-network.md).

## 2026-12-27 · M2 · Live wings, movable sections and cabin systems

Q02, Q03, Q06, Q09, Q11, Q16, Q19, Q20, Q22, Q24, Q25, Q30, Q34–37 and Q40. Rebuilt SM from [the fixed projection](documentation/m2-arrays.md). Both exports cleared 845 sampled poses after correcting a yoke intersection. CTest passed 24/24 on each target. Repeated portable and 72 h flight comparisons with cross-loading. The systems exercise flew 138 points at High and Low in the editor, with pressure, power, alarm and recovery checks in four browser layouts. Reserved F4 for the game and corrected unattended title hover. Regenerated replay and map comparisons. Repackaged with `tools/package_game.py --output artifacts/package/focus`. Both standalone presets matched the editor history and recording. Title, files, replay and inspection passed in windows. Windows and physical mobile untested. Communications passes and return still open. [Verification](documentation/m2-systems.md).

## 2026-12-27 · M1 · Packaged flight timing and windowed regression

Q03, Q09, Q24, Q32, Q33 and Q40. Ran `tools/flight_bench.py proof` and `time` with `--offscreen` then repeated with `--coast` on artifacts/package/isolated. Compared all 30 timed flights. `python3 tests/flight_matrix.py artifacts/package/checks/isolated/offscreen --measurements` and the flights-only frame report passed. Active budgets passed on M4 Max. Full `tools/frame_report.py` failed one 158.38 ms F5 action in Low coast run 2. Windowed manual Low and High plus hold Low matched their saved proofs. See artifacts/pass/report.log, watch.jpg and window.jpg. Windows, cold start, Ultra and Cinematic untested. [Verification](documentation/m1-performance.md).

## 2026-12-27 · M2 · Service module reference audit

Q02, Q06, Q11, Q18, Q34, Q35, Q37 and Q40. Indexed G66–69. Inspected the packaged M1 transfer, the integrated optical view and the separation sequence. `python3 -W error tools/module_survey.py artifacts/arrays/original artifacts/arrays/before` detected absent arrays on both LODs as expected. Saved the camera, analysis and `before/edges.jpg` locally. `python3 tools/check_kit.py` passes 121 source entries. No imported imagery. Current top shoulder fit and stowage fail review. No release clearance. [Verification](documentation/m2-service-survey.md).

## 2026-12-27 · M2 · Cabin conditions and 72-hour orbital endurance

Q03, Q06, Q09, Q16, Q19, Q20, Q24, Q37 and Q40. Built independent `build/orbit` and `build/orbit-wasm` pilots. 23/23 tests each. `python3 tests/habitat.py build/orbit/pilot` exercises power, gas, warnings and recovery. `tests/coast72.py` followed a further 72 h after qualification. At 433 samples maximum differences were 0.160 m versus DOP853 and 0.000742 m across clients. Same 140 events, saves and replays. The earlier model remains available under `artifacts/package/isolated`. See `artifacts/orbit/restore72.log` and `sensitivity.log`. UI and panel motion remain open. In parallel, all nine M1 controller proofs passed with 46 matched 144 Hz states. Verified source tag `playable-m1-flights-01` at `2fbb7c8`. [Verification](documentation/m2-habitat.md).

## 2026-12-27 · M1 H · Four packaged flights from the controller

Q01, Q03, Q05, Q06, Q12, Q14, Q19, Q22, Q24, Q30, Q32 and Q40. Ran `python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo visit --size 1920x1080 --offscreen` and manual, hold and arc routes. Windowed and offscreen High matched at all 169 labelled states and by exact saves across the two packages. Automatic versus manual shared 45 identical checkpoints. The held count lasted 600 ticks. The instructor arc reached 421.44 km and failed for a surface intersection. A second calculation checked apsides and at least one full coast. Two interrupted Low tests are preserved and the Low manual retry agreed with High. Changed four JSON records and truncated a save in temporary copies. All five rejected. See `artifacts/package/checks/{flights,isolated/offscreen}` and `artifacts/pass/`. Repeat the full set on Low with the rebuilt package before timing. [Verification](documentation/m1-demonstrations.md).

## 2026-12-27 · M1 H · Continuous ascent, Cinematic and standalone Mac

Q01, Q03, Q09, Q12, Q14, Q15, Q30 and Q40. Run `python3 tools/desktop.py --packaged` or the Mac command file. From the exterior P enables the director and C returns to manual. Both presets verified the opening, the 53 flight samples and overrides, plus 705 manual staging pairs each. The browser covered three views with projection and native equivalence checks. The first UE archive was incomplete. Staged and verified the actual 0.956 GB Development app. Fixed blank Earth and an interrupted save test in the sandbox. Two direct Mac startups crashed in Unreal memory tracking. The launcher now keeps tracking enabled. `python3 tests/mac_start.py` passed all 24 fresh starts. Full demonstrations, frame budgets, direct app stability, Windows and physical controller checks remain open. [Verification](documentation/m1-director.md).

## 2026-12-27 · M1 H · From Earth to the pad

Q03, Q07, Q12, Q31 and Q40. Run `python3 tools/desktop.py` and press Enter, or open `/flight.html` on the preview. A live Earth camera, mission choice, suspend and resume now run in the UE game. Both clients share the configured name and atmospheric layers. Fixed missing text, a wireframe shortcut, over-filtered lights and projection on nonstandard screens. The [A23–25 checks](research/earth.md) found ten city matches at each of four Mac sizes and presets and eight to ten across six browser sizes. `python3 tools/desktop.py --title-test` verifies 33 steps per run. `node test/title.mjs` also covers touch and reduced motion. Rebuilt both clients, validated credits and repeated native and WASM CTest (20/20 each). Desktop survey and tracking passed on both levels. High replay, files, walk, keys, control, cabin, map, probe, sound and inspect passed. Browser flight, survey, replay, replay-live, orbit, handling, study, control, services, plume, track, ingress, lab and cadence passed plus both 50-plane cuts and map pixel checks. Evidence under `artifacts/title/` and `artifacts/ue/title*/`. Windowed Mac and emulated mobile only. Packaging and the complete four runs remain open [Verification](documentation/m1-title.md).

## 2026-12-27 · M1 · Stowed crew escape assembly

- Rebuilt the shoulder, four diamond lattices, canted outlets, mast and conformal markings. [Reference fit and limitations](research/geometry.md). The first bridge sweep hit the new outlet. Shortening the illustrative canopy cleared the full 181-sample swing without changing the floor. Each bell material now has closed walls for sectioning.
- Ran `python3 tools/assets.py --out build/ces-assets` and promoted the checked GLBs to both clients. Hatch and arm sweeps passed both levels. From web, `node --experimental-strip-types test/sections.mjs` passed 50 planes per level. The 53 m vehicle has 270,472 and 119,960 triangles. The browser lab and live tower were visually checked. Local evidence is in `artifacts/ces/` including comparison.jpg, review.jpg, high-front.jpg, low-front.jpg, tower-3.jpg and Escape.mp4.
- Ran `python3 tools/desktop_data.py`, rebuilt Unreal after the concurrent native archive changed, refreshed the final geometry with the same packer and ran `python3 tools/desktop.py --probe --mute` with and without `--low`. Both matched 16 snapshots. The largest imported extent difference across the scene was under 0.006 mm. Logs are in `artifacts/ue/{high,low}/probe.log`. No physical low-end PC, final flight livery, deployment motion or escape plume validation.

## 2026-12-27 · M1 · Replay from any camera and fly a different outcome

Q03, Q14–16, Q24–26, Q30, Q32, Q40. Native and WebAssembly tests passed 20/20 per build. The Mac High and Low runs matched all 50 states with the sound panel, earlier cutoff, original orbit and branch reload. Each browser engine path passed 48 rendered checks across WebGPU, forced WebGL 2 and touch emulation. Fixed the rotated globe, labels, hidden menu and parked seat camera. Windows, hardware controller and long mission performance remain open. [Verification](documentation/m1-replay.md).

## 2026-12-27 · M1 · Save, reopen and diagnose flights in Unreal

Q01, Q03, Q06, Q09, Q14, Q15, Q16, Q22, Q24, Q26, Q30, Q39, Q40. `python3 tools/desktop.py --build`, `--files-test` and `--low --files-test` passed. 48 captures per tier included an interrupted write fixture, damaged and foreign recordings, a paused hold, stage departure, restart, full coast and a 421.444 km failed arc. Restores and standalone pilot bytes matched. Removed two inherited developer bindings after F5 changed rendering and F9 took unwanted shots. All 48 High and Low snapshots agreed. Also passed keys, control, map-test, sound, inspect, route, cabin and track. Evidence under `artifacts/files` and `artifacts/ue/files*`. Physical power loss, hardware controllers, Windows and packaged paths untested [Verification](documentation/m1-recordings.md).

## 2026-12-27 · M1 · Inspect a coast on the browser globe

Q03, Q06, Q09, Q12, Q14, Q15, Q16, Q21, Q24, Q26, Q30, Q32, Q37, Q40. `npm --prefix web run build`, `node test/orbit.mjs` from web on ports 4173 and 4174, and `python3 tests/web_map.py artifacts/mapweb/reg-orbit` passed with the UE comparison. Each transport detected 2003/2040 visible points, 0/2148 far coincidences. Phone layout, pinch and stationary labels corrected. Save at 31%, reload and verify the full turn reproduced the forecast. Short manual rAF pacing reached 60 fps at 720p on this Mac in both backends. Additional control, flight, inspection, sound, plume, survey and route tests passed. Evidence in `artifacts/mapweb`. Physical phone, Windows, minimum PC untested [Verification](documentation/m1-map-web.md).

## 2026-12-27 · M1 · Forecast an unpowered coast and verify a full orbit on Mac

Q03, Q06, Q09, Q12, Q14, Q15, Q16, Q21, Q22, Q24, Q26, Q30, Q32, Q37, Q40. `ctest` passed 18/18 on each Release target. `python3 tests/portable.py` and `python3 tests/forecast.py build/native/pilot build/wasm/pilot.mjs` matched histories, forecasts and replay after fixing a 2.098 m vacuum bias. `python3 tools/desktop.py --map-test` at High and Low passed 24 views each. T+680 s failure above 421 km, loss of HS.1, disk save at 31% and a second certification at 1.000008 turns reproduced. Corrected label overlap and ambiguous ground samples. Captures and comparisons in `artifacts/ue/orbit*`, `artifacts/map2`. Additional High runs passed `--keys`, `--control`, `--track`, `--inspect`, `--sound`, `--route` and `--cabin`. Untested on Windows, physical controller and minimum PC. Browser map features not yet connected [Verification](documentation/m1-map.md).

## 2026-12-27 · M1 · Open the booster joints and follow twelve live motors

Q02, Q03, Q06, Q09, Q11, Q14, Q15, Q16, Q18, Q24, Q25, Q32, Q33, Q34, Q36, Q37, Q40. Native and WebAssembly Release passed 16/16 each. Ran `python3 tests/departure.py`, `tests/portable.py`, `tests/ascent.py build/native/ascent`, `tests/profile.py build/assets`, `tests/desktop_data.py`, `tests/jets.py`, `blender/sweep_ejection.py` and the two projection tools. Corrected joint penetration, a merged plume and a tiny inspector view. Two sets of 61 poses cleared. All 12 sight lines reached, residuals above target. On Mac ran `tools/desktop.py` with `--track`, `--control`, `--launch`, `--inspect`, `--probe` at both presets, plus `--keys`, `--route`, `--low --cabin`. The refreshed launch desk matched 53 events at sample 15. Production `web/test` study on both transports, control, survey, track, plume, handling, services, ingress, walk, sound, flight, cross-runtime, lab and cadence ran. `tests/web_limb.py` and `tests/limb.py` passed. `atmosphere-cost.mjs` measured 60 fps across 18 short runs on M4 Max. `artifacts/kick/v6`, `artifacts/ue/track*` and `artifacts/ue/control*` hold local evidence. Untested on Windows, minimum hardware, physical phone and gamepad [Verification](documentation/m1-ejection.md).

## 2026-12-27 · M1 · Follow the coast into the shadow of Earth

Q02, Q03, Q06, Q09, Q10, Q12, Q13, Q14, Q15, Q18, Q32, Q33, Q34, Q37, Q40. Both Release builds passed 16/16. `python3 tools/compare_reflectance.py` checked A08 visible bands. `python3 tests/earth_pack.py` checked byte identity, channel orientation and glow falloff. Rebuilt Unreal after the digest guard caught a changed archive. `python3 tools/desktop.py --survey`, `--track`, `--launch`, `--probe` at both presets, `--keys`, `--route` and `--low --cabin` passed. Web `node test/survey.mjs`, `track`, `control`, `sound`, `flight`, `plume`, `cross-runtime`, `handling`, `services`, `ingress`, `walk`, `study`, `lab`, `cadence` and hearing tests passed, including native bridge study. Rechecked survey, track, walk, flight, cross-runtime, plume and ingress after canopy colour adjustment. Vite development study and flight mounts passed. See `artifacts/limb/v7`, `artifacts/ue/limb-reg.log`, `artifacts/ue/{survey,track,launch}*`. `cd web && node test/atmosphere-cost.mjs` recorded 18 short 720p windows at 60 fps (worst p95 18.7 ms) on M4 Max. Exposure differences, local trees, weather variability and target device timings remain open. [Verification](documentation/m1-limb.md).

## 2026-12-27 · M1 · Keep each separation camera on its stage

Q02, Q03, Q09, Q11, Q14, Q15, Q18, Q25, Q30, Q32, Q34, Q37, Q40. Y changes among four virtual mounts. C returns. `python3 tools/assets.py` validated sight lines. `python3 tools/desktop.py --track` and `--low --track` passed 31 frames each and four detached readings. `node test/track.mjs` passed on both transports, WebGPU, WebGL 2 Low and touch emulation. `python3 tools/compare_mount.py` reported M4, M5 and M6 film residuals above target. See `artifacts/track` and `artifacts/ue/track*`. [Verification](documentation/m1-track.md).

## 2026-12-27 · M1 · Control the launch by keyboard or touch

Q03, Q05, Q09, Q16, Q20, Q23, Q24, Q30, Q36, Q40. Choose Mission control on the browser flight page. `node test/control.mjs` matched 17 Mac samples for both runtime transports on three Chrome profiles. Restored and scrubbed a held save. `control-fit.mjs` passed 11 sizes. `control-live.mjs` reloaded a paused partial poll. Screens and samples in `artifacts/control/`. Real phone and low-end machines remain untested. [Verification](documentation/m1-control-web.md).

## 2026-12-27 · M1 · Direct the countdown from SHAR

Q03, Q05, Q06, Q09, Q14, Q16, Q23, Q24, Q30, Q37, Q40. Run `python3 tools/desktop.py` and use K. `--control` with and without `--low` verified a hold from tick 641 to 1241, pilot and director authority, one liftoff at tick 1981, stale data and a separate scrub. Native and WebAssembly passed 16 tests each. Inspect `artifacts/ue/control/desk-*.png` and `artifacts/ue/control-low/`. The station and procedure are illustrative. Browser controls, physical room and wider network remain open. [Verification](documentation/m1-control.md).

## 2026-12-27 · M1 · Hear ignition arrive at the camera

Q03, Q06, Q13, Q14, Q17, Q24, Q30, Q40. Two 15-test suites, restored histories, irregular playback blocks and live Mac and browser callbacks passed. Remote arrival at world launch time 60 was 5.189750 s against 5.189745 s calculated on Mac. Updated mono after switching, early air arrival and caption placement. The mix is procedural and uncalibrated. [Verification](documentation/m1-sound.md).

## 2026-12-27 · M1 · Watch the table clear at liftoff

Q02, Q03, Q06, Q09, Q10, Q11, Q13, Q14, Q15, Q34. J now looks across the launch table. Two withheld spray rows missed the film by 5.44 and 7.78 px at 864 px. Matched 20 sampled frames across both Mac and browser presets. Replay, wind, hold, geometry, inspection, cutoffs and archive re-linking passed. Launch acoustics are pending. [Verification](documentation/m1-plume.md).

## 2026-12-27 · M1 · Hold and watch the service disconnects

Q03, Q06, Q09, Q11, Q14, Q15, Q24. Corrected two moving hardware intersections, paired five sockets and drove three independent motions from the flight model. Inspected the new G views. Both Mac presets and browser backends matched 16 snapshots and 25 events. The older recording is retained and identified by model. [Verification](documentation/m1-services.md).

## 2026-12-27 · M1 · Reconstruct the SHAR lightning towers and approach

Q03, Q09, Q11, Q25. Measured four photographs and both imports. Replaced the old mast layout, modelled separate feet, lattice, leads and approach loop. Repeated Mac probes, walk, survey, browser controls, inspection and parity. Three landing comparisons improved. The m625 maximum increased to 15.73 px. [Verification](documentation/m1-apron.md).

## 2026-12-27 · M1 · Inspect an active flight in the browser

Q03, Q09, Q11, Q16, Q25, Q33. Corrected inverted bounds, preserved map origins, tested selection by click and tap, return to seat and map, and detachment through both runtimes at three settings. Measured 100 full cuts per preset. Repeated parity, launch, walk, ingress, handling and cadence tests. [Verification](documentation/m1-web-inspect.md).

## 2026-12-27 · M1 · Inspect and reassemble the current vehicle in Unreal

Q03, Q05, Q09, Q11, Q16, Q25. High and Low each passed 42 input captures with paused and live inspection, selection through the hollow casing and restoration on either side of booster release. Both probes, keys, route and Low cabin passed. 52.580 GB counted, 114.19 GB free. [Verification](documentation/m1-inspect.md).

## 2026-12-27 · M1 · Measure cut faces through both launcher exports

Q03, Q09, Q11, Q25. 10/10 native and browser core. Both boosters passed the annulus area test at both resolutions. 3,537 partial cuts through real GLB geometry passed across 46 planes per asset. Corrected axial framing and a hidden phone checkbox, then repeated all three packaged lab runs. [Verification](documentation/m1-section.md).

## 2026-12-27 · M1 · Open the access covers and operate three live cockpit stations

Q03, Q05, Q09, Q11, Q12, Q16, Q19, Q20, Q24, Q28. Both Release builds passed 9/9. Mac and WebAssembly, two detail levels and a touch viewport reached orbit with manually operated covers, restraints and poll. Matched Earth-facing windows after fixing a dark render and cloud advection. 111 event-edge samples and cross-loads passed. Storage 52.464 GB counted and 115.14 GB free. [Verification](documentation/m1-ingress.md).

## 2026-12-27 · M1 · Rebuild the capsule and test both access covers

Q02, Q03, Q10, Q11, Q19. New double shell and three seats measured at both detail levels. Four 65-step sweeps passed after correcting initial collisions. Front photo meets the image targets, rear does not. Both Mac probes and three browser routes passed. Storage 52.334 GB counted and 115.87 GB free. [Verification](documentation/m1-capsule.md).

## 2026-12-27 · M1 · Follow the physical horizon from both pad locations into orbit

Q02, Q03, Q06, Q09, Q10, Q12, Q13, Q14, Q18, Q33, Q34. Two Mac quality settings matched the flight trace. In nine environmental views the limb was 2.1 px beyond geometric radius and surf differed by 39 m from December imagery. Chrome retained the ascent, lift and hold on three settings. Storage 52.237 GB including UE, 116.62 GB free. [Verification](documentation/m1-earth.md).

## 2026-12-27 · M1 · Walk from launch deck to capsule and operate the lift

Q03, Q05, Q08, Q10, Q14, Q24, Q31, Q37. Native and WASM CTest 8/8. Both Mac and browser LODs traversed lift and arm. Corrected a 6 mm car overlap, near-black mid-shaft view and timing drift. Commands and evidence paths in verification. [Verification](documentation/m1-walk.md).

## 2026-12-27 · M0 · Mac game, WebAssembly flight, scale and motion parity

Q03, Q06, Q08, Q09, Q10, Q24, Q34, Q37. Mac UE 5.9 launched from tools/desktop.py. Two clean CMake builds passed 7/7 each. The Blender CAL, Unreal game and browser agreed at both poses. Eleven live frames, 21 events, 438 Unreal sections, browser WebGPU and WebGL 2, key injection and 111 event-side samples passed. The 4096-command save regression is fixed. See artifacts/foundation and artifacts/ue. Windows, specialist devices and low-end PC untested. [Verification](documentation/m0-desktop.md).

## 2026-12-27 · M1 · Rebuild the Second Launch Pad and compare two dated views

Q02, Q10, Q11, Q18, Q34, Q35, Q37, Q40. Rebuilt five deterministic packs, measured both pad exports, swept both arms and revisited the lab and flight cameras. Crane residual on m625 fell from 18.47 to 1.53 px. Two mast thresholds are still open. See artifacts/pad/fixed.jpg and audit.jpg. [Verification](documentation/m1-pad.md).

## 2026-12-27 · M1 · Fly the live native rehearsal in a browser over a measured Sriharikota coast

Q03, Q08, Q10, Q12, Q14, Q22, Q24, Q26, Q32, Q37. Run `npm --prefix web run flight` and open 127.0.0.1:4174/flight.html. WebGPU, WebGL 2 and mobile viewport passed one held orbit. Real-time launch, save, reload, failed cutoff and restored branch passed. Globe depth fixed. Cross-date median beach difference fell from 77 to 20 m. UE target rules missing at last compile. [Verification](documentation/m1-browser-flight.md).

## 2026-12-27 · M0 · Share command, replay and lighting state through a portable client boundary

Q06, Q09, Q12, Q24, Q37. CTest 7/7 passed. Native at 30/60/144 Hz matched exactly, 19 loopback transactions matched, corrupt loads preserved live state and the independent solar check passed. Browser worker and UE still untested. [Verification](documentation/m0-session.md).

## 2026-12-27 · M1 · Fly a staged rehearsal from Sriharikota through an unpowered revolution

Q06, Q08, Q14, Q22, Q32, Q37. Release CTest 5/5 passed. Check `python3 tests/ascent.py build/native/ascent artifacts/flight`. Sampled coast apsides 389.347–410.915 km, hold and two failures pass. Strong thrust sensitivity, unknown G1 trajectory and no playable flight client yet. [Verification](documentation/m1-ascent.md).

## 2026-12-27 · M0 · Validate the rehearsal packs and integrate rotating rigid bodies

Q06, Q07, Q09, Q10, Q37. CTest 3/3 passed including eight invalid input cases, attitude, atmosphere, nine releases and the original orbit. No flight outcome claimed yet. [Verification](documentation/m0-mechanics.md).

## 2026-12-27 · M0 · Reconstruct slanted crowns and audit projected booster contours

Q02, Q11, Q34, Q35, Q37, Q40. The [booster audit](documentation/m0-contours.md) records the references, measurements, commands and evidence. Maximum crown residual for the photographed family reference dropped from 36.14 to 1.91 pixels. Both GLBs and three packaged browser configurations passed after fixing the skirt, bell supports and float endpoint check. G1 paint, other sections, UE and contact geometry remain unverified.

## 2026-12-27 · Storage preflight

Added the [100 GB working budget](STORAGE.md) including Unreal. On the M4 Max, `python3 tools/storage.py` measured about 175 GB free during installation. `python3 tests/storage_test.py` passed both tests, including projected free-space boundaries at 30 GB and 50 GB. In a temporary checkout of 9babe1f with the storage changes, Release CTest passed 1/1, Blender export passed and web data assembled from verified cached imagery. Simulated 29 GB free stopped Blender, web data preparation and an uncached Earth download before their subprocesses launched. External installers and Unreal require separate checks. No cleanup run.

## 2026-12-27 · M0 · Inspect the exported assembly and scrub a native orbit in Three.js

Q03, Q09, Q11, Q12, Q25, Q30, Q33, Q34, Q37. First GitHub source sync verified at c7162b4. The [browser review](documentation/m0-browser.md) covers the build, WebGPU and WebGL 2, 21 package captures and corrections. Run `npm --prefix web run preview` then visit 127.0.0.1:4173. This is a recorded physics test and interactive inspection, with development art. No UE or live flight yet.

## 2026-12-27 · M0 · Author the first inspectable HLVM3, pad and calibration packs

Q02, Q10, Q11, Q18, Q34, Q35, Q37. [Five neutral views and interchange review](documentation/m0-assembly.md). `python3 tools/assets.py --review artifacts/m0/final` passed after correcting gantry clearance. Second clean export matched all five hashes. Art remains in development. Browser and Unreal integration untested.

## 2026-12-27 · M0 · Implement the native ideal orbit and independently verify the full trace

Q06, Q08, Q09, Q39, Q40. Starter checks passed, then a missing-solver failure and a successful Release compile. CTest 1/1 passed. The [review](documentation/m0-orbit.md) records the commands and raw paths. Full-period closure 1.496e−6 m, the slower case intersects the sphere, presentation cadences agree. No player build yet. Blender export and transport next.

## 2026-12-27 · Starter kit

**Objective**. Deliver a build brief and first task for a separate Codex implementation run. **Current product state**. Pre-implementation. No playable build, runtime physics, authored vehicle, rendering benchmark or platform certification exists yet.

| Item | Evidence |
| --- | --- |
| Agreed scope | [41 decisions](DECISIONS.md) and [M0 through M8](ROADMAP.md) |
| First executable target | [Ideal orbit fixture](tests/fixtures/circular_orbit.json) and [first cycle](FIRST_MILESTONE.md) |
| Scenario and attribution | [Rehearsal](missions/gaganyaan/reference.json) and [research index](RESEARCH.md) |
| Host discovery | `python3 tools/doctor.py` on an Apple M4 Max with 36 GB unified memory. Found Apple Clang 21, CMake 4.2.3, Ninja 1.13.2, Xcode 26.5, Blender 5.1.2, Node 22.23.1 and Python 3.9.6. No Unreal Editor or Emscripten detected by the inventory. |
| Starter checks | `python3 tools/check_kit.py` checks local document links, original decision and milestone IDs, sources, the reference scenario, analytic orbit and negative case. Passed on 2026-12-27 with all 18 documents, 41 decisions and 27 source records. The analytic fixture gives a period of 5553.623823 seconds. These checks are independent of future runtime validation. |

**Next**. Start M0. Preserve gaps in [known issues](KNOWN_ISSUES.md) until they are tested. See [the live handoff](NEXT_SESSION.md).

## Recording the next checkpoint

Prepend the latest result with its date, milestone, decision IDs, revision or checkpoint subject, tested commands, actual values, defects, screenshot or clip observations and a link to the [review](documentation/REVIEW_TEMPLATE.md). Keep older entries as history. Keep the handoff short and current.
