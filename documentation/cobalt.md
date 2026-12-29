# Cobalt · Mission look development

## The crew and the returning shell

Start from Web-14d Horizon on port 4354. Use the same camera, pilot tick, viewport and backend for each pair. Watch the hand on the forearm joint, the outline of the iris against the eyelid, visor highlights and seal clearance during a leak check. At the waterline look for a discontinuity at the wrap seam, crawling texture as the hull rolls, a painted-on wet edge or missed plating. Check that the inner hatch still receives pad light.

[ISRO’s stacking series](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html), [module separation hardware](https://www.isro.gov.in/Crew_Module_Service_Module_Separation_Tests.html), [the air drop](https://www.isro.gov.in/ISRO_conducts_Second_Integrated_Air_Drop_Test_for_Gaganyaan.html) and [the Navy mock-up](https://www.isro.gov.in/Indian_Navy_ISRO_WelldeckRecovery_Gaganyaan.html) show different vehicles and test articles. The separation test’s ochre protection and wet recovery article inform hue and gloss. None measures staining after a crewed return. Darkening and runback are illustrative, gated by both peak temperature and accumulated energy. The charcoal colour does not describe damage. Do not use any of these effects to estimate protection margin.

Use [NASA’s suit check](https://www.nasa.gov/image-article/hazzaa-ali-almansoor-undergoes-pressure-leak-check-of-his-russian-sokol-launch-entry-suit/) as a reference for how the face reads through pressure glass and how gloves rest. The suit, fictional faces, expression timing and deformation remain interpretations. No measured Indian glove flexure, physiological telemetry or finger contact solution is available. Use the original rig, sockets and pressure history. Motion is evaluated in garment space over the live joints. GTAO is confined to the High room and existing near views.

In the mission-light worktree, compare artifacts/{ref15,pulse15}-crew-finish/gpu-front.png, the corresponding gl-front.png, artifacts/{ref15,animate15}-preparation and artifacts/{zip,ash15}-water/*-620.png. In the first water trial the hatch-light shader excluded the wall. The corrected shader retains the sill term and applies thermal exposure to the wall too. The pressure test checks 116 consecutive ticks plus a repeat at rest on each renderer. No external images, voices or footage are redistributed.

## Flight and return

[Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) motivates separating stationary indirect light from moving lighting and evaluating the result in linear HDR. The launch reference is [ISRO’s M6 film](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Liftoff_video.html) and [gallery](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Gallery.html). Use the low trailing plume, lateral outflow and onboard release images for direction. M6 carries different payload hardware. The live crew mission is an artistic rehearsal. The new mixing layer, roll at each duct and near-field flame distortion are visual approximations. C++ now fixes the plume centreline in installed coordinates, with simulated crosswind, thrust, time and pressure. Only cards rotate with the observer. The High automatic lens samples a short shutter and a lateral heat offset inside the two projected solid exhaust trails. Set shutter=0 to disable this. Reduced motion suppresses both the jet filter and camera vibration. WebGL keeps physical card motion and omits the extra screen pass. There is no full-frame velocity buffer.

The P director holds the distant optical pier at ignition, changes to a low camera when the stack base clears the 52 m threshold, then hands off to chase. Visibility is checked against the steel. The independent film edit adds a tower shot after ignition and an aft insert just after the actual booster release. No missing events are synthesized. Camera shock arrives according to sound speed and range. Vibration spectra are illustrative. See [existing sound research](../research/acoustics.md). The air and cabin mix adds early reflections and a rattling panel. An original data monitor opens the cabin squelch on contact and answers delivered uplinks with a second pulse. Its onset uses the recorded station acquisition or request tick. It respects the cockpit radio supply, blackout and listener. The desk stays data-only. No verbal callouts or imported audio in this pass.

[NASA’s Indian Ocean night view](https://science.nasa.gov/earth/earth-observatory/airglow-over-the-indian-ocean-147367/) and [sunglint examples](https://science.nasa.gov/earth/earth-observatory/the-science-of-sunglint-84333/) guide the thin night limb and variable water glint. Intersect two spherical shells, attenuate on the sunward side and suppress this term on terrain rays. The 83–99 km interval, colour and strength are artistic choices. There is no measured ionospheric state or live wind map here. Near water rotates the short gradients and breaks wavelets on steep simulated surfaces outside the flooded well.

### Validation

Run the commands in web, setting BASE to the served game, PILOT to the matching command-line executable and a fresh ART per test. Use node --experimental-strip-types test/cinema.mjs with BEFORE=1 for Horizon and without it for Cobalt. See artifacts/old16-cinema and bounds16-cinema in the mission-light worktree. Use test/assembly-light.mjs for nine views of three checkpoints. Test/film-scenes.mjs checks Director against the live C++ history. Continue running test/direction.mjs against a matching Unreal recording. The older local manual/frames.json has a different state schema and fails the exact comparison. Keep that failure separate from the new 31-tick C++ test.

Fixed 1280 × 720 views on this Mac gave median 16.7 ms and p95 16.7–16.8 ms at ticks 1322 and 29950 across both profiles before and after. These are 64 held presentation intervals per view. They include display pacing. They cannot establish GPU cost or sustained rates in motion. See pad-look16.jpg for the framing correction. The installed UE 5.9 headers accepted all three edited translation units using clang++ -fsyntax-only and a matching existing UHT include directory. The main checkout's generated headers were stale. This does not compile the planet material or link, run or package the UE changes.

## Assembly and scale

The working platforms, wall heights and rail alignment follow the existing [SVAB study](../research/pad.md) and [vehicle study](../research/geometry.md). The solver gathers the luminous faces of the actual building export into 258 cells, computes the initial diffuse reflection plus two transfers between floor, ceiling and wall patches, and stores a filtered RGB field in local hall coordinates. The power follows the hall lights. This is a coarse approximation of diffuse interreflection in an empty envelope. Lamp output, surface reflectance, weathering, the frost response to loading and flight time, washer profiles and leaf response are illustrative. The 924 High close-range washer rings use four instanced draws at existing bolt locations. They supply no engineering measurements.

On the same nine pilot views per backend, compare before16-assembly-light against tall16-assembly-light. High uses 283 patches and 45,056 texture bytes and Low uses 154 and 8,640. The first bay16 visit cost 48.9 and 16.1 ms respectively on this Mac including JS setup. There is no solve in the normal flight loop. The direct launch check initially caught foreshortened motor plumes at tick 1288 in portrait. The earlier tripod cut restores both separate cores. The High sample measured 250, 173 and 249 across the two cores and gap. Low measured 249, 162 and 248.

## Web-16 Cobalt

Source 3fbab09, ZIP SHA-256 3c8b7b8b590f26d27c00e5d85cf5fa1fd16ebc773501d75e5823c252d018c2cc. From the main checkout, run the following command and open [flight](http://127.0.0.1:4355/flight.html) or [Director](http://127.0.0.1:4355/flight.html?film=launch).

```sh
python3 artifacts/package/Sitara-Web-16-Cobalt/serve_web.py --no-open --port 4355
```

The extraction passed package, cinema, crew-finish, assembly-light, launch-look, mission-shots, film-grade, radio and replay-live. The 31-pose check matched the C++ pilot on both backends. The new moving-light check uses one step per requested frame with the HUD hidden and no screenshots. Compare old16-moving-light and zip16-moving-light in the worktree. With 1280 × 720 headless Chrome, each backend clocked 285 frames through ignition and clearance and 110 in orbit. Medians were 16.7 ms. P95 rose from 16.7 to 16.8 ms except on Low at launch, which stayed at 16.7. The largest observed interval was 16.8 ms. This measures browser pacing at the local refresh rate. It cannot establish GPU headroom, physical mobile performance or real-time sound latency.

Compare stock15-flight against new16-flight in the worktree. The two captures ran test/flight-motion.mjs --movie --full against ports 4354 and 4355. All 1,029 positions, ticks, camera modes and phases match across all 13 excerpts on both engines. The automatic camera origin changed for 43 rise frames. The old view is on the left of artifacts/review/Sitara-Cobalt-comparison.mp4 in the main checkout. The camera-only film is Sitara-Cobalt.mp4. Both are silent, 20 fps and 51.45 seconds. This includes two later live rehearsal starts and manual dry and wet comparison passes. It is not one uninterrupted spaceflight.

## A marine horizon

In the [IADT-02 photograph](https://www.isro.gov.in/media_isro/image/index/Latest/iADT_img3.jpg.webp) the water loses contrast at long range. The [ISRO account](https://www.isro.gov.in/ISRO_conducts_Second_Integrated_Air_Drop_Test_for_Gaganyaan.html) identifies the test. The photo guides relative contrast only. The broken bank, drop density, colour and height are art direction for the fictional rehearsal. The Earth's colour texture provides a soft ocean mask and the blue channel of our original weather texture supplies detail. The 12 samples track the pilot's cloud displacement. Low and High share the sample planes so a horizon line cannot jump between the modes. A separate view-dependent water term takes over beyond the local wave mesh. No new image files enter the game.

At 246015 in the default splashdown shot, compare zip16-mission-shots, mist16b-mission-shots and bank16-mission-shots. The first revision had too little contrast. The second streaked across submerged sight lines. The current version fades the bank above the curved horizon. The clear left patch spans 13 green codes on High and 12 on Low, versus 5 and 7 for Web-16. Check mist16dd-mission-shots for the wind lanes at 242938. Keep a separate eye on exposure at night.

Run the isolated shader check on macOS with UE_ROOT set to the local engine installation directory (the parent of Engine). This compiles the actual shader body with matching texture slots in a small pixel-shader wrapper.

```sh
python3 tools/quiet.py --check
lib="$UE_ROOT/Engine/Binaries/ThirdParty/ShaderConductor/Mac"
inc="$UE_ROOT/Engine/Source/ThirdParty/ShaderConductor/ShaderConductor/External/DirectXShaderCompiler/include/dxc"
mkdir -p artifacts
xcrun clang++ -std=c++17 -I"$inc" -L"$lib" -Wl,-rpath,"$lib" -ldxcompiler tools/check_planet.cpp -o artifacts/check-planet
artifacts/check-planet desktop/Shaders/Planet.ush
```

Original DXIL size 14,652 bytes. Revised size 17,972 bytes. The check covers DirectX shader compilation only. UE's generated material, Metal performance and scene capture still need a full run.
