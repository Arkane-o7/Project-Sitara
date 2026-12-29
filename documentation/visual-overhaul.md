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
