# First Launch Pad · Survey 1 · 28 December 2026

The [First Launch Pad](../ASSET_MANIFEST.md) has its own installation and operating history. The Gaganyaan rehearsal stays on the Second Pad. Survey 1 corrects the terrain recipe. No First Pad structure has passed a render review.

## Which configuration

| Item | Primary evidence | Authoring decision |
| --- | --- | --- |
| Enclosure | [F01 · ISRO, 1993, printed pp. 3–4](https://www.isro.gov.in/media_isro/pdf/ResourcesPdf/SpaceIndia/publication%2842%29.pdf#page=5) describes a 76.5 m steel mobile tower, 3,000 t. [F02 · ISRO, First Launch Pad section](https://www.isro.gov.in/ISRO_EN/SpaceOnWheels.html) gives 76 m, about 3,200 t, 32 wheels and twin rails. [F08 · Antrix](https://www.antrix.co.in/first-launch-pad/) agrees on approximate mass. | Keep the mobile enclosure independent. Height is from the support to roof as reported, subject to datum and modification uncertainty. The 41–62 m clean environment in F01 does not set exterior panel breaks. Preserve both mass reports. |
| Fixed hardware | F01 specifies an open 52 m umbilical tower enclosed with the vehicle and a pedestal with an annular support. F02 describes the earlier fixed pedestal. | Do not copy the Second Pad's service arms. The original masts, centre lines, working levels, duct exits, lightning protection pattern and their current condition need picture checks. |
| Modern integration hall | [F03 · SDSC SHAR, PT/SCF/SCSD/39/2021–22, §§2.2 and 2.4 on p. 28](https://www.shar.gov.in/sdscshard/downloadTenderDocument.jsp?slnoOfCircular=PART_03&tendername=SDSC+SHAR%2FSr.HPS%2FPT%2FSCF%2FSCSD%2F39%2F2021-2022#page=28) gives 30 × 35 × 64 m. Page 32 repeats the plan, concrete and 15 floors but gives 74 m. [F04 · HEC annual report 2023–24, PDF p. 13](https://heavyindustries.gov.in/sites/default/files/2024-12/ar_2023-24_english_compressed.pdf#page=13) states 60 m and eight double doors. | Use 30 × 35 m for the initial horizontal envelope. Distinguish closure height, roof and ancillary equipment. Retain 60, 64 and 74 m candidates. Treat the roofline as provisional. |
| Transfer | [F05 · TCE, p. 30](https://www.tataconsultingengineers.com/TCExpression-Colours-of-TATA/files/basic-html/page30.html) describes the bogie, refurbishment shop and work at the existing exhaust duct. [F07 · ISRO 2023–24, PDF p. 127](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2023_24_English.pdf#page=127) records transfers through stage two on C55 and C56. [F06 · ISRO C60, PDF p. 2](https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC60/PSLVC60-mission-brochure-english.pdf#page=2) records the first through stage four before satellite installation. | Separate the pedestal and bogie from the rolling service tower. Keep campaign and vehicle identity when comparing frames. Never assign this equipment to the Gaganyaan route. |

The eight records in [the register](../RESEARCH.md) are public reference material. Only factual observations and original measurements enter source control. No agency art, photographs, frames, logos or third-party mesh have been adopted. A targeted search of the ISRO museum and public listings including NASA 3D, Sketchfab, GrabCAD and GitHub did not establish a rights-cleared, measured model of this installation.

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

Local pre-change and survey logs in `artifacts/verify` include `first-pad-envelope.log`, `flp-grade-before.log`, `flp-compare.log`, `flp-directions.log` and `flp-grade-recipe.log`. The old exported grade fails. The recipe and independent projection checks pass. Both replacement meshes, terrain contact, cost and rendered views remain pending.

## Visual review queue

Review the dated [C56 campaign photos](https://www.isro.gov.in/PSLVC56_gallery.html), [C60 transfer film](https://www.isro.gov.in/mission_spadex_pslvc60_vehicle_movement_video.html) and [launch gallery](https://www.isro.gov.in/mission_spadex_Gallery.html). Use the [C60 onboard film](https://www.isro.gov.in/mission_spadex_onboardvideo.html) for a separate orientation check. Confirm the sign of motion and determine which high volumes move. Keep route interpretation and roofline candidates provisional until the pictures and geometry agree. The First Pad has no player-ready structures yet.
