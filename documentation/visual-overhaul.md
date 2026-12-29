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

### M3 merge at 891df51 and 016581c

The crew build retains the directed work lamps. It adopts the 128 cd setting at the top, the cabin suppression for seat views, the contact treatment on High and the lower 2.1 cd arm fill. The moving lift keeps a 2.1 cd cool light. These are visual estimates. The fitting room uses its own light sources. The shuttle, crew and green flight share the updated material maps. Low omits the screen-space effect.

Run the tests above on the crew checkout and also run `test/fit-reference.mjs`, `test/stairs.mjs`, `test/road.mjs`, `test/preparation.mjs` and `node --experimental-strip-types test/surface-uv.mjs`. The following are observations from the 29 December comparison on the test Mac. Evidence in `artifacts/verify` is local.

- `light01-before` vs `light02-surfaces`. Eight matched 1280 × 720 states per backend. `light04-gpu.jpg` and `light04-gl.jpg` show the hatch seal, grip, four retainers, live restraint and poll states. Centre-patch mean luma at the hatch changed from 153.9 to 139.2 on High and 155.1 to 138.3 on Low. On the seated display it changed from 23.6 to 23.5 on both. These values describe display captures, not luminance measurements.
- `stair14-look` vs `light02-stairs`. The 21 poses per backend matched by tick, feet, gaze, eye and projection. See `light03-steps.jpg`. Maximum warm p95 across the timed stair and surface views was 16.8 ms before and after. Renderer texture and attribute bytes at the hatch grew by 30.08 and 9.61 MB on High and 1.92 and 2.43 MB on Low. See `light06-compare.log`. Those counters omit other memory. A fast Mac at display cadence does not establish performance on a low-end PC.
- `light02` passed TypeScript, both surface charts, 32 road views and 88 preparation states. `light05` passed 22 fitting views, two recovery close-ups per backend and restoration, three 13-frame ingress sequences, optical override and live cutaways. `light07-fit.jpg`, `light07-ride.jpg` and `light08-proof.jpg` retain the gauge needle, gloved hands, seat count, open slider and visor comparison. Keep the geometry and platform questions in KNOWN_ISSUES open.
