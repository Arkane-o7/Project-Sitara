# First live browser flight and shoreline check

2026-12-27 · “Fly the live native rehearsal in a browser over a measured Sriharikota coast”. Partial M1. Apple M4 Max, macOS, installed Chrome 159, Release C++ core, Three.js with a loopback development bridge. Follow [README](../README.md) for build order.

```sh
python3 tools/site_data.py --compare
python3 tools/web_data.py
npm --prefix web run build
npm --prefix web run flight
# In another terminal
cd web
node test/flight.mjs
node test/handling.mjs
# With npm run preview on port 4173
BASE=http://127.0.0.1:4173 ART=../artifacts/flight/lab node test/lab.mjs
```

## What passed

- The first type check failed on Array.findLast in the ES2022 build. Replaced it, rebuilt and exercised each player control in the two flight scripts. The inspection lab still passed on WebGPU, forced WebGL 2 and the mobile viewport.
- Three held runs through one engine-off revolution, in 1440×900 WebGPU, 1280×720 WebGL 2 Low and 393×852 touch-emulated WebGPU Low. Tick 178142 and 1.0000023150574697 turns on all three. The 30 second range hold leaves MET unchanged. Pause also freezes range time. Test stepping uses the real core with the presentation rate limiter disabled explicitly. It stops on the terminal event.
- With the real render clock and rate limiter enabled, Enter three times, H, request 1000×, pause and save. Restore from menu and from a fresh page matched the entire snapshot. Release reduced the rate from 10× to 1× before launch. At T+1.55 s both solids were firing and the mass centre was at 32.88 m over the reference sphere. Checked tower, remote, booster, onboard and map views. Separately armed the T+550 s cutoff in the same restored flight. The failed trajectory intersected Earth. Created branch 2 five seconds earlier, then restored the original failed run exactly.
- See ignored `artifacts/flight/web` for the captured views, `initial.jpg` and `recheck.jpg` for the globe depth correction, `handling.jpg` for controls and `lab` for regression. Inspection found triangles of sky shining through Earth. Increasing the far camera's near plane with eye altitude fixed the visible depth loss. Pulled back portrait framing to reduce obstruction from the instruments. Camera views, plumes, sky, floodlights and bare terrain need further work. No performance claim from these tests.

## Geographic review

Sources G19 and A07–A11 in the [register](../RESEARCH.md). Sentinel-2 Cloud-Optimized GeoTIFFs accessed on 2026-12-27 from [the registry](https://registry.opendata.aws/sentinel-2-l2a-cogs/). Contains modified Copernicus Sentinel data 2026. The local comparison also contains modified Copernicus Sentinel data 2025. No Google data or raw imagery in Git.

- TCI L2A tile 44PMA, EPSG:32644. S2B 2026-05-19 05:14:54.729 UTC, 4.772% full-tile cloud fraction, visually clearer over the crop. S2C 2025-12-15 05:15:06.714 UTC, 1.331%, clouds inland and offshore. The first scene supplies the 10 m RGB layer. The second is for comparison only. Both use the same sensor family and method.
- `tools/site_data.py` reads four specific Deflate COG blocks per date with byte lengths and SHA-256 checks. The decoded rasters match separate GDAL clips to the metre bounds 410200, 1507860, 430680, 1528340. Independently checked with rasterio 1.4.3 rio clip and rio convert, then `magick <clip>.png -depth 8 rgb:- | shasum -a 256`. Only the May JPEG and grid metadata enter the build. The JPEG also matched the GDAL conversion exactly on this host.
- PROJ via pyproj 3.7.1 on the ISRO coordinates gives SLP at grid (416788.39, 1516881.54) and FLP (417290.37, 1518328.84) m. Pixel coordinates (658.84, 1145.85) and (709.04, 1001.12), both aligned visually with pad complexes in two scenes. The second pad is southwest of the first. Fit includes SLP grid convergence −0.18254° and grid scale 0.999686. This is a regional tangent approximation. The image cannot locate tower feet, doors or launch hardware precisely.
- In `artifacts/flight/coast-check.png`, yellow circles mark the pads. The initial red shoreline was a coarse reading of the May image. Cyan marks the new edge through the median outer bright surf in 7–11 rows every 250 m. Fixed out-of-bounds rows at the southern edge before measuring. Against December, median / maximum absolute east difference fell from 77 / 172 m to 20 / 30 m across the same 20 kilometre samples. All 81 new samples give 20 / 60 m. At SLP northing the beach is 882 m east versus 902 m in December. These are differences between image proxies. Tide, surf, date, grid and colour thresholds limit accuracy.
- Checked [Copernicus GLO-30 N13 E080](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N13_00_E080_00_DEM/Copernicus_DSM_COG_10_N13_00_E080_00_DEM.tif) against both positions. Reference only. The EGM2008 surface includes structures and vegetation. Sampled roughly 5.9 m at both locations, 1 km square medians about 6.5 and 7.0 m. Ground around SLP remains estimated near 6 m. The 14 m deck over the simulation sphere is an assumption. No DEM distributed.

## Open

WebAssembly, UE runtime, walking, cabin, audio, live sections, map prediction, multiple branch history and profile budgets are unverified here. The water mesh, planting, roads and civil works are provisional. The 20.48 km crop needs a broader approach layer for Pulicat Lake and blending to the globe. Terrain and illumination require another comparison in motion. FLP is located, its hardware remains to be built. The temporary local bridge has a 30 minute idle timeout. Avoid leaving unsaved sessions idle. The production bundle still warns about the 920 kB shared renderer chunk.
