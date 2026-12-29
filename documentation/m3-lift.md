# Bubble lift · Second Launch Pad · 29 December

Start at the pad. Use V to walk, W to enter the car, F to ride and T to face the arm. U hides the instrument strip in the browser. The recorder retains travel, barrier position and height across a pause. Boarding from the pad remains available without walking. The current controls operate the car through the action prompt. A switch on the model has no separate click target in this revision.

## Scope and evidence

[The installation photograph and associated reports](../research/pad.md#bubble-lift--erection-state-29-december-2026) are the basis for LIFT revision 4. [G120](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2022_23_Eng.pdf#page=82) is the sole calibrated view. It shows a partial interior during erection, with no scale, camera metadata or identifiable view outside. G123 reports commissioning in 2023–24. G15 and G17 show exterior faces of the conventional M6 tower. The closed tower shell stays intact. The internal shaft guides, light boxes at each landing and passive station are original interpretations. G121 and G122 support the separate arm and white room work.

| Datum | Reconstruction in metres | Basis |
| --- | --- | --- |
| Shaft shell | 10 × 10 × 70 | G26 historical reference, original pad |
| Car floor | (0,12.55,0) in pad coordinates | Existing estimated socket |
| Platform | 2.230 wide by 2.072 deep | Estimated. Unchanged walking envelope |
| Car sweep | z −0.37 to +39.99 | Includes underfloor and roof, 37.53 travel |
| Frame | Central facet ±0.61 at y 13.54. Returns reach ±1.054 at y 13.386 | Single-view fit |
| Centre clear width | 1.09 before gaskets | Estimated |
| Pane bottoms | Centre 0.107, returns 0.128 | Estimated from the lower edges |
| Sash and top | Sash 0.815–0.945. Top of glass 1.722 | Fitted to a common frame |
| Glazing | 10 mm, opacity 0.125 | Illustrative optics and thickness |
| Gate | 1.15 travel, one second at each end | Simulated barrier. Not visible in G120 |
| Fixed wall | 17 sections on 1.96 centres, upper edge 36.223 | Estimated inside well |

Both tiers replace the opaque grille, open side rails, floating panel and striped treads. The floor has a plain light finish. The temporary floor protection in G120 is omitted for the playable rehearsal. Low omits thin glazing gaskets, extra seams and fasteners. All moving parts use the existing [shared controller](m1-walk.md). The platform and 24 s cycle remain estimates. A single eye reflected about the side panels intersects an approximation of the three-part rear window. This soft reflection varies with viewing angle and distance to a landing. It omits secondary bounces, full scene reflections, glass refraction and moving reflections of the player.

## Camera comparison

A 1.64 m eye starts with feet at (0,4.25,0). The walking test travels 0.20 s right, 0.10 s diagonally left and forward, then 3.90 s forward. Resulting eye in pad space is (0.181005,9.808995,1.64). The vertical field is 49.5576°, pitch −0.332 rad and yaw 0.070 rad. Both displays are 1236 × 960 CSS pixels. The reference is the 618 × 480 CMYK image in the public report, interpreted using its PDF channel reversal. No individual crops, different lens between parts or rescaling of the model for either tier.

The doorway, front floor corners, exterior frame and silver uprights constrained the fit. The first yaw estimate left a common offset around 5–6 px. Turning 0.010 rad corrected that offset. The later sill adjustment used the initial comparison. Treat the numbers below as fit residuals. They cannot independently establish scale or the final flight configuration. The brighter window system spans 265 px across its own upper openings. Six horizontal scans and three vertical scans sample 48 transitions per renderer. Use luma 146 for the reference and 140 for the model to isolate openings from the dark blue frame. Exclude glints shorter than 13 published pixels. See [lift_view.py](../tests/lift_view.py) for every coordinate. A wider origin shift, exposure error or a blocked aperture will fail the check.

| Version | Median | Worst edge |
| --- | --- | --- |
| Web-10b | No corresponding openings | Solid back |
| First framed fit, High and Low | 1.50 and 1.00 px | Both 5.50 px, 2.08% at the right lower sill |
| Revised High | 1.25 px, 0.47% | 4.00 px, 1.51% at right sash bottom |
| Revised Low | 1.00 px, 0.38% | 4.50 px, 1.70% at right sash top |

The glass alone passes the project targets for this view. The source has soft edges and oblique perspective. The side control panel, drive, construction finish, floor joints and lighting have much greater uncertainty. The car remains labelled as a reconstruction. The bright backdrop, shadow softness and differences between the physically based hardware and the brushed surface approximation are still visible.

## Reproduction and local evidence

The [M1 walking exercises](m1-walk.md#repeat) still apply. After the standard pilot builds, check quiet hours and forecast storage before each large step. Run these from the pad checkout with the dev server listening on 4185 for the final commands. Use the main checkout for the Web-10b launcher on 4198. The references are local, ignored and deliberately excluded from Git.

```sh
python3 tools/assets.py
python3 tests/lift_fit.py build/assets
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --materials
python3 tools/desktop.py --mute --offscreen --route
python3 tools/desktop.py --mute --offscreen --route --low
python3 tools/web_data.py
python3 tools/web_inputs.py
(cd web && BASE=http://127.0.0.1:4198 ART=../artifacts/verify/g120f-base node --experimental-strip-types test/lift.mjs)
(cd web && BASE=http://127.0.0.1:4185 ART=../artifacts/verify/g120g node --experimental-strip-types test/lift.mjs)
python3 tests/lift_view.py artifacts/verify/g120g artifacts/ue/offscreen/route artifacts/ue/offscreen/route-low
```

- The initial GLBs failed with missing transparent glazing. The first directional light review showed warm spots through the walls. The web pad lamps now face outward toward the stack. At the arm the upper light is lower in intensity. The first native compile rejected a variable shadow. Renamed the local car height. Both native materials generated, with no shader errors found.
- G120e exposed a dark overlap in the top landing and the 5.50 px edge miss. The final stationary trim stops 87 mm short of the top landing panel. G120f passed the asset suite, including moving service, cabin, escape and grid checks. The G120g re-export with 21 mm higher return sills passed both glazing checks, the gate sweep, 15 body corridors and the whole car sweep, including the 37.53 m rise. Deck and hinge sockets are unchanged.
- Under `artifacts/verify` see `lift-before-after.jpg`, `lift-doorway-proof.jpg` with the two overlays, `g120g/{gpu,gl}-overlay.png` and `g120g-paired.log`. For the original interior, inspect G120 locally. Edge masks for the comparison use a 618 × 480 downsample of the game, one-pixel grayscale edge operator and a 29% threshold. The quantitative tests sample the original framebuffer captures.
- `g120g-mac` and `g120g-mac-low` contain actual editor walks, with their predecessors in `prior`. `lift-ue-pairs.jpg` compares the thresholds. Both ran eight route samples, including barrier, moving car and seat. Native camera and lift positions agreed with the pilot within 0.1 mm. At row 349 the left, centre and right clear widths in pixels were 32/156/32 and 35/159/34 at 1280 × 720. At row 482 they were 30/152/31 and 32/154/32. Both logs identify 72 glass faces at 0.125 opacity. The native walk uses a different lens from the photograph. No pixel equivalence across renderers is assumed.
- G120h repeated both `tests/walk.py` pilots, TypeScript, walking, ingress, keyboard, restore and cadence after the final export. Each cadence reached 5.65 m at tick 20 from 4.25 m. G120h-lab stopped on SVAB.column. The older lab asserted a 74 m length. The [R07 elevation study](../research/pad.md#approach-platforms) and existing bay tests use 9–74 m. Reread §§8.1 and 9.3. G120i-lab passed all three profiles with both endpoint checks and the 65 m span, still within 0.1 mm.
- G120i-handling waited on a paused manual frame after issuing resume. G120j requests a zero-time draw after each offline event before reading the text paired with the frame. It asserts the saved tick on resume and hold release. Live ascent reached MET 1.55 s at 33.74 m. Early cutoff gave surface intersection and the second branch restored the original state. G120j-flight reached tick 178142 on WebGPU, WebGL 2 and touch. From `web`, set `BASE=http://127.0.0.1:4185` and run `node --experimental-strip-types test/lab.mjs`, then `test/handling.mjs` and `test/flight.mjs` the same way.
