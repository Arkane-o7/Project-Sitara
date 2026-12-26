# Second Launch Pad · May 2026 landscape and reconstructed superstructure

**SLP revision 2 · 27 December 2026 local. Development review.** See the [evidence sheet](../research/pad.md) and [site registration](m1-browser-flight.md). The notable defect in v1 was a narrow open frame with missing protection system and ambiguous ground datum. Built an enclosed shaft, galleries, crane, lift car and landings, bridge, separate service boom, pedestrian rails, mast lattice, suspended cables and a raised launch pedestal.

## Repeat

```sh
python3 tools/assets.py --review artifacts/pad/review
python3 tests/pad.py build/assets
python3 tools/compare_pad.py build/assets
blender -b --factory-startup --python-exit-code 1 --python blender/pad_camera.py -- build/assets/pad.glb artifacts/pad/after.png
python3 tools/web_data.py
npm --prefix web run build
# With the local flight and preview servers running
cd web
ART=../artifacts/pad/runtime node test/flight.mjs
ART=../artifacts/pad/runtime node test/handling.mjs
ART=../artifacts/pad/lab BASE=http://127.0.0.1:4173 node test/lab.mjs
```

Five files matched a second independent export. The mesh test found shaft 10 × 10 × 70 m, pedestal 19.5 × 19.5 × 8.6 m and four mast tips 120 m above the base, within 0.1 mm of proxy targets in both GLBs. The two arm sweeps use actual vertices at 1° increments. The first attempt left one at 2.137 m radius during retraction. Shortening the bridge and moving supports brought its minimum to 2.403 m (2.406 low) and stowed minimum to 6.975 m. The lower arm moved from 2.079 to 8.403 m. These are distances to the stack axis. Continuous triangle contact, mating faces and the lift route still need checking.

## Fit and correction

Local evidence in `artifacts/pad` includes `audit.jpg`, `before-compare.jpg`, `after-compare.jpg`, `low-compare.jpg`, `final.txt`, `review/`, `fixed.jpg`, `lab/` and `runtime/`. The before render uses the d629a99 pack. The comparison camera renders the pad separately, with the conventional LVM3 masked out of scoring. Fit one pinhole per 1100 × 733 frame from mast tips, feet and conventional vehicle length, including roll and offset. Check the intermediate landings and crane independently. No per-object adjustment of projection.

| G15 frame | Landmark group | First pass median / max px | Corrected median / max px |
| --- | --- | --- | --- |
| m625 | 8 mast landings | 7.95 / 11.34 | 3.97 / 10.46 |
| m631 | 8 mast landings | 8.57 / 11.28 | 3.58 / 9.01 |
| m625 | 6 service leaf ends | — | 1.88 / 2.78 |
| m625, m631 | crane toe | 18.47, 17.72 | 1.53, 2.52 |

Changed mast taper, landing levels, working galleries and crane angle. Both detail levels now give the same table. These are iteration residuals. The front pair (670 px span) reaches median / max 1.22 / 1.56% and 0.66 / 1.35% respectively. For the rear pair (405 px), 0.68 / 1.00% and 0.43 / 2.12%. The first median and last maximum miss the target. Edge ambiguity, occlusion and similar camera angles limit inference. Keep the original manually chosen landmarks. More resolved views and five independent landmarks per component remain necessary.

On the actual client a mast crossed the first inspection view. Compare `lab-obscured.png` with `lab/gpu-pad.png`. Shifted that view and the flight director, connected the real tower camera socket and withdrew both booms from the core state. Reviewed 21 inspection captures plus 24 mission and 9 control images across desktop WebGPU, forced WebGL 2 and phone-sized viewport tests. Held launch and orbit, save, restore, cutoff, branch tests passed. Tower lighting clips on white cladding. The arm-to-hatch gap, distant trees, hazy horizon, ground registration and prelaunch lighting need further work. No final art or low-end hardware claim.
