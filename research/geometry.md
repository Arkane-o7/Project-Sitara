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
