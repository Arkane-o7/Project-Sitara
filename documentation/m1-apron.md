# Second Launch Pad · protection system and ground approach

27 December 2026. Development reconstruction of LPS 3, SLP 4 and YARD 1, viewed at roughly 15–300 m. See [references and limitations](../research/pad.md). Photographic error against the 2023 M4 pad called the earlier plan and height interpretation into question. The four measurements below use one projection per frame. The conventional launcher in the photograph sets optical scale and is excluded from scoring the pad. No M4 configuration inferred for the crewed cabin.

## Measurements

[Survey code](../tools/pad_survey.py) uses a centred camera with focal length, translation and roll, pitch and yaw. Resize G34 P20 and P21 to 1600 px wide and G15 m625 and m631 to 1100 px. Control the focal estimate with G18 and G35 conventional launcher endpoints, visible tips and approximate mast base centres. P21 crops the tips, so two rear upper landings are controls and excluded from its score. G15 foliage hides the near bases. Use the projected axes at a lower, separate chord for a lateral constraint. Keep the original G15 scoring targets. No image distortion correction.

A joint fit for width, depth offsets and heights using all four frames, before the extra G15 chord constraint, gives x ±46.01, y −48.66 and +69.33, grade to tip 133.79 m. Using only P20 and P21 gives ±45.79, −45.65 and +64.00, 133.39 m. Omitting P20 gives ±45.57, −50.70 and +67.22, 132.45 m. These variations describe sensitivity to picture choice, not survey precision. Rounded the plan to ±46, −49 and +69. The former overall 120 m hypothesis left the elevated rocket tip about 36 px too high. P20 collar height is approximately 123 m above grade. Adopted 2.7 m to the steel shoe, 120 m structural span under G26 and G36 and 10.8 m above the collar to the tip, 133.5 m overall. Intermediate landings at 41.45 and 87.5 m, taper and attachment heights are estimates. G26 does not settle whether the protection stack actually exceeds 120 m.

Read vertices from both GLBs with [tests/pad.py](../tests/pad.py). Each tower measures 2.7 + 120 + 10.8 m within 0.1 mm of the proxy, with shared endpoint planes. Preserved the original structural span test, separated the two ends, and added independent tests of each interface and the total. The old file failed the footing and apron checks. Also verified the 10 × 10 × 70 m shaft, 19.5 × 19.5 × 8.6 m launch pedestal, walk route and hatch sweep.

| Source | Scored landing centres | Before median / max px | After median / max px | Control RMS px, before → after |
| --- | ---: | ---: | ---: | ---: |
| P20 | 8 | 12.71 / 17.46 | 2.65 / 5.91 | 17.01 → 2.18 |
| P21 | 4 | 33.27 / 56.20 | 10.73 / 21.25 | 9.33 → 4.59 |
| m625 | 8 | 3.60 / 13.38 | 4.46 / 15.73 | 2.82 → 3.07 |
| m631 | 8 | 5.46 / 10.83 | 2.69 / 9.99 | 3.77 → 3.06 |

Both levels agree. G15 near/far median and maximum on spans 670/405 px are 0.80/2.35% and 1.10/1.23% for m625, 0.54/1.49% and 0.48/1.11% for m631. The m625 east landing selection is uncertain and the largest residual persisted. Retained it. P21 near feet and lamp boxes show visible lateral drift. The G15 m625 six gallery endpoints now give 3.63/4.16 px on about 220 px, above the median target. Crane toe 3.08 and 2.48 px. Gallery heights differ in other photos as expected from their independent vertical travel. These are iteration residuals after revisiting the earlier holdouts. Additional independent views and five controls per component remain necessary. No whole-tower accuracy claim.

The elevated projection places twin stand bases roughly 20.3 m each side at y −25.1 and the inner edge of the lawn around y −44. Ground-intersection estimates from P20/P21 for that edge are −43.95/−44.38 m. Built separate risers, two asphalt entries, oval grass island, low rail, right-angle path and sign in original strokes. Five projected landmarks (bases, lane mouths and lawn) give 1.87/2.10 px median/worst in P20 and 9.37/15.43 px in P21. Against the approximately 240/525 px entry spans the P21 result misses both targets. Grade and the truncated near landing perspective still matter. Close pavement texture, below-grade deflector, buildings and ground vegetation remain open. A mirrored header in the first render was unsupported and removed. The shared foreground replaces the old overlapping browser slabs.

## Repeat

```sh
mkdir -p artifacts/services/final
python3 tools/assets.py
python3 tools/pad_survey.py build/assets artifacts/services/final
python3 tools/compare_pad.py build/assets
blender -b --factory-startup --python-exit-code 1 --python blender/pad_camera.py -- build/assets/pad.glb artifacts/services/final-20.png artifacts/services/final/camera-20.json
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --probe
python3 tools/desktop.py --low --probe
python3 tools/desktop.py --route
python3 tools/desktop.py --survey
python3 tools/web_data.py
npm --prefix web run build
# With preview on 4173
cd web
for t in lab flight walk cross-runtime handling study; do BASE=http://127.0.0.1:4173 ART=../artifacts/services/reg-$t node test/$t.mjs || exit 1; done
python3 ../tests/parity.py --wasm ../artifacts/services/reg-cross-runtime/high.json ../artifacts/services/reg-cross-runtime/low.json
```

The optional fitter used NumPy 2.0.2 and SciPy 1.13.1. Local evidence in `artifacts/services` includes `before`, `before-final.txt`, `lattice-compare.jpg`, `yard-review.jpg`, `final/fit.txt`, `final/original.txt`, `final-over-*.jpg`, `review-low.jpg`, `ue-review.jpg`, `ue-overview.jpg`, `real-flight.jpg`, `remote.jpg`, `game-check`, `reg-*` and `ue.log`. Reran the original pack with the revised measurement code for the table. The earlier visual plates use the first lens estimates. Generated translucent overlays and neutral renders at both detail levels. Raw references and plates remain local.

Mac high and Low reported 357/333 sections across the test scene, worst extent residual 0.00545 mm from the GLB. Both matched 11 snapshots, 21 events and 30 origins. Route and nine survey frames passed, including an east surf difference of 39 m. Local browser lab measured actual imported steel, foundation and lead heights and lawn extent at three viewport/backend settings. Reviewed the tower across the labels and improved their contrast. WebGPU, forced WebGL 2 and touch-sized Chrome passed lab, held ascent, orbit, inspection and pad walk. Both browser parity files matched. Also retested real-time controls, saves, early cutoff and restore. The Mac horizon is sparse, browser trees are coarse, lights cast hard shadows and the air needs work. Release and physical low-end computer results remain open. Storage 52.752 GB counted, 113.77 GB free.
