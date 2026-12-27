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
