# Mission lighting · browser

The [Afterlight article](https://developers.openai.com/blog/building-afterlight-with-astra) informed the approach of testing light transport in one controlled scene before carrying it into play. Sitara uses its own browser shaders, with the same C++ pilot, in both play and the shot editor.

## Daylight and eclipse

The projected disc of Earth subtends a smaller solid angle as the craft climbs. Integrate 128 equal projected areas of the visible sphere in the inertial frame. Rotate and drift the existing A18 cloud coverage with the planet. A small 512 × 256 copy costs 128 KiB of retained coverage. The direct solar cosine at each intersection and brighter cloud response determine the cool underside light. Replace the warm lower hemisphere between 14 and 95 km for exterior flight views. Keep the fixed site's sun and cabin cues independent. In deep eclipse this contribution vanishes, leaving the existing readability floor. The developer indirect switch removes just the diffuse reflection.

The cloud layer now takes a second sample toward the Sun at each integration point. Relief and absorption change as the Sun moves. Grazing rays can reach the bank on the far side of a clear interval, attenuated by its own atmospheric path. Low omits the finest density octave. Surface shadows use the coarser weather structure. The light densities, reflectances and substructure are artistic estimates. This is one historical cloud field, with no operational weather or thermal prediction.

[Spacecraft thermal design](https://ntrs.nasa.gov/api/citations/20230003714/downloads/Thermal%20Design%20for%20Spaceflight.pptx.pdf#page=32) informs the separate direct and reflected terms. Compare bright water behind broken cloud in [ISS031-E-35310](https://science.nasa.gov/earth/earth-observatory/sunglint-and-clouds-off-western-south-america-78107/) and cloud relief at low Sun in [ISS060-E-71360](https://science.nasa.gov/earth/earth-observatory/long-tall-shadows-146003/). These references guide lighting only. The sites, lenses and dates differ from the rehearsal. No material was imported from them.

## Fixed-camera review

Run `node --experimental-strip-types web/test/earthshine.mjs`. In `web`, set BASE to the server origin and ART separately for each run of `node --experimental-strip-types test/<name>.mjs`. Local evidence stays in .local/mission-light/artifacts under the test prefix. Use before for 7338c44, bank2 for orbital bounce and clouds, reg for the additional contrast test.

- earthshine matched the independent polar integral to within 0.04% at 1, 400 and 800 km. Wrap, cloud response, grazing light and eclipse passed.
- earthlight at 1280 × 720 with exposure one, bloom off and the same saved pilot state. Switching diffuse reflection on at tick 30000 raised blue by over four codes on 9855 pixels in WebGPU High and 9263 in WebGL 2 Low. The image margins stayed identical. At 75000 neither image changed. Restoring the switch returned identical RGB for all five comparisons.
- sky-crossing passed all twelve poses on both settings. At tick 30000, mean absolute three-pixel green contrast in the cloud patch rose from about 4.0 to 7.1 on High and 2.2 to 8.2 on Low. Fractions of channels at 245 or above were 2.46% and 3.99%. Earlier bank used a higher gain and pushed Low to 6.4%. These are image checks, not photometric readings.
- survey passed 31 positions on each backend. Both lower limb ratios were 0.004 in tests/limb.py. track passed 31 poses on each of High, Low and emulated touch against the native pilot. tests/web_limb.py passed on bank2-track with reg-survey linked to bank2-survey. The processor and GPU are shared by all profiles. No physical low-end device or Unreal comparison is implied.

## Return and retrieval

The Earth reflection on the exterior of the crew and service modules uses a blurred disc and the original finish maps. It is independent of the diffuse switch. The lower rim picks up light from the entry heating and cooling channels. Only the C++ pilot drives heating, motion and sea contact.

For the water sequence compare the [ISRO and Navy trial](https://www.isro.gov.in/Indian_Navy_ISRO_WelldeckRecovery_Gaganyaan.html) against the independent hull, boat, wave and event evidence in [the return ledger](../research/return.md). In [the tow photo](https://www.isro.gov.in/media_isro/image/index/Latest/cm2_101224.png), white broken water crosses a dark reflection. In [the stern photo](https://www.isro.gov.in/media_isro/image/index/Latest/cm3_101224.jpg), the interior is sheltered, with a visible change in water and wall light. This was a trial mock-up. Its paint and fittings are not evidence for a flown spacecraft. Retain the rehearsal vehicle, rig, trial uncertainties and per-part provenance.

- The water mesh, bag volumes and suspension geometry still come from the pilot. Fixed populations of 1260 or 420 spray packets use strike coordinates and normal impact speed. They rise and fall with gravity, drift with the horizontal wind and stay anchored to the rotating Earth. Speeds, material sheen, wash, spray profile and foam are illustrative. Estimate the wet band with the pilot's sea gradient at the centre of mass. This local tangent does not follow every short ripple.
- Ripple normals redirect the sky and the reflection of six live float volumes. The wake uses the existing C++ heading and surge. Foam varies with the moving crest pattern, shadow and shelter. The well loses coverage over the last 32 mm of drainage. The floor retains a patchy wet reflection of the overhead lamps. This corrects geometry showing through the basin near the end of drawdown.
- Cooling and shadows change across the module on entry. The handover deck and rail bounce into the pressure suits while the visor retains its own reflection. This is a local approximation to the installed geometry. No scene or mesh asset was replaced.

Evidence in .local/mission-light/artifacts includes before-entry-light from the 4330 extract and hull-entry-light. Both passed the night return, pause and seek checks. hull-earthlight shows 10311 and 9895 affected daylight pixels, with no change in deep eclipse. The new spray test first failed in red-water. Compare hull-water, sea-water and well-water, especially 6, 16, 45 and 130. High, Low and night passed. Before and well-crew-finish cover both close lenses and restore on High and Low. In sea-rescue and well-rescue the two renderers completed 45 shots and 21 commands each. At tick 281922 the depth is 0.516 mm. In an 80 × 30 patch of the floor at a normalized 640 × 360 the green minus red mean fell from 43.8 to 11.6 on High and from 41.9 to 7.7 on Low. The earlier flooded patch retains the water. No claim of a resolved fluid simulation or a measured material match.

## Web-14 Horizon

The [dawn arm](http://127.0.0.1:4351/flight.html?arm=1) and [launch editor](http://127.0.0.1:4351/flight.html?film=launch) still use the same shared scene. Add `?shot=orbit`, `entry`, `descent`, `splashdown`, `night`, `tow` or `recovery` in the form `flight.html?shot=entry` for the regular phase picker with that card selected. **Start here** runs the usual simulation preparation, starts the cinematic camera and hides overlays. Press U and P to return to normal play. A first tap on the picture also restores the controls. Other cards and in-flight changes keep the usual controls and safeguards. The day and night exercises are separate starts. The shot editor's current time range remains the launch.

Compare the [M6 frontal photograph](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m621.JPG.webp) with [G1 assembly evidence](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html) and the [launch ledger](../research/pad.md). The light banks stand out against the dark yard. The apparent cone spread and scattering density are estimates. Keep M6 as a lighting reference only. No changes to the model, evidence classifications or vehicle dimensions.

The pad pass locates 24 banks from the actual lamp geometry. Depth-tested slices of illuminated air widen toward the stack, fade with range and respond to extinction. There are 13 samples per bank on High and seven on Low. The wet apron gets a rough, view-dependent image of each moving duct source with its own instantaneous intensity. No extra direct lights. The jet separation test at tick 1288 and the rapid cut to 2185 remain active.

At descent the ocean used to dither the transition to the curved surface, visible as a screen-fixed pattern. The patch now uses continuous coverage, retaining depth against the craft, and two broad bands of roughness tied to the rotating sea datum. At tick 242938 the mean absolute horizontal green difference in a 340 × 90 sea crop fell from about 22 to 0.12 on both settings. The film cache includes the export format and visual revision 6 to keep interrupted renders separate from older lighting.

### Playback measurements

Measured in muted headless Chrome on the same Mac. All views below are 1280 × 720 internal pixels. The arm run has 120 fixed-state intervals after warm-up. The other scenes have 100 after warm-up with the cinematic camera active. Times are milliseconds, rounded to 0.1 ms. Memory is Three's renderer allocation report in decimal MB. It omits the browser, driver and process overhead. The timing follows the browser display clock and cannot establish GPU time or minimum hardware.

| Scene | Renderer | Median | p95 | p99 | Ready or preparation (ms) | Memory (MB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Arm | WebGPU High | 16.7 | 17.3 | 17.4 | 1197 | 239.0 |
| Arm | WebGL 2 Low | 16.7 | 17.7 | 17.7 | 4446 | 161.0 |
| Orbit | WebGPU High | 16.7 | 16.8 | 16.8 | 595 | 191.2 |
| Orbit | WebGL 2 Low | 16.7 | 16.7 | 16.8 | 2696 | 144.7 |
| Entry | WebGPU High | 16.7 | 16.8 | 16.8 | 5515 | 179.2 |
| Entry | WebGL 2 Low | 16.7 | 16.8 | 16.8 | 5916 | 144.0 |
| Splashdown | WebGPU High | 16.7 | 16.7 | 16.8 | 1250 | 200.0 |
| Splashdown | WebGL 2 Low | 16.7 | 16.7 | 16.7 | 2293 | 146.1 |
| Recovery | WebGPU High | 16.7 | 16.7 | 16.8 | 7052 | 209.9 |
| Recovery | WebGL 2 Low | 16.7 | 16.8 | 16.8 | 8508 | 148.4 |

The package title became usable in 425 ms on Low and 436 ms on automatic High. Arm readiness includes loading the route. The other preparation times measure the selected phase from confirmation through the first settled draw, including simulating to the selected start. Their initial picker loads took 217–346 ms. Samples are separate launches, with no cold-cache guarantee. Arm probe preparation measured 9 ms and 5.5 ms. With diffuse light disabled the arm p95 was 17.4 and 17.1 ms. Movement, UI updates, loading and bridge changes can take longer.

### Verification and limits

Use the main checkout's `artifacts/package/Sitara-Web-14-Horizon/serve_web.py --no-open --port 4351` with Python 3. The ZIP was 39,522,766 bytes and hashed to `586c79489e49239aa2fc4dddb8a355056acbaa5396fd6335ad1ef4b8e558c214`. Build with `python3 tools/package_web.py` and a fresh name from a prepared checkout after checking quiet hours and storage. Keep local packages and raw captures out of Git.

In .local/mission-light/artifacts compare before-optical with beam-optical, beam-ground-wake against the earlier g-final poses, live-mission-shots against swell-mission-shots and the extracted zip-mission-shots. The new chooser test first timed out on an unmodified build. A tap already releases the camera, so the touch test checks that handoff directly. Run from web with BASE set to the server origin, individual ART folders and `node --experimental-strip-types test/<name>.mjs`. Use PACE=1 for mission-shots, TIMING=1 for arm-light and INDEX pointing to build-info.json for package. Repeat the current source with the immutable package before reporting a regression.

The separate Mac Development package mission-4c7c3b5 ran the offscreen muted launch. tests/launch.py found 20 valid effect submissions. tools/desktop.py correctly rejected the archive mismatch (0ca29f9b versus 50c081ec). The native build has no parity claim here. Its normal 8 GB capture reserve would have put the measured project at 105.48 GB. Keep native parity open and the older build intact. Native C++ tests and native/WASM parity cover the flight model only. Windows, a physical low-end GPU, real phones, measured surface reflectances, sustained frame times and feature-film fidelity remain unverified.
