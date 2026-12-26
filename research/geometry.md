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
