# HLVM3 geometry sheet · rehearsal v1 · 2026-12-27

All measurements are in metres. The origin is the vehicle base at deck elevation. In Blender +X faces east, +Y north and +Z up. The stack is a design reconstruction, combining a public uncrewed hardware reference with an imagined cabin. No photo, emblem or third-party geometry is used in the model.

| Input | Evidence and uncertainty | Application |
| --- | --- | --- |
| Tip elevation 53 | Verified [G04, vehicle summary](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html), precision unspecified | Stack excluding mount |
| Twin 3.2 diameter motors, length 20 | Verified [G12, booster test](https://www.isro.gov.in/ISRO_successfully_tests.html) for the tested HS200 motor | Applied to the cylindrical shell only as a modelling assumption. G12 does not establish the precise axial endpoints for the G1 flight assembly. |
| Booster envelopes about 25.75, 4 diameter centre stages | Estimated to within about 1 m length and 0.25 m diameter from [G13, LVM3-X characteristics](https://www.isro.gov.in/ISRO_EN/mission_GSLVMkIIILVM3.html) | Older vehicle used for family proportions only. No C25 performance transfer |
| Pair flanking liquid core, broad white shroud, slender escape head with projecting nozzles | [G01, HLVM3 profile and OM cutaway](https://www.isro.gov.in/ISRO_EN/Gaganyaan.html), [G04 assembly](https://www.isro.gov.in/media_isro/image/index/Latest/GaganyaanG1_CARE_Lvm3.png), [G05 integration close view](https://www.isro.gov.in/media_isro/image/index/Latest/Liquid_Stage_L110_Motor_Straps_ons_HS200_HLVM3_integrated_SDSC.webp) | Compare silhouette to programme profile. Use G05 for visible hardware. G01 depicts an older C25-G configuration. Orange bands and the current numeral placement are unverified art choices. |
| Core top 21.4, cryogenic interface 34, crew base 36.8, escape shoulder 41 | Estimated within 2 m by fitting the profile to 53 m. No inference of internal design | Versioned game interface heights. All other detailed dimensions in the recipe, including gauges of metal, tank ends and connections, are illustrative |
| Lift, arm and service tower | [G03, pad facilities](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291083) confirms facilities | Layout, orientation, walking distances, structure, colours and reach are illustrative. Arm meets a reconstructed hatch |

The calibration rig is synthetic. It uses a 1 m staff, a handed index 01, and a socket at (1, 2, 3) in Blender, (1, 3, −2) in glTF and (200, 100, 300) cm in Unreal. Test separately from the clean scene.

## First comparison · M0 assembly f68af28

**Status** — development model. Compared the front view from the [initial render set](../documentation/m0-assembly.md) with the [ISRO integration photograph](https://www.isro.gov.in/media_isro/image/index/Latest/Liquid_Stage_L110_Motor_Straps_ons_HS200_HLVM3_integrated_SDSC.webp) from [G05](https://www.isro.gov.in/Achievements_of_Department_of_Space_2026.html) and the [earlier programme profile](https://www.isro.gov.in/media_isro/image/gaganyaan/Gaganyaan_Test/image1.jpg.webp). This is a qualitative comparison. The integration image shows partial assembly, and the profile labels the older C25-G upper stage. Neither establishes the entire final crewed configuration.

| Feature | Observed in both vehicle GLBs | Next step |
| --- | --- | --- |
| Vehicle-only extent | 53.000 m from minimum to maximum glTF Y, consistent with G04 | Preserve this while changing individual stage contours. Verify component landmarks separately. |
| HS.1.shell and HS.2.shell | Each spans 3.200 × 20.000 × 3.200 m along glTF X, Y, Z | Consistent with the chosen G12 proxy. Check endpoint assumptions against flight hardware independently. |

Measured the uncompressed POSITION vertices with parent translations applied for both normal and low-detail exports. The existing asset test covers assembly bounds, component identities and topology. Add regression coverage for separate part dimensions as the models evolve.

**Open corrections, in order**

1. The front render has pointed, rotationally symmetric booster tips. G05 shows a broader, rounded crown and a shoulder with a different transition. Compare the top contour and inboard and outboard edges from a second angle, then refine both boosters. Review the gap next to the core.
2. The broad orange paint bands, checker placement and 01/02 lettering in the first render lack matching G1 evidence. Verify top and bottom edges, orientation, colour and scale from dated photographs. Distinguish temporary assembly covers from flight finishes. If still unknown, use a restrained, clearly identified reconstruction.
3. Check aft skirts, longitudinal external housings, visible panel breaks and the relative positions of core and booster ends. Verify the shroud, crew access and escape assembly against their own references. Preserve the [documented hardware variant](../RESEARCH.md).
4. Rebuild both exports, capture matching before and after views and record the [accuracy review](../MODEL_ACCURACY.md). The first profile check does not certify hidden interiors, pad geometry or artwork.

## Assembly v2 · 2026-12-27

This revision supersedes the v1 artistic dimensions in the first table where listed. Physical layout choices remain estimates. See the [direct comparison](../documentation/m0-contours.md).

| Landmark | Modelled value in metres | Evidence and limits |
| --- | --- | --- |
| HS axes and body | x = ±3.92, cylinder z = 2.55–22.55, diameter 3.2. Overall z = 0–25.75 | G12 motor proxy, G13 length proxy. Offset estimated ±0.15 from central gap in G15. Axial endpoints uncertain by at least 0.5 |
| HS crown | Upper centre displaced 0.65 inward, tip z = 25.75 | G05 rounded shoulders agree qualitatively with G14 slant, G15 images and G16 p. 13. Allow ±0.15 offset. Loft table in vehicle.py |
| HS lower | Flare about 4 across, outboard housings to z ≈ 7.1 | G05 and G15. Estimated ±0.25 diameter and ±0.8 housing length |
| LC | Taper under 6.64, engines at y = ±0.89, exit z = 1.25. Core top z = 23.51 | G05 partially stacked core and G15 lower detail. Centres and heights estimated, ±0.2 and ±1.5 respectively. No claim about exact G1 crossing plane |
| CY | Bell nests inside previous structure at z = 21.47. Black region above 23.51, upper interface stays 34 | Illustrative colour and internals. G15 conventional launcher uses a different upper stage. Keep C32-G per G05 |

The v1 orange panels, checker rows and booster numbers were removed. The v2 typography is an independent reconstruction of visible words from the family reference, without a logo, mission code or implied endorsement. G05 shows a partly assembled stack, not its finished markings. G1-specific livery and the side opposite the camera remain uncertain.

## SLP revision 2 and crew constraints

The [pad sheet](pad.md) supersedes the original lift and tower assumptions. G26 provides the old installation dimensions. The vehicle-to-bridge seal is open work.

[G29 · HSFC seat tender, PDF pp. 46–50](https://www.isro.gov.in/media_isro/pdf/Tenders/2023/PublicTenderHSFC_PT_22_202324.pdf#page=46) shows semi-supine occupants, the display, a side opening near the head ends and a tapered access envelope. Read Figure 2 visually at high magnification. The opening is 604 mm high and 744 to 820 mm wide. These provisional values require a variant check. Do not add component allowance masses on top of the loaded module. [G30 · 2019–20 report](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2019-20.pdf#page=70) gives an early 3 m by 3.5 m double structure. Resolve the current model's 3.64 m diameter and circular hatch against newer sources, including what counts toward the outside diameter. A marked hatch and three sockets do not demonstrate a working interior.

## Assembly v3 · CM, CAB, ES, SM · 2026-12-27

The pressure vessel is a crewed reconstruction. G31 identifies the [TV-D1 abort article](https://www.isro.gov.in/ISRO_EN/First_Crew_Module_Gaganyaan_test_flight_TV_D1.html) as unpressurised, representative of the overall size and mass. Its [front](https://www.isro.gov.in/media_isro/image/index/GaganyaanTVD1_2.jpg) establishes the rounded shoulder and lower lip, access shape, panel breaks and latch pattern. The [opposite view](https://www.isro.gov.in/media_isro/image/index/GaganyaanTVD1_4.jpg) checks the taper and underside. The [further dressed assembly](https://www.isro.gov.in/media_isro/image/index/GaganyaanTVD1_3.jpeg) has different wall finishes and an orange lower edge. The [G08 test photo](https://www.isro.gov.in/media_isro/image/index/Latest/Pre.JPG.webp) shows a peach surface, flange and separate test support. Retain an estimated thermal lower rim and pale shell, no markings taken from photographs. No test stand, lift sling, support frame or unverified emblem on the flight article.

| Element | Model and datum, metres | Basis |
| --- | --- | --- |
| CM | Bottom 36.700, top of collar 39.700, max diameter 3.500. Previous 3.711 radial envelope with projecting fittings | G30 nominal envelope. Unknown end treatment and rounding. Stack offset remains estimated |
| CM skins | Taper starts at 37.075 and ends at 39.047. Decrease 0.278 radius per axial metre. Inner wall inset 0.107 | Taper from G31. Rounded transitions via lathe. Actual wall thickness, standoffs and window geometry illustrative |
| CM access | Centre 38.095 on +Y. Clear projected width 0.820 at 37.793, 0.744 at 38.397 | Provisional G29 envelope. Location estimated using G31. No claim about door actuation |
| CAB | Three semi-supine couches at x = −0.68, 0, 0.68. Head ends +Y. Sight line to display 0.721 | G29 Fig. 1 relationship. Posture, spacing, webbing, instrument layout, light, colour and clearance proxies illustrative |
| ES | Separate larger opening centred on CM, straight shroud 34.44 to 39.87, outside radius 2.22 | Inferred access requirement. Tracks on each side, offsets, moving panels and timing are game mechanisms |
| SM | Upper flange to shield adapter 36.684 to 36.748 | Estimated contact only. G08 confirms a physical interface, without establishing these dimensions or the remainder of the service module |

The [crew inertia comparison](../documentation/m2-inertia.md) brings the physical flight envelope into agreement with the measured shield. The former 4 m diameter belonged to the stage envelope and overestimated the independent crew module area by about 31%. The detailed mass distribution remains estimated.

The [new comparison](../documentation/m1-capsule.md) supersedes earlier hatch, nose, seat and shield assumptions. Rear image residuals remain above target. Revisit the collar, rear fittings, windows, door motion, livery and occupancy as better evidence appears.

## LV v6 · Onboard optics

Axes below refer to the vertical assembly, in metres east, north and up from the nominal launch datum. These are **illustrative virtual camera housings** on the G1-based crew rehearsal. No specific flight-qualified camera, assigned pitch-plane sign, case drawing or reusable CAD was established. The earlier structural evidence G05, G12, G15 and G16 constrains the available clearance. G53 describes nose and base separation rockets on the older LVM3-X. The films do not establish the same hardware or force history on a crewed flight.

| Carrier | Pupil and sight line | Evidence and uncertainty |
| --- | --- | --- |
| CY | (±2.140, 0.060, 30.600), axis proportional to (±0.200, −0.166, −1), 46° vertical | Apparent crown height and projected centre in the left view of [G38](https://www.isro.gov.in/Chandrayaan3_onboard_video.html). Offset and FOV trade off. Reflections and the second camera do not resolve the depth. Reconstructed mirror pair deliberately excludes the source's asymmetric right crop. |
| HS.1, HS.2 | (±3.920, −1.820, 21.650), axis proportional to (∓0.280, 0.075, 1), 66° vertical | Original reverse angle selected to clear the nearer shoulder. Neither installation nor orientation measured. |
| Cases | 82 mm exposed lens diameter, 12 mm behind optical origin, shoulder plate to shell | Original simple geometry. No separately verified mass or material properties. |

See [comparisons and residuals](../documentation/m1-track.md) against the later [G39](https://www.isro.gov.in/Mission_LVM3M5_CMS03_Liftoff_onboard_video.html) and [G17](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Liftoff_video.html) films. These are engineering analogues from conventional launchers. Do not change the nominal HS200 diameter to fit the display crop.

## LV 7 · Ejection and opening joints · 27 December 2026

HS.1, HS.2 and LC. Flight stack just before separation to 3 s after. Views from CY at 5–70 m and a close section in the viewer. [G53, p 2](https://www.isro.gov.in/media_isro/pdf/LVM3-brochure.pdf#page=2) supports three nose motors, three base motors per S200 and the direction of pitch for LVM3-X. [G54, pp 27–28](https://www.isro.gov.in/media_isro/pdf/Tenders/2025/EOIbilingualfinal_5061_28032025.pdf#page=27) documents the forward bolt and aft links, and shows the bearing pair. These sources outrank anonymous vehicle drawings. Neither fixes the HS200 fit. The [M4, M5 and M6 edits](../documentation/m1-track.md) show luminous triplets, with shadows and clipping hiding the actual joints. A search of assembly documents, ISRO and VSSC illustrations and free CAD and mesh catalogues found no dimensioned, independently licensed HS200 separation assembly. The [generic launcher listing](https://sketchfab.com/3d-models/9b39ee975a664e1484efc9c554b68ef1) offered no better motor evidence. No third-party geometry used.

| Feature | Reconstructed value in assembly metres | Basis |
| --- | --- | --- |
| Nose centre outlet | 0.691 inboard of body axis, +1.540 north, 23.230 above stack datum | Estimated, measured in projection only. Mirrored about the core. |
| Base centre outlet | 0.657 inboard, +1.945 north, 1.460 above stack datum | Estimated from aft plume origin, often unresolved. |
| Both banks | 0.33 pitch across the vehicle, exhaust 21.5° inboard from local north ±7°, elevation 1° | Illustrative orientation consistent with motion. North names the vehicle axis at rest. |
| Cartridge | 0.55 outlet-to-back length, exit inner radius 0.093, outer 0.110 | Illustrative including tapers, collars and liners. |
| One forward joint and two lower links per booster | At 20.54 and 6.63 above datum. Split about 2.095 from core centre with 0.0002 clearance | Estimated interfaces. Computational seam is for opening without interpenetration. Fastener and bearing internals unverified. |

[Comparison, import checks and clearance sweep](../documentation/m1-ejection.md). External contours and all motor placement remain provisional. A separate crewed view or dimensioned interface drawing would be more informative than further tuning to one edited movie.

## Crew escape exterior · LV 8 · 2026-12-27

The owner's front view shows a tricolour, a round shoulder, a central shroud outlet and paired stowed lattices. [G58, HSFC stage drawing](https://www.hsfc.gov.in/Gaganyaan) shows an ISRO identifier on the shoulder and liquid stage of an earlier C25-G stack. The rehearsal places the flag on the −Y shoulder and the reconstructed identifier on +Y and on the −Y core. The sides are inferred. No source here establishes final crewed livery.

[G59, ISRO test](https://www.isro.gov.in/Gaganyaan_LEM.html) confirms four reverse-flow low-altitude motor outlets. [G60, TV-D1 account](https://everydayastronaut.com/gaganyaan-in-flight-abort-demo-tv-d1/) supports four folding fins and outward-facing escape outlets on the test vehicle. The model shows stowed fins. The two other banks of four ports, triangular corner cuts, hinge design, bore contours and cant angles are image-based approximations. Escape firing and fin deployment are outside this static reconstruction. The illustrative bridge canopy now begins at north 3.40 m to clear the north bell through retraction. The floor, hatch opening and origins are unchanged.

**Projection check.** Use the front orthographic view in the escape review plate. Register the estimated 4.44 m cylinder to the 244 px width of the supplied 591 × 1280 image, axis x ≈ 281 and aft seam z 34.44 at y ≈ 1076. The table compares approximate vertical pixel positions using that one scale. These are calibration landmarks from a blurred illustration with several pixels of uncertainty. They provide no independent dimensional validation.

| Feature | Reference y | Model y |
| --- | ---: | ---: |
| Upper port | 307 | 306 |
| Tower bell lip centre | 420 | 422 |
| Mast foot | 515 | 517 |
| Shoulder break | 630 | 636 |
| Tricolour centre | 683 | 687 |
| Shroud bell lip centre | 790 | 793 |
| Fin top | 778 | 783 |
| Fin hinge | 895 | 896 |

The biggest remaining visible differences are the shoulder transition and shadows beneath the outlets. The flag uses a 3:2 field and 24 spokes. The source crop is too soft to determine its exact size. Before freezing the asset, check the side/rear geometry against an independent integrated vehicle view, confirm the artwork and revisit the estimated interfaces. Local comparison images stay out of source control. Run the asset review and both clients' mesh and section checks after changes.

## SM · Service module evidence · 27 December 2026

Scope is the **crewed rehearsal** fitted to the outside of the G1 orbital module in ground integration. Review the folded package at 5–20 m, and the complete free vehicle from the aft quarter and side. SM remains separate from CM. Do not import a training mock-up, a test rig, a space station or unverified commercial CAD as this vehicle.

| Evidence | Observation | What to carry forward |
| --- | --- | --- |
| [G66 · Department of Space 2020–21, PDF p. 75](https://www.isro.gov.in/media_isro/pdf/AnnualReport/anual_report_2020-2021.pdf#page=75) | Hexagonal service structure and wing design discussed before the first uncrewed flight | Start with six faces. The report gives no leaf count or dimensions. |
| [G06 · 2024–25, PDF p. 89](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2024_25_Eng.pdf#page=89) | Early integration view from below shows flat panels and structural rails above a circular interface. Internal plumbing view alongside it | Independent check on the flat sides. Do not model the wheeled stand as a nozzle block. |
| [G67 · HSFC OM-1](https://www.hsfc.gov.in/UploadFiles/uploads/OM-1.png) on the [programme page](https://www.hsfc.gov.in/Gaganyaan) | Undated aft three-quarter drawing. Five dark blue rectangles in each of two opposing wings with a short connecting arm. Aft propulsion cluster | Independent view of a deployed concept. Counting boundaries is feasible. Using this oblique drawing as a dimensioned production plan is not. The smaller G01 artwork is substantially the same view. |
| [G68 · orbital module in the clean room](https://www.isro.gov.in/media_isro/image/index/Latest/Integrated_Crew_Module_Service_Module_Clean_Room.jpg), published [25 December 2026, G05](https://www.isro.gov.in/Achievements_of_Department_of_Space_2026.html) | 5504 × 8256, oblique from below. Gold blanket, faceted silhouette, white panels, near black stowed leaves, two stacks and alternating exposed links. Near edge supports a five-leaf interpretation. | Primary for **stowage**. Thermal covers and handling tape may be temporary. Leave out trolley, loose cables and floor test apparatus. Camera parameters unknown. |
| [G69 · separation](https://www.isro.gov.in/media_isro/video/Gaganyaan_Mission_Crew_Module_Service.webm), [G08 · 16 October 2026](https://www.isro.gov.in/ISRO_EN/Crew_Module_Service_Module_Separation_Tests.html) | 1920 × 1080, 25 frames/s. Front of rig 12.0–15.0 s. Gap opens under the suspended capsule and the lower assembly drops. The later view is slow motion. | Evidence for the interface. The illustrated lower hardware is test equipment. Do not infer separation speed, SM height or foil finish from this sequence. |

Reviewed the [MechLab3D listing](https://sketchfab.com/3d-models/gaganyaan-indian-spacecraft-isro-8806539ac75b4906a7bf1ca9bd0a9657) in search results. The full listing could not be verified. No reusable licence, reliable flight scale and variant established together in searches of public CAD, printable models, Wikimedia, Sketchfab or repository results. No download of paid models. An ISC 2023 slide-deck link returned HTML. The public report, drawings, video and original photo above were accessible. Local research material and image comparisons are excluded from publication. Build original geometry and procedural finishes.

### Frozen camera and first discrepancies

[Survey and evidence](../documentation/m2-service-survey.md). In the photo fit, the existing 3.50 m crew-module shield gives the lateral datum. Working dimensions from the fit are 1.64 m between leaf ends, 1.60 m in height and an outer plane approximately 1.94 m from the axis. Treat these as estimates with at least decimetre uncertainty. The two stack centres are on opposite X sides by convention. The fitted attitude is a camera relationship, not proof of clocking relative to the flight hatch. The power model's 11 m² effective collection area is a separate scenario estimate. Do not present electrical area as the gross area of ten boards.

### Service module after rebuilding

[Same camera, actual new exports and runtime](../documentation/m2-arrays.md). The six fit markers have a maximum 5.17 px error. The four held inside edges and four fastener centres have a median of 7.19 px and maximum of 10.65 px across a 740 px stowed pair on both exports. Three plate centres corrected after the first rebuild are now fitting landmarks. This comparison depends on a single exposure of the integrated hardware. G67 corroborates the two five-leaf wings, while the real mounting detail and tracking law remain uncertain. Keep the visible CM shoulder and underside discrepancies open. No reference imagery enters the runtime.

## Folded escape assembly · aerodynamic comparison

[H13 p. 3](https://www.isro.gov.in/media_isro/pdf/TVD1/TVD1_Brochure_new.pdf#page=3) includes end-on integration imagery of the test vehicle fairing with the two near grids and cropped upper shell. It gives a 4.05 m diameter. H05 p. 103 shows four grids, a shroud 4.625 times its 2018 motor datum and a 31° cant on the lower tower outlets. The current integrated 4.44 m cylinder is 9.63% wider than the earlier TV-D1 diameter. These are different vehicles. The measured lip centres on the fitted tower imply about 50° from the downward axis. This conflicts with the 31° historical interpretation. Neither the paint positions nor those axes are approved as measured G1 dimensions. Check another installed view and the ground test photo in H13 before changing the entrance clearance, shoulder or exhaust axes.

`python3 tests/escape_area.py` unions the orthographic projection of every exported ES triangle, including the hinges and canted outlets, at 512 and 1,024 pixels per metre. High 18.298 / 18.281 m², low 18.204 / 18.182 m², 0.54% difference at the higher resolution. Equivalent radii 2.412 / 2.406 m. The nominal drag calculation uses 2.41 m, with 2.22 m for the inertia cylinder. A bare 2.22 m disk would understate the measured frontal area by about 15%. See the two axial silhouettes in `artifacts/escape-geometry/`. The projection says nothing about the pressure distribution, jet effects or drag coefficient. Recheck both levels after moving hardware.

## Fixed escape collar · LV 9 · 27 December 2026

[H03](https://www.currentscience.ac.in/Volumes/120/01/0081.pdf#page=3) pp. 83–84 and H05 Fig. 22 put the grid interfaces at the cylindrical fairing aft end. This is the 2018 demonstrator. Compared G31 (test module), G58 (earlier assembly illustration), G68 (orbital module integration), H13 p. 3 (later test vehicle), the supplied front view above and the [ISRO CM–SM ground test](https://www.isro.gov.in/Crew_Module_Service_Module_Separation_Tests.html). The latter exercises a different joint. The [simulated test article](https://www.isro.gov.in/handing-over-scm-test-vehicle-mission.html) cannot establish which side retains the lower collar. Searches for a dimensioned G1 adapter drawing, dated underside separation film and a reusable CAD or mesh including both folded wings and the escape shroud found no conclusive reference. No borrowed mesh or image used.

The narrower 34.00–34.44 m adapter used to travel with the cylinder. At high detail its polygonal bore reached 1.928 m, inside the 2.109 m extreme of the stacked wings. A 50 mm translation sweep hit folded geometry in 39 poses. **Inference for this model**: put the parting plane at the 34.44 m seam and leave the taper on CY. Same closed geometry and exterior silhouette. No telemetry controls the drawing. The moving shell now clears the service module in both exported resolutions. Treat collar mass as included in the representative CY dry allocation, with no independently measured subdivision. Confirm against an actual crewed adapter breakdown when available.

Use the [comparison and reproducible section](../documentation/m2-pad-escape.md). The 22.47° section was selected to expose the outermost wing corner. It is a diagnostic view, not a registration landmark. Check the same separation under actual tilt and lateral drift as well. Clamps, flex, tolerances and mating contacts still need evidence.

## ES · Grids and motor outlets · 27 December 2026

Rechecked the public [H10 grid design](https://www.currentscience.ac.in/Volumes/120/01/0141.pdf#page=2), pp. 141–145, with [H05 Fig. 22](https://www.currentscience.ac.in/Volumes/120/01/0096.pdf#page=8), [H03 pp. 83–84](https://www.currentscience.ac.in/Volumes/120/01/0081.pdf#page=3), [H07 pp. 116–118](https://www.currentscience.ac.in/Volumes/120/01/0116.pdf), the [G59 motor test](https://www.isro.gov.in/ISRO_EN/Gaganyaan_LEM.html) and the [G58 stack view](https://www.hsfc.gov.in/Gaganyaan). Read H10 Figs. 2–4 as mechanism diagrams. Its historical article has a 3.7 m sleeve, a roughly 1.8 by 1.5 m fin and a lower attachment relative to the CM. These are unsuitable as absolute dimensions on the nominal crewed shroud. Compared the [2018 flight imagery](https://www.isro.gov.in/CrewEscapeSystemVideo.html) and [photographs](https://www.isro.gov.in/CrewEscapeSystem.html) for sequence and gross shape. Exhaust and range obscure the hinge detail. The [TV-D1 frames](https://www.isro.gov.in/TV_D1_onboard_video.html) concern a different test vehicle. Renewed searches for public crewed CES CAD, orthographic manufacturing drawings and reusable meshes did not establish a licensed production assembly. All meshes here are original. The papers and images stay outside the distributed art.

- H10 gives a rectangular lattice, a pair of lower hinges and a pair of hydraulic dampers. The old curved chamfered mesh had two non-collinear axes. Revised model has a single straight axis through both bearings, a stop at the upper edge and two moving pairs of nested rods. White perimeter and dark webbing are estimates. Overall moving frame spans about 1.56 m by 2.06 m from hinge to tip. Estimated base z 37.72 m, radius 2.305 m. First fin +40° from body +X then every quarter turn. An initial +45° mount crossed the sliding access panel in 15 of 65 samples. The adopted clocking clears that hatch. It remains illustrative. The upper and lower pin separations are inferred. About 1.04 to 1.42 m between eyes. Missing hydraulic internals, live release device and measured stroke history.
- G59 confirms four reverse-flow exits. H07 describes a 149° internal turn on the historic low motor, consistent with 31° off the aft axis in H05. The old lip normals gave 50.021°. On the lower ring H03 also gives 31° for HEM. We retained the modern front projection centres, set both axes to 31° and audited all inner and outer lip planes. Four upper 45° jettison outlets and the low pitch outlet at 51.15 m facing −X are **estimates**. The latter opposes the rehearsal's +X thrust. The high pitch unit is an unused reserve, with exterior placement unresolved. Exact nozzle contour, oversleeve details, dimensioned side and rear views, paint and thermal treatments remain open.
- At the previous registration the moving top now lies at about y 782, hinge at 896, low motor lips at 421, shroud lips 793. The principal correction in the [matched comparison](../documentation/m2-grids.md) is the angle and reachable motion. These render checks retain the earlier height fit and inherit the source uncertainty.

### G05 core in the high bay · 28 December 2026

Revisited [the 2026 programme image](https://www.isro.gov.in/Achievements_of_Department_of_Space_2026.html) and the [first stacking campaign](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html). The second booster, lower shell, stage, lifting frame and hoist remain under review. [Photo measurements and withheld checks](../documentation/m2-ground-optics.md#g05--provisional-pose-from-the-flight-hardware) use both raw GLB tiers. The circular cover and two-point suspension are visible in the core view. The apparent pin spacing of 3.75 m and the 3.16 m mean vertical drop depend on the fitted core pose. The far shoulder remains 21–22 px wide of the withheld point. Check the skirt, crown and other elevations with registered renders before accepting the geometry. Neither a reusable G1 lifting model nor a measured stage-by-stage rigging schedule was established.

## Crew framing and liner clearance · 29 December 2026

[Cabin comparison](cabin.md) links the reference angles, before and after renders, lamp and display geometry, independent checks at both detail levels and the remaining uncertainty. The revised internal cable routing and stowage do not alter the exterior. Use the G29 seat drawing for the interior relationship. G149 and G150 concern another spacecraft.

## CY revision 9 · CE20 reconstruction · 29 December 2026 UTC

This updates the earlier CY row. G05 identifies C32-G in the G1 campaign. G21 and G22 support the rehearsal's upper-stage family. G176 identifies a pressurisation component intended for Gaganyaan in an M7 acceptance test. None of these publishes an as-flown crewed installation drawing. The rehearsal retains one CE20 and its existing 22 tonne-force estimate. No change to loading, thrust application, pilot, staging times, mass distribution, inertia or simulated state. This is a visual reconstruction for cutaway and flight views.

### Evidence and exclusions

| Observation | Use and limits |
| --- | --- |
| G22 [LPSC C25 without a cover](https://www.lpsc.gov.in/images/prop/prop/c25new.png), 737×387 | Axial oblique with both body rings. Equipment and trolley obscure the aft rim. C25 4 m diameter and 13.5 m nominal overall height from the [LPSC system description](https://www.lpsc.gov.in/propulsionsystems.html). The convention for the terminal fitting is uncertain. Do not transfer the overall length to C32-G. |
| G22 [M3 workshop view](https://www.lpsc.gov.in/images/prop/prop/C25%20LVM3%20M3%20Stage.jpg), 8256×5504, undated photo of the M3 article | Close, oblique evidence for the offset duct, conical support, insulated pipes, exposed housings, small flange fasteners and irregular line routes. Cross-check the [15 March 2025 M5 dispatch photo](https://www.isro.gov.in/media_isro/image/index/Latest/CRYO/C02A.jpg), G179, from the opposite side. Both have an outlet cover and ground fixtures. Exclude the cover, cradle and lifting hardware from flight geometry. |
| G176 [M7 article](https://www.isro.gov.in/media_isro/image/index/Latest/IMG_20260909_WA0022.webp), 476×768, reported 10 September 2026 | Near frontal. Use the bell silhouette, dark wall, narrow lip, pump and secondary line arrangement. The stand obscures some side edges. Ignore background steelwork, temporary plugs, exposed labels and uncertain connections. G177 July acceptance and G176 September acceptance are distinct reports. No assumption that both photographs depict the same engine. |
| G175 [flight engine in the January 2017 C25 article](https://www.isro.gov.in/media_isro/image/archives/Visimages/Images2017/Cryogenicupperstage2_large.jpg.webp), 634×1023 | Independent earlier near-front outline check. Reverse-side manifold visible. Its clocking is uncertain. Highlights, oxide marks and seams vary between the articles. No inference of a specific material, thermal state or wear pattern. |
| [G177](https://www.isro.gov.in/ISRO_conducts_Flight_Acceptance_Test_of_Cryogenic_Engine.html) and [G178](https://www.isro.gov.in/ISRO_EN/CE20_test_outside_vacuum_chamber.html) | Full nozzle area ratio 100. Ground operation uses protective hardware. G178's approximately 50 mbar exit pressure is for context. Test flame colour and clouds do not establish a calibrated view at altitude. |
| G180 [M3 onboard](https://www.isro.gov.in/ISRO_EN/LVM3_M3_Onboard_video.html), G38 [M4 onboard](https://www.isro.gov.in/ISRO_EN/Chandrayaan3_onboard_video.html) and G181 [M2 engine film](https://www.isro.gov.in/ISRO_EN/CE20engine_hot_test_video.html) | M3 sampled at 4 s intervals over 190.687 s, including the boosters at 84–108 s and satellite separation at 152–164 s. M4 every 3 s over 110.927 s, including boosters and fairing at 78–87 s. No useable external view of CE20 ignition on these sheets. E11 ground film every 3 s over 36.207 s. At 12–24 s the spray obscures the plume. No transfer to vacuum appearance. |

Agency media are observations only, held under ignored research/local/upper on the working Mac. No agency pixels, textures, recordings or meshes travel in the asset. Searches of mission material, reports, procurement documents, papers, CAD catalogues and free models did not turn up a verified dimensioned C32-G nozzle section. The [Space Radar C25](https://models.spaceradar.ai/lvm3-c25/) model page offers MIT and CC BY 4.0 but calls its 1.9 m exit an author estimate. Its conventional stage and the [scale display photo](https://commons.wikimedia.org/wiki/File%3AScaled-down_model_of_CE-20_cryogenic_engine_used_on_C-25_upper_stage_of_GSLV_Mk-3.jpg) cannot establish G1 dimensions. The [Sketchfab listing](https://sketchfab.com/3d-models/gslv-mk-iii-9b39ee975a664e1484efc9c554b68ef1) was inaccessible through the research tool and its reuse terms are unverified. No third-party model was used.

### Design datums in metres

* G22 c25new.png. Fit the pinhole pose, focal length and unknown base and exit with circular end rings. Mask the hidden far left edge. The 13.5 m proxy gives about 1.41 m apparent outlet diameter. Varying the stage prior from 12.7 to 14 m gives about 1.40–1.41 m with the same ring picks. This tests one assumption only. A covered lip and unknown adapters can dominate the scale error. Adopt an estimated 1.456 m outside diameter with about ±0.15 m uncertainty and a 1.38 m bore. The face calibration uses the outside edge. Its result cannot independently validate absolute scale.
* The origin remains (0, 0, 21.47) on the simulated axis. Exit interior radius 0.690, throat 0.069 at z 23.315. The circular area ratio is derived from G177 and G178. Both radii, the inner curve and wall thickness are estimates. Radii vary with height in blender/cryogenic.py. The 2.80 m exit-to-top length is inferred from the articles. The outer profile and fitting azimuths are reconstructions. One offset pipe ends at (0.085, −0.558, 22.815). It has no second thrust, control or telemetry channel.
* The inherited separation plane stays at 23.51. The engine seats inside the skirt at 24.27. To accommodate it, the lower illustrative tank now spans 24.33–27.23 with radius 1.91. The boss starts at 24.295. Previous surface 24.10–27.17 with radius 1.86. The silvery and gold inner volumes illustrate storage. No claim of propellant capacity, pump connectivity inside the tanks, pressure qualification or authentic hydraulic routing. The depth of the actual G1 skirt and the portion of machinery visible after core release need installed views. Retain this uncertainty in the inspection text.

See the [measurement method and before/after evidence](../documentation/ce20.md).

## Capsule and protective cover · LV 10

30 December 2026 UTC. See [measured frames and fit](../documentation/capsule-cover.md). Matching reference assembly is the integrated G1 **ground test** article, applied as an exterior analogue to the separate fictional crewed mission. Revisited [G31](https://www.isro.gov.in/ISRO_EN/First_Crew_Module_Gaganyaan_test_flight_TV_D1.html), [G68](https://www.isro.gov.in/media_isro/image/index/Latest/Integrated_Crew_Module_Service_Module_Clean_Room.jpg) and [G214](https://www.isro.gov.in/ISRO_EN/OrbitalModuleforG1.html). Reviewed the G214 shaker image and six film frames at 2.5 through 27.5 seconds, five seconds apart. The chamber image includes temporary wrapping. The shaker and clean-room images agree on a pale skirt, silver panels, dark fasteners in close rows and two visible upper fittings in each angle. The abort article's heavier bands and temporary handling hardware differ.

- G30 nominal retained body 3.50 m diameter and 3.00 m tall, matching the exported 36.700–39.700 m stack stations. Outer silver skin estimated from 38.658 to 39.008 m. Fixed lip radii 1.314 to 1.249 m, separate from the sealed vessel. The bottom alone retains the warmer colour. Paired joints near 37.574 and 38.618 m follow the existing G31 geometry. Fastener spacing about 52 mm and repeating angles inferred. The rehearsal keeps its own hatch and lateral windows.
- [G84](https://www.isro.gov.in/Tests_Crew_Module_systems_of_Gaganyaan_Mission.html) and [G104](return.md#air-drop-and-abort-film-review--recrig-1) support a separate protective cover. The reported tests do not specify its split line, radius or finish. The model carries the upper skirt with the lid down to 39.014 m, leaving the uprighting stations free after separation. Top 39.715 m, 15 mm above the retained shoulder datum. Widest fitted radius 1.286 m at raised attachments. The existing 39.504 m packing station, mass and drag inputs remain illustrative. No conclusion about original materials or gas storage follows from a bright photograph.
- [New pinhole fit](../tools/crew_survey.py) on the 1513 × 846 shaker frame. Assumed centred principal point, no lens correction. Crop 510 × 735 at 500,43. Shield and four board corners determine the pose, using the existing folded substrate. Distance parameter 17.628 m, tilt 10.752°, yaw 81.208°, roll 0.744°, focal length 1901.7 px. Corner residuals 1.95–4.19 px. Four independent fastener offsets 5.35, 3.89, 10.53 and 6.84 px are too large for the roughly 200 px bank. The prior G68 fit remains fixed for the second view. Calibration, foil and bank geometry still need a third angle. Keep the occluded interfaces unresolved.
- The G31 forward latch and belt checks stayed inside the image targets on both levels. Rear median and worst errors remain 6.77 / 9.62 px High and 7.33 / 9.21 Low on 320 px. No usable free flight CAD or dimensioned cover section emerged from the public mesh, drawing, test and film searches. Original meshes and code only.

## Booster lettering · LV 11

The front view in [G34 P10](https://www.isro.gov.in/media_isro/image/index/Chandrayaan3/P10.jpg.webp) resolves the three rows of भारत above INDIA. The first row is about 115 px across by 90 px high in the 4912 × 7360 image. The small upper loop ends in a solid lower stroke joined directly to the main stem. A headline spans the two right uprights. The angled [G15 M6 view 20](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m620.JPG.webp) and [view 7](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m67.JPG.webp) show the same form. The previous open lower loop and disconnected strokes changed the reading of भा.

In [paint.py](../blender/paint.py) original filled contours follow the cylinder facets at both detail levels. Letter height is about 0.69 m and the row pitch remains 1.057 m. These are visual estimates from related launchers. The exact crew vehicle lettering, dimensions and reverse side are unconfirmed. The photos are references only.

Run `python3 tests/booster_paint.py build/assets` after export. The test checks paint and open spaces on the actual triangles viewed from opposite sides. Inspect the high and low meshes head on and from 36° as well as the hangar and integration views in the [film](../documentation/first-signal.md#recorded-game-film). Point samples alone cannot establish legibility.
