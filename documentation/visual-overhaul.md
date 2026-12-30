# Visual overhaul · browser first

Approved 29 December 2026. Track this work across the delivery week and subsequent milestones. Preserve the live simulation, free original or cleared assets, the 100 GB budget and the native path. Keep the last playable package until its successor is verified. Stage effects separately so their costs and visual benefit can be measured.

## Review order

Use the [film workflow](../ROADMAP.md#direct-a-launch-film) throughout these reviews. Test camera movement, lens changes and cuts as soon as each scene is playable. Review the complete frame, including silhouettes, contact, haze and sound timing. Camera editing and export proceed alongside the art passes.

1. **Surface and light.** Add metre-scaled UVs and tangent frames, normal, roughness, metal and occlusion detail, seamless procedural variation and selective clear coat. Cover painted hardware, foil, suits, rails, concrete, cabin, desks and wet areas. Refine edge shape, soft shadows, contact, ambient bounce, environment reflections, floodlights, cockpit exposure and exhaust light. Retain legible live instruments.
2. **Hardware and crew.** Recheck the [registered comparisons](../research/geometry.md) for the HLVM3 silhouette, stowed and moving grid fins, nozzles, interfaces, lettering, hatches, solar cells and insulation. Compare independent side and rear views. Inspect seated, walking and recovered people at full size. Check anatomy, joint range, glove articulation, fabric compression, visor response, patch clearance and both detail levels. Keep inferred geometry and finishes labelled.
3. **Flight.** Compare ascent through cloud, twilight, limb, coast, eclipse and re-entry with consistent exposure. Improve atmospheric scattering, cloud depth and shadows, ocean glint, day/night transition, progressive Earth detail and dark adaptation. Improve pressure-dependent plumes, heat distortion, particle spray, venting, frost, wind transport, steam, exhaust shadows and plasma. Drive effects from actual state.
4. **Site and recovery.** Preserve surveyed geography. Use instances for repeated structures and vegetation. Review terrain, drainage, roads, shoreline, boat wakes and foam. Use rain-aware roughness, local puddle reflections and atmospheric perspective. Reserve scattering through thin materials for appropriate surfaces.
5. **Cameras and performance.** Compare Neutral and ACES under identical exposure. Check grading, local volumetric light, selective bloom, antialiasing, tracking, inspection and physically driven vibration. Keep depth of field and motion blur optional. Exclude text and instruments. Check reduced motion. Use compressed resources, LODs, local effects and scalable shadows on slower machines. Test WebGL 2 Low and WebGPU High against [quality goals](../QUALITY_STANDARDS.md). Preserve equivalent simulation results and check Unreal separately.

## Verification

Use fixed ticks, viewport, inputs and backend for each pair. Inspect the image, check adjacent interactions and repeat the timing run. Save raw evidence locally, select only strong clean frames for social review, never commit captures. Record failures, inferred details, CPU/GPU and platform limits. Push each reviewed checkpoint under the repository workflow.

Run the following in web with BASE pointing to the local flight server and a fresh ART directory per version.

```sh
BASE=http://127.0.0.1:4198 ART=../artifacts/before node test/surfaces.mjs
```

The fixed-state intervals include the browser's display cadence. They can reveal missed frames, but cannot establish GPU time or full flight performance. Use the live route as well.

## Technique references

The [city](https://www.instagram.com/reel/DhZ-atpKWaC/), [rally](https://www.instagram.com/reel/DhbFapateJF/), [jet](https://www.instagram.com/reel/DhbkxNLgEUj/) and [street](https://www.instagram.com/reel/Dhbq3LBhlUg/) demonstrations informed these experiments. Use no creator assets or footage. Follow the [reference guide](../research/reference-guide.md) for physical claims. Start with [G1 assembly](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html), [orbital module](https://www.isro.gov.in/ISRO_EN/Gaganyaan.html) and [recovery trials](https://www.isro.gov.in/Indian_Navy_ISRO_WelldeckRecovery_Gaganyaan.html). They describe different configurations. No measured coating or fabric parameters are assumed.

## Surface and light checkpoint

This pass targets browser materials, the doorway, control room, recovery deck and P camera. The game builds the eight repeatable finishes in memory. Face projection uses local metres, with duplicated vertices where projection changes and packed tangents on High. Colour, normal and packed cavity/roughness/metal factors are illustrative. The colour values supplied by Blender remain the underlying finish. UVs and maps exist in the browser and are absent from the original GLBs. Cut surfaces derive a fresh chart in the same local frame. Printed markings and faces keep their original materials.

The close camera on WebGPU High reconstructs normals from depth for half-resolution GTAO. This is an approximation applied in the image, including physical displays. HTML instruments remain outside the pass. Frame edges and thin rails need continued review. The cabin uses a reduced exterior lamp contribution. Door panel contact approximates the existing fasteners and seal positions from blender/cabin.py. The recovery visor reflects the spacing of the modelled ceiling channels using the reflected eye ray. No refraction or individual person reflections are claimed. The HDR environment is generated, not a measured site panorama. Low retains the updated lighting and mapped surfaces with no screen-space occlusion, normal lookup or HDR probe.

P uses ACES filmic response. WebGPU High adds half-resolution glow from bright linear highlights, including lamps, hot exhaust and strong specular responses. The manual view retains Neutral. No replacement flight path is used. A second press restores manual control. The glow and contact passes share a render target. Offscreen tracking and the HUD bypass the passes.

Run the following in web against the new build. Change ART for each run. The three survey views use the final recovered state. The timed optical check advances 100 ticks after the last cut.

```sh
export BASE=http://127.0.0.1:4318
for check in optical crew-finish ingress flight study recovery-live; do
  ART=../artifacts/review-$check node test/$check.mjs || exit 1
done
```

Review the previous and new images side by side. Check panel exposure, treatment of the four retainers, grid and nozzle readability, plume highlight width, visor, flag, patches, arm stripes, lap, gloves, rails and keyboard contact. The live recovery test checks readable chart data and clock agreement. Repeat on physical low-end hardware and with the updated crew route before final sign-off.

### M3 merge at 891df51 and 016581c

The crew build retains the directed work lamps. It adopts the 128 cd setting at the top, the cabin suppression for seat views, the contact treatment on High and the lower 2.1 cd arm fill. The moving lift keeps a 2.1 cd cool light. These are visual estimates. The fitting room uses its own light sources. The shuttle, crew and green flight share the updated material maps. Low omits the screen-space effect.

Run the tests above on the crew checkout and also run `test/fit-reference.mjs`, `test/stairs.mjs`, `test/road.mjs`, `test/preparation.mjs` and `node --experimental-strip-types test/surface-uv.mjs`. The following are observations from the 29 December comparison on the test Mac. Evidence in `artifacts/verify` is local.

- `light01-before` vs `light02-surfaces`. Eight matched 1280 × 720 states per backend. `light04-gpu.jpg` and `light04-gl.jpg` show the hatch seal, grip, four retainers, live restraint and poll states. Centre-patch mean luma at the hatch changed from 153.9 to 139.2 on High and 155.1 to 138.3 on Low. On the seated display it changed from 23.6 to 23.5 on both. These values describe display captures, not luminance measurements.
- `stair14-look` vs `light02-stairs`. The 21 poses per backend matched by tick, feet, gaze, eye and projection. See `light03-steps.jpg`. Maximum warm p95 across the timed stair and surface views was 16.8 ms before and after. Renderer texture and attribute bytes at the hatch grew by 30.08 and 9.61 MB on High and 1.92 and 2.43 MB on Low. See `light06-compare.log`. Those counters omit other memory. A fast Mac at display cadence does not establish performance on a low-end PC.
- `light02` passed TypeScript, both surface charts, 32 road views and 88 preparation states. `light05` passed 22 fitting views, two recovery close-ups per backend and restoration, three 13-frame ingress sequences, optical override and live cutaways. `light07-fit.jpg`, `light07-ride.jpg` and `light08-proof.jpg` retain the gauge needle, gloved hands, seat count, open slider and visor comparison. Keep the geometry and platform questions in KNOWN_ISSUES open.

## Coastal ascent

The Web-10b-Light package is the reference before this step. In the preview, chase the ascending vehicle with C. Look towards the coast at tick 2200, T+50 s. At the same time and pose, test captures with specular reflection, the twilight term or cloud coverage individually removed kept the orange patch. Suppressing the city contribution alone removed it. Use the [regional data](../research/earth.md#a06-regional-night-lights--29-december-2026) to resolve the light groups. Leave the local launch fixtures in place.

After preparing web data run `python3 tests/coastal_lights.py`, then in web run `BASE=http://127.0.0.1:4318 ART=../artifacts/coast node test/sky-crossing.mjs` and repeat with `test/title.mjs` in a separate folder. The first check uses a fixed 470 × 104 patch beside the vehicle. It requires warm lights, limits coverage and checks two-pixel contrast to reject the old wash. The numerical comparison checks altitude, position, advection and solar visibility at twelve ticks. Match the apparent light groups in the image as well as the counters. The second check projects A24 positions, tests navigation and returns to flight across seven layouts.

## Crossing the cloud deck

The live flight publishes the wind offset and centre height through cloudDeck. The browser now evaluates density in the first visible interval of a spherical layer extending 1 km above and below that height. This depth and the interior texture are visual estimates. Samples use the existing A18 historical coverage and the original blue density channel. High has six samples and two detail scales. Low has two samples and one detail scale. The view ray stops at the globe. The nearest crossing gets a fractional share of the atmospheric light. Ground shadow intersects the solar ray with the same moving centre layer, with additional patterning on High. Ocean glint fades under cloud and below the horizon.

The local training storm retains its separate bounded path. The new pass approximates self-shading and compresses very long grazing paths. It omits the second crossing near a tangent and does not shadow the near vehicle. Recheck shallow angles and transitions over denser historical coverage. The lab and desktop clients retain their prior layers.

Use the [limb procedure](m1-limb.md#repeat) to produce reg-track and reg-survey with the new test clients. The unmodified west lens at tick 3919 now sees a lit booster. In the vehicle frame, the solar direction is approximately (0.227, −0.600, 0.767). From the west crown at x = −3.92 m the closest transverse approach of that ray to the central axis is about 3.7 m. The [pedestal rotation](m2-registration.md) changed the light relative to the vehicle. The original shadow limit is retained on an additional controlled draw with incident light rotated about the vehicle axis through the pedestal yaw. This is a lighting fixture available only in manual probe mode. The test checks the live shot, fixture and restored live shot at the same tick, camera and exposure. Screenshot 15 also includes a separate HUD-free capture, so the entire shoulder patch is checked even under the Systems button. Keep all three lighting captures out of release assets.

## Repeat the vertical capture

The following commands use the local Web-10b-Sky extraction, Chrome WebGPU High and a separate muted profile. Use fresh folder names. The stills run produces 15 frames. Inspect the edges, cut timing and nozzle views before encoding. The movie run requires ffmpeg with libx264, and ffprobe. The recording is for local review. Keep the attribution and independent simulation notice with any selections.

```sh
python3 tools/quiet.py --check
python3 tools/storage.py --extra-gb 0.075 --destination artifacts
cd web
export BASE=http://127.0.0.1:4320
ART=../artifacts/ascent-review node test/ascent-reel.mjs
ART=../artifacts/ascent-film node test/ascent-reel.mjs --movie
```

The script checks each camera, resolution, tick, model and backend, then streams ungraded in-game frames directly to the encoder. It rechecks quiet hours during capture and leaves incomplete output marked partial. It writes no individual movie frames to disk. The five shots use the same launch, with cuts between ignition, coastal ascent, separation, transfer and orbital cruise. The 16 s video has 320 simulation ticks at 20 Hz, 900 × 1600 H.264 and no audio. Keep this offline stepping measurement separate from the live frame-rate checks.

## Coastal light and the crew route

29 December 2026 UTC. Combined 47bec30 and ca78956 in the test worktree. Rebuilt with `python3 tools/web_data.py`, checked all 41 inputs with `tools/web_inputs.py` and ran `tests/coastal_lights.py`, `tests/browser_package.py` and `tools/check_kit.py`. Use `BASE=http://127.0.0.1:4185` and a separate `ART=../artifacts/verify/sky11-NAME` with `node --experimental-strip-types test/NAME.mjs` in web. The runs were sky-crossing, fit-reference, road, stairs, ingress, survey and track. Use sky11b for title, surfaces and crew-live. Both title reloads now wait for the simulation and renderer after the saved game appears. The original reload failed at the missing advanceTime call. All seven opening layouts passed the rerun.

The unchanged coastal patch at ascent tick 2200 failed in both modes on 4201. Web-11 had 12,240 hot pixels and zero edges on High, 12,249 and zero on Low. The combined model had 1,889 and 405 on High, 1,871 and 402 on Low. Inspect `sky11-check.jpg` and `sky11-full.jpg` beside the raw sky11-previous, sky11-previous-low and sky11-sky-crossing folders. Twelve fixed frames per backend passed. Brightness remains illustrative. Night lights use the [2016 data and its limitations](../research/earth.md). The clouds do not reproduce weather on a specific launch day.

`python3 tests/limb.py artifacts/verify/sky11-survey/{gpu,gl}` measured a lower-to-peak light ratio of 0.004 on both backends. With same-run survey and track linked locally as reg-survey and reg-track, `python3 tests/web_limb.py artifacts/verify/sky11-optics/reg-track` measured 0.52 across the plane boundary, empty sky 0 and the lit, shaded and restored crown 185.56, 29.67 and 185.56. All 31 camera tracks passed. Reference illumination is a test-only override.

At matched inputs the 21 stairs and eight surface views in each mode matched light02 ticks and shot names. Across timed positions the highest median and p95 were 16.7 and 16.8 ms in each mode. Central arm, hatch, seat and desk luminance was unchanged to 0.1 code value. Hatch texture estimates increased from 185,416,492 to 190,419,057 bytes on High, 140,486,028 to 145,488,593 on Low. Attribute totals were unchanged. See sky11-audit.py and sky11b-audit.py in the evidence folder. Pressure, corner and stair movement, hold and handoff passed live on both backends. These are local headless Chrome samples with muted audio. Retest on physical low-end and Windows hardware.

## Launch light and framing

The Web-11b portrait cut put a mast behind the vehicle, one booster behind the other and a dark strip across the foreground. The old uniform key also threw the lattice across the hull. At liftoff the steam and overlapping jet cards lost their internal contrast. During ascent the stack received little directional light before sunrise.

Compared the [M6 gallery](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Gallery.html), especially m621 for the bright banks framing a floodlit vehicle and m620 for the dark ground around it, with the [launch films and timing notes](../research/pad.md#water-banks-and-launch-table-framing). The off-axis jets and folding cloud shadows vary with view and exposure. The production launcher in those references has a different payload. The pictures guide contrast and composition only. No new vehicle dimensions, launch conditions, source pixels or audio were taken from them.

- **Camera.** In P only, a virtual camera 78 m in front of the pad and 1.6 m above deck looks along the gap between the boosters. The same aim drives framing and occlusion. Compensate for foreshortening as the vehicle passes overhead. The range receiver and manually selected remote camera retain the pilot's pier. The virtual lens changes the P listener position too.
- **Pad.** A bounded exterior spotlight sits inside the mast line. One instanced draw groups the existing 144 glass faces into 24 banks. Their depth-tested halos fade with view angle and daylight. The crew route and hall retain their own fills.
- **Plumes.** Shade the existing pilot-driven particles in a common frame. The warm jets vary across their width and along the moving stream. Reflected light fades away from the deflector, revealing folds in the steam. A short-range light under the stack fades in as the two active solids clear the pad. No change to mass flow, engine timing, particle counts or the shared C++ lamp reading.
- **Ascent.** Before sunrise, reflected sky light follows the solar azimuth on the curved hull. The first 11 km veil was superseded by [the wind-driven 14.5 km layer](../research/earth.md#dawn-cirrus). A dawn band follows the curved horizon. Weather, exposure, bank intensities, scattering, jet colours and smoke shading are visual approximations.

### Review

From web, set BASE to a running local build and give each command a new ART directory. Run node test/launch-look.mjs for two portrait routes, node test/optical.mjs for reversible cinematic cuts, node test/plume.mjs for the manual views and node test/sky-crossing.mjs for the coast, cloud and eclipse. Use node test/ascent-reel.mjs for 900 × 1600 comparison frames when disk space permits.

At tick 1288 the portrait test compares green-channel means in three 12 × 80 strips. The old build produced 129 / 242 / 108 at the new composition's left, centre and right positions, failing the test. The verified rapid-cut test gave 249 / 188 / 248 on High and 248 / 182 / 247 on Low. This catches a merged exposure or a lost framing and does not measure real nozzle radiance. Inspect ticks 1189, 1239, 1288, 1358, 1360 and 2185 too. An image test cannot replace a playback review.

Next by visible impact, check contact shadows where the pedestal meets the pavement, improve depth in the tree line, and compare longer wind-driven trails against a side view. Keep instrument text and the hardware markings legible. A close front angle alone cannot validate the rear of the stack. Review secondary and native views separately.

### Web-11b-Dawn verification

The first candidate reproduced stale glow when two different scenes rendered during one browser animation frame. In a rapid seek from 1360 to 2185, the old plume could appear beside the new one. The film pass now asks for fresh bloom per render. In a 12 × 100 patch at the previous position, red fell from 173.20 on the faulty WebGPU cut to 9.19 on the final extraction. Low, which skips the pass, measured 0.34. The check requires less than 46. Inspect the cut in addition to testing a paused view.

Packaged with `python3 tools/package_web.py Sitara-Web-11b-Dawn`. The 39,250,878-byte ZIP has SHA-256 `06a31b3d23ee959b1c0e37648c9d09604edf3d04f5d25112cb5c73e5845b0683`. Compared all 62 files after extraction. The site manifest verifies 55 files. In web, set BASE to the new server on port 4323, INDEX to its build-info.json and ART to a different output directory for each test. Run node test/package.mjs, node test/launch-look.mjs, node test/optical.mjs, node test/flight.mjs and PASSES=1 SAMPLES=90 node test/atmosphere-cost.mjs. The latter is a short warm 720p diagnostic in the west and chase views, not a full-flight or minimum hardware benchmark.
