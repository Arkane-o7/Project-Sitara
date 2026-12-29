# Visual overhaul · browser first

Approved 29 December 2026. Track this work across the delivery week and subsequent milestones. Preserve the live simulation, free original or cleared assets, the 100 GB budget and the native path. Keep the last playable package until its successor is verified. Stage effects separately so their costs and visual benefit can be measured.

## Review order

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
