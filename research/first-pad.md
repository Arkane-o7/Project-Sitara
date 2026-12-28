# First Launch Pad · Survey 1 · 28 December 2026

The [First Launch Pad](../ASSET_MANIFEST.md) has its own installation and operating history. The Gaganyaan rehearsal stays on the Second Pad. Survey 1 corrects the terrain recipe. No First Pad structure has passed a render review.

## Which configuration

| Item | Primary evidence | Authoring decision |
| --- | --- | --- |
| Enclosure | [F01 · ISRO, 1993, printed pp. 3–4](https://www.isro.gov.in/media_isro/pdf/ResourcesPdf/SpaceIndia/publication%2842%29.pdf#page=5) describes a 76.5 m steel mobile tower, 3,000 t. [F02 · ISRO, First Launch Pad section](https://www.isro.gov.in/ISRO_EN/SpaceOnWheels.html) gives 76 m, about 3,200 t, 32 wheels and twin rails. [F08 · Antrix](https://www.antrix.co.in/first-launch-pad/) agrees on approximate mass. | Keep the mobile enclosure independent. Height is from the support to roof as reported, subject to datum and modification uncertainty. The 41–62 m clean environment in F01 does not set exterior panel breaks. Preserve both mass reports. |
| Fixed hardware | F01 specifies an open 52 m umbilical tower enclosed with the vehicle and a pedestal with an annular support. F02 describes the earlier fixed pedestal. | Do not copy the Second Pad's service arms. The original masts, centre lines, working levels, duct exits, lightning protection pattern and their current condition need picture checks. |
| Modern integration hall | [F03 · SDSC SHAR, PT/SCF/SCSD/39/2021–22, §§2.2 and 2.4 on p. 28](https://www.shar.gov.in/sdscshard/downloadTenderDocument.jsp?slnoOfCircular=PART_03&tendername=SDSC+SHAR%2FSr.HPS%2FPT%2FSCF%2FSCSD%2F39%2F2021-2022#page=28) gives 30 × 35 × 64 m. Page 32 repeats the plan, concrete and 15 floors but gives 74 m. [F04 · HEC annual report 2023–24, PDF p. 13](https://heavyindustries.gov.in/sites/default/files/2024-12/ar_2023-24_english_compressed.pdf#page=13) states 60 m and eight double doors. | Use 30 × 35 m for the initial horizontal envelope. Distinguish closure height, roof and ancillary equipment. Retain 60, 64 and 74 m candidates. Treat the roofline as provisional. See the later [door survey](#door-levels-and-roof). |
| Transfer | [F05 · TCE, p. 30](https://www.tataconsultingengineers.com/TCExpression-Colours-of-TATA/files/basic-html/page30.html) describes the bogie, refurbishment shop and work at the existing exhaust duct. [F07 · ISRO 2023–24, PDF p. 127](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2023_24_English.pdf#page=127) records transfers through stage two on C55 and C56. [F06 · ISRO C60, PDF p. 2](https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC60/PSLVC60-mission-brochure-english.pdf#page=2) records the first through stage four before satellite installation. | Separate the pedestal and bogie from the rolling service tower. Keep campaign and vehicle identity when comparing frames. Never assign this equipment to the Gaganyaan route. |

The records in [the register](../RESEARCH.md) are public reference material. Only factual observations and original measurements enter source control. No agency art, photographs, frames, logos or third-party mesh have been adopted. A targeted search of the ISRO museum and public listings including NASA 3D, Sketchfab, GrabCAD and GitHub did not establish a rights-cleared, measured model of this installation.

## Coordinate check

Use [G19](https://www.isro.gov.in/launchservices.html) and the two pinned [Copernicus scenes](earth.md#shar-terrain-and-atmosphere--27-december-2026). In the projected grid, G19 is 501.984 m east and 1447.298 m north of the rehearsal origin. Accounting for convergence and scale places the centre at local east 497.527 m, north 1449.346 m. This precision checks the transform. Actual published coordinates are rounded. The edge-referenced texture position is (1733.037, 1001.116) within 2048², with 10 m sampling.

Both old meshes pass through a vertex at −7.184 m relative to the 14 m site datum. This includes spherical drop. The underlying 7 m elevation uses the existing neighbourhood median, because the radar surface includes tall structures. No surveyed pad or rail elevation is inferred.

## Satellite evidence

Read the range-checked, pinned TCI blocks 78 and 89 of tile 44PMA in EPSG:32644, retaining the predictor chain, then interpolate RGB mean at pixel centres. A08 and A09 were both examined when surveying the area. Use separate photos and film for validation. Contains modified Copernicus Sentinel data 2025 and 2026.

| Acquisition | Full-tile cloud | Solar azimuth / elevation | Broad peak | Local line at SE |
| --- | --- | --- | --- | --- |
| [A08 · 19 May 2026](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_44PMA_20260519_0_L2A) 05:14:54.729 UTC | 4.77% | 70.25° / 70.20° | −58° | −50.87°, 14 strips, intercept 16.01 m |
| [A09 · 15 December 2025](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_44PMA_20251215_0_L2A) 05:15:06.714 UTC | 1.33% | 152.75° / 48.18° | −54° | −49.75°, 13 strips, intercept 12.15 m |

Angles run counterclockwise from grid east. Scan every 2° with offsets up to 60 m. Prefer a bright middle and relatively dark sides over distances 90–280 m. For the closer fit, sample every 10 m on a nominal −45° axis, 70–210 m from the anchor. Keep local maxima separated from both shoulders. Take the median slope over pairs at least 50 m apart. Offset is at distance zero along the normal towards the northeast. A flat control must fail. The median residuals of 0.99 and 0.62 m describe only the fits.

The broad maximum shifts as the scan window changes. Neither line identifies a set of rails. A bright candidate about 345 m grid west and 230 m north persists on both dates but has weak alignment and an ambiguous shadow. Hold it unassigned. At these sun elevations a 10 m change in height shifts a ground shadow by only 3.6 or 8.9 m on level terrain, below one sample. Do not use this to decide between the F03 heights.

## Surface correction

The old terrain generator pinned one point. The Low triangles could still span the transition to sloping ground. Over the central 40 m square a 2 m sampling grid found a 0.114 m maximum difference between presets. Expanding to the 80 m square, still inside the 65 m grade radius, found 0.078789 m High error and 0.335351 m Low error relative to the intended grade with curvature. The maximum gap was 0.335382 m.

Pin the north and south edges, centre and both ends of each intervening row. This costs two rows with 1,408 extra triangles on High and 876 on Low. Other row positions and the 81 beach samples are retained. The recipe check counts 12 pinned vertices on High and nine on Low. Each face inside the square stays within the grade. The test requires both meshes to agree within 2 mm at 1,681 points. This is an internal foundation tolerance. The actual ground remains estimated.

Use the local Python environment with NumPy and pyproj 3.7.1. The site recipe outside quiet hours stages the two dates. During quiet hours only run the short checks with previously pinned data. Preserve the first comparison before refreshing the binaries.

```sh
python3 tools/site_data.py --compare
python3 tools/first_pad_survey.py
python3 tests/first_survey.py
python3 tests/first_grade.py --recipe
python3 tests/first_grade.py
python3 tests/landscape.py build/web-data
python3 tests/track_bed.py build/web-data
```

Local pre-change and survey logs in `artifacts/verify` include `first-pad-envelope.log`, `flp-grade-before.log`, `flp-compare.log`, `flp-directions.log` and `flp-grade-recipe.log`. The old exported grade fails. The recipe and independent projection checks pass. Both replacement meshes subsequently passed the 1,681-point grade test, including the Web-04 build. See the [client checks](../documentation/m2-prepared.md#web-04--long-western-arms). That test covers the original square only.

## First photographic targets

Review the dated [C56 campaign photos](https://www.isro.gov.in/PSLVC56_gallery.html), [C60 transfer film](https://www.isro.gov.in/mission_spadex_pslvc60_vehicle_movement_video.html) and [launch gallery](https://www.isro.gov.in/mission_spadex_Gallery.html). Use the [C60 onboard film](https://www.isro.gov.in/mission_spadex_onboardvideo.html) for a separate orientation check. Confirm the sign of motion and determine which high volumes move. Keep route interpretation and roofline candidates provisional until the pictures and geometry agree. The First Pad has no player-ready structures yet.

## Transfer survey · 28 December 2026

**Configuration.** Separate the [F09 C56](https://www.isro.gov.in/PSLVC56_gallery.html) two-stage transfer in July 2023 from the [F10 C60 movement film](https://www.isro.gov.in/mission_spadex_pslvc60_vehicle_movement_video.html), dated 21 December 2024, and the [F11 stills](https://www.isro.gov.in/mission_spadex_Gallery.html). F06, F07 and [F16](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2024_25_Eng.pdf#page=99) support the role of the separate integration hall, mobile launch pedestal and bogie. The hauler leads out of the hall. In the final approach the vehicle moves towards the tall enclosure. Keep the propulsion, vehicle loading and timing of these campaigns out of the crewed simulation.

**Evidence.** Reviewed the full-resolution P7–P10 set and night aerials in [F09](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P10.jpg.webp). The light band curves from a long straight past the dunes into the short approach. A second path is adjacent. The open enclosure has a luminous blue face with green braced feet. Three tall lattice masts surround it. After the tower has moved, a thin adjacent open tower remains alongside the stack. In the [F10 film](https://www.isro.gov.in/media_isro/video/PSLVC60/PSLV_60_PIF_MST_2.webm) compare frames 0, 480 and 636, at approximately 0, 16.016 and 21.221 s on the decoded 30000/1001 timeline. The upper green lattice, shadowed slots, side panels and lower struts on the near side are much clearer in F11 images 1, 2 and 14. [F11 image 6](https://www.isro.gov.in/media_isro/image/index/SPADEX/image6.jpg) confirms the direction from a lower altitude. Image 16 supplies the opposite side of the PIF entrance. The short edited sequence gives no reliable operating speed. Raw imagery stays in ignored research storage.

**Independent dates.** In addition to A08 and A09, examined the same TCI blocks on three earlier dates. The [pinned archive](../tools/first_archive.py) uses the original grid and verifies each input digest. Contains modified Copernicus Sentinel data 2017, 2019, 2023, 2025 and 2026. The comparison data is optional for the build.

| Record | Scene UTC | Interpretation | Entry / exit tangent | Radius |
| --- | --- | --- | --- | --- |
| [F12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_44PMA_20170210_0_L2A) | 2017-02-10 05:04:45 | Older diagonal, no continuous bright southern route | Rejected | — |
| [F13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_44PMA_20191222_0_L2A) | 2019-12-22 05:14:53 | Curved clearing, no secure commissioning date | −7.40° / 131.30° | 266.9 m |
| [F14](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_44PMA_20230420_0_L2A) | 2023-04-20 05:14:56 | PIF candidate at southwest end | −6.86° / 127.20° | 261.9 m |
| A09 | 2025-12-15 05:15:06 | December comparison | −7.68° / 130.87° | 264.6 m |
| A08 | 2026-05-19 05:14:54 | Player surface | −7.65° / 130.15° | 263.5 m |

[The fit](../tools/first_transfer_survey.py) searches for two-sided peaks within 16 m of a coarse starting line or arc. Uses local grid east and north relative to G19. Probe west at north −510 − 0.11 east, then about (−110,−240) at radius 250 m and the southeast strip from the earlier survey. Reject a peak if either shoulder 14 m away has less than 8 digital counts of separation. Fit the straight portions using median slopes from long baselines. For each possible radius, intersect the two offset tangents and minimise the median absolute radial discrepancy to the peaks. The manual starting regions come from imagery and bias the fit. These are within-band estimates.

The first version also found a 273.6 m arc in the 2017 control. See `artifacts/verify/flp-archive-red.log`. Sparse maxima on unrelated ground were enough. Check continuity across each **entire** section. Average the centre and ±5 m against the sides at ±25 m. Require a median difference of 10 counts and a difference over 5 at 60% or more of samples on each portion. F12 gives 43% and 2.9 counts on the long straight. All four later dates pass. These thresholds are diagnostic and were selected with the five scenes visible.

Use A08 to register the playable ground. The [rounded path](../tools/first_path.py) has centre (−125, −238), radius 264 m and headings −7.5° and 130°. Grid metres, counterclockwise from east. The straight includes the hall centre 640 m before the bend, the final run 125 m beyond it. The hall and pad stations are estimates from the bright clusters and spacing. G19 is still the origin. The assumed MST centre is about 28 m away from that rounded location. An extension along the old northwest strip remains a conjecture. The other candidate 345 m west and 230 m north is unassigned. No rail gauge, parking stop or launch coordinate is established to survey precision.

## Door levels and roof

[F15 pp. 81, 86–88 and 107](https://ofbcipher.s3.amazonaws.com/tendersDataFiles/eprocure.gov.in/2018_SDSC_343324_1/Tendernotice_1.pdf#page=88) is a public indexed copy of PIF-HSD-001/2018 P0. The host returned HTTP 403 on direct PDF retrieval. Used only the indexed schedule and scope. The GA identifiers end in 0042–0048. Searches for the drawing numbers, original bid, public engineering meshes and CAD files have not produced usable as-built sheets. The two pairs on the service building belong to another structure. F04 p. 13 confirms eight motorised pairs at the integration building and describes a 60 m building. That wording leaves the height datum open.

- Front clear width 15 m up to 8 m, then 7 m up to 55.6 m. Seven pairs, nominal heights 8, 7.5, 9.6, 7.9, 8.2, 7.8 and 6.6 m. The rear pair clears 12 × 10 m. Retain the separate leaf widths when opening.
- Read [F03 Annexure II, p. 58](https://www.shar.gov.in/sdscshard/downloadTenderDocument.jsp?slnoOfCircular=PART_03&tendername=SDSC+SHAR%2FSr.HPS%2FPT%2FSCF%2FSCSD%2F39%2F2021-2022#page=58) directly. Marked floors at 5.2, 8, 12.2, 15.5, 18.8, 22.1, 25.1, 29, 33, 37, 41.2, 45, 49 and 53 m above zero. All six intermediate front door seams correspond to marked levels. The section concerns a proposed internal system. The outer roof is outside its extent.
- Compare [P8](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P8.jpg.webp) and [P9](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P9.jpg.webp) in the [projection test](../tests/first_projection.py). A projective mapping of elevation into image row was fitted at 0, 8, 41.2 and 55.6 m. Four held seams miss by at most 2.75 and 2.55 px. The two apparent roof estimates are 66.61 and 66.42 m, the outer stair tops 68.78 and 68.85 m. Use 66.5 and 68.75 m for the visible edges and 30 m across the front, 35 m in depth. Paint, roof attachments, recess depth, side structures and individual pane sizes are estimates. Keep the 60, 64 and 74 m descriptions separate. Extrapolation, elevation changes across the face and perspective make the apparent heights uncertain.

## Comparing the two aerial views

[Fit](../tools/first_frame.py) one perspective camera per image to ground only. Reproject in the original crop with the same camera for every object. Assume square pixels, a centred optical axis, level terrain and a distant horizon. Hold back 10 and 12 ground picks and all roof heights. The C56 P10 crop is 1470 × 509 at +253 +226 after reducing to 1824 × 1026. C60 image 6 uses 1600 × 462 at +0 +241 from 1600 × 872. The original C56 trial constrained the eye to the south of the bend and reached a search bound, missing the right opening by 30 px. Removing that incorrect prior brought the camera farther east. Reject any new fit that reaches a bound.

Held-point distances to the projected band, in crop pixels, were 1.60 median / 5.84 maximum for C56 and 1.45 / 6.58 for C60. A point can slide along a curve while retaining a small distance. Neither result establishes alignment along track. The 66.5 m PIF roof lands 5.37 and 7.28 px too low. The taller 74 m reading better matches the wide views, but fits the near door studies poorly. The 76 m enclosure apex misses by (3.92, 1.25) and (5.42, −3.92) px. **These are discrepancies in the provisional datum.** Check the actual exported mesh, roof crest and parked and closed states individually. Ground parallax, mast bases and optical distortion remain open.

Run the first three with the terrain Python environment after staging the two operational scenes. The last two use NumPy and SciPy. See `artifacts/verify/flp-history.log`, `flp-pose4.log` and `flp-photos.log`. The comparison figures `flp-scenes.jpg`, `flp-earlier.jpg`, `flp-p10-crop.jpg`, `flp60-6.jpg`, `flp-views.jpg` and `flp-levels.jpg` include external reference material and stay local.

```sh
python3 tools/first_archive.py --fetch
python3 tests/first_survey.py
python3 tests/first_transfer.py --archive
python3 tools/first_frame.py
python3 tests/first_projection.py
```

## Ground and doors · 28 December 2026

The [working surface](../tools/terrain.py) uses the 7 m neighbourhood estimate along the approach, at both buildings and for the provisional spur and masts. Keep the spherical drop relative to SLP. The long straight and bend are engineering approximations to the dated Sentinel observations, suitable for scenery. They do not determine operational clearances. On Low the original terrain at the planned foundations differed by up to 8.23 m. Testing vertex heights alone missed larger triangle interiors. Pin the corners of triangles whose enclosing discs can cross a working footprint, blend the shoulders, and preserve the coastal and SLP stations.

- In [F09 P9](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P9.jpg.webp) the clear narrow slot reaches row 290. That is the top of pair six, near 49 m. Pair seven is closed. Compare the full transfer in [F11 image 16](https://www.isro.gov.in/media_isro/image/index/SPADEX/image16.jpg). Once the vehicle has departed, [F09 P10](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P10.jpg.webp) appears closed from grade to lintel. [F11 image 6](https://www.isro.gov.in/media_isro/image/index/SPADEX/image6.jpg) has a clear band only at the bottom. Check the native crops 234 × 316 at +1093 +1020 and 148 × 174 at +91 +428 respectively. Use six, zero and one open pairs for the three diagnostic shots. All seven front pairs are open on the shared mesh. The rear leaves are parked closed in all three. No inference about actual actuator speeds.
- At the foot of P9 the dark tracks are about 80 pixels apart near an apparent 127 pixel opening. Perspective, partial occlusion and the dark rail beds make this a weak width constraint. Use an estimated 8.5 m centre spacing and a 13.6 m slab with working margins. See the track near the bogie in [F11 image 9](https://www.isro.gov.in/media_isro/image/index/SPADEX/image9.jpg). The intermediate road edges, joint spacing and shoulder treatments remain estimated.
- In P10 intersect the ground rays at (1048,264), (1133,314) and (1384,289). Round the resulting offsets to (−103,31), (43,−70) and (55,107) m relative to G19. Apparent heights to (1059,45), (1148,25) and (1405,34) are 131.24, 129.99 and 130.45 m. The independent C60 projected feet differ from the three picks by (−11.37,6.30), (−10.26,11.03) and (−2.37,0.09) pixels. Partial obstruction, the elevated base and camera fit are unresolved. Use these as additional constraints when comparing the lattice and mast tips with drawings.
- [A fourth hall build](../documentation/m3-first.md) shows ten held features and the highest opening separately. The working lamp housings, rear beams, stair runs, wing depth, roof fittings, cladding and finishes are original approximations. Absence of reference information behind the vehicle is a real gap. Optional study lights are illustrative. A cropped neutral Blender image cannot establish runtime lighting or transfer dynamics.

## Player lighting

The blue shade, roof pattern and lamp rows are most apparent in [F09 P9](https://www.isro.gov.in/media_isro/image/index/PSLVC56/P9.jpg.webp). In a 610 × 885 crop at (831, 140) after scaling the frame to 2400 px wide, compare left return (191–200, 288–512), slot (272–329, 300–425) and right leaf (340–376, 300–425). Rounded code values were 154, 56 and 70. The slot to return ratio of 0.36 is a useful contrast cue. It is an estimate dependent on exposure, cloud, vehicle occlusion and tone mapping. The warm lining, lamp strength and the assumed reflectance of the panels remain estimates. There is no radiometric calibration.

The [B7 player review](../documentation/m3-first.md#b7--player-registration-and-hall-lighting) gave 195/51/60 for WebGPU, 195/51/61 for WebGL2, 229/93/143 for Mac High and 229/93/142 for Mac Low. Early captures lit the rear as strongly as the outside. Correcting the distant camera origin and shadow reach restored the recess. The right leaf and rear wall still need an independent daylight and colour check, especially the native blue. Compare the actual scene with F09 P10 and [F11](https://www.isro.gov.in/mission_spadex_Gallery.html) as well. Those views show a much more continuous forest, developed verges and several tall structures at the seaward end.

## First Pad lightning towers

The 130 m estimate has a second basis. In [F17](https://doi.org/10.1049/iet-smt:20060051) the Pad I lattice is 120 m with a further 10 m at the top. [F18](https://www.researchgate.net/publication/30506998_Lightning_Protection_System_To_Indian_Satellite_Launch_Pads_Stroke_Classification_And_Evaluation_Of_Current_In_The_Intercepted_Strokes) also distinguishes the roughly equilateral group from the Second Pad rectangle. [F19 image 39](https://www.isro.gov.in/media_isro/image/index/PSLVC59Proba3/Proba3Img39.jpg.webp) and [F20 image 6](https://www.isro.gov.in/media_isro/image/index/PSLVC61_EOS09/Pre_launch/PSLVC61Img6.jpg.webp) show the taper, pale lower truss, coloured collar and rod. The two visible branches of the connecting lines have different levels. The exact attachment, sag, bracing, leg widths, steel finishes and access platforms are assumed. C1 uses pairs of 12 mm lines. There is no simulation of electrical protection.

The baseline three points imply spacings 175.3, 177.5 and 177.4 m. Align the nearest 180 m equilateral triangle by centroid and rotation, keeping the measured ground clearings. The [recipe](../tools/first_optics.py) recovers the rounded structural centres. Those nearest-millimetre values prevent rounding drift. The actual location uncertainty is several metres. The independently authored [F22 model](https://models.spaceradar.ai/sdsc-flp/) estimates the masts at 95 m and uses approximate dimensions for the tower and parking track. The IET description and the vertical survey carry more weight here.

A second look at F11 image 6 found the tips in the full image, above the crop previously used for fitting the ground. At width 1600, crop origin (0,241), use (1203,−25), (1381,−73), (1552,−37). A luminance check of the full F09 P10 found the right tip one pixel lower than the original visual pick. Keep the original pick in the regression comparison. Fit the trial radial coefficient with the ground path, two outside bases and middle tip. Withhold the other three points, the roof and the original check positions along the route.

| Reference | B7 camera, three held errors in pixels | Single radial coefficient | Trial, three held errors in pixels | Trial ground median / peak in pixels |
| --- | --- | --- | --- | --- |
| C56 P10 | 1.23, 4.88, 9.16 | −0.0391 | 0.61, 3.68, 2.95 | 1.53 / 5.97 |
| C60 image 6 | 15.26, 12.84, 10.93 | −0.0643 | 12.24, 6.03, 6.28 | 1.92 / 7.64 |

This is an alternate registration study. The player still uses B7. Recovered distortion could absorb cropping, imprecise road geometry or occluded feet. The C60 ground check worsens and the middle mast is directly in front of the tower. Preserve the two discrepancies for new angles. [Player evidence](../documentation/m3-first.md#three-lightning-towers).

## Mobile service tower study

The ground photos [F11/1](https://www.isro.gov.in/media_isro/image/index/SPADEX/image1.jpg) and [F11/2](https://www.isro.gov.in/media_isro/image/index/SPADEX/image2.jpg) have D850 EXIF timestamps on 21 December 2024, twenty seconds apart. The [fit](../tools/enclosure_fit.py) uses their visible cladding and a 1.55 m observer height estimate. F01 and F02 bracket the nominal roof at 76 and 76.5 m. Using 76.25 m and enforcing a 38 mm equivalent full sensor gives 3.05 px RMS for the front edges at 688 × 1032. A weak focal prior gives 0.57 px with effective focal length 1,485 px. Do not assume an uncropped sensor. The estimated width is 25.25 m, the upper opening 6.68 m, first cladding seam 19.16 m and panel pitch 6.43 m. Shifting the height anchor by ±2 m gives 24.59–25.92 m width. The oblique pose puts the far edge near 20 m depth but misses the wheel centres by tens of pixels. That fit cannot establish the wheeled base.

Compare against F11/14, [F19 images 36–39](https://www.isro.gov.in/PSLV_C59_PROBA3_Gallery.html), [F20 images 16 and 19](https://www.isro.gov.in/ISRO_EN/Mission_PSLVC61_EOS_09_Gallery.html) and [F21 images 22–27](https://www.isro.gov.in/Mission_PSLV_C62_Gallery.html). There are multiple enclosure configurations. The lower service structures open wider than the tall leaves. In F20 the enclosure parked beyond the launch point has a closed face. In F19 and F21 the central galleries are visible. The fixed tower remains next to the rocket. Distinguish the platform seen in the transfer shot from the empty launch installation. Retain [the dated film](https://www.isro.gov.in/mission_spadex_pslvc60_vehicle_movement_video.html) for motion review.

### Joint front and side registration

The first model assumed the bogie contact was behind the blue face. Its solution projected the near contact about 46 px too far left in image 1. Use the higher resolution oblique seam marks and solve for the longitudinal offset as part of the common [registration](../tools/enclosure_fit.py). Image 1 has a clear near wheel assembly. The far side is occluded. Use one lower contact from that view and both contacts from image 2. Estimate an eye height of 1.55 m above the working surface. Fit these two photographs with separate pinholes. Accept lower confidence for the rear upper edge, partly hidden feet and ridge.

| Dimension | F11 joint fit, m | Authored, m |
| --- | ---: | ---: |
| Face width | 25.31 | 25.30 |
| First broad panel | 18.63 | 18.65 |
| Panel pitch | 6.46 | 6.45 |
| Upper clear width | 6.69 | 6.70 |
| Wheel centre spacing | 19.08 | 19.10 |
| Leading wheel relative to front | −5.95 | −5.95 |
| Rear corner relative to front | 20.17 | 20.20 |
| Eave height | 73.02 | 73.00 |

These are fitting values, not surveyed engineering dimensions. Fitted edge RMS is 0.74 px at 688 × 1032 and 1.40 px at 558 × 837. The rear upper corner still misses by about 18 px in the latter. The nominal ridge is the midpoint of the F01/F02 reports. The shutter plane sits 9.8 m ahead of the assumed vehicle station so the nose of the running gear is close to the earlier approach limit. F02 establishes 32 wheels. Axle pitch, four groups of four per side, radii, paint, upper screen, stair returns and folded platforms are approximations. The inferred enclosure configuration corresponds to the C60 transfer. The player does not recreate that flight.

Reserve [F11/14](https://www.isro.gov.in/media_isro/image/index/SPADEX/image14.jpg) for verification. It is a Canon EOS R3 exposure dated 21 December 2024 at 12:29:08 in the file, recorded separately from the Nikon pair. Orient its pinhole using just the four outer corners and ridge. Compare ten intermediate seams and eight inner edges independently through the assembled mesh. The mobile tower is stationary at the pad in this review. The [results](../documentation/m3-first.md#mobile-service-tower) distinguish fitted and held views.

## Fixed tower, launch pedestal and trench · 28 December 2026

The [1993 facility description](https://www.isro.gov.in/media_isro/pdf/ResourcesPdf/SpaceIndia/publication%2842%29.pdf#page=5) supplies the fixed tower's 52 m envelope, service functions, central ring and exhaust openings. F05 and F16 describe later pedestal transfer and the modified duct. Keep the straddle tower and the launch pedestal separate. F10 shows a transfer under way, with much of the final installation hidden. No independent verified CAD, dimensioned as-built section of the modern trench, load drawing or rights-cleared measured mesh surfaced in the follow-up search. The Second Pad 70 m tower from the C6 mission material is a different installation.

Use [F19 image 38](https://www.isro.gov.in/PSLV_C59_PROBA3_Gallery.html) for the open side, six black slots, service lines, spans and ramp outlet. Use [F21 images 23 and 24](https://www.isro.gov.in/Mission_PSLV_C62_Gallery.html) for the covered side, retracted enclosure and asymmetric accessories. Check gross arrangement against the ground-level F19/39 and the C61 photos. Preserve a blank trim panel in place of agency insignia. Do not attach a second rocket or loose umbilicals. Campaign lighting, sky and hardware connections differ from this unloaded inspection.

In [first_support.py](../tools/first_support.py), estimate both pinholes, including roll and focal length, with the physical dimensions shared. F23 and F24 give 44.5 m and 44.4 m for the two different PSLV configurations. Use these as a scale check with nozzle datum at deck level. Allow for an unknown base offset, lens distortion, occlusion and hand placement of marks. F19/38 and F21/23 at 456 × 737 and 490 × 735 supply the dimensions. Remove a hidden far corner from F19. Check rail picks against the visible dark lines. Reserve F21/24 at 489 × 734 for a separate view with six orientation landmarks and rail lines.

| Estimated in metres | Joint fit | Authored |
| --- | ---: | ---: |
| Table length along tracks | 10.344 | 10.30 |
| Transverse breadth | 10.068 | 10.05 |
| Deck above grade | 5.879 | 5.90 |
| Underside | 2.354 | 2.35 |
| Fixed tower setback from rocket | 6.690 | 6.70 |
| Tower breadth | 3.458 | 3.45 |
| Tower depth | 2.881 | 2.90 |
| Parked front from rocket | 156.538 | 156.50 |

The last measurement is to the shutter plane. It is distinct from the estimated 200 m spur allowance. The original 80 m F22 park hypothesis and 12 × 12 × 10 m pedestal are inconsistent with the joint projection. Hold the older 19.1 m gauge fixed pending a measured track plan. The third photo still misses a rail by up to 7.47 px and the guessed deck centre by 8.6 px. These are perspective estimates. Neither these values nor the 7.8 × 54 m opening, 5.64 m floor depth, ramp profile, internal braces, steps, pipe bends, restraints, platform levels and paint are engineering measurements. Keep the launch-end audit open.

## Short lighting standards

These are separate from the three taller lightning protection towers. Use `python3 -Werror tools/first_lights.py` for the fit and `tools/first_frame.py` for the review cameras. The assets use original lattice, panel, reflector and lens geometry. No photograph is a texture. The search for dimensioned mast drawings, manufacturer schedules, calibrated nighttime film and reusable models did not establish fixture type, precise beam distribution or actual switching logic.

The two originals in [F09](https://www.isro.gov.in/PSLVC56_gallery.html) have camera dates of 27 July 2023 at 01:54:33 and 01:44:00. No time zone assumed. The exposure fields agree at ISO 800, f/5.6, 1/80 s. Retain the uncropped 5472 × 3078 [DJI_0025](https://www.isro.gov.in/media_isro/image/index/PSLVC56/DJI_0025.jpg) at 723 px wide for N25. For N04 scale the 4600 × 2988 [DJI_0004](https://www.isro.gov.in/media_isro/image/index/PSLVC56/DJI_0004.jpg) to 1150 wide, remove 248 px left, 249 above and measure at 85%. These image coordinates appear in the solver. Use the camera flight displacement as a soft constraint. Relative altitudes 24.8 and 116.3 m, gimbal headings −47.70° and −163.50°, pitches 0° and −19.3° and a nominal calibrated focal length of 3666.67 px guide the initial poses. Project the WGS84 positions into UTM 44N, subtract the A08 origin, First Pad anchor and rail station and rotate into the local along/across frame. The resulting initial offsets are (−69.27, 5.40) and (180.68, −189.77) m. The joint fit needed a common (−14.62, −9.34) m horizontal adjustment. The source of this bias remains open. Keep the rest of the island fixed.

The same two lit structures in both photographs gave an implausible fit, missing by up to 82 px. F09 P10 and F11/6 each show three short structures, about 34–37 m tall. Their independent back-projected feet disagree by up to about 24 m. Treat the two pairs as 1 and 2 in N25 and 1 and 3 in N04. Use the [F25 vehicle height](https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC56/PSLV_C56_Mission_Brochure.pdf#page=5) of 44.4 m and the estimated launch deck to constrain the scene scale. The interpretation fits the visible luminous ends within 4.51 px. It does not establish which circuits were operating.

| Standard | Fitted along, across in m | Model in m |
| --- | --- | --- |
| 1 | 27.35, 94.12 | 27.5, 94 |
| 2 | 48.86, −65.27 | 49, −65.5 |
| 3 | −91.66, −23.22 | −91.5, −23 |

The fitted luminous span is 20.82–33.68 m. The authored heads reach about 35.1 m. After export both detail tiers miss the N25 light edges by up to 7.23 px. Check the second standard against [F20/19](https://www.isro.gov.in/ISRO_EN/Mission_PSLVC61_EOS_09_Gallery.html) at 708 × 464 with [F26](https://www.isro.gov.in/media_isro/pdf/PSLVC61/PSLV_C61_EOS_09_Brochure.pdf#page=2) providing the separate 44.5 m scale. The measured top is (560, 231) and the model projects to (553.36, 224.94). The 8.99 px residual is large relative to a roughly 132 px structure. Keep the locations, height, lamp arrangement and apparent brightness provisional. Further comparison needs an independent close view including the feet.

Use [the paired game exposures](../documentation/m3-first.md#night-work-at-first-pad) to check the light balance. The aim point, work-light strengths, dusk transition, distance cutoff and spill are visual estimates. The game shows the unloaded launch end at the rehearsal's Sun angle. The reference pictures show rockets, different mission dates and a darker sky. Compare fixed windows and geometry without treating JPEG values as lux.
