# M2 · Response craft, swimmer and line transfer

This is the single-player rehearsal, using one open rescue craft. The [ship and recovery study](../research/recovery.md) explains the evidence and estimates. The exercise does not identify an operational Gaganyaan boat, crew or vessel.

## Try it

From a prepared development checkout, run `python3 tools/desktop.py --mute` or launch the browser preview. Press **P**, **6**, **Enter** for daylight. Switch to the recovery team in **N**. After the team is ready select **Launch and follow**. Close **N** to watch the boat. Steer with **Set heading** and **Speed limit** or use **Follow updates**. Tracking first uses the available fixes. The camera widens to include the capsule only after local acquisition. At matched drift choose **Send swimmer**. The buoy fills during work at the capsule. Wait for the swimmer to reboard before **Begin tow**. Watch the tension and transfer the load at the stern. Wait for the boat to clear before hauling. Try **1** to observe at real time and **Space** to pause. The recovery desk remains live through the gate, pumps, pressure check, hatch and all three assisted transfers.

## What moves

- The boat, embarked diver and swimmer use current inertial poses from the pilot in both engines. The mast, motor, console, handholds, suits, masks, flotation gear and crew poses are original reconstructions. The lookout follows the starboard seat. The travelling swimmer changes pitch and roll with distance, then treads near the buoy. Limb articulation, climbing aboard, water contact and hand placement need further work.
- The load eye is 0.48 m above the nominal water plane. The 1.94 m collar radius and attachment height follow the [tow calculation](m2-boat.md). The line endpoints are evaluated at display time. Using the previous force sample would move the ends roughly 23 m away in inertial space over a 50 ms step. One tow transfers to five fairleads. Slack is an approximate bend of the measured rest length. It does not feed additional force into the solver.
- The sea detail shifts from the capsule to the boat over a 40–100 m interval. Eye and surface shading use the same offset. Test distance 1,369 m. Camera cuts at identical times return to the original capsule mesh. Speed and heading set the [optical wake](../research/recovery.md). The tracking camera stays on the same side of the line while the helmsman turns. A smaller horizontal instruction strip on landscape displays keeps the tow visible.

## Art review

`tests/launch_boat.py` reads the exported meshes. The first hull was 2.64 m wide including the rubbing strip. Moving the tube centres inboard corrected that. All dimensions below are metres. These targets come from G96, G100 and the exercise design. They are not direct measurements of a trial vessel.

| Export with crew | Length | Overall beam | Draft | Lookout | Triangles including swimmer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Intended | 7.000 | 2.560 | ≤0.600 | 1.650 | |
| High | 6.9996 | 2.5598 | 0.493 | 1.655 | 40,862 |
| Low | 6.9986 | 2.5543 | 0.493 | 1.655 | 16,110 |

Compared with the actual G88 and G11 harbour and well photographs for collar colour, small craft height, crew distribution and towing arrangement. The trial shows additional craft absent from the rehearsal. Independent G105 and G106 views in `artifacts/rescue/comparison/` show the source, registered game frame and translucent edge comparison. Inspected both. These are private working files. The reconstruction uses no copied photographs, markings or mesh.

