# M1 · Walk the Second Launch Pad · 27 December 2026 local

Start with `python3 tools/desktop.py --walk`. Hold W to follow the arrows to the lift. T turns around. F starts the lift. After the barrier rises, walk along the arm and press F at the hatch. Enter is the boarding shortcut. V switches between the exterior and on foot. In the browser, choose **Walk the pad** or use [this local link](http://127.0.0.1:4173/flight.html?walk=1) after starting the preview. Onscreen arrow buttons and Turn also work. Only the last step boards with assistance. No walk through a sealed hatch is depicted.

## What moved

See the [later bubble lift comparison](m3-lift.md) for the revised car, glazing, controls and G120 installation evidence. The following describes the earlier model and the continuing travel assumptions.

SLP revision 3 builds on the [pad evidence](../research/pad.md). G26 and G03 establish the lift and infrastructure, G27 the crew arm project. Further searches of SHAR and ISRO procurement, integration reports, film and reusable model libraries did not establish a passenger car specification or an as-installed access height. The striped raising bar, shaft, guide details, lighting, safety paint, 1.4 m/s walking pace, 1.64 m eye, 37.53 m stop and 24 s cycle are explicitly illustrative. Keep these separate from the [provisional cabin dimensions](../research/geometry.md). The car closes the barrier for 1 s, follows a cubic rise for 22 s (peak 2.56 m/s) and opens for 1 s. The process is reversible from either landing.

Walking and use are player commands 14 and 15. The 20 Hz core stores local feet, heading, barrier opening and floor. It stops relative motion during lift travel, caps walking at 1× and rejects shortcuts in motion. It includes these operations in save, restore and branch reconstruction. Static clearance comes from eroded floor regions, with directional sliding in substeps up to 17.5 mm. The players on the deck still share a single route, and assisted boarding simultaneously seats three people. Individual boarding, moving hatches and interior movement remain open.

## Measurements and corrections

- Initial native test failed on the unknown walking command. Native and WASM Release CTest now pass 8/8. The route exercises the perimeter, trench and apron, a mid-ride pause and save, two-way travel, a blocked shortcut, replay to launch and command ownership. The calculated feet reached 37.53 m above the launch deck.
- Tested 15 conservative body volumes and the lift's swept box against individual triangle bounds from both GLBs. The initial lift penetrated the landing and threshold by 6 mm. Treads extended further. Inset treads and shortened the fixed floors to leave a 21 mm gap. Final exports cleared the volumes at both levels. Assumptions are a 0.60 m wide, 1.92 m high box with 35 mm step clearance. This does not prove arbitrary suit animation, rail tolerances or every part of the gantry in motion.
- The Mac automation passed eight route samples on both quality settings through the actual Unreal input pipeline. The independent test compared camera and car position to the pad-relative solution within 0.1 mm. The first mid-shaft view was black. The work lights, rails, wall strips and moving bar are now visible. See `artifacts/access/{unreal,illuminated}.jpg` and `artifacts/ue/route*/`. Both high and low probes returned 21 flight events. Measured 247 and 229 mesh sections after adding the new parts.
- Chrome WebAssembly completed the walk, mid-ride pause and assisted boarding on WebGPU, WebGL 2 and touch viewport. Original bright highlights obscured the crew entrance. Reduced local intensity and used neutral highlight compression. Measured 43.27% to 0.15% of full high hatch frame above 96% grayscale with ImageMagick. The flat, circular hatch still needs geometry correction. See `artifacts/access/{web-review,tone}.jpg`, `browser-before/`, `browser/` and `flight/`.
- A manual client advancing 1/60 s per frame stayed at tick zero. Preserving fractional ticks now gives tick 20 and identical state at 5.65 m north after 1 s from 4.25 m at 30, 60 and 144 Hz. Both live clients carry unused wall time after an event and indicate a backlog. No measured low-end PC or physical controller result.

## Repeat

```sh
# Build both CMake targets per README first
python3 tools/assets.py
python3 tests/path_geometry.py build/assets
python3 tests/walk.py build/native/pilot
python3 tests/walk.py build/wasm/pilot.mjs
python3 tools/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --route
python3 tools/desktop.py --low --route
python3 tools/desktop.py --keys
python3 tools/web_data.py
npm --prefix web run build
# With the preview running on 4173
(cd web && node test/cadence.mjs && node test/walk.mjs && node test/flight.mjs && node test/handling.mjs)
```

Time warp, the existing nominal and held launches, early cutoff, alternate branch, portable edge samples and long-save checks passed alongside this work. Remaining gaps include Unreal's black background, shadow and glare tuning, close-surface wear, realistic gate detail, crew suits, audible feedback, actual cabin access and local launch assistance.
