# First Pad · Registered approach and integration hall

## Ground and hall A4 · 28 December 2026

Compare the [source study and its limits](../research/first-pad.md#ground-and-doors--28-december-2026). The First Pad is distinct from the Gaganyaan pad. Its new geometry is a work in progress on `feature/pad-readiness`. This checkpoint tests the shared assets, the terrain and input preparation. Web-04d remains the playable reference.

### Measurements

- The old ground beneath the new corridor ranged from −6.00 to +8.26 m from the selected grade. Six tree envelopes conflicted. A first buffer left a 115 mm error in a Low triangle. The new contact test reserves intersecting triangles. Every tier has 17,762 surface probes including both tangents, bend and estimated foundations. The maximum absolute errors are 0.062 and 0.116 mm. The maximum tier difference is 0.111 mm. These measure consistency with the chosen surface. The real elevations, profile and gauge remain uncertain.
- The actual rail mesh has 2,688 and 1,632 head vertices within 95 to 147.1 mm of the triangulated terrain. No crown conflict among 2,472 and 1,059 local stands. Global counts 15,883 and 6,911. Keep 81 coastal stations. High has 353 × 333 points and 233,728 triangles, Low 220 × 191 and 83,220. Both remain within prior budgets. On the Second Pad 27,272 checks per tier found 149.6–168.7 and 156.0–177.2 mm at the running rails.
- The integration hall has a 35 m depth, 30 m frontage, estimated 66.5 m body and 16 independent door leaves. The first version tilted relative to the local vertical by enough to miss the 3 mm test by about 1 mm. Rotate the structure into its local tangent frame. Keep the tolerance. The complete High pad file has 381,308 triangles in 17,040,448 bytes. Low has 194,784 in 8,960,420 bytes.
- The near camera fit uses eight points with residuals 1.29–8.27 px. Ten separate GLB corners and seams miss by 0.56% median and 1.16% peak of the 628 px wall. Some dimensions used the same photograph. This is an image consistency check. The two additional independent wide shots still put the front roof edge 5.33 and 7.34 px low and 0.04 px left and 4.89 px right respectively.
- A2 had an empty dark opening, broad pale band and all doors open. A3 restored the deep galleries and paired lights but closed one pair too many. The vertex check rejected a zero gap at pair six. A4 has 15, 7, 7, 7, 7, 7, 0 m in P9. The two top visible corners are 2.71 and 2.46 px away. The exported transfer pose uses the 7 m opening through the top. A separate regression rejected using that pose for all three photos. In P10 all seven pairs appear closed. In C60 image 6 only the first pair appears open. The final study checks all seven clear widths again after each pose. Neutral diagnostic renders exclude the moving vehicle, vegetation, sky and gameplay lights. Wing depths, finish, roof crown, mechanisms, internal framing and ground dressing need more work. No door motor is driven in a player yet.

### Repeat

Use the prepared toolchain and source scenes in the [build instructions](../README.md). Use the terrain Python environment for the archived satellite and site steps and NumPy and SciPy for camera fitting. Check quiet hours in both checkouts and allow room in the project storage budget.

```sh
python3 tools/quiet.py
python3 tools/storage.py --extra-gb 1 --destination build
python3 tests/first_transfer.py --archive
python3 tools/site_data.py --compare --output build/flp-site2
python3 tests/first_projection.py
python3 tools/first_frame.py --output artifacts/verify/flp-poses.json
python3 tools/assets.py
python3 tests/first_mesh.py build/assets
python3 tests/first_visual.py build/assets artifacts/verify/flp-poses.json
python3 tools/web_data.py
python3 tools/desktop_data.py
python3 tools/web_inputs.py
python3 tests/first_bed.py --trees --mesh
python3 tests/staged_terrain.py
python3 tests/desktop_data.py
python3 tests/track_bed.py desktop/Content/FlightData build/web-data/site.json
python3 tests/browser_package.py
```

Set `BLENDER` to the installed binary. In the feature checkout a fresh `build/flpa4` assembly export was compared byte for byte with the ordinary kit. Use the latter to reproduce.

```sh
for tier in '' -low
do
  "$BLENDER" --background --factory-startup --threads 3 --python-exit-code 1 \
    --python blender/first_study.py -- build/assets build/flp-site2 \
    artifacts/verify/flp-poses.json artifacts/verify/flpa4-poses "$tier" C60-6 C56-P10 C56-P9
done
```

Evidence in `.local/crew-loop/artifacts/verify/` includes `flp-bed-red.log`, `flp-before-trees.log`, `flp1-surface.log`, `flp2-*.log`, `flp-mesh-red.log`, `flpa1-mesh.log`, `flpa3-door-red-study.log` and `flpa4-*.log`. The old terrain failed the grid check. The old assembly failed the new component check. Intentional 1 cm grade changes and 15 other chart or surface changes were rejected. Current data passed the 35 input checks. The web and desktop terrain and tree files match byte for byte. `flpa2`, `flpa3`, `flpa4` and `flpa4-poses` hold the three comparisons in both tiers. Compare `flp-hall-04.jpg`, `flp-hall-04-wide.jpg` and `flp-pif-retake.jpg` locally. Keep the source photographs and comparison sheets out of Git. A4 uses Blender 5.1.2 on Mac. A player test, door sweep, parking location, mobile enclosure, umbilical tower, frame-rate review and launch hardware remain open.

## Joined ground verification

On 28 December 2026 the Web-04d ground camera from main 091e5a8 was integrated with A4 at 36dc9e6. Both clients loaded the A4 geometry for these checks. The camera comparison of the First Pad itself is a separate task. Keep Web-04d as the tested download.

- Reconfigured and rebuilt Release natively and with emcmake, then ran `ctest --test-dir build/native --output-on-failure -j2` and the same in `build/wasm`. 90/90 and 86/86 passed. `tests/escape_run.py`, TypeScript and the brief passed. Restaged 35 inputs including the matching WebAssembly pilot. Verified the live Vite response on 4185 against the staged pilot, manifest and pad binary.
- Repeated [ground geometry and sightlines](m2-ground-optics.md#web-04d--rollout-wheel-view) with both pilots. At 157 snapshots 471 rays through the active centre and the additional wheel checks passed per mesh. The platform reference frame matches the previous G05 camera. The visible brace run is still 2.10% median and 3.96% peak error. The geometry target remains open.
- Rebuilt SitaraEditor using `python3 tools/desktop.py --mute --build`. Repeated `python3 tools/desktop.py --mute --offscreen --ground-test` and with `--low --size 1024x576`. Both Mac presets passed 92 observations, 70 poses and 2,484 component checks each. The maximum applied pivot discrepancy was 0.0383 mm. The near post no longer hides the wheels. The unlit side is much darker than in Chrome, especially High. Do not grade it as complete.
- Ran `BASE=http://127.0.0.1:4185 REF=../artifacts/check-05/ground/native SCENE=../artifacts/verify/b5-scene.json ART=../artifacts/verify/flp5-ground-web node test/ground.mjs` in web. All 12 paths through the visible controls passed on Mac Chrome. Inspected the three vehicle states on 320 and 393 px wide emulations. The wheel rims and contact areas are clear of both panels. No real handset or Windows result.
- Logs are in `artifacts/verify/{flp5,b5,r5}-*.log`. See `assembly5/`, `flp5-ground-web/`, `flp5-wheels-phone.jpg`, `flp5-mac-wheel.jpg` and `artifacts/ue/offscreen/ground*/ground-42.png` in the feature checkout. Web-04 reference exports, pilots and earlier Mac wheel captures remain in `build/reference-04/`. A zsh loop variable named `path` prevented the first copy. Renamed it and repeated before starting the two Mac runs.

## B7 · Player registration and hall lighting

28 December 2026 · Changes in the development players only. Web-04d stays available. This is an automated survey of the PIF and alignment, with the operational HLVM3 on Second Pad or in flight. No PSLV is simulated. Use [the poses and illumination notes](../research/first-pad.md#player-lighting) when reviewing. The nearby frame keeps all seven narrow pairs apart. Different closure states require the earlier authoring study.

1. Run the ground and asset commands above after checking quiet hours and space. The authoring copy of the lens definitions is `assets/earth/first-cameras.json`. Recompute with `python3 tools/first_frame.py --output artifacts/verify/flp-poses.json` and run `python3 tests/first_lenses.py build/assets artifacts/verify/flp-poses.json`. Inverse-transform each actual lens through the GLB. The absolute socket plus its long parent translation must be combined in double precision before comparing to rounded manifest coordinates. A float32 sum lost the C60 eye tolerance.
2. Refresh data and the native editor with `python3 tools/desktop_data.py`, `python3 tests/desktop_data.py`, `python3 tools/desktop.py --mute --build` and `python3 tools/desktop.py --mute --materials`. The last command is an unattended commandlet. Only pad streams use STRM 4, with three little-endian linear radiance floats after the two counts of each section. The authoring value is glTF emissive colour times extension strength. No emission texture support. The native reader, pack checks and game material readback verify it reaches a real gallery strip. Refresh both the stream and M_Hardware.
3. Run `python3 tools/desktop.py --mute --offscreen --survey` and repeat with `--low --size 1024x576`. For Chrome with the staged development server, in web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/flpb7-web node test/survey.mjs`. Use the corresponding preview port if different. Read images 19, 20 and 21 in sequence. Compare against C56 P9, P10 and C60 image 6. `tests/survey.py` also checks the two verges against the approach and the wall against the inside. Keep private comparison crops out of Git.

**Results.** Both tiers preserved all twelve new points. Eye errors were 0.0424, 0.0304 and 0.0666 mm respectively, with worst ray errors 0.00049, 0.00122 and 0.00177 pixels across nine samples at each fitted sensor. These are transfer errors. They do not measure the uncertainty of the real photographs. The ten near façade landmarks still have median 0.56% and maximum 1.16% of apparent height. Wider roof residuals remain (−0.04, 5.33) and (4.89, 7.34) px.

- Chrome WebGPU High and WebGL2 Low and both Mac editor tiers passed 22 views each. The survey after orbital insertion now illuminates the site using the camera horizon. UE moves the coordinate origin near the complex for fixed site frames while retaining the core pose. Sun shadows failed on the distant wall with the old spacecraft origin. In the near view the Mac eye Z went from 1,255,503,170 to 2,471 cm. Low can now see the back of the hall on its single shadow map. The 192 m reach applies within 170 m of the hall centre. Elsewhere it retains 115 m.
- Each pad has 15 emissive sections. The Mac parameter reads (4.0000, 2.6615, 1.4256). The full pack initially tripped an old ten-field unpack in the chest inspection. Switched that consumer to named fields. Regenerating to `build/b7check` gave byte-identical streams for both vehicles, pads, recovery sets and the rig. Suit markings, terrain staging, 1,408 wheel checks per tier, assets, the brief, browser packaging fixtures, quiet hours and TypeScript passed. No native standalone recook or updated player download in this test.
- High/Low pad exports are 17,048,392/8,963,216 bytes, 381,404/194,796 triangles and 808/693 native sections. Watch that count when adding the enclosure. Preserve space for flight assets and check low-spec draw cost.
- Local evidence in `artifacts/verify/` includes `flpb7-{lenses,front,ue-check,pack-fix,web-survey,survey,survey-small}.log`, `flpb7-web/{gpu,gl}`, `flpb7-survey{,-low}`, `flpb7-light.jpg` (Chrome B2/B7 and Mac B5/B7) and `flpb7-{19,20,21}-review.jpg`. The source and two actual players are followed by overlaid edges. The checked frames expose conspicuous bare roadside areas, a missing launch-end complex and low tree density. The blue panel is pale in UE, and lamps lose contrast at Low. Keep those differences open.

## Visit before boarding

In either development client use **F** from the exterior with an unboarded vehicle at Second Pad. The hall, transfer curve and pad approach use the three B7 lens frames above. The photographer's pose is a starting point. Pan and zoom belong to the viewer. The phone uses the actual space between instruments and controls to fit the roof and paving after a resize. Return with **C**. Camera cuts leave the rehearsal, crew, mission clock settings and history alone. Look for **First Pad** in the browser camera menu or use the secondary controller action. The Mac controller uses the top face button. Both accept the bottom button to advance and right shoulder to return. On foot, the boarding controls still apply.

### Repeat the input tests

Run the quiet and storage checks first. Use the same B7 and W4 data as [the wheel test](m2-carrier.md#running-gear-and-reflected-light). Rebuild the desktop editor after the camera input change.

```sh
python3 tools/desktop.py --mute --offscreen --ground-test
python3 tools/desktop.py --mute --offscreen --ground-test --low --size 1024x576
python3 tests/desktop_ground.py --pilot build/native/pilot --numeric artifacts/verify/tour4-numeric
python3 tests/desktop_ground.py --pilot build/wasm/pilot.mjs
# In web/ against the running local development build
for t in first-visit controller keyboard-route ingress track
do
  BASE=http://127.0.0.1:4185 ART=../artifacts/verify/repeat-"$t" node --experimental-strip-types test/"$t".mjs || break
done
```

- In `artifacts/verify/tour0-visit.log` the old player stayed in the director view. Early mobile controls overlapped. After correcting the layout, the roof still projected to 21.3% of screen height under an instrument panel ending at 24.5% on a 320 px phone. See `tour2a-visit.log`. The test projects P9 rows 225 and 916 through the live lens and requires a margin at each end.
- `tour5-first-visit/` covers a 1280 × 720 WebGPU desktop, 1024 × 576 WebGL 2 and three emulated touch layouts down to 320 × 568. Compared the full state and event log at a frozen tick. Verified aim, mouse drag, touch pan, pinch, rotation, reset, map round trip, return and disabled cameras after boarding. `tour4-controller.log` and `tour4-keyboard-route.log` cover virtual controller input, a changed F binding and letter shortcuts disabled. `tour3-ingress.log` includes boarding and flight on three profiles. No physical phone or controller was connected.
- In `tour0-ground-test.log` Enter boarded during the visit. A separate reset assertion in `tour1-ground-test.log` caught a 2.3 × 10⁻¹³ cm last-bit difference in the reported camera height. Check restoration within eight double-precision steps per position component, with identical axes and FOV. Also compare engine position to the assembled survey to 0.2 mm, axes to four parts per million and FOV to 0.0001°. `tour2-ground/` and `tour2-ground-low-1024x576/` passed all 105 observations each. Frames 87–99 cover handoff, the three stations, return, walk, board and the locked action. `tour2-mac.jpg` and `tour2-low.jpg` are the visual comparisons. The latter compares a daytime Mac ground handoff to a predawn browser start, so colour does not have a common exposure.
- Both pilots passed 311 requests with 24 events on tick edges. The numeric test compared 9,072 browser poses and detected eight deliberate faults. Kit, quiet-hours, browser package input and TypeScript checks passed. These checks do not validate track gauge, neighbouring structures or real launch operations.

The empty launch end, bright track bed, sparse ground cover and missing roadside details are obvious in the player. The visit does not place another rocket at the site. The closed and open leaves are a single historical reference configuration. Travel clearance and drive mechanisms are pending.

Adjacent controls passed the Mac `--route`, `--cabin` and `--track` tests (`tour4-*`) and the three browser flight profiles (`tour5-track.log`). The worst position difference across 31 tracking frames was below 0.4 micrometres on Mac and below 0.2 nanometres on the browser.

## Three lightning towers

The [C1 evidence and camera study](../research/first-pad.md#first-pad-lightning-towers) accompanies three separate steel lattices with individual feet, landings, tapered braces, upper heads and six fine spans. The physical widths are independent of zoom. A browser projection test stops drawing the wire group below a 0.22 px upper bound on line diameter. At normal survey range the original cables produced 37 isolated samples in the sky on WebGPU and nine with WebGL 2. All four profiles now measure zero in that area. The low profiles still lose fine truss details. UE appears too pale around the horizon.

Rebuild the Blender assembly and both desktop streams as above, including the new manifest with all four additional parts. Check both clients again. The previous stage must fail `python3 tools/web_inputs.py` with missing mast and span groups. In addition to the B7 surveys and the visit run, use these commands.

```sh
python3 tools/first_optics.py
python3 tools/enclosure_fit.py
python3 tests/first_towers.py build/flpc1 artifacts/verify/flp-poses.json
python3 tests/first_bed.py build/web-data --mesh --trees
python3 tests/desktop_data.py
python3 tools/web_inputs.py
```

- `artifacts/verify/flpc0-{masts,handoff}.log` caught the missing geometry. Measure the base sides along the 130° rail axis. The world bounding rectangle in the first check nearly contained a full diagonal. The corrected test checks 16.9 ± 0.3 m along each local side. The exported centre spacings are 180.000, 180.001 and 180.000 grid metres. The tip elevation is 130 m above the estimated apron. Both exported files passed the eight subdivisions per wire, 17,762 grade samples per tier and mast-pad surface checks. See `flpc1f-*.log`.
- The original C56 view still misses the six landmarks by 1.69% median and 3.64% peak relative to 255 px. The largest C60 base error is 16.57 px. Alternate lens tests are recorded separately. These exceed the review targets. The game retains the existing ground fit. The launch end is incomplete.
- `flpc1a-end20.jpg` and `flpc1a-end21.jpg` compare older and revised GPU output to photographic references. `flpc1-end20.jpg` and `flpc1b-end20.jpg` include UE. Keep the image comparisons local. `flpc1-flecks.log` reproduces the broken wires, `flpc1d-flecks.log` records the correction. Reviewed all four sets of 22 rendered survey views with the automated checks, then inspected both approaches. The visit passed on five browser layouts. Stream counts are 810 and 671 sections. Both tiers passed the earlier carrier, wheel contact and grade tests, along with the 471-angle high-detail clearance check. TS, quiet-hours and packaging checks passed.

## Mobile service tower

Use **F** four times from the unboarded exterior or select **Tower** in the First Pad group. Advance once for **Galleries**. The cabin and crew are still on Second Pad. The [fit](../research/first-pad.md#joint-front-and-side-registration) holds the blue enclosure at the transfer position. The nominal movement rail extends toward the estimated parking site. The 32 wheel contacts are geometric. There is no rolling simulation here yet. Fixed tower, mobile platform, trench, rear detail, upper machinery and service procedures remain open. Keep the human flight controls and PSLV configuration separate.

### Rebuild and inspect

Start with the A4 export instructions above using a fresh output directory. Regenerate the camera file before exporting if a lens changes. The M1, M2 and M14 names below mean photographs 1, 2 and 14 of the F11 set. Preserve the three original registered poses.

```sh
python3 tools/enclosure_fit.py
python3 tools/first_frame.py --output artifacts/verify/flpm-poses.json
cmp assets/earth/first-cameras.json artifacts/verify/flpm-poses.json
python3 tests/first_lenses.py build/flpm2 artifacts/verify/flpm-poses.json
python3 tests/first_mobile.py build/flpm2 artifacts/verify/flpm-poses.json
python3 tests/first_towers.py build/flpm2 artifacts/verify/flpm-poses.json
```

Refresh the staged pad, credits, assembly and both sets of desktop streams. Verify using `python3 tests/desktop_data.py` and `python3 tools/web_inputs.py`. Rebuild the UE editor, then repeat the Mac surveys, browser survey, visit and ground sequence above. The survey is now 25 images. The last three check the full-height photographic views in a 16:9 window. The visit includes the first two with controls. Testing was muted, with headless Chrome and offscreen Unreal on the development Mac.

### Evidence from 28 December

- Missing enclosure, new camera sockets and absent input stops were caught in `artifacts/verify/flpm0-{mobile,sensor,first-visit}.log`. The rail crest test failed in `flpm1-mobile.log`. The end of a long flat slab was high by over 4 mm relative to the site sphere. M2 uses the site curvature with spans of at most 12 m.
- `flpm2-{mobile,lenses,masts,front,contacts,running,track,tree,sight}.log` check both meshes with 32 wheels on 19.10 m centres, 76.25 m roof, 2.33 px median and 4.42 px peak across 18 held checks. All six survey poses transfer within 0.003 px. Earlier mast geometry, surface, wheel and sight checks still pass. Pack counts are 876 and 728 sections.
- In `flpm2-panels.log` tower walls were nearly white on Mac. Low had full daylight in the rear. The browser had no shadow cast from the truss and 58/19 broken wire samples from below. Keep the Second Pad source out of this view, aim the existing browser shadow map at the mast end, use the local Mac diffuse/exposure treatment and extend the single Low cascade while near the enclosure. Cull spans with a view-dependent width bound using the actual box. The observer can be inside its enclosing sphere.
- The large F11/2 left shutter patch has a median RGB near (183,200,220). Mac changed from (221,231,237) to (185,203,217) on both presets. WebGPU gave (160,188,215) and WebGL 2 (154,183,212). The two browser sky samples went down to one and zero. Solar time, weather, grading, paint and surface wear differ. See `flpm3-{web-survey,survey,survey-small}.log`. The `flpm3-*-comp*.jpg` local comparisons include restricted reference material.
- `flpm3-edge.log` found loss of edge contrast at the horizon on WebGL 2. The initial RGB threshold of 41 missed two boundaries against similar blue sky in the last shot. Measure each scan's local clear-sky variation, require a sustained step with a floor of 12 and aggregate five parallel rows. The spatial targets stay at 1% median and 2% peak. `flpm4-panels.log` measures 26 edge positions through all four renderers. The largest median is 0.66% and peak 1.64%, both at the oblique view. These tests do not measure the upper carriage or the return wall.
- `flpm3-first-visit/` covers five screen sizes and `flpm2-controller.log` and `flpm2-keyboard-route.log` cover controller, keys and remapping. The Mac lower panel covered the bogies during the visit. See `flpm3-uevisit.jpg` followed by `flpm4-verify.jpg`, ground frames 94–97 in `flpm4-ground/` and `flpm4-ground-low-1024x576/`. After moving the panel, mean absolute brightness change with HUD toggled is at most 1.01 at the wheels and at least 42 beneath the note. Both 109-frame runs passed. Native and Wasm scripts agree on 311 requests and 24 events. TypeScript, kit, quiet, browser input and package checks passed. No actual phone or Windows result.

## Exposed launch end

[Evidence, attempted alternatives, estimates and remaining errors](../research/first-pad.md#fixed-tower-launch-pedestal-and-trench--28-december-2026). Survey 25 looks across the duct from F19/38. Frames 26 and 27 reproduce F21/23 and /24 as **empty site inspections**. The mobile service tower uses a single shared Park anchor 166.3 m along the track in these three views. Other cameras retain the covered configuration. This geometry study does not move the crew, simulate a PSLV flight or claim measured travel time. The fixed service tower, central support and flame duct are permanent parts of both poses.

### Rebuild

Start with [the development setup](../README.md). Rerun these commands after changing the pad or terrain. The lens fits and mesh measurements need NumPy and SciPy. The game uses the checked-in camera file and the exported GLBs.

```sh
python3 -Werror tools/first_support.py
python3 tools/first_frame.py --output build/first-cameras.json
cmp build/first-cameras.json assets/earth/first-cameras.json
python3 tools/assets.py
python3 -Werror tests/first_support.py build/assets build/first-cameras.json
python3 tests/first_lenses.py build/assets build/first-cameras.json
python3 tools/web_data.py
python3 -Werror tests/first_cut.py build/web-data
python3 tests/staged_terrain.py
python3 tools/web_inputs.py
(cd web && BASE=http://127.0.0.1:4185 node test/survey.mjs)
python3 tools/desktop_data.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --survey
python3 tools/desktop.py --mute --offscreen --survey --low --size 1024x576
```

Use an active development server at the stated port. Start the browser there only after building the data. The SCUT 1 files beside the unmodified SDEM grids are required by both clients. They store sorted face IDs and replacement triangles with original UV and height interpolation. Regional datum, shore, grove and track checks continue to operate on the measured grid.

### Verified on 28 December

- The old export failed `flpu-red.log` on the missing pedestal. Separating the footings from the measured tower legs fixed the `flpu1-support.log` discrepancy. The six previous lenses compare exactly. The parked camera checks use three further pinholes.
- `artifacts/verify/flpu3-{asset,mobile,lenses,masts,front,track,tree,pad-packet}.log` cover the new GLBs and the other landmarks. The two native pad packs contain 920 and 762 sections with 485,082 and 238,174 triangles respectively. The section ceiling remains 1024.
- `flpu4-{matrix,duct,patch}.log` cover both tiers. The eight held pedestal and tower marks project within 5.35 px median and 6.82 px peak of the F21/24 observations. Each table admits 84 test rays. The enclosure clears the pedestal and fixed tower in a conservative positive-X sweep in 10 cm bands, with 2 cm padding. This concerns the authored static clearance alone. No loaded transfer or virtual equipment actuation was tested.
- Four faces replaced by eighteen on either terrain grid. 421.202 and 421.188 square metres open. 56,000 rays per tier verify opening and rim. Six deliberate header, index and geometry changes rejected. `flpu4-{type,pack,stage,camera,numeric,cross,kit,quiet}.log` cover both handoffs, 37 inputs, the two pilots and tooling.
- `flpu2-rear-red.log` measured only 0.03 vertical green-channel change at the flat rear wall. Compare `artifacts/verify/flpu2-` and `flpu3-` with suffixes `web/gpu`, `web/gl`, `survey` and `survey-low`, images `survey-25.png` to `survey-27.png`. The new frame scores 10.12–21.03 on the two views. All four profiles pass the 28-view survey, including six distinct side slots. The images also show an overly clear distance view, plain paving, missing side buildings and sparse ground cover. Resolve these before claiming facility fidelity. Local comparison sheets with agency photographs stay out of version control.

## Unloaded inspection in the game

Choose **Begin mission**. Before boarding, press **F** six times for the trench, seven for the parked tower. In the browser you can choose **Trench** or **Parked tower** from **Camera**. **F** and **Enter** advance and wrap. **C** returns. The final two viewpoints are an alternate still of the empty installation. The previous five retain the covered configuration. The model remains on the Second Pad throughout and this inspection sends no equipment commands.

```sh
(cd web && for suite in first-visit controller keyboard-route ingress track survey
do BASE=http://127.0.0.1:4185 node --experimental-strip-types "test/$suite.mjs" || exit 1
done)
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --ground-test
python3 tools/desktop.py --mute --offscreen --ground-test --low --size 1024x576
```

On 28 December the previous five-stop client looped early in `flpv-red-first-visit.log`. After the change, `artifacts/verify/flpv1-first-visit` covers 1280 × 720 WebGPU, 1024 × 576 WebGL 2, two narrow touch sizes and landscape touch. Seven stations, frozen-state event equality, camera drag and pinch, 166.3 m actual model displacement, loop, exit and boarding lock pass. Direct touch selection and controller/keyboard routes were exercised in headless Chrome. The two Mac runs each logged 111 observations, 74 camera poses, 2,616 component transforms and returned to Second Pad. Check `flpv1-ground` and `flpv1-ground-low-1024x576`, particularly frames 98–101. The latter two runs reach the site after the preparation sequence in daylight. The direct browser start is predawn, exposing a dark launch-end apron. Test predawn explicitly on both. `flpv2-*.log` covers package inputs, type check, terrain, survey and both core commands. Controller events, display sizes and low graphics are software tests on one Mac.

## Night work at First Pad

In a current development game choose **Begin mission**, then **F** six times or **Camera → Trench** before boarding. Try **Home** after looking around and **C** to return. The real mission stays on the Second Pad. The [F09 and F20 study](../research/first-pad.md#short-lighting-standards) locates three additional short light towers and records the daylight error.

1. Repeat the exposed launch end data build above, including the terrain, both trench and stand tiers and the new camera file. Include `python3 -Werror tools/first_lights.py`, then rebuild the pad through `blender/assembly.py`. Both clients read the same four sockets.
2. Run the commands below, using the first two inputs from the same export. Repeat the seven-stop checks above. Keep the Mac builds sequential and muted.
3. Inspect game frames 28 (C56 pose N25, predawn), 29 (C61 pose N19, day), 30 (U38 at night), plus the player's Trench view. The fixed images use the simulation clock, not sky overrides. The 23 m aim, 19° half cone and nominal 11,700 / 10,400 / 26,700 scene strengths are estimates. The Sun at Sriharikota controls emission and the lights fade out between 640 and 1050 m camera range. High shadows one beam. Low omits those shadows.

```sh
python3 -Werror tools/first_frame.py --output build/first-cameras.json
cmp build/first-cameras.json assets/earth/first-cameras.json
python3 -Werror tests/first_lamping.py build/assets build/first-cameras.json
python3 -Werror tests/first_bed.py build/web-data --mesh --trees
python3 -Werror tests/first_cut.py build/web-data
(cd web && BASE=http://127.0.0.1:4185 ART=../artifacts/verify/flpl7-web node --experimental-strip-types test/survey.mjs)
python3 tests/first_exposure.py artifacts/verify/flpl7-web/gpu artifacts/verify/flpl7-web/gl
python3 tools/desktop.py --mute --offscreen --survey
python3 tools/desktop.py --mute --offscreen --survey --low
```

28 December 2026 UTC, Apple silicon. Median displayed sRGB triplets in N25, ordered red / green / blue. Windows at 723 × 407 start at (379,318), (379,360), (682,295) and measure 55 × 17, 70 × 26, 40 × 32 px. The photo is a comparison of local contrast, with a different sky and a rocket on deck.

| Image | Pedestal | Apron | Outer area |
| --- | --- | --- | --- |
| F09/25 | 189 / 164 / 127 | 120 / 95 / 65 | 53 / 51 / 41 |
| Browser before beams | 61 / 70 / 88 | 83 / 93 / 100 | — |
| Mac before beams | 106 / 118 / 139 | 138 / 148 / 154 | — |
| Mac before final metering | 217 / 206 / 190 | 160 / 160 / 159 | — |
| Browser WebGPU and WebGL 2 | 192 / 164 / 135 | 119 / 113 / 107 | 3 / 15 / 27 |
| Mac High and Low | 179 / 161 / 137 | 104 / 104 / 103 | 0 / 0 / 0 |

The pedestal now reads brighter than the slab. The slab lacks warmth, the perimeter lacks artificial spill and the Mac clips it to black. Background structures and haze are missing. Keep these differences open. The daylight head has zero to seven very bright samples, under the 25 limit. In the Mac metering change from pass 5 to 7 the two First Pad night views changed by about 17–18 RGB levels on average. Day view 29, frames 0–5 and 16–27 showed mean channel changes of at most 0.002 levels in either preset.

Local proof in `artifacts/verify` includes `flpl-red*.log` (old grade off by 321 mm and three overlapping stands), `flpl1-red-array.log` (missing mesh), `flpl1-positions.log`, `flpl1-forest.log` and `flpl7-*.log`. After grading, 18,005 surface checks per tier passed with no tree conflicts and 0.111 mm maximum tier difference. `flpl1-web/gpu`, `flpl5-survey` and `flpl7-{web,survey,survey-low}` retain the comparison frames. See `flpl7-night.jpg`, `flpl7-day.jpg`, `flpl7-control.log` and `flpl7-visit.jpg`. `flpl8-*.log` covers the kit, quiet guard, packaging inputs, TypeScript, camera, numeric cross-check, controller, ingress, track, seven stops in five layouts and both 111-observation Mac ground checks including manual saves. Reclaimed 441,851,115 bytes of obsolete intermediate Blender exports in build (flpa1–3, flpb1/2/4, flpm1, flpu1/2 and flpl1) after verifying flpl7 against the staged replacement. Retained the sources, logs, earlier review images and playable packages.
