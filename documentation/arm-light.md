# M3 · Light through the hatch

Start [on the arm](http://127.0.0.1:4330/flight.html?arm=1) and choose **Begin mission**. This shortcut for the ordinary rehearsal walks the pilot to the lift and across the deck. The first eye is 1.64 m above the 37.53 m deck, on the centreline 5.30 m from the vehicle axis. Look south at tick 709. U hides the controls. Sidestep with A and D. T turns toward the lift. T again faces the hatch. Approach with W, use O and wait four seconds. F enters. After the camera settles, T faces the sill, B secures the belt, O closes both covers and T turns to the panel. Drag or use the arrows to take over. Reduced motion skips the camera travel.

## Lighting experiment

The [Afterlight lighting study](https://developers.openai.com/blog/building-afterlight-with-astra) motivated the fixed comparison and the split between stable lighting and moving receivers. Here the two strips move together with ARM. The browser integrates their first diffuse return from 96 deck patches and 64 approximate skin patches in local metres. Bake once into three channels for deck, shroud and moving cover, with a square root encoding. Gate the skin as the arm swings away. Reject paths through the lower side enclosures and clip the field below the tread. The arm and moving suit read the same grid. This is an approximation to occlusion, with no secondary bounces or moving hand shadow in the bake.

The direct points replace two overlapping points. The existing exterior environment and hemisphere supply sky illumination, and exhaust has its own lights. None enter this grid. A separate reflection ray intersects the arm strips. Abrasion and roughness use fixed local coordinates. The pressure garment uses the existing articulated right arm from the transfer rig in an illustrative reaching pose. Its appearance, strip intensity, sill projection, partial exposure adjustment and generic materials are estimates. There are no new surveyed dimensions. The [M6 photographs](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Gallery.html) inform illumination and landscape only. [G1 assembly](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html) is evidence for uncrewed hardware. Neither establishes a crewed cabin or the operational boarding procedure.

The moving covers bound a direct strip and a softer diffuse return on the inside. The walk and cabin light rigs crossfade with the physical crossing. The pad flood and arm points are off inside. A small exposure rise follows ingress and the closing covers, preserving deterministic seeks. Unlit instruments remain separate. This is local exposure compensation, without a whole-frame luminance history.

## Repeat the comparison

Use the browser with `?arm=1&manual&mute&probe&exposure=1&bloom=0`. In the console `sitaraIndirect(false)` disables only the work-light diffuse return. `sitaraWorkLights(false)` turns off the local light contribution for the seal check. Use true to restore either one. For normal live play append `&indirect=0` to the arm link for the diffuse comparison. From web, run `BASE=http://127.0.0.1:4330 TIMING=1 node test/arm-light.mjs`. Each backend saves the tick, state hash, eye, axes, exposure, sources, cover travel, resolution and renderer counters. The test compares the lit skin and source, shadowed handrail, glove, underside, narrowing direct strip and the entire sealed frame. Compare the full seals again with work lights off.

On the first warm stationary run, 36 frames of warmup and 120 measured RAF intervals per switch, WebGPU High median / p95 / p99 went from 16.6 / 17.8 / 18.2 ms to 16.7 / 17.1 / 18.0. WebGL 2 Low went from 16.4 / 17.9 / 18.1 to 16.5 / 17.5 / 18.0. Both at 1280 × 720 on the development Mac. The 11 × 14 × 25 and 6 × 8 × 15 grids cost 15,400 and 2,880 bytes. Initial setup measured 20 and 5.3 ms respectively before adding the glove. The switch varies contribution in an already compiled shader. This measurement does not isolate the cost of a texture read.

## From the pad to the first pass

Use `node test/site-light.mjs` at 1280 × 720. Survey 35 looks at the service face, 36 through the pedestal, 37 from 1.61 m over the approach, 38 under the walkway and 39 across both exhaust passages. In manual probe mode, `sitaraWet(1)` and `sitaraWet(0)` repeat the same move with only the material response changed. Restore the normal weather with `sitaraWet(null)`. Water coverage follows the pilot's local extinction, with pools following the expansion joints and edges of the slot. This is a reversible wetness proxy without stored rainfall. The reflected service face, tower and lights are simplified intersections. The foot shading uses the mobile pedestal's inverse transform and clearance above the apron. Fixed buildings retain their own contact layer.

At tick 1360 `sitaraFades(false,true)` disables terrain range blending and `sitaraFades(true,false)` disables the foliage fades. Use true twice to restore. Count neighbouring green-channel differences over 12 levels that fall below 6 with one fade removed. Before the change, disabling foliage removed 8,746 such edges on High and 3,373 on Low. Removing terrain blending alone removed 115 and 112. The new foliage mask thins leaf clusters in atlas space and varies crown crests within existing footprints. The same foliage check now reads 2,172 and 788. These counts isolate sensitivity to a switch, not total visual noise. The terrain blend, placement surveys, water and clearings are unchanged.

The shared simulation already supplies paired deflector outlets, wind and steam. A moving share of the deck light follows those outlets and falls as the bells clear the table. The sum is tested against the original power. Optical timing and the split are inferred. The distant listener continues to use the audio path from the shared pilot.

In cinematic P, the real orbit is south of the peninsula. When the southwest coast is above the horizon and within the starboard field, the director uses that port. The trial aim point is approximately 9.5° N, 76.5° E. The window shows actual simulated cloud cover and can obscure land. The mount returns to chase outside the viewing cone. The camera never changes the orbit or attitude. Test the window around tick 124000, focus the flight canvas and use the arrows to take over.

## Web-12-ArmSound

The ZIP is 39,489,440 bytes, SHA-256 `8de571d36e19889cc6f71e20828c0bab614edb7d3634aca098e46031ac12cd8a`. All 57 installed files matched. The prior Arm ZIP remains on port 4328. The externally visible changes since that package are the steady light layout through ignition and the offline guide. The change to the audio isolation window affects diagnostic mode only.

On Apple M4 Max with 36 GiB and muted headless Chrome 159, both renderers reported 1280 × 720. Each row is 120 warm frame intervals after 36 warmups at the arm or 45 in flight. These are requestAnimationFrame intervals with a 60 Hz cap. Memory is the renderer resource counter at the end, excluding browser and OS memory. Use `TIMING=1 node test/arm-light.mjs` and `GROUND=1 PASSES=1 SAMPLES=120 node test/atmosphere-cost.mjs` in web with BASE pointing at the local server.

| Renderer and shot | Median ms | p95 ms | p99 ms | Bytes |
| --- | ---: | ---: | ---: | ---: |
| WebGPU High, arm | 16.7 | 17.4 | 17.9 | 238247627 |
| WebGL 2 Low, arm | 16.8 | 18.2 | 18.3 | 160506791 |
| High, pad | 16.6 | 17.5 | 17.6 | 229978109 |
| High, rise | 16.5 | 17.6 | 17.7 | 232000847 |
| High, trail | 16.7 | 17.6 | 17.7 | 232033313 |
| Low, pad | 16.8 | 18.5 | 18.6 | 167003824 |
| Low, rise | 16.8 | 18.5 | 18.5 | 167870413 |
| Low, trail | 16.8 | 18.2 | 18.5 | 167890782 |

High and Low with indirect disabled measured 16.7 / 16.8 / 17.4 and 16.8 / 18.2 / 18.4 ms. Setup including material binding took 14.8 and 6.4 ms. Begin was visible at 411 and 401 ms. Navigation through the initial pilot commands to walking controls took 1,067 and 801 ms on this repeat run. The earlier Arm build took 9,595 and 4,080 ms on first use. A first cabin screenshot took 3.2 s in development and 3.3 s on the new extraction under concurrent test load. A repeat took 168 ms. Startup, readback and shader compilation can dominate a cold run. These timings do not qualify physical low-end hardware.

The isolated High / Low rail regions gained 4,259 / 4,067 pixels over one red level. The glove gained 892 / 1,069. The lamp, directly lit skin and sheltered sample remained unchanged by that measure. The warm sill count dropped from 46,196 / 46,928 to 12,530 / 12,798 and then zero. Full closed frames matched exactly with local lighting disabled. Reopening and reclosing from the seat matched slide, aperture and exposure at all 160 samples. Walk back across the lift threshold before boarding. Once aboard, the crew stay inside.

The moving mount was 12 cm above the apron at 306710, seated by 307310 and remained there with the carrier gone at 339900. At 1288 the paired green levels and central gap measured 249 / 170 / 248 on High and 248 / 161 / 247 on Low. The old glow position after the rapid cut measured 9.19 and 0.34 red. A muted AudioWorklet rendered the distant launch at 5.22058 s and the tower at 0.12496 s. These are model delays. No speaker or room measurement was made.

For the silent review footage, set a new ART directory and use `node test/arm-motion.mjs --movie` or `node test/flight-motion.mjs --movie` with FFmpeg available. Each shot samples every pilot tick at 20 Hz. The flight review joins separate views and the entry and splashdown phase presets. The stills in Movies/Sitara/2026-12-29-Arm compare the earlier preview with Web-12-Arm. Return.jpg includes the abort recovery drill. Native UE captures are separate in UE.jpg. Preserve original frames outside Git.

## Web-12-DawnCut

The [arm](http://127.0.0.1:4330/flight.html?arm=1) and [three-shot editor](http://127.0.0.1:4330/flight.html?film=launch) share one extracted build. The ZIP is 39,498,812 bytes, SHA-256 `86983706599fcb81d9cc720a118374d28aaa289358966e01672ebb4f078a0d17`. Set BASE=http://127.0.0.1:4330 and a separate ART per suite. This build adds the new editor and its audio clock to the 4329 footage. The same pilot and 3D assets drive both. Of 58 PNG arm comparisons, 55 matched byte for byte, the remaining three had channel RMS differences below 0.07 on an 8-bit scale. The seal check, jet-gap readings and abrupt-cut readings were unchanged.

With 1280 × 720 internal resolution on the same M4 Max, 120 warm samples and the work-light return enabled, High measured 16.8 / 17.1 / 17.2 ms median / p95 / p99 with 238,247,627 bytes tracked. Low measured 16.7 / 17.3 / 17.5 ms with 160,506,791 bytes. The corresponding disabled results were 16.7 / 17.1 / 17.4 and 16.7 / 17.3 / 17.4 ms. Grid and material setup measured 9.1 and 7.6 ms. Navigation to the Begin control took 290 and 438 ms. A separate start through boarding commands to the walk controls took 1,004 and 808 ms. Shader and file caches were not forcibly cleared.

The real-time launch showed MET zero on the first worklet packet after a hold over 10 s in all three viewport cases. Sound reached the distant lens after 5.22048 s and the tower after 0.12496 s. The fixed range microphone cut in the film editor measured 5.220625 s on both backends, 0.013 ms from the solver. The first High switch to the cabin took 3,268 ms for screenshot readback during the concurrent sound test. Initial runs can be much slower than the repeat frame rates.

Run `node test/cabin-cut-cost.mjs` alone. At tick 1306, alternating Remote and Cockpit kept state unchanged across the six reads per renderer. The first High cabin selection and draw took 82 ms, the next callback 10 ms and screenshot 188 ms. The corresponding Low sample took 1,482, 1 and 111 ms. On repeat the selection and draw took 68 and 66 ms High, 105 and 104 ms Low. These wall times include Playwright, compositing and a UI event. They cannot by themselves attribute the stall to a specific shader. The 48 ingress reference shots passed alone with the original 6.5 second timeout after a lift screenshot hit it during simultaneous tests.
