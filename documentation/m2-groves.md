# Vegetation around both launch sites

27 December 2026 · [Evidence](../research/earth.md) · [How to play](../README.md) · [Sources](../RESEARCH.md) · [Attributions](../assets/credits.csv)

Use the development game in the prepared feature checkout with `python3 tools/desktop.py --mute` or open `/flight.html` from its built preview. Begin, board, set ready and start countdown. At T−7 use H, N, Enter twice, N and 3. The inland approach passes through a clearing. Retry from the failure, then release the hold with H. P, 8, Enter from Earth gives the dedicated offshore exercise. Neither the placement nor the simulation depends on the other. Tree collisions and forest acoustics are absent. Physics remains at `ca8b66ed`.

## Reproduce the data

The old browser had angular random crowns. The corresponding Mac view showed bare land. `python3 tests/stands.py` initially failed to open stands.bin. With the native, asset, browser and Emscripten preparations in the README, use Python 3.9 with Pillow (tested 11.3.0), NumPy and SciPy for analysis. Only Pillow is added to the regular builder.

```sh
python3 tools/quiet.py
python3 tools/site_data.py --compare
python3 tests/stands.py
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/web_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
npm --prefix web run build
```

The published ETH tile index linked to a retired path that returned an empty page. The builder resolves the published file collection via the DOI metadata, verifies the licence, reads only the selected byte ranges and verifies hashes. The [24 compressed blocks](../assets/earth/stands.json) cover the two Sentinel passes including the held-out date, WorldCover, canopy and uncertainty. Repeated offline builds use the verified cache. No agency pixels or extracted assets enter Git. The authoring scripts and numerical manifest are sufficient to obtain the data while those resources remain available.

Both output trees had identical SFOR and PNG bytes. The Mac game logged 15,866 clumps with 95,196 triangles and 6,899 with 41,394 on Low. The streams cost 444,264 and 193,188 bytes. The common 1024 × 512 atlas costs 556,556 bytes on disk. Low retains exactly a subset of High positions, heights and variants. Maximum difference from intended 16 cm root embed against the actual triangles was 0.201 / 0.112 mm. Accuracy relative to the real ground is much lower. The [terrain discrepancy](m2-terrain.md) remains.

The nearest visual stand edge to the inland endpoint was 18.99 / 17.01 m. Among the December samples labelled vegetation, nonvegetated or water, 99.24 / 99.42% have index above 0.50. Only 73.00 / 73.92% have the vegetation class. 461 / 193 carry the conflicting water label, a further 178 / 55 were omitted from the comparison. These are consistency checks across dates. They do not validate every plant. See `artifacts/verify/forest-{fail,conflict,weighted,final,compare,data2,webdata2,mat2,ue3,packs2,browser4}.log` locally.

## Lenses and rendering

Run `python3 tools/desktop.py --mute --offscreen --survey` at 1280 × 720 and repeat with `--low`. Also use `--inland-test` and `--probe` at 1280 × 720 and `--low --size 1024x576`. In web point BASE to the built preview and ART to a separate evidence directory for each script. Run `node test/survey.mjs`, `inland.mjs`, `escape.mjs`, `services.mjs` and `walk.mjs`. Use REF for the `tests/abort.py` native flight. Run `python3 tools/grove_survey.py P20 P21 MAC_HIGH MAC_LOW GPU GL` with local ISRO photo paths and actual survey folders for comparison. Source images remain outside the build.

- The Mac sequence and both browser renderers retain the first nine survey views, then add 09–11 at count start and 12–14 at tick 177000 in the same flight. The launch vehicle has departed for the daylight view. The three horizontal angles are 68.5135°, 60.3448° and 71.2822°. Source control fit RMS was 2.18 px for P20, 4.59 for P21, 3.07 for m625. The physical scale and lens come from [G34 and G15](../research/pad.md), including the conventional LVM3 calibration. The rehearsal escape tower extends higher. Mast comparison uses the whole assembly. Surf residual was 39.0 m on Mac and 41.6 m in the browser.
- Before correction, one side of each projection went black and top views formed horizontal bars. Volume normals independent of face and an overhead angle fade helped. See `artifacts/forest/before`, `first` and `inland`, `artifacts/rail/views/inland` and `artifacts/ue/offscreen/inland*`. Check both clients at the clearing and against `artifacts/forest/survey/{gpu,gl}` and `artifacts/ue/offscreen/survey*`.
- Four fixed regions on each side of the tower capture adjacent woodland and clearings. Mean absolute difference in the percentage of green-dominant pixels is shown below. Lighting, the new construction, age and atmospheric conditions all affect it. It is a diagnostic. The lower view still has too much open ground. WebGPU P21 got slightly worse. Distant haze, grass, materials, buildings, tracks and nearby leaf detail need more work.

