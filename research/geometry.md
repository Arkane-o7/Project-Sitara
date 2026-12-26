# HLVM3 geometry sheet · rehearsal v1 · 2026-12-27

All measurements are in metres. The origin is the vehicle base at deck elevation. In Blender +X faces east, +Y north and +Z up. The stack is a design reconstruction, combining a public uncrewed hardware reference with an imagined cabin. No photo, emblem or third-party geometry is used in the model.

| Input | Evidence and uncertainty | Application |
| --- | --- | --- |
| Tip elevation 53 | Verified [G04, vehicle summary](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html), precision unspecified | Stack excluding mount |
| Twin 3.2 diameter motors, length 20 | Verified [G12, booster test](https://www.isro.gov.in/ISRO_successfully_tests.html) for the tested HS200 motor | Excludes fairings and nozzle region. Axial endpoints estimated |
| Booster envelopes about 25.75, 4 diameter centre stages | Estimated to within about 1 m length and 0.25 m diameter from [G13, LVM3-X characteristics](https://www.isro.gov.in/ISRO_EN/mission_GSLVMkIIILVM3.html) | Older vehicle used for family proportions only. No C25 performance transfer |
| Pair flanking liquid core, orange bands, broad white shroud, slender escape head with projecting nozzles | [G01, HLVM3 profile and OM cutaway](https://www.isro.gov.in/ISRO_EN/Gaganyaan.html), [G04 assembly](https://www.isro.gov.in/media_isro/image/index/Latest/GaganyaanG1_CARE_Lvm3.png), [G05 integration close view](https://www.isro.gov.in/media_isro/image/index/Latest/Liquid_Stage_L110_Motor_Straps_ons_HS200_HLVM3_integrated_SDSC.webp) | Compare silhouette to programme profile. Use close views for longitudinal raceways, aft panel breaks, paint and fasteners. Evidence differs in markings and integration state |
| Core top 21.4, cryogenic interface 34, crew base 36.8, escape shoulder 41 | Estimated within 2 m by fitting the profile to 53 m. No inference of internal design | Versioned game interface heights. All other detailed dimensions in the recipe, including gauges of metal, tank ends and connections, are illustrative |
| Lift, arm and service tower | [G03, pad facilities](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291083) confirms facilities | Layout, orientation, walking distances, structure, colours and reach are illustrative. Arm meets a reconstructed hatch |

The calibration rig is synthetic. It uses a 1 m staff, a handed index 01, and a socket at (1, 2, 3) in Blender, (1, 3, −2) in glTF and (200, 100, 300) cm in Unreal. Test separately from the clean scene.
