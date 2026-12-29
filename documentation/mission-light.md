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
