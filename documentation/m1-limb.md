# V06 and V07 · The coast and dawn from a moving vehicle

27 December 2026 · M1 F. Primary client Unreal 5.9, Mac Development. Browser production Three.js and WebAssembly. [Source notes and uncertainty](../research/earth.md). [Footage and camera placement](m1-track.md).

In the morning rehearsal use Y on ascent. Look past the shoulder at T+80 s, check its shadow near T+136 s, then use the reverse camera for the thin rim of air. C returns to chase. The time, site basis, Sun, Earth rotation and layer displacement come from the core. Survey positions are optical checks on that same scene, independent of the spacecraft trajectory.

## Corrections

The original browser shot cut the background with a flat ocean, an unblended local plane and a broad opaque sky rim. Replace them in flight with a sphere intersection, numerical extinction and in-scattering along each visible ray. Use 16 intervals on High and 7 on Low. Match the desktop cloud height, spherical shadow, lit columns and two local image transitions. Fade the ground relief with range and the artificial twilight fill in orbital darkness. Keep foreground visibility on the ground. The lab and distant map use a simpler globe. The weather pack contains night lights in R, historical NASA coverage in G and original north-up density detail in B. Both client inputs matched byte for byte before engine import.

The former single overview left little space west of the launch site. The new 120 km mosaic uses four scenes. Applying the A22 scale also corrected over-bright nearby fields. Satellite green pixels in the 100–770 m annulus around the pad (A08 JPEG, G > R + 5 and G > B + 3) gave a median proxy of 0.036, 0.051, 0.026. This is a mixture of ground and plants. Use the central 60% as a palette for the temporary browser canopy and let it merge into the image between 750 and 1750 m. A tree's location, species and reflectance remain unmeasured. The two clients still have different road, foliage, lamp, bloom and exposure treatment. Low has harder shadows.

The Sun's shadow frustum follows the selected carrier. The high-energy halo formerly gained opacity at the corners because two negative factors multiplied. Testing removal, full-resolution sampling and edge masking in isolation located the issue in the source mask. The rebuilt atlas is transparent outside the unit circle. The generated browser section and effects modules also load directly by same-origin URL in Vite development mode.

## Evidence

Local captures under `artifacts/limb` include the original `base`, first wider mosaic `v4`, calibrated `v5`, halo repair `v6` and final `v7`. Inspect `v6/halo.jpg` (5× brightness diagnostic), `v7/ground.jpg`, `v7/jets.jpg` and `v7/survey.jpg` beside the original UTC-dated source material. Desktop originals under `artifacts/ue`. Do not copy references or captures to the source repository.

| Check | Before | After |
| --- | --- | --- |
| West boundary at 26.5 km. Mean absolute difference across the old edge on 290 scanlines, limit 15 | WebGPU 25.23 at dawn. Intermediate day 18.39 | Dawn/day RGB levels. WebGPU 0.34/6.40, WebGL 2 0.32/6.43, Mac High 1.30/4.73, Low 1.29/4.77 |
| Independent December surf position, limit 65 m | 81 shore samples in ground data, median 20 m and max 60 m across dates | Rendered held-out line 41.6 m browser and 39.0 m Mac |
| Predicted radius 291.93 px at 19000 km from centre | Geometric prediction at 76° horizontal | Lit limb 293 px browser and 294 px Mac on both presets |
| 170 mm equivalent band at 75% height divided by peak | A16 photo 0.012, old Mac about 0.36 and WebGPU 0.235 | 0.026 Mac, 0.004 browser. Blue above warm in all four captures. Relative check only, camera response unknown |
| T+80 s plane step, space level, shaded crown mean | WebGPU 23.8, 30.7, 195.12 | 0.57, 0, 32.35 |
| Dark pixels on the sunlit Low WebGL shoulder in frames 04, 15 and 17 | 1099, 3569, 1288 | 0, 2, 0 |
| Bright green flecks beyond floodlights in the dawn nadir view | WebGPU 5141, WebGL 2 1922 | Zero in both |
| Glow opacity outside radius | Corner 5/255 | Zero everywhere outside |

## Repeat

Rebuild the native and WASM targets, the two data packs, the desktop module, materials and production web build in the [README](../README.md). The archive fingerprint must agree even after a data-only rebuild. The check caught an older module during this review. Relink and repeat the captures before accepting them. With the preview server at 4173 run these commands from the project root.

```sh
python3 tools/compare_reflectance.py
python3 tests/earth_pack.py
python3 tools/desktop.py --survey
python3 tools/desktop.py --low --survey
python3 tools/desktop.py --track
python3 tools/desktop.py --low --track
(cd web && ART=../artifacts/limb/v7/reg-survey node test/survey.mjs)
(cd web && ART=../artifacts/limb/v7/reg-track node test/track.mjs)
python3 tests/web_limb.py artifacts/limb/v7/reg-track
python3 tests/limb.py artifacts/ue/survey artifacts/ue/survey-low artifacts/limb/v7/reg-survey/gpu artifacts/limb/v7/reg-survey/gl
```

The survey locks the camera and advances the genuine scene to tick 177000 for the last three views. Browser survey hooks require both manual and probe flags. The held-out shore uses a bright surf proxy, the atmosphere is single scattering with an estimated diffuse term and A18 is historical. Check storm coverage, warmer sea glints, regional advection, exposure response, both pads at walking range and station-scale orbital vistas again as those features arrive.

## Short pacing diagnostic

`cd web && node test/atmosphere-cost.mjs` on Mac M4 Max, 36 GB, AC, macOS 27.3 build 26C62, headless Chrome 159.0.8154.113 at 1280 × 720. Production build, seed 271226. Three fresh pages per backend. The west lens on ascent and across separation and chase during transfer start at ticks 2800, 3875 and 18000. In each window measure 45 initial frames separately, then 180 frames advancing 60 simulation ticks. Use the actual animation callback interval including scene update, worker round trip when due and draw submission. Report maximum of the nine nearest-rank percentiles per backend. The first page load and shader compilation precede sampling.

| Profile | Average FPS per pass | Median, p95, p99, max ms | Stalls over 100 ms | Worst p95 update and submit | Largest sampled renderer allocation |
| --- | --- | --- | --- | --- | --- |
| WebGPU High | 60.0 | 16.7, 18.7, 18.9, 19.0 | 0 | 4.6 ms | 181.1 MB |
| WebGL 2 Low | 60.0 | 16.8, 18.3, 18.5, 18.6 | 0 | 3.7 ms | 145.1 MB |

The initial 45 frames peaked at 18.6 and 18.3 ms, respectively. All 18 windows advanced exactly 60 ticks. The largest within-window change in Three.js allocation counters was +400 bytes. Raw intervals in `artifacts/limb/pacing/cost.json`. Browser callbacks do not directly measure GPU time or scanout. These are three-second comparisons on the development host. Full-length runs, real device memory, a cold process, the low-end target, physical mobile and Windows remain open.
