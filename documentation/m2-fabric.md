# M2 · Protective cover, parachutes and suspension

27 December 2026 · REC.rig 1 · Development reconstruction. The flight dynamics remain on the [same command timeline](m2-flight-agreement.md). The original [cloth generator](../simulation/src/fabric.cpp) runs in C++ on the Mac and in a separate WebAssembly presentation module in the browser.

From Earth press **P**, **5**, **Enter** for the early daylight exercise. Follow the cover, two drogues, three extraction paths, reefed mains and three fully open domes. Press **1** to request real time, **Space** to pause, then orbit the suspended capsule. **N** opens operations. The vertical readout is positive up. Ground speed is the horizontal component over rotating Earth, independent of the local water velocity. The map still provides inertial information. A default pass through day three has different lighting and timing.

## Structure and evidence

The [source notes](../research/return.md#air-drop-and-abort-film-review--recrig-1) include the agency texts, film identifiers, search for engineering and reusable mesh sources and limits by variant. This work imports no external geometry or artwork. It uses [the rig solver](m2-parachutes.md) for ten pressure centres, substep line loads, anchor changes, inflation, release and drift. Presentation subtracts the instantaneous CM in binary64 before conversion into vertex buffers. The position, attitude and sign of the simulation axes stay unchanged.

| Feature | Inputs and measurement | Qualification |
| --- | --- | --- |
| Apex | G104 at about 45 s. The retained crown collar rises to 39.700 m on the assembly datum. The moving cover uses the 39.504 m packing station plus a hollow profile. Its central underside clears the nominal collar height by 11 mm. | The estimate includes six broad ribs. Point-mass flight supplies position. Leader direction approximates orientation. No telemetry on spin or construction. |
| 2 cover and 3 pilot chutes | G78 diameters 2.5 and 3.4 m. Rehearsal projected spans at full opening 1.75 and 2.38 m. | Colours, 20 gores and suspension lengths estimated. |
| 2 drogues | G78 and G79, 5.8 m nominal. G104 at 47.6 s supports green and orange zones. Estimated 3.886 m projected diameter. | Ribbon vents are through openings. Radial tapes, 28 gores and slot widths estimated. |
| 3 mains | G78, G82 and G103. 25 m nominal, 0.69 projected factor. Measured skirt chord 17.2500 m and depth 6.847 m on all three live meshes in both detail levels. | G103 supports 16 alternating sectors and a colour reversal. Gore count, normals at seams, pressure-centre offset, small vent, profile and underside estimated. G104 uses other markings too. |
| Suspension | G29 and G103–104. Riser starts at the actual solver anchor, then splits toward the skirt. The free end follows a decaying direction after the release tick. | Cable slack, free shape, width, wraps and extent of canopy shadow are illustrative. No explicit deformation or cloth collision solver. |

Nominal canopy diameter is the input to the drag convention. The profile and dimensions of deployed cloth are distinct estimates. The 17.25 m main span is 4.93 times the 3.50 m module diameter. This exceeds the approximate 4.11–4.76 apparent ratio in the separate G78 descent image and falls inside the 4.44–5.63 range in G82. Neither picture establishes the true projected ratio without a lens fit. Do not tune drag to match a still.

## Comparison with IADT-02

[Survey export](../web/test/canopy.mjs) samples each of the three deployed runtime mains at tick 242000, keeping its centre, orientation, anchor, area and vertex order. [Projection check](../tools/compare_canopy.py) fits one weak-perspective camera to three observed vents and the CM centre. The capsule is represented by its centre in this registration only. The numerical comparison holds back horizontal and vertical outline extrema. Use the same transform for both detail levels. The uncalibrated camera, different test mass, ±3 px manual picks and changing separation prevent precision acceptance. The neutral views exclude rigging for clarity. Compare game captures separately.

| G103 time | Withheld outline measurements | Median / maximum absolute error, High and Low | Observation |
| --- | --- | --- | --- |
| 57.00 s | 10 | 8.60 / 20.86 px | Close cluster. Measured outside widths about 90–104 px. |
| 61.00 s | 12 | 37.01 / 55.28 px | The real domes spread. The fitted simulator domes are much too large relative to their separation. |
| 63.40 s | 12 | 42.60 / 55.32 px | Large mismatch persists. No separate scaling of the pieces. |

**Open discrepancy.** Neither detail level meets the [photo target](../MODEL_ACCURACY.md). The model tends toward a symmetric spacing around 18.89 m between pressure centres. The observation is inconsistent with one static ratio over this sequence. Assess forebody wake, opening transients, added mass and side force against other test cases and the time history before revising the solver. A reconstruction of a different trial is an independent check, not operational validation.

## Reproduction

Follow [the build instructions](../README.md) for native, WebAssembly and game data. Refresh the Unreal materials once for this change. Use the existing preview and substitute its local port in BASE. No raw film or review captures ship with the game.

```sh
python3 tools/quiet.py
python3 tools/check_kit.py
ctest --test-dir build/native --output-on-failure
ctest --test-dir build/wasm --output-on-failure
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
python3 tools/desktop.py --descent-test --offscreen --mute --size 1280x720
python3 tools/desktop.py --descent-test --offscreen --mute --low --size 1024x576
(cd web && BASE=http://127.0.0.1:4175 node test/descent.mjs)
node web/test/canopy.mjs
python3 tools/compare_canopy.py
```

On this checkout existing materials were present. The incremental command was `SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials` after generating base assets. It compiled both M_Fabric and M_Rigging. To repeat the colour measurement with a locally accessible G103 reference frame, use `python3 tools/measure_canopy.py artifacts/reference/film/air2-61.jpg`. The comparison can use the three optional original-size local stills named air2-57.jpg, air2-61.jpg and air2-634.jpg under the same folder. Without them it still measures and renders the geometry. Keep all overlays local.

## Results and open work

- The missing header initially prevented the new stand test from compiling. It subsequently exposed the absent seated cover. The corrected generator passes full, partial and packed diameters, line detachment, deactivation, vertices and indices, finite normals, return to High, mounted/free cap continuity under a common axis and malformed input. Both ctest suites passed, 68 native and 67 WebAssembly. Logs under `artifacts/verify/ctest-*.log`.
- The shared input flight is compared at 20 observations in [Unreal](../tests/desktop_descent.py) and exercised from the [browser chooser](../web/test/descent.mjs). Actual daylight release, extraction, full descent, impact and post-impact ticks include 240040, 241400, 241696 and 245999 as event boundaries. The screenshots sample both sides of transitions. The checks require geometry on deployed frames, no suspension before activation, and the mounted cover before deployment. The web test independently checks ground and vertical readouts and requires over 3.88 m apparent horizontal separation in the full drogue shot.
- Original absent meshes are visible at `artifacts/before-descent/`. Compare `artifacts/descent/initial/`, `pre-shade/`, `pre-cover/` and `inline/` with `artifacts/descent/web/`. The inline pair appeared as one from the original lens. The new broadside is a camera movement only. Narrow portraits now place captions inside the task. High browser at tick 242000 draws 31,584 solid and 1,068 line triangles, with 8,256 and 588 on Low. The browser captured 20 views each in WebGPU 1280 × 720, WebGL 2 Low 1024 × 576, WebGPU Low 393 × 852 and WebGL 2 Low 320 × 568. Compare `artifacts/descent/survey/` for local neutral views and alpha overlays.
- Unreal game captures and state under `artifacts/ue/offscreen/descent/` and `descent-low-1024x576/` use the same pilot. Compare 00, 02, 07, 09, 11, 14 and 17. The earlier systems archive does not contain the new rig. The close ocean, crew, floats, night lighting and ship remain open. No release claim, packaged test of the new code, Windows hardware, or low-end performance measurement in this pass.
