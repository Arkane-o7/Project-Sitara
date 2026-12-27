# Response craft under way · Recovery pack 4

Try `python3 tools/desktop.py --mute` from the prepared development checkout or use the browser preview. Press **P**, **6**, **Enter**, then **N → Recovery team → Launch and follow**. Close the panel, use **1** for real time and drag to a low side view. Slow the boat with **N → Speed limit**. The bow settles and the spray fades before the swimmer enters the water.

## Evidence and limits

- At tick 246590 the actual short-flight snapshot reports 9.0917 m/s over ground, 9.1425 m/s forward relative to the water, 3.6442° trim and 0.0772 m heave. At matched drift, tick 249685, the same quantities are 0.3012 m/s, 0.5758 m/s, 0° and 0 m. The wake now uses positive through-water speed. Waves still move the stopped boat. [Reference, scaling and limits](../research/recovery.md).
- In `artifacts/rescue/comparison/G106.jpg` the registered strip rise of the live craft is now 5.69° against 5.35° on the other boat. Forward strip, upper bow and console residuals are −4.1, −4.1 and −2.2 px in the 800 × 534 working image. Compare the [prior run](m2-boat-view.md) and `artifacts/pretrim/rescue/`. The manual picks are only accurate to a few pixels. These results test apparent profile at one speed. No claim of measured full-scale trim.
- The G105 check now uses a more oblique bow angle with the boat at rest, tick 246479. The tube crown sits 10 px high and the apparent waterline 22 px low. Loading, perspective and wave phase remain uncertain. This changed camera is unsuitable for isolating the effect of trim.
- Original ballistic spray starts at the chines and drive. Its positions come from a repeatable time function and current motion. Droplet count and soft edges differ by tier. A first pass in `artifacts/trim-initial/` showed diamonds on enlarged desktop views. Short tapered streaks and fading patches replaced them. No secondary water forces, high-frequency impact loads or full seakeeping solution. The world still needs the physical ship, indoor lighting, extraction and night review.

## Verification

Recovery pack revision 4 changes the scenario checksum to `1e1f8197…`. Keep previous recordings with their matching builds. The start validator correctly refused revision 3 after the model changed. Ran the uninterrupted routes under the new revision and checked the command streams, stop conditions and all event times before using those starts. In both routes every event kind and tick stayed fixed. The largest event-value changes were fixture support, about 0.0092 N on the main run and 0.0166 N on the early one.

Use [the reconstruction checks](m2-boat-view.md) with fresh mission reports. The commands below assume the native and WASM targets, assets, desktop module and web preview are up to date.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/trim-full
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --exercise --restore orbit entry afloat recovered --output artifacts/trim-early
python3 tests/phase_starts.py --pilot build/native/pilot --day artifacts/trim-full --short artifacts/trim-early --output artifacts/trim-starts/native
python3 tests/phase_starts.py --pilot build/wasm/pilot.mjs --day artifacts/trim-full --short artifacts/trim-early --output artifacts/trim-starts/wasm
# With the older artifacts/boat-full and boat-early recordings available
python3 tests/phase_starts.py --pilot build/native/pilot --starts --incompatible artifacts/boat-early/native/recovered.sitara artifacts/boat-full/native/recovered.sitara
python3 tools/desktop.py --title-test --offscreen --mute
python3 tools/desktop.py --title-test --offscreen --mute --low --size 1024x576
(cd web && REF=../artifacts/trim-starts/native ART=../artifacts/trim-starts/web BASE=http://127.0.0.1:4175 node test/starts.mjs)
```

Observed on the development Mac on 27 December 2026.

- `artifacts/verify/trim-*.log` and `artifacts/trim-{full,early,starts}` include both pilots, four fresh restores per route and seven resumed starts each. Flight reports match byte for byte across targets. Both ordinary and streamed loading of each older file returned incompatible, leaving a boarded live session intact. Invalid grid and non-neutral slow-speed inputs are rejected. Corrected the initial validator's misidentified lift field. Reran all 70 native and 69 WebAssembly checks successfully.
- Both Unreal tiers matched 27 recovery captures and 70 title captures each. A first Low validation rejected an earlier library fingerprint after a concurrent rebuild. Rebuilt the client and repeated both tiers against the final library. `artifacts/ue/offscreen/{rescue*,title*}` and `artifacts/verify/trim-stale-library.log`.
- Tested the 31-view desk exercise on both desktop and both portrait web configurations. Captured extra head-on and side views in both desktop browsers. Verified the start cards against the flight references on WebGPU and WebGL 2, including portrait and short landscape. `artifacts/verify/web-{rescue,trim-starts}.log` and `artifacts/rescue/web/`. No Windows or physical low-end measurement.
