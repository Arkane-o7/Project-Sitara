# Seeing the capsule through return · LV 10 and REC.rig 2

[Fly the new capsule](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 5 → Enter**, then **1** to watch the cover lift away at real speed. Try **P → 2 → Enter** from the title for night reentry. Use **U** for a clear view, **F2** for a photo and **F3** to record. Web-32 retains the earlier geometry.

From the title **P → 6 → Enter** opens ocean practice. Use **N** and choose **Backup floats** shortly after splashdown. Watch a second bank inflate. The water solver still owns all six gas volumes. This review covers the browser build and shared generator on 30 December 2026 UTC. See the [measurement ledger](../research/geometry.md#capsule-and-protective-cover--lv-10) and [previous canopy work](m2-fabric.md).

## What moves

The fixed [Blender mesh](../blender/cabin.py) ends in a bevel under the moving cover. The standalone inspection view shows the retained shell. Use the flight view to see it fully dressed. [The shared C++ renderer](../simulation/src/fabric.cpp) draws the curved cover, hollow skirt and six inside ribs. The two small chutes lift the cover, then the drogues deploy. The motion follows the flight solver, including the change of mass centre and recoil. The attitude after release is an approximation from the two leaders with the capsule's right axis for roll. There is no independent spin solution.

The white skirt, satin shoulder, dark ports, light joints and small paired fasteners replace an orange edge, dark straps and projecting attachment posts. Low retains the main features, leaving out small fasteners. The cover has its own reflective material in flight while the soft parts keep the fabric finish. The cover accounts for 5,376 triangles on High and 3,360 on Low. No changes to sealed displacement, drag inputs, mission checksum or controls.

## Measurements

Local evidence is in the crew checkout under `artifacts/verify/om33-26`. Compare `flight-cover.jpg` and `low-seams.jpg`. For the matched frames use `before/overlap-*` and `satin3/mounted-*`. See the local overlays and residuals under `before/score3` and `satin2/score3`. The final Low change concerns only the joint bands, excluded from the pressure shell contour. Both final exports were independently measured again under `satin3/score`.

| Profile | High before → after, median / worst in px | Low before → after, median / worst in px |
| --- | --- | --- |
| G214, 15 samples, 373 px span | 5.68 / 18.56 → 2.69 / 5.57 | 5.61 / 19.22 → 2.78 / 5.55 |
| G68, 13 samples, 611 px span | 7.14 / 20.88 → 5.77 / 9.48 | 7.05 / 21.39 → 5.77 / 9.48 |

Each camera is fixed across tiers and revisions. Measured the projected intersections of the imported hull and moving cover triangles along visible rows or columns. The sampled outlines meet the 1% median and 2% maximum goals. The two-axis coordinates of a particular physical fastener would be a different measurement. This comparison excludes fittings, fixture occlusions, hoses and the obscured CM to SM joint. The new drawing cannot certify a real flight vehicle. The G31 rear belt and G214 held panel pins still miss their targets.

- The old seated cover hit the anchor layer in 39 High and 33 Low triangle pairs. All subsequent 10 mm axial steps were clear. `satin1` fixed the cover interference and still hit the primary bags by 57.6 mm. The old fittings also penetrated the secondaries by about 53 mm. Extending the removable skirt while retaining the lower silver band solved both. See `float.log` at each iteration.
- The new seating test and 40 axial steps were clear on both tiers. The live early return passed a second test at 16 adjacent 50 ms ticks starting at 240039 and nine interpolated diagnostics per interval. The moving lid's low point reached 39.013 m at release and 39.963 m two ticks later. No triangle contacts at 151 poses per tier. This does not test every abort attitude or continuous time.
- The 32-sided bands sank as far as 1.65 mm inside the cone. Using 64 sides just for those three Low bands leaves at least 4.66 mm clearance. Checked the cabin, seats, windows, swept escape shroud, heated shield, sea, backing up the floats, orbit controls and cutaway separately.
- `om33-38-water` holds a new pair of daytime tests with all six bags, replacing a mismatched historical snapshot and survey for this comparison. The old files are preserved. The live volumes fit their envelopes. The minimum clearances to actual retained triangles across both levels were 31.07 mm primary and 26.66 mm secondary. The G10 and G85 comparisons remain estimates. See [the recovery notes](../research/recovery.md#retained-flange-and-floats--30-december).
- Cross-client CTest ran 16 targeted cases each in native and WebAssembly. Both pilots also returned the same snapshots through the early release. The 46 prepared web inputs passed. Rechecked browser renders on the development Mac. No new Unreal scene, Windows test, hardware phone, long recording or low-end performance result here.

## Repeat

Check both quiet-hour guards and forecast output first. Use the configured toolchains, prepared site and matching development server. Substitute a fresh evidence path. From the crew root run the following after the [standard build](../README.md).

```sh
for target in native wasm
do
  cmake --build build/$target --target pilot fabric_test --parallel 2
done
cmake --build build/wasm --target effects --parallel 2
build/native/fabric_test
node build/wasm/fabric_test.js
python3 tools/web_inputs.py
python3 tests/crew_skin.py build/assets
python3 tests/crew_floats.py build/assets
python3 tests/cabin.py build/assets
python3 tools/compare_cabin.py build/assets
blender -b --factory-startup --python-exit-code 1 -P blender/sweep_escape.py -- build/assets
export BASE=http://127.0.0.1:4185
d=artifacts/verify/new-cover-review
mkdir "$d" || exit 1
(cd web && ART=../$d/entry node --experimental-strip-types test/entry-light.mjs)
node --experimental-strip-types web/test/packed-cover.mjs "$d/entry/gl-interface.json" "$d/mounted"
node --experimental-strip-types web/test/cover-release.mjs "$d/mounted" "$d/live"
blender -b --factory-startup --python-exit-code 1 -P blender/check_cover.py -- build/assets "$d/mounted" "$d/live"
python3 tools/crew_survey.py build/assets "$d/mounted" "$d/views" --require-fit
for model in vehicle vehicle-low
do
  for view in G68 G214
  do
    blender -b --factory-startup --python-exit-code 1 -P blender/module_camera.py -- "build/assets/$model.glb" "$d/views/$view.json" "$d/$model-$view" "--mounted=$d/mounted/$model.json"
  done
done
(cd web && ART=../$d/water/web ONLY=gl,gpu node --experimental-strip-types test/water.mjs)
node web/test/bag-survey.mjs "$d/water"
python3 tools/compare_floats.py "$d/water"
```

The saved camera JSON supplies the full dimensions and crop rectangle. The SVG overlays use those crop coordinates. Browser commands in the same environment used `test/return-light.mjs`, `test/descent.mjs`, `test/study.mjs`, `test/transfer-view.mjs` and `test/lab.mjs` with separate ART folders. See `artifacts/verify/om33-32*` through `om33-39*` and the before and after web comparison in `om33-35-seam.png`.