| Photo | Mac High first → revised | Mac Low revised | WebGPU first → revised | WebGL 2 first → revised |
| --- | --- | --- | --- | --- |
| P20 | 28.48 → 21.95 | 26.05 | 53.20 → 24.99 | 55.35 → 29.01 |
| P21 | 41.01 → 36.94 | 38.90 | 39.26 → 40.68 | 46.24 → 40.74 |

All 15 camera frames per backend and preset were produced and checked for terrain and illumination. Mac probes matched 16 snapshots, 34 events and 93 origins at both tiers. The 65 inland events, branch and restore passed. Browser approaches and transfers passed WebGPU, WebGL 2 and two emulated touch sizes. The service and route checks passed. Evidence in `artifacts/verify/canopy-*.log`. The comparison scripts include thresholds for losing the forest or sky, independent of the mission tests.

## Cost

Repeat `node test/site-cost.mjs` from web with BASE and ART set. On M4 Max with 36 GB, headless Chrome 159.0.8154.113 at 1280 × 720 and T−7 on hold, 45 warmup frames then 180 measured frames per pass. Three passes on each backend for main and the branch. All 12 averaged 60 fps. Median p95 frame intervals changed from 16.8 to 18.4 ms on High WebGPU, 17.9 to 17.4 on Low WebGL 2. Corresponding submission times changed from 4.5 to 4.4 ms and 6.1 to 6.5 ms. Renderer-reported allocation increased by 10.33 and 6.13 MB. This is a short diagnostic with frame pacing. It does not measure total GPU residency, physical low-end hardware, or uncapped speed. Inspect `artifacts/forest/canopy-cost-{4173,4175}/site-cost.json`.

## Prior main integration

Before this work `7fdaf6e` was fast-forwarded and verified on main, feature/pad-abort and the annotated playable tag. From the main checkout, rebuilt both CMake targets and `tools/assets.py`, ran the Mac editor build, desktop and web preparation, desktop import checks and the browser build. CTest passed 75 native and 74 WebAssembly tests. The muted offscreen escape passed 41 states and 119 events, the Low inland branch and Low title test passed and the two browser cases ran on port 4173. See `artifacts/verify/register-*.log` in that checkout. The earlier standalone Mac archive predates the rebuild.

## Turnback coverage

29 December 2026. In .local/crew-loop use `python3 tools/stands.py --compare --output build/web-data`, `python3 tests/stands.py build/web-data` and `python3 tests/track_bed.py build/web-data`. This uses the same shared SFOR placements and graded terrain on both clients. Read [the evidence](../research/earth.md#southern-reversing-track--29-december-2026) and [the optics](m2-ground-optics.md).

- The old check in film177-red-forest failed at zero plants in the 150 m turnback sample. The first southern extension in film178 failed the existing 7,200 stand ceiling for Low at 7,279. Kept the test and reduced additional stands away from the tracks. No changes to the first-pad, beach or rail safety envelopes.
- In artifacts/verify/film179, High has 16,544 stands, 39 in the turnback sample. Low has 7,134, including 15 there. All Low centres, heights and variants also occur on High. Against A09, 99.26% and 99.42% of the respective clear validation samples had NDVI over 0.50. Some held samples are classified as water despite the NDVI check. Seasonal waterline, sparse shrubs, exact species and heights remain uncertain.
- Maximum root embedding errors on the two triangulations were 0.320 mm and 0.173 mm. The 27,272 track clearance checks per tier found 0.1496–0.1687 m and 0.1560–0.1772 m. Re-run in Unreal after refreshing the derived data. The images in this review are from the browser.
- In the WebGL 2 Low director, ground lighting was attenuated even at midday. The old Junction crop had median luma 11 of 255 with 77.7% below 23. With the twilight-dependent falloff and new stands, the median reached 77 with 1.4% below 23. WebGPU High reached 86 with 1.4% below 23. See film175-assembly, film182-campaign, film182-contrast.jpg and tools/check_ground_film.py. These are visibility checks. The second pass also corrected the lens pitch. Later lens work includes the full deck footprint.

### Telescope clearance

The film188-light checks passed the existing jet and wake assertions, but the first two High portraits were blocked. The lamp readings alone could not prove visibility. The extracted Web-17 comparison (film190-reference) and film191-red-forest isolated a stand across the [illustrative optical line](../research/control.md#reversing-track-and-telescope-clearance). Added an independent stand test and a pixel check in web/test/launch-look.mjs. Film192 now has **16,533 High and 7,131 Low** patches. The reversing sample remains 39 and 15. Both terrain and rail checks passed again. The ground input and telemetry were unchanged.

Run launch-look.mjs at 540 × 960 with the muted manual controls. At ticks 1189 and 1239, 61.6% and 60.1% of the central strip on High and 63.0% and 61.4% on Low exceed 92 on the eight-bit grey scale. The blocked High strip was below 1% at each time. Both jets remained separated. See film193-portrait.log and film193-restored.jpg (left pair previous release, centre blocked, right corrected). Tick 1288, 1358 and 2185 PNGs remained byte identical to the Web-17 extraction on each backend. The correction changes foliage near the ground. Other angles still require review.
