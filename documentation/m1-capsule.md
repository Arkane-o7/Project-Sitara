# Crew module revision 3 · 27 December 2026

**Reviewed reconstruction in development.** Part CM, its internal CAB, the surrounding ES access panel and the SM interface. Full stack and arm unchanged in position. Replaces the circular hatch and seat markers with openable geometry and an interior. No cabin control or crew avatar is claimed at this checkpoint.

## Model

Sources, units, estimated features and direct links are recorded on the [geometry sheet](../research/geometry.md). The G29 seat tender and early G30 dimensions inform a nominal crewed rehearsal. G31's unpressurised TV-D1 hardware supplies an exterior comparison. Searches included the agency programme and abort galleries, HSFC seat drawings, HAL reports, the 2026 test releases and public CAD and mesh listings. No measured G1 cabin geometry with established reuse rights was found. Everything in the export was built in Blender from original recipes. No external scan, image or emblem is in the vehicle.

Checked the [G08 separation film](https://www.isro.gov.in/media_isro/video/Gaganyaan_Mission_Crew_Module_Service.webm) at 9 and 16 s, October 2026. There is an actual interface below the broad rounded rim. The [G10 upright test](https://www.isro.gov.in/media_isro/video/VID_20261220_WA0005.webm) from December 2026 at 2, 9 and 16 s shows a separate recovery configuration. Its deployed hardware and open top do not identify the cap on an ascending vehicle. No timing or interior is inferred from those tests. Raw comparison images stay local under `artifacts/cabin`, including `references.jpg`, `film.jpg` and the two original TV-D1 angles.

## Measurements

Ran `python3 tests/cabin.py artifacts/cabin/old` against the previous packs. The widest radial envelope measured 3.711 m and height 3.090. The first revision failed a conservative volume check on ten strip triangles near the aperture. Moved the exterior strips away from the opening. Matched views revealed chord-shaped dents adjacent to the hole. Added surface subdivisions and curved seal faces. Added an adapter to the previous 10 mm gap at the service flange. Raised the lower seam after an oversize 3.505 m measurement. The new across-bore test intersects the real liner triangles slightly inside each end to exclude the newly tessellated sill. Tolerance remains 0.1 mm across the bore.

- `python3 tools/assets.py` runs raw GLB, topology, capsule, pad and route tests. Normal and reduced use 3.500 m diameter and 3.000 m axial length, 820, 782 and 744 mm width at bottom, middle and top and a height of 604 mm. The three eyes are 0.721 m from their instruments. Mesh counts for the entire vehicle are 232,136 and 98,072 triangles.
- Simple radial checks missed the first few steps of cover movement. A new Blender triangle hierarchy test found each cover overlapping its rim and outer skin at rest. Reprofiled seal and rim, reduced lateral CM travel to 0.86 m and reran. No cover intersections with stationary CM, ES, ARM, UMB or SLP at 65 sampled positions per door per export. The 0.67 × 0.54 m corridor through both walls is clear above the sill. This does not prove a suited human can enter unassisted or guarantee continuous collision detection.
- Blender in background with `--factory-startup --python-exit-code 1 -P blender/cabin_camera.py -- build/assets/vehicle.glb artifacts/cabin/high front back entry seat overview` and repeated for low and the previous exterior. Compared old and new, including 45% alpha composites of the two renders onto the two references. Inspect `overlay.jpg`, `plate.jpg`, `entry.jpg` and the full renders in `old`, `high` and `low`.
- `python3 tools/compare_cabin.py build/assets` uses the same camera and raw exported vertices. The pinhole estimates use the body extremities, shoulder, collar and bottom. Principal points, distance and orientation are estimates. The 1020 × 680 front view uses focal length 1389 px, the 580 × 580 opposite view uses 819 px. The seams and four front latches are omitted from camera calibration. The front photo informed the design. The opposite view was held out for contour checking. Stand, sling and fixtures excluded. Slight differences in the fit are expected from unresolved lens parameters and old rounded dimensions.

| Angle | Normal median / max px | Low median / max px | Interpretation |
| --- | --- | --- | --- |
| G31 front, 555 px span, ten points | 2.84 / 7.86 | 2.80 / 9.32 | Meets image targets. Worst offset near the right lower belt. The fitted full silhouette itself remains 14 px wide in excess across both sides |
| G31 opposite, 320 px span, six points | 6.77 / 9.62 | 8.01 / 10.22 | Outside target. Both sides project wide at the lower belt. Crown, underside and rear fastener pattern remain uncertain |

Keep the published diameter. Revisit the camera calibration and rear with another orthogonal or dimensioned view. Check real shroud actuation, flanges, crew clearances, interior hardware, glazing, flight finish, shoulders and collar before final acceptance.

## Client verification

Ran `python3 tools/desktop_data.py`, `python3 tests/desktop_data.py`, `python3 tools/desktop.py --probe` and `python3 tools/desktop.py --low --probe`. Both Mac UE 5.9 game runs matched all 11 snapshots, 21 events and 30 origins. Compared all 315 and 291 procedural sections to both GLBs with maximum extent errors 0.00613 and 0.00535 mm. Checked crew and ES sockets in the centimetre pack. See `artifacts/ue/{high,low}` and `artifacts/cabin/ue-r3.jpg`.

Ran `python3 tools/web_data.py`, `npm --prefix web run build` and `cd web && ART=../artifacts/cabin/browser node test/walk.mjs`. Chrome WebGPU, WebGL 2 Low and touch viewport passed the route, pause and assisted boarding. The arm view shows the new outer cover. Standing at the stop looks above it. Correct the final approach sightline, verify individual browser vertices and wire the covers and live cabin controls next. Device performance and Windows untested.
