# M2 · Assembly axis and rail contact

28 December 2026 · model 384680e3 · ground 2 · Q02–04, Q06, Q09, Q10, Q19, Q33–37, Q39 and Q40

The flight clients now share the stationary integration buildings, full roadbed and steel rails. The command pilot can run the complete preparation sequence. Gate motion, hoist travel, the mobile mechanism and engineer controls still need integration into the player views. Initial conditions and assumptions are in [ground rehearsal](m2-yard.md). See [evidence and rejected roof identification](../research/pad.md).

## What was tested

Run the [usual core and flight checks](m2-yard.md) after updating the two CMake targets. For the connected exercise run `python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/graded/tilt --full`. Use artifacts/graded as the parent for nominal, early and escape flights and eight start checks. Include the recovered fixtures 98cd, ca8b and 3688 from artifacts/pass. Use `python3 tools/quiet.py` first. All paths below are local to the prepared development tree.

| Check | Observations | Evidence under artifacts/verify |
| --- | --- | --- |
| Schema and build | A first bad grade reported the wrong key. Rechecked both constraints independently. Passed 79 native and 78 Wasm tests. | graded-scenario, tilt-native-all, tilt-wasm-all |
| Model revision | Previous start guard rejected the model as expected. Rechecked nominal and early return before updating the guard. Eight named starts then matched both sets of continuous flights and the abort. Restore and streamed load rejected the three old models without disrupting the live flight. | graded-full, graded-early, graded-escape, tilt-escape, tilt-start-native, tilt-start-wasm |
| Continuous command exercise | Both variants seated all hardware, crossed the switch and fed both liquid stages. Native and web agreed on saved and live paths, 432 events to recovery at tick 5745728. | tilt-verify |
| Regraded DEM | 27,272 line samples per tier. Top clearances 149.6–168.9 and 156–225 mm. 15,889 and 6,915 planted clumps. | graded-grade and graded-grove |
| Actual exported triangles | Old straight placeholder failed. Both twin pairs now agree with nominal gauge. As-built inputs for the junction remain unavailable. After the correction, 128,608 wheel samples per tier fit the rail tables. | hall-red, third-wheel, graded-square-red and tilt-rails |
| Exit | The first leaf-only check missed a beam across the door. Fixed side tracks and recessed folded equipment now clear a conservative swept volume up to 62.5 m. Both sets also passed the access and lift checks. | hall-crossing-red, graded-bounds, graded-walk and tilt-assets |

### Rebuild and compare

```sh
python3 tools/rollout_survey.py
python3 tools/terrain.py build/web-data
python3 tools/stands.py --compare
python3 tests/track_bed.py
python3 tests/stands.py
python3 tools/assets.py
python3 tests/rail_contact.py build/native/rail_route
python3 tools/bay_survey.py build/assets artifacts/readiness/graded
for grade in high low
do
  tier=""
  if [ "$grade" = low ]
  then
    tier="-low"
  fi
  blender --background --factory-startup --threads 4 --python-exit-code 1 --python blender/bay_study.py -- build/assets artifacts/readiness/graded artifacts/readiness/graded "$tier"
done
python3 tools/bay_survey.py build/assets artifacts/readiness/graded --overlay
```

On this Mac use `/Applications/Blender.app/Contents/MacOS/Blender`. Measurements use the actual GLB. The camera fit requires SciPy and NumPy. Optional ImageMagick composites use the original reference filenames under research/local/transfer and stay local. The two exterior comparisons each use one perspective, the same for both halls. The roof corners, VAB foot and early campaign pedestal constrain the pinhole. The pedestal centre is constrained to the old line. Eye height, station, focal length, roll, yaw and tilt are fitted, not measured. Motion and focal distortion remain unknown. Measurements below are separate from camera controls. The references informed placement, panel corrections and paint, so they are design checks, not a blind validation.

| View | First VAB median / peak | Corrected VAB | First SVAB | Current SVAB |
| --- | --- | --- | --- | --- |
| R01 g2 | 4.92 / 8.82% | 0.34 / 1.46% | 2.29 / 4.37% | 2.54 / 4.62% |
| R12 at 202.8 s | 7.20 / 12.93% | 0.67 / 1.42% | 4.62 / 8.56% | 2.38 / 4.59% |

