# M2 · Service module fit before rebuilding

27 December 2026 · Q02, Q06, Q11, Q18, Q34, Q35, Q37 and Q40. **Fail** for the folded arrays on both exports. This is a diagnostic checkpoint. [Sources, variants and exclusions](../research/geometry.md#sm--service-module-evidence--27-december-2026).

## Baseline and repeat

- Source at `5bcd0da`. The Mac package uses the same M1 exterior. Run `python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo visit --size 1920x1080` with the matching M1 pilots and inspect the transfer and orbit frames. Locally, `artifacts/arrays/old.jpg` uses the two matching shots from the sustained controller flight. The blue cylinder persists after separation and during certified orbit without visible arrays.
- Run `python3 -W error tools/module_survey.py build/assets artifacts/arrays/before` on the original pair of exports. This reads every vertex after undoing glTF basis changes. It should exit nonzero for the original model. Local exports retained in `artifacts/arrays/original` and results in `artifacts/arrays/before.log`.
- Python 3.9, NumPy 2.0.2 and SciPy 1.13.1 here. Reproduce the overlay below with ImageMagick and librsvg after placing the [G68 reference](https://www.isro.gov.in/media_isro/image/index/Latest/Integrated_Crew_Module_Service_Module_Clean_Room.jpg) in the ignored local directory. Only the landmark measurements and reproducible analysis code are in Git.

```sh
p=artifacts/arrays/before
magick research/local/arrays/clean.jpg -resize 1100x -crop 1100x1060+0+125 +repage "$p/fit.jpg"
rsvg-convert "$p/vehicle.glb.svg" -o "$p/mesh.png"
magick "$p/fit.jpg" -modulate 94,0 -type TrueColor "$p/mesh.png" -composite -resize 610x "$p/edges.jpg"
```

## Fit

One pinhole projection for the whole assembly, zero roll and no distortion correction. The raw photo is portrait. Measurements are on the uniformly scaled 1100 × 1650 view with 125 pixels removed above the comparison. Principal point assumed at (550, 700) in this crop. Fit to the two shield tangents, downweighted CM seam and shoulder points and six exposed outer leaf corners. Retain the four less certain inside edges of the stacks separately. Angles, distance and dimensions are correlated. The low-information top landmarks constrain perspective weakly. A single view cannot calibrate the concealed face.

| Datum | Fitted value or result |
| --- | --- |
| Camera | Reference depth 15.96 m at stack z = 35.45 m, tilt 8.15°, model yaw 33.19°, focal length 2827 pixels at 1100 pixels across. Numerical camera in `camera.json` with right, forward and up rows. |
| Outer plane | Estimated absolute x of 1.942 m. Visible leaf spans 1.639 × 1.604 m about z = 35.317 m. These digits document the solution, not measurement precision. |
| Shield | In-sample errors 2.35 and 3.06 px at the tangents, seam 4.69 px. The scale comes from a prior CM reconstruction. |
| CM top | At the assumed shoulder, residuals 30.35 and 29.60 px. Crown 16.13 px. Differences in variant, calibration, landmark choice and geometry remain unresolved. Retain the independent [capsule review](m1-capsule.md). |
| Panel planes | In-sample errors 0.79–4.51 px. These are geometric estimates fitted to the photo. No mesh accuracy score follows from them. |
| Actual M1 SM | **Fail.** Radius up to 1.7259 m, zero moving wing layers, cylindrical blue shell on both exports. See `before/edges.jpg` for per-layer hulls in pink, fitting markers in green, held edges in orange. The per-layer convex hull overstates the outline for disconnected pieces. |
| Independent review | The G67 drawing and G06 photograph corroborate wing count or faceting qualitatively. Four held stowage corners alone do not meet the five-landmark target. Obtain an additional calibrated angle when available. |

## Next comparison

Keep this camera and crop fixed. Check geometry in front of and behind the hinge, real layer transforms on both quality levels, full deployment sweep, fit under the escaping shroud, array normals against the electrical calculation, aft propulsion clearance and both runtime imports. Compare stowed and deployed views separately. Do not rate the entire assembly verified on this single fit.
