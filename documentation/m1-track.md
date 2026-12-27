# V06 · Flight cameras and loss of contact

27 December 2026 · LV revision 6 · M1 F · Reviewed reconstruction

From an exterior view, Y visits west and east downward lenses, west and east booster-mounted reverse lenses, then the crew chase. C goes directly to chase. In the browser use the camera selector. On Mac D-pad left is mapped but has no physical gamepad test. Opening inspection, changing role and operating a lens have separate input contexts. The clock controls still act on the session.

The two cryogenic mounts stay on CY even after orbital module release. The reverse pair stay on the separated booster mesh. For a detached parent the display shows that body's sphere height, inertial speed, mass-centre range to the active stack and its signed time derivative. All use the same snapshot. Range is centre-to-centre and includes shifts in the stack's active components. Surface contact ends the shot and returns to the crew. Landed stages leave the camera cycle. This is a virtual observer with no downlink guarantee.

## Geometry and camera review

[Geometry record](../research/geometry.md) and [sources](../RESEARCH.md). Local research only. No film, logos, agency models or third-party sounds in the build. Original script and metre-scale housings in `blender/vehicle.py`. The ISRO [LVM3-X brochure](https://www.isro.gov.in/media_isro/pdf/LVM3-brochure.pdf#page=2) describes forward and aft connections and two groups of three ejection motors per S200. It establishes a family precedent. It does not establish the current force curve or crewed arrangement.

All three films report 1920 × 1080, 25 fps and square pixels. Their internal split-screen edits have different apparent aspect ratios and crop offsets. For reproducible local review, use the video track alone with ffmpeg, seeking to the indicated time before sampling 4 fps and scaling the whole frame to width 976 with proportional even height. Index begins at 001. Times index the edits, never a flight clock.

| Film | Start and length (s) | Local reference in research/local/track | Observation |
| --- | --- | --- | --- |
| [M4 · 14 July 2023](https://www.isro.gov.in/media_isro/video/chandrayaan3/LVM3_M4OnboardVideo.webm) | 73, 14 | frames4/t023.jpg | Left pane fit. Top, bottom and centre constrain height and orientation. Right pane has a higher crop. First brightening in t046, distinct jets t047–048. |
| [M5 · 2 November 2025](https://www.isro.gov.in/media_isro/video/lvm3_m5/LVM3-M5_Launch_OnBoard_Camera_Video.webm) | 43, 6 | frames5/t008.jpg | Independent vehicle. Strong backlight and lost highlights in t009. Four later samples show the body leaving and rotating. |
| [M6 · 24 December 2025](https://www.isro.gov.in/media_isro/video/LVM3M6_Lift_off_video.webm) | 32, 10 | frames6/t029.jpg | Independent vehicle. Shadow on inboard quadrant. Crown and aft efflux visible after t029. |

`python3 tools/compare_mount.py` uses the actual GLB outline, one perspective and whole-image crops. Local comparisons in `artifacts/track/M4.jpg`, `M5.jpg`, `M6.jpg` show reference, Mac and WebGPU with a projected contour. The five image landmarks are left, right, top and bottom of the booster head and closest core edge. Manual uncertainty about 3–5 pixels in these 976 px frames. Percentages use the pictured head's own longest span. The data mix fit and check landmarks, so these are diagnostics. They cannot certify a calibrated camera.

| Left pane | Span px | Initial 42° median / worst | Revised 46° median / worst | Final signed errors in px, high and low |
| --- | ---: | ---: | ---: | --- |
| M4 | 306 | 3.92% / 4.67% | 5.93% / 9.15% | +28.0, −18.1, +0.4, +0.2, −21.8 |
| M5 | 217 | 7.60% / 10.37% | 3.44% / 5.36% | −4.7, +11.6, +7.5, +5.2, +9.6 |
| M6 | 206 | 5.29% / 11.26% | 1.22% / 6.05% | −12.5, +0.6, +2.5, −1.0, +5.2 |

The initial fit made every crown too tall. The longer apparent M4 width conflicts with both later proportions. The revision fits the M4 vertical extent and retains the nominal round motor. It loses horizontal agreement in M4 and improves the two later comparisons. The 1% median and 2% maximum targets remain open. The actual camera offsets, view distortion, core brackets and flight livery are unresolved. Preserve the originals in ignored `artifacts/track/v0` and first fit in `v1`. Reverse views have no measured counterpart.

## Reproduce

```sh
python3 tools/assets.py
python3 tools/desktop_data.py
python3 tools/web_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --track
python3 tools/desktop.py --low --track
python3 tools/desktop.py --inspect
python3 tools/desktop.py --probe
python3 tools/desktop.py --low --probe
npm --prefix web run build
# With preview and native bridge running in their own terminals
cd web
ART=../artifacts/track/reg-track node test/track.mjs
BASE=http://127.0.0.1:4174 ART=../artifacts/track/native node test/track.mjs
cd ..
python3 tools/compare_mount.py
```

The new visibility check initially failed on missing CY.westEye. On the final GLBs the first central rays intersect the correct crowns at 5.516 and 5.524 m, and the reverse views reach the CY shell at 8.630 and 8.654 m. Reverse rays hit the intended lens faces. Both desktop packets have 41 vehicle anchors. The Mac probe matched 141 and 131 imported surfaces to within 0.006 mm. The 42-frame inspection still passed.

The keyboard controller sequence and corresponding browser sequence have 31 frames with fixed readback ticks, including 3919, 3920, 3921, detached mounts, return, target loss and detached CY. The independent native replay checks optical centre, axis, up and lens, plus four detached readings. The largest camera origin error in either Mac run was 0.000000396 m. Browser tests also check discrete events, rendered text, locked rotation, zoom, reset and selection availability. At tick 3960 the west booster is 33.70 m from stack centre, opening at 24.61 m/s in this scenario revision. Evidence under `artifacts/ue/track*` and `artifacts/track`.

The pre-existing single impulse and ballistic trajectory do not reproduce the visible ejection plumes or measured angular evolution. The web shots at 2800 and 4700 expose hard edges in the terrain and limb, and direct shadow differs on the west crown. Correct these before accepting V06 and V07. No Windows, physical phone, actual minimum PC or gamepad results.

The final browser run passed on the local WebAssembly and native transports using WebGPU at 1280 × 720, WebGL 2 Low at 1366 × 768 and touch emulation at 393 × 852. The GPU case also changes to 1024 × 768 and 1680 × 720. Early captures stretched the previous drawing buffer. The check now waits for the actual pixel dimensions and verifies unchanged pose and state. The portrait ascent overlay moved below the crown. Reviewed `screens2.jpg` and `pair2.jpg`. Repeated browser study, flight, handling and cross-runtime sequences, including 16 snapshots, 25 events and 93 origins per detail level. The earlier first fit also passed Mac input, lift and entry checks.

**Later revision.** The [limb](m1-limb.md) and [separation](m1-ejection.md) reviews supersede the sky, single release impulse and event totals above. Retain these earlier measurements for comparison.