- The live browser views at tick 246590 use the 49° horizontal lens, parallel and head-on drags and a low eye. The 800 × 534 source previews lack calibrated optics, speeds and loading. `tools/compare_boat.py` registers the 1280 × 720 frames with one scale, horizontal extents and one vertical rubbing-strip datum. No independent fitting of occupants or hull features. Manual edge picks are approximate to several pixels. G105 looks partly along the side and carries a different load.
- For [G105](https://www.dvidshub.net/image/7908691/mdsu-indian-navy-participate-salvex) the tube crown is 19 px high and apparent waterline 30 px low. For [G106](https://www.dvidshub.net/image/7955346/sailors-operate-rhib) the forward strip is 38 px low, top of bow 34 px low and console 26 px low. At 9.09 m/s, apparent strip rise is 2.14° against the other craft's 5.35°. The rehearsal follows the wave normal without speed-dependent trim in this revision. Investigate trim, bow sheet and spray with independent planing data. Do not fit one craft's paint, layout or loading to another.

## Reproduction and evidence

On the development machine use the [build setup](../README.md). The incremental pass rebuilt the boat with `blender/rescue.py`, refreshed both STRM packets with `tools/desktop_data.py`'s `recovery` helper, built the native and WASM pilots and effects and used `SITARA_RECOVERY_ONLY=1` for Unreal materials. Full asset and map regeneration was unnecessary.

```sh
python3 tools/quiet.py
python3 tests/launch_boat.py
python3 tests/desktop_data.py
ctest --test-dir build/native -j3 --output-on-failure
ctest --test-dir build/wasm -j2 --output-on-failure
python3 tools/desktop.py --build
SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials
python3 tools/desktop.py --rescue-test --offscreen --mute
python3 tools/desktop.py --rescue-test --offscreen --mute --low --size 1024x576
python3 tools/desktop.py --probe --offscreen --mute
python3 tools/desktop.py --probe --offscreen --mute --low --size 1024x576
npm --prefix web run build
# Against the running branch preview
(cd web && BASE=http://127.0.0.1:4175 node test/rescue.mjs)
python3 tools/compare_boat.py
```

- 70 native and 69 WebAssembly checks passed. `tests/mission.py` wrote `artifacts/boat-{early,full}` with four fresh context loads each. Both pairs of flight reports matched byte for byte. The default mission reached tick 5148587 with 28 accepted actions, 445 observations and 381 events. `tests/phase_starts.py` compared all seven starts through recovery on each pilot in `artifacts/boat-starts/`.
- 27 commanded Unreal states per quality level in `artifacts/ue/offscreen/rescue*` matched the native snapshot, scene visibility, water and actor position checks. These exercise the existing order handler. Browser automation pressed the actual controls through 31 views on each of WebGPU 1280 × 720, WebGL 2 1024 × 576, WebGPU 393 × 852 and WebGL 2 320 × 568. No reported script or console errors. `artifacts/rescue/before/` preserves the far-boat clipping, camera reversal and obscured view. `artifacts/verify/boat-hud-red.log` captured the old 255.5 px panel top at 576 px. All final landscape shots with the boat camera keep the panel below 63.5% of screen height.
- Unreal probes on both tiers passed 16 pose comparisons each. The largest of the imported bounds errors across 635 High and 587 Low sections was 0.00000545 m. The Low sky check initially used an out-of-frame 1280 px coordinate. `tests/desktop_sky.py` now samples normalized positions at 16:9 with unchanged colour thresholds. See `artifacts/verify/probe-low-red.log`.
- Tested on the development Mac. The two phone sizes are browser emulations. Actual low-end hardware, Windows, night visibility, full mechanical crew motion, direct selection of people, the 3D ship, deck equipment and physical cabin-to-deck extraction remain open. The older standalone archive was left intact.

## Night recovery

[From the response boat](http://127.0.0.1:4185/flight.html?film=boat&preroll=3) · [WebGL 2 Low](http://127.0.0.1:4185/flight.html?film=boat&preroll=3&backend=gl&quality=low) · [Research](../research/recovery.md#boat-work-light)

**29 December, browser preview**. Choose **Play**. During the nominal rehearsal, a local boat sighting occurs at tick 5109917 with the module 88 m ahead. The boat comes alongside at 5110348, roughly 9 m from the module centre. The swimmer reaches the hull at 5110433. The tow starts at 5111001, with the line taut at 5111403, roughly 18 m off. Positions and attitude are live, including roll, trim and wave height. The visible work light is an addition to this fictional vessel. It confers no new sighting or navigation ability.

One projected spotlight uses the actual optical socket and a 128² angular intensity map. Night vision, output and the camera response are estimates. High uses a 768² shadow map. Low omits those shadows. Both use a relative, linear brightness scale, inverse-square falloff and a wave-slope reflection with blue-green scatter, foam response and an approximate capsule shadow. The optical water pass uses the same cone in metres from the primary mass centre even when the sea mesh follows the boat. It has no exact occlusion by individual heads or ropes, volumetric shaft, caustics or subsurface model.

### Reproduction

Check quiet hours and peak storage. From the director checkout, use Blender 5.1.2 in background with `--factory-startup --python-exit-code 1 -P blender/rescue.py -- <new-folder>`. Check the folder with `python3 tests/launch_boat.py <new-folder>`, then suit_room.py, chest_fit.py and well_mesh.py. Stage the checked recovery GLBs and manifest under build/assets, GLBs and updated credits and research index under build/web-data. Verify with `python3 tools/web_inputs.py`. To refresh the two Unreal data packs run `PYTHONPATH=tools python3 -c "import desktop_data as d; d.recovery(d.destination)"` then `python3 tests/desktop_data.py`. Retain a separate build and offscreen test for Unreal. The browser light and ocean changes do not run there.

Start the development site on 4185. In web run `node --experimental-strip-types test/boat-beam.mjs`. Use `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/<name> node --experimental-strip-types test/film-sea.mjs` with a fresh folder. Run once against Web-21 on 4338 for the baseline. Set TIMED=1 for the timing run. Use the same BASE and ART convention for rescue.mjs and lamp-look.mjs (development server only for the hardware survey). Optional PRIOR points to the earlier GLB folder.

### Results

Evidence in `artifacts/verify`, muted headless Chrome on M4 Max. All sizes and time measurements apply to these runs.

- sea03-geometry-red failed on missing lamp anchors. sea04 passed dimensions. sea05 checked both packets. sea06-beam-red lacked the profile, then sea06-beam passed angular integration, intensity, reach and visibility gates. sea07-lit separated direct light from water response. The first image check hit a NumPy matrix product warning. The revised explicit channel sum then found the unlit bracket on the boat. Mask only the projected 245 mm radius containing that new bracket and post. Require zero brightening outside it before acquisition. sea07-lit-water-red correctly found no additional water light. sea08 added the ocean response. TypeScript passed.
- sea09-controls confirmed 45 states and 21 commands each through the gameplay route on High, Low, 393 × 852 touch and 320 × 568 touch. See sea09-near.jpg. This daylight run preceded the face revision.
- sea10-red caught the narrow first diffuser. sea11 rebuilt both meshes. Profile fit includes the beam socket, bracket, aperture and 37 trim angles. High boat length 6.9996 m, beam 2.5598 m. Low 6.9986 × 2.5543 m. Draft 0.493 m and lookout 1.655 m on both. Total recovery packages 560,574 and 199,792 triangles. sea12 checked 957 and 823 native sections, each with 70 sockets, chest registration, fitting room, well, kit and 45 browser inputs. Native data checks do not prove the running import.
- sea13 matched sea02 flight and event hashes, original source, camera and rendered poses through 11 instants per tier. `python3 -Werror tests/film_sea.py artifacts/verify/sea02 artifacts/verify/sea13 artifacts/verify/sea07-lit` isolates added scatter from direct lighting. On High, 90th-percentile luma differences within 260 mm of the swimmer's hood were 18.88, 47.40, 21.17 and 18.90 display levels over the four checks. This circle includes nearby water. No white clipping in the sample. Low repeated the initial frame exactly. High repeated with three pixels differing by one level after visiting the stern. See sea13-dual.jpg.
- sea14-reference and sea14-lamp each presented all 188 observed ticks in regular playback. Median / p95 / maximum intervals in ms for Low changed from 50.10 / 51.10 / 51.90 to 50.00 / 51.20 / 52.40. High changed from 50.20 / 51.70 / 51.90 to 50.10 / 51.70 / 51.90. These measure distinct pilot frames at 20 Hz with probe overhead, not GPU compute time.
- sea15-lamp compared sea04 against sea11. Five orthographic views each on both backends using the production finishes. See sea15-study.jpg. G159's luminous band now spans most of the rim. The flat bracket, face divisions and recessed fastener shape remain approximate. No physical low-end computer or Windows checks. Swimmer limbs still hold a fixed pose and handoff remains dim.