Each pair gives error as a fraction of the pictured hall height. Seven landmarks per hall, both tiers. See graded-baseline.log and graded-chart.log with r01 and r12 in artifacts/readiness/graded. Inspected entry, interior rigging, open gate, turnback and matched views. Compare against first-views/out.png. The old hall is consistent at this distance. **The newer hall still misses the 1% median and 2% maximum targets.** Fitting both buildings worsened the R01 residual for the rear service doors. The stair placement and paint still need corroboration. Preserve the nominal widths, depth and runway until stronger evidence supersedes the drawings. The proposed side wings, incomplete platform joints, floor surfaces and shore-side facilities remain open for further passes.

### Contact diagnosis

A first actual triangle sweep found the through rail 99.53 mm above the nominal contact of the other line at 297.5 m. Holding the points flat brought the worst gap to 7.712 mm under a rigid level truck. Added a local grade per carrier tangent to the C++ poses. The four centres, swivel, grade and signed roll are included during readiness. Reran all 4,019 positions with 32 contacts each. Largest vertical residuals 0.153 mm and 0.235 mm. This tests contact loci against steel triangles. It does not certify the eventual rendered wheels, suspension, guide flange or a working switch tongue.

### Render and cost

Run `python3 tools/desktop_data.py`, `python3 tests/desktop_data.py`, `python3 tools/desktop.py --build --mute` and `python3 tools/desktop.py --mute --offscreen --survey`. Repeat the survey with `--low`. Run `--probe` separately, then with `--low --size 1024x576`. Both 16-frame probes passed. Unreal reported 1,297 and 1,113 sections with maximum extent disagreement 0.043 mm against the GLBs. Unreal stores the meshes without the browser georeferencing file. The initial check expecting a co-located site.json failed. Compared both SDEM and canopy pairs byte for byte and tested the editor buffers directly with `python3 tests/track_bed.py desktop/Content/FlightData build/web-data/site.json`. The expanded 19-frame survey includes the R12 station, gate, changeover and integration floor under live daylight. See artifacts/ue/offscreen/survey and survey-low.

Run `python3 tools/web_data.py`, `npm --prefix web run build` and preview the bundle on port 4175. In web, use `BASE=http://127.0.0.1:4175 ART=../artifacts/readiness/local/web node test/survey.mjs`. Use the same BASE and separate ART paths for lab, walk and site-cost. The starts test checked all eight entries on WebGPU and additional entries on WebGL 2, portrait and landscape screens. Sixteen successful entries preserved the original recording. For starts also set `REF=../artifacts/graded/starts/native SAVED=../artifacts/graded/early/native/orbit.sitara`.

- WebGPU and WebGL 2 lost the strips when the ship-relative offset at the pad exceeded 12 million m. The same terrain bytes worked in Unreal. Tested near clip, culling, faces, depth and camera-relative transforms separately. Restored the rail without raising geometry by rebasing the local scene at distant cameras before submitting matrices. See artifacts/readiness/tilt/web and local/web, survey-17, plus the depth diagnostics. The original contrast failure at 5.1 / 9.0 code levels passed with 60.6 / 35.6 and 88.1 / 35.7. The Mac scored 77.3 / 38.5 and 77.4 / 38.8.
- Removing buried detail and redundant straight segments reduced the detailed rail from 136,320 to 45,360 triangles. Entire pad 217,396 / 113,868 triangles at 10,165,248 / 5,325,648 bytes. Checked browser lab bounds, sections, lift access, pause and walking on desktop and touch. Vite still warns about chunk size.
- Three muted held-count passes of 180 samples per backend at 1280 × 720 on the Apple M4 Max. Measured 60 fps before and after. WebGPU p95 intervals now 16.7–17.5 ms and WebGL 2 Low 17.5–17.6 ms. WebGL 2 p95 submission rose from 2.8–2.9 ms to 3.7–5.0 ms. The browser ceiling can mask additional cost. Review artifacts/readiness/{historical,local}/site-cost.json. Windows, low-end hardware, screen-reader use and the standalone build remain unverified for this revision.
