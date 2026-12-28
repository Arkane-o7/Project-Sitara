# M2 · Why the three mains drift apart in the film

28 December 2026 · REC.rig 1 measurement only. The player and the forces are unchanged. See [the baseline test](m2-fabric.md) and [source notes](../research/return.md#28-december--separating-cluster-spread-and-shape).

## Registration

[G103](https://www.isro.gov.in/media_isro/video/IADT_2_Video.webm) is edited footage of IADT-02 from 10 April 2026. The three times identify images at 848 × 478. They cannot place solver ticks on the real flight. Use the existing raw WebAssembly exports in both tiers at exercise tick 242000. This is one fully open state with a mean angle of 17.96° from the cluster axis. Compare each frame independently.

1. Register the three vents and capsule centre. Choose the matching once per frame using the baseline orthographic fit. Use the image centre for the principal point. Refit the camera for each hypothesis, including pinhole lenses with horizontal fields of 20°, 40° and 70°. No known lens calibration or correction for distortion.
2. Keep the original geometry for the control. In one trial rotate each complete canopy about its own bridle by a common angular increment away from the mean line. Each vertex retains its distance to its bridle within 2 × 10⁻¹² m. In the other trial apply a single uniform multiplier to all three domes around their own pressure centres. In these two trials include the lower right dome's horizontal width alongside the eight marker coordinates, with equal weight per pixel residual. Report the remaining width error too.
3. Reserve the visible edges of the upper and left domes. Omit the two unresolved edges at 57 s. Evaluate each trial on both meshes with the same transform and every vertex. Normalize each error by that dome's longest measurable span. It is a lower bound on size if the edge is occluded. The previous [full contour check](m2-fabric.md#comparison-with-iadt-02) holds out the third dome as well and therefore has different medians.

## Independent outline errors

Each pair is median / maximum in pixels for High. The angle column is the resulting mean from the inclined cluster axis. The chord column shows the other experiment with fixed line angles. The last two columns are mutually exclusive hypotheses.

| Film time | Lens | Edges | Original | With angle change | Angle | Chord if resized instead |
| --- | --- | ---: | --- | --- | ---: | ---: |
| 57.00 s | Orthographic | 6 | 11.1 / 20.9 | 11.4 / 19.3 | 17.65° | 16.38 m |
| 57.00 s | 40° | 6 | 13.7 / 17.7 | 13.6 / 15.6 | 17.54° | 16.03 m |
| 61.00 s | Orthographic | 8 | 38.8 / 55.3 | 7.7 / 17.0 | 31.93° | 9.93 m |
| 61.00 s | 20° | 8 | 33.4 / 55.6 | 6.5 / 16.6 | 31.71° | 9.94 m |
| 61.00 s | 70° | 8 | 28.2 / 56.6 | 10.0 / 19.8 | 29.03° | 10.15 m |
| 63.40 s | Orthographic | 8 | 43.0 / 50.8 | 2.4 / 7.2 | 34.84° | 9.08 m |
| 63.40 s | 20° | 8 | 39.1 / 51.0 | 2.2 / 8.5 | 33.95° | 9.11 m |
| 63.40 s | 40° | 8 | 35.6 / 51.8 | 4.6 / 13.1 | 32.89° | 9.11 m |
| 63.40 s | 70° | 8 | 32.2 / 54.3 | 7.3 / 21.4 | 31.05° | 9.06 m |

All 36 cases have High and Low median and maximum differences under 0.25 px. In the best angular median case the marker RMS is 4.07 px, the width error +1.84 px and the two relative outline errors 2.25% / 8.54%. These exceed [the review thresholds](../MODEL_ACCURACY.md) even before the ±3 px picking uncertainty. The early view still disagrees and the symmetry assumption is visible. The viewing geometry, estimated suspension length and real change of inlet diameter remain confounded. Do not drive an animation, a timed event or the force law from these fitted angles.

## Reproduce

Generate both surveys as in [the fabric check](m2-fabric.md#reproduction). Keep them together with the two state files. Python needs NumPy, SciPy and Pillow. No film or game launch is needed to repeat the calculations on those exports.

```sh
python3 tools/quiet.py
mkdir -p artifacts/verify
python3 -Werror tools/cluster_projection.py --check artifacts/verify/projected-recheck.json
```

Local proof is in `artifacts/verify/canopy-reference.log`, `projection-guard.log` and `projected-recheck.json`. The first pass emitted arithmetic warnings during bulk matrix products. Explicit contraction over coordinates removed them. Maximum change across the reported error summaries was below 0.00001 px. A second warnings-as-errors run including the regression guard reproduced the JSON byte for byte. The guard checks REC.rig 1 behaviour only. Keep it for the old specimen and assess new forces on a separate run, including loads, line slack, asymmetric failures, entry speeds, peak acceleration, splashdown and the whole mission.
