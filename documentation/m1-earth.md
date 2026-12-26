# M1 · Coastal relief, globe and lighting · 27 December 2026 local

The Mac game now has a camera-centred sky and an intersected Earth in the rotating launch basis. The camera can travel from metres above a curved terrain mesh to a 19,000 km geocentric radius. Only the local projection and visual assets change scale. Atmospheric scattering, cloud and day/night shading use the same physical radius and sunlight as the flight snapshot. The chase can show the limb while ascending and follows the local vertical as the vehicle circles Earth. It still needs a manual continuous alternative to automatic distance changes at staging.

## Reproduction

Use the native library and original Blender build in the [README](../README.md). Then run the following commands from the root. The desktop material recipe runs inside the local Unreal editor with commandlet rendering enabled. Keep its generated textures and material assets local. Refresh the generated assets after changing maps, material sources or the recipe. Ordinary play needs no rebuilding.

```sh
python3 tools/site_data.py --compare
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
python3 tools/desktop.py --probe
python3 tools/desktop.py --survey
python3 tools/desktop.py --low --probe
python3 tools/desktop.py --low --survey
python3 tools/desktop.py --keys
python3 tools/desktop.py --route
python3 tools/desktop.py --low --route
python3 tools/web_data.py
npm --prefix web run build
# With the preview running on port 4173
(cd web && node test/flight.mjs && node test/walk.mjs)
```

## Actual checks

- [Sources, assumptions and rights](../research/earth.md) for A05–A18. The first 33,136-triangle low mesh missed the intended FLP centre by about 53 m. Pinned both site origins in both meshes and levelled the surrounding estimates to avoid treating a tower as a hill. The result has 123,024 or 33,440 triangles. Both include all 81 beach controls and FLP at east 497.53 m, north 1449.35 m. A separate building model for FLP remains outstanding.
- Initial Unreal material generation failed with a renderer-disabled commandlet. Using the renderer fixed it. Disabled the unused Android file server plug-in for this desktop project. A development cold start drew the pad with a missing sky, though state checks passed. Added a material readiness check, resident Earth mips and image checks. The first capture after changing the shader passed. Blue-channel values in the sampled high pad sky increase from 64 to 93 towards the horizon. Low gave 64 to 93. Both flight probes compared 11 states, 21 events and 30 transforms with the native run. Worst measured offset 0.0071 mm. The tests do not measure frame times on a low PC.
- The first regional view showed an unmistakable ground rectangle. Mean 8-pixel-wide cross-edge RGB difference was 36.93 levels at dawn. Limited near geometry, faded its edges and blended into a registered regional overview. The same sampled boundary now differs by 0.97 at dawn and 2.24 in daylight on high, 0.99 and 2.26 on low. A soft change in resolution and hue is still visible. The apparent bright surf at SLP in the daylight survey fell 39 m from the independently sampled December 2025 beach. This includes the effects of the illumination, projected nearest bright patch, seasonal shoreline and the raster spacing.
- The 19,000 km review camera yielded a 294-pixel bright east limb radius compared with a 291.93-pixel geometric disc. The 170 mm study shows orange below pale blue with a darkening upper layer as in A16. The foreground and glow still look too bright. Pushed the mast out of the V01 sightline by moving the camera. Fixed cloud detail collapsing to polar samples, reduced spill on distant terrain and moved arm lights with the arm. The remote camera used to remove the floodlights. Now their intensity is independent of the observer, confirmed in the three controller views. Both lift and arm traversals passed again. Local concrete, trees, drainage, service vehicles, waves, haze and working pad lights need more work. The atmospheric model is an approximation.
- WebAssembly consumed the same relief meshes in Chrome WebGPU, WebGL 2 and a touch viewport. The hold and orbit exercise ended at tick 178142 and 1.0000023 revolutions, and the lift test reached 37.53 m. Browser shading is separate and needs the same regional and atmosphere corrections. No claims of identical pixels or real touch hardware.

Inspect the local evidence in `artifacts/earth/{before,pass01,ref,web-final,web-walk}/`, `artifacts/earth/{pass02,pass03,survey1,survey2,low,mac-review}.jpg`, `artifacts/ue/{high,low,survey,survey-low,route,route-low,keys}/` and `artifacts/ue/recipe.log`. The survey is a set of independent review camera poses, including a simulated limb view with the Sun near the horizon. It does not imply a visit to the International Space Station. The default mission remains a nominal Gaganyaan rehearsal.
