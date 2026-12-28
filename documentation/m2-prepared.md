# From assembly to recovery · 28 December 2026

Local rehearsal. The main scenario remains Gaganyaan, model `62b83e9089d0`. The preparation, timing, controls and plant are estimates. This is a training reconstruction. See [the source study](../research/pad.md) and [the approved decisions](../DECISIONS.md).

## How to try it

Open the extracted game with `python3 serve_web.py`. The usual address is [the local mission](http://127.0.0.1:4179/flight.html). Use `--low` for WebGL 2. **Prepare launch** offers assembly, rollout or loading. Enter checks the next job and Enter again starts it. H holds or resumes, D delegates the rest of the phase. Use 1–3 for time, 4–6 for equipment, C for the view and F8 for replay. During replay Home goes to the start. Finish preparation to board at the pad, or select **Begin mission** on Earth to skip it.

The default port shares saves with earlier packages in the same browser profile. With an active server, a second tester can use `--no-open --port 4187` and [an isolated address](http://127.0.0.1:4187/flight.html). This has separate browser storage. Use [Flight files](m2-flight-files.md) to keep a portable copy. Check the required model before resuming one.

## Live simulation

Both pilots were rebuilt in Release from `simulation` using the [project commands](../README.md). All runs below use the real solver and drive validated input. Local output is under `artifacts/check-03`. The observed results are independent of browser frame rate. The elapsed time to the end differs because preparation precedes the one-minute countdown and changes the start of the exercise.

| Run | Recovered at tick | Events | Evidence in artifacts/verify |
| --- | ---: | ---: | --- |
| Preparation, boarding, orbit and recovery | 5,781,828 | 441 | r3-yard.log |
| Pad to scheduled recovery | 5,146,158 | 381 | r3-full.log |
| Short exercise | 283,650 | 154 | r3-early.log |
| Escape on hold | 93,714 | 119 | r3-escape.log |

- `python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/check-03/continuous --full` compared the native and Wasm recordings, events, state samples and stops. All four readiness saves continued to orbit. At readiness the ledger reported 142,021.960 kg pumped, 21.960 kg lost and 142,000 kg retained. Orbit forecast errors were 1,416.9 m and 1.26 s. These are simulated values.
- Ran [the full mission and escape checks](browser-week.md#reproduce-the-browser-checks), plus `--exercise` for the short flight. Restored at orbit, entry, afloat and recovered. Both pilots also passed the [eight flight](m2-phase-starts.md) and [three earlier starts](m2-ground-starts.md). The first escape test selected the last array item. After adding ground operations that was loading. The test now requires a unique entry with ID 8 and still requires the T−7 crew hold and all previous assertions.
- `tests/yard_vent.py` and `web/test/vent-trail.mjs` checked 18,432 emission flags per pilot, the dry tail, 36 cloud counts and 360 travel-time and mist comparisons. `web/test/recording-data.mjs` preserved all 12 original files on each pilot, including the older `ca8b66ed8ec3` rehearsal. Tested corrupted, incompatible and unwritable storage. Evidence in `r3-vent.log`, `r3-mist.log` and `r3-files-pilot*.log`.

## Shared geometry and sightlines

Preserved the earlier models and grade in `artifacts/verify/before-approach` and `before-grade`, and the paired descent capture and surface probes in `pre-canopy`. No changes to Web-02. The first `tools/assets.py` run stopped at a guide count. The test overwrote the alignment origin with successive vertex coordinates. Gave the origin its own names. It now counts the two east and four west guides without changing any tolerances. The full Blender run including cabin, service, escape and grid sweeps passed in `r3-assets-retest.log`. Compared all seven GLBs and both manifests byte for byte across exports.

- [First Pad grade](../research/first-pad.md) on the new binary grids, 1,681 positions at 2 m spacing. Maximum deviation from the prescribed curved surface 0.063 mm, maximum tier difference 0.037 mm, down from 335 mm. These are numerical errors relative to an estimated surface. Actual height and structures remain unresolved. Both meshes retain the 81 shoreline controls. Both clients' terrain and tree placement files match byte for byte. See `r3-grade.log`, `r3-landscape.log`, `r3-register.log`, `r3-mac-rail.log`.
- [P10 fit](m2-carrier.md) repeated against High and Low. The nine residuals remain 0.77% median and 1.59% peak of visible width. The lower travel stair, wheel and deck fittings still differ. The two hall surveys still miss the outer SVAB target. See `p10-r3/side-p10*-pair.jpg`. The 128,608 contact probes per tier were within 0.236 mm. In `r3-contact.log` the 1,408 actual rolling facet comparisons per tier gave gaps up to 0.452 mm High and 0.953 mm Low.
- [Platform and hoist](m2-platforms.md) checks covered 22 moving-level states, 55 live lifts, 104 stowed cases and 880 line checks. Four lifting pins were compared with G05. A High-detail guard still crossed a pin in the separate Blender check. The registered view also shows a large foreground post missing in the photograph. Keep this open.
- The first High bay lens looked straight through a west guide. The earlier sight test caught 13 affected snapshots. A stronger check added 13 sample heights for each of those states, showing 182 blocked rays including the centres. The new virtual eye is at (30,15,27) m in deck axes. Both tiers passed all 471 centres and the 169 additional stack probes. All 2,355 projections passed. See `r3-sight.log`, `r3-hall-height-before.log`, `b3-sight.log` and `b3-proj.log`.
- Native and Wasm [hall lighting](m2-bay-light.md) agreed at 12,246 lamp transforms, cones and fade levels, including reverse playback. Checked 104 fixture corners in the exports. The light output remains estimated.

## Browser experience

Used a muted, headless, isolated Chrome 159 on an M4 Max. The [package checks](browser-week.md) verified Web-03 after extraction, including ordinary-time startup, lab and boarding. The first visible Begin observations were 370 ms WebGL 2 Low and 272 ms WebGPU. They include polling. These two observations are not hardware benchmarks. Default path and Low passed escape, return and the flight picker with touch layouts. See `artifacts/check-03/{package,escape,return-ui,starts/web}`. The night entry and dark water need further exposure review.

The controller suite supplies browser button and stick samples only. The normal worker ran the flight. The keyboard tests include letter swaps, focus, press and release, tap motion, native inputs and reload protection. Both passed at 1280 × 720 and 393 × 852. Walking continuation passed at the lower deck and raised arm. See `artifacts/check-03/{controller,keyboard-route,walking-resume}`. Real hardware, assistive technologies and real phones remain open.

The first extraction exposed a Close button narrower than 44 px and a 38.4 px Pause button. Both now have 44 px minimums. The ground test also encountered two correct records from the same tick. It now requires the active and held entries and chooses the latter by its label. Home previously reset the camera before replay could seek. The flight handler now gives replay priority. The 4185 development build passed the ground controls on five layouts, wall-clock replay and file import in four profiles including unavailable storage. See `webr3d-ground.log`, `webr3d-replay-live.log` and `webr3b-flight-files.log`. The older development server on 4175 had stale files. Verify the served pilot and both entry pages before comparing releases.

### Web-03b

The new archive is 32,208,987 bytes. Its SHA-256 is `3ef8471b874145c0d61250460ae9d697eca68a55d4e5e2b5c177e89152cc4496`. The extracted launcher checked all 48 indexed files. A second extraction in the primary checkout matched and retained executable permission. Keep the earlier archive as a fallback.

1. Follow [the browser recipe](browser-week.md) with a fresh name. For this run use `Sitara-Web-03b` in `artifacts/check-03b` with `--port 4187`. The ordinary server on 4179 was left running. For the yard reference, run `python3 tests/yard_starts.py build/native/pilot --output artifacts/check-03b/ground/native` and `python3 tests/yard_scene.py build/native/pilot --assets build/assets --output artifacts/verify/b3-scene.json`.
2. In `web` use these tests, keeping the previous model's actual file in a separate location.

```sh
export BASE=http://127.0.0.1:4187 D=../artifacts/check-03b
INDEX=$D/Sitara-Web-03b/build-info.json ART=$D/package node test/package.mjs
REF=$D/ground/native SCENE=../artifacts/verify/b3-scene.json ART=$D/ground/web node test/ground.mjs
EARLIER=../../../artifacts/week-one/flight/native/orbit.sitara ART=$D/flight-files node test/flight-files.mjs
for check in replay-live keyboard-route controller walking-resume
do
  ART=$D/$check node test/$check.mjs
done
```

3. These seven checks passed on the extraction. See the `web03b-*.log` logs, `gpu-ground-2-lens-2.png` in the ground output and the corresponding older view in `artifacts/check-r3b/ground/web`. The new shot shows both the launcher and the doors. On the 320 × 568 viewport all three starts passed, including holding a lift, holding the doors and handing off for boarding. Camera and controls changed, leaving the physical model unchanged. The rebuilt core passed 90 native and 86 Wasm tests. Commands were `ctest --test-dir build/native --output-on-failure -j2` and the equivalent for `build/wasm`. See `r3-ctest.log` and `r3-wtest.log`.

Mac editor ground testing required two compile fixes. Qualifying the event report button removed an ambiguous name in a unity build. The display percentage now uses the integer width required by its format string. The first 92-point run completed but the comparison found a one-ULP difference after returning from replay. [Rounding just the eye transform in the engine](m2-ground-input.md) fixed the return. High and Low each passed all 92 observations, 70 views and 2,484 components. Selected frames 04, 23, 44, 49, 74 and 90 on both levels show matching text and camera framing. The truck is underlit, and the missing gallery detail is visible. See `artifacts/verify/03b-match.jpg`. This was offscreen Mac Development testing. The packaged Mac and Windows gates remain open.

Repeated the browser command above with `escape return starts ingress walk checkpoints` and the native references in `artifacts/check-03`. The extracted game reproduced the on-hold escape, scheduled recovery, starts, hatch and belt sequence, walking and playback from the automatic checkpoints. See the `web03b-` logs for those six tests.

## Inspection, branch recovery and the report

The annotated source tag `playable-m2-pad-readiness-01` resolves on GitHub to `48bc424acb0a42a4f99f7be08525aa32bae1ecd8`. The first push used a colon after a zsh variable and failed locally. Pushed the explicit tag reference and verified the peeled ID. Both local ZIPs were byte identical. No builds or captures were published.

### Actual player checks

Run from the project working directory with the current desktop inputs. Use a test profile. These commands launch muted Mac editor processes, each with its own test library, then compare the extracted browser player to the corresponding desktop captures.

```sh
for check in replay files title escape
do
  python3 tools/desktop.py --mute --offscreen --${check}-test
  python3 tools/desktop.py --mute --offscreen --${check}-test --low --size 1024x576
done
cd web
export BASE=http://127.0.0.1:4187 UE=../artifacts/ue/offscreen
for check in title systems radio attitude control rescue flight descent control-live
do
  ART=../artifacts/check-03b/$check node test/$check.mjs
done
REF=../artifacts/check-03/abort/native/flight.json ART=../artifacts/check-03b/inland node test/inland.mjs
for check in study replay services continuity persistence handling
do
  ART=../artifacts/check-03b-recheck/$check node test/$check.mjs
done
```

- Both desktop levels passed replay, suspended title navigation, escape, recovery, damaged and foreign recording rejection, held countdown and high arc restart. Escape covered 41 states and 119 events including all three transfers. See `artifacts/verify/b3-{replay,files,title,escape}-test*.log`, `03b-mac.jpg` and `artifacts/ue/offscreen`. This is still the editor path on one Mac.
- All browser commands above passed. The ground team could resume its active poll after a real-time reload, hold the clock and return control. Four layouts reproduced the inland impact at tick 4801, retry, ignition and original branch. Both restore paths rejected corrupt and incompatible records and the long recording preserved 4,096 commands. Descent produced 20 frames per layout. Inspect `artifacts/verify/03b-flight.jpg` and `web03b-*.log`. The orbit shot into space is dark, the hatch is bright and the parachute overlap remains open.
- Two older tests assumed game shortcuts would intercept keys in native range controls. In `web03b-study.log` the focused section plane ignored the filter key. In `web03b-replay.log` Page Down on the slider kept tick zero. Keep the focus guard. The tests now check the native behaviour, tab out, verify the new focus and apply all the original game checks. The High and Low booster section areas were 0.54272752 and 0.53993198 m² in the illustrated section model. Comparing the live branch, earlier events, inspection, failed branch and restored parent against UE passed on 16 views per desktop and 19 on mobile, including additional map layouts. See `web03b-recheck-{study,replay}.log`. Browser touch and controller tests use injected input.
- The first `sight.mjs` invocation lacked stdin. Repeated the [guide commands](m2-guide.md) with `build/native/pilot` to feed it all 42 snapshots. The separate `node --experimental-strip-types test/hearing.mjs` run in `web` tested the DSP and propagation without audio output. See `b3-guide.log` and `web03b-hearing.log`.

### Mac report correction after the tag

Frames 40 and 47 in both file suites showed the escape propellant and peak telemetry overlapping. An image check of the inventory found eight separate text bands instead of nine in all four captures. See `artifacts/verify/b3-before-lines` and `b3-report-before.log`. Corrected the pitch of the seven rows from 23 to 20 canvas units without shrinking text. Ran `python3 tools/desktop.py --mute --build` and repeated both file suites above. Each image now has nine distinct bands with a minimum gap of five pixels on Low and six on High. All 48 library states passed in each run. See `b3-build-report.log`, `b3-report-files-test*.log`, `03b-report-pair.jpg` and `report47-fixed.png`. The new regression uses Pillow on the real frames. The Mac standalone package still predates this correction.

## Web-04 · Long western arms

The [registered lift](m2-platforms.md#registered-comparison) was rebuilt at source revision 0586ad5. Both pilots use model 62b83e9089d0. A stale-data trial rejected the older trusses before packaging. `tools/assets.py`, `tools/web_data.py`, `tools/web_inputs.py` and `tools/desktop_data.py` passed. The four terrain and vegetation binaries matched between the two staged clients. At 1,408 samples per tier, the wheel-to-rail gap reached 0.452 mm High and 0.953 mm Low. See the ignored `artifacts/verify/r4-*.log` files in .local/crew-loop.

Both native and Wasm ran the [long, short and escape routes](browser-week.md#reproduce-the-browser-checks). Use `artifacts/check-04` with subdirectories `flight`, `early` (add `--exercise`) and `abort`. Compare the eight air/sea/escape starts with `tests/phase_starts.py` and the three preparation starts with `tests/yard_starts.py`. The long route reached tick 5,146,158 with 381 events, including a 942.3 m and +1.449 s miss at the final forecast. Orbit, entry, afloat and recovered files resumed with matching event histories. The short route returned at tick 283,650 with 154 events. Pad escape returned at tick 93,714 with 119 events. The separate long and short tests each caught all 20 expected transitions at 1×. Their results were identical between clients.

The local ZIP has 32,640,005 bytes and SHA-256 `ce5e83c804b725cc3fdf604d1f68e56b79c2414e7d4604946f0de08f09d1b739`. Independently extracted into the main checkout and into `artifacts/check-04` in the branch. Both launchers verified the 48 site files. Use `python3 artifacts/package/Sitara-Web-04/serve_web.py --no-open --port 4188` from main when that port is free. The isolated testing address is [port 4188](http://127.0.0.1:4188/flight.html).

On the extracted game, run these tests with muted headless Chrome. Prepare `ground/native`, `starts/native`, `early/native` and the full flight directories as above. `b4-scene.json` is from `python3 tests/yard_scene.py build/native/pilot --assets build/assets --output artifacts/verify/b4-scene.json`.

```sh
cd web
export BASE=http://127.0.0.1:4188 D=../artifacts/check-04
INDEX=$D/Sitara-Web-04/build-info.json ART=$D/package node test/package.mjs
REF=$D/ground/native SCENE=../artifacts/verify/b4-scene.json ART=$D/ground/web node test/ground.mjs
REF=$D/abort/native/flight.json ART=$D/escape node test/escape.mjs
FLIGHT=$D/flight/native ART=$D/return-ui node test/return.mjs
EARLIER=../../../artifacts/week-one/flight/native/orbit.sitara ART=$D/flight-files node test/flight-files.mjs
REF=$D/starts/native SAVED=$D/early/native/orbit.sitara ART=$D/starts node test/starts.mjs
for check in ingress walk checkpoints title systems
do
  ART=$D/$check node test/$check.mjs
done
```

All twelve suites finished. In the offline fresh profiles the Begin button appeared at 663 ms WebGL 2 and 446 ms WebGPU. These single navigation samples include automation overhead. Inspected `hall04.jpg` and `04-trip.jpg` for both backends. The moving core, approach halves, doors and returned crew are visible. The left side of the wheel view is obscured by structure. WebGL 2 shows reduced fine detail.

On Mac run `python3 tools/desktop.py --mute --build` followed by `python3 tools/desktop.py --mute --offscreen --ground-test` and repeat with `--low --size 1024x576`. Across 92 observations per tier, the tests checked 70 cameras, 2,484 components, 26 culled lamp observations and a manual recording. The maximum applied pivot difference was 0.0383 mm. Checked the 12 frames in `04-match.jpg`. High and Low show the same events, suspension panel, replay, loading hose and dark bogies. The lower chassis appears darker in the Mac view. Check indirect light and visibility against the photographic references. Still need the new packaged Mac build, Windows, real lower-end hardware and a physical touch device.
