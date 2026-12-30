# Recovery lighting and first use

[Bring the crew aboard](http://127.0.0.1:4185/flight.html) · [Controls](m2-return-interface.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 4 → Enter**. Transfer to ship, haul in and latch the fixture. Close the gate, drain the well and equalize pressure. Open the hatch, choose the seats in any order and wait for each transfer. **F8** opens replay. **F** at the title still launches HLVM3.

## What changed

The work lamp and cool fill have fixed slots once the boat's beam is off inside the well. Their power remains zero until the physical platform arrives. Their pose follows that platform. The cabin lamps can likewise remain registered at zero power. The powered cabin and open hatch still determine their actual illumination. This keeps the lights on every new suit and handrail from recompiling when the player opens the hatch. The contact pass now declares the linear sRGB colour space already used for the normal HDR buffer.

These changes do not modify commands, power telemetry, the flight model or physical interlocks. The lights are the same art-directed reconstructions as before. See [the recovery evidence](../research/recovery.md) and [transfer logic](m2-egress.md).

## Reproduce

Check quiet hours in both checkouts. Forecast from main, including Unreal and Movies. With the matching two pilots, Vite running above and a fresh output stem, run from the development checkout.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs \
  --restore orbit entry afloat recovered --output artifacts/verify/review-roundtrip
cd web
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/review-well node --experimental-strip-types test/well-cost.mjs
ART=../artifacts/verify/review-live node --experimental-strip-types test/well-live.mjs
ART=../artifacts/verify/review-cuts node --experimental-strip-types test/flight-crew-cuts.mjs
FLIGHT=../artifacts/verify/review-roundtrip/native ART=../artifacts/verify/review-return \
  ONLY=gpu,gl,tiny node --experimental-strip-types test/return.mjs
node --experimental-strip-types test/boat-beam.mjs
node_modules/.bin/tsc --noEmit
```

The well test uses a fresh headless browser page per backend at 1280 × 720, the normal phase chooser, live worker, visible orders and explicit time steps. It counts pipeline creation on WebGPU and program linking on WebGL 2. These are different APIs. Compare counts within each row. The stern sample includes startup and both occupied cabin views. The clock samples include simulation work. A WebGPU queue wait measures elapsed time until submitted work completes. The WebGL path has no such timer. Readback is separate.

| 30 December · M4 Max | Whole run | Moving platform | Dry deck | Open hatch |
| --- | ---: | ---: | ---: | ---: |
| WebGPU High | 203 → 127 | 16 → 1 | 45 → 28 | 40 → 0 |
| WebGL 2 Low | 142 → 93 | 13 → 1 | 24 → 24 | 37 → 0 |

In `artifacts/verify/well01-well-cost` the hatch order spent 419 ms in the step and submission and 11437 ms waiting for WebGPU. The corresponding `well07-well-cost` sample took 25 and 7 ms. WebGL 2 went from 5912 to 19 ms for the step and submission. Driver caches may be warm on repeat visits. Use creation counts to check the architectural change. Do not extrapolate these durations to a cold device or a minimum configuration. The first well lighting set, suit geometry and shadows can still be expensive.

Compared nine pairs of screenshots per backend. Seventeen PNGs were byte-identical. The last WebGPU frame differed at one pixel by one code value. The final cabin comparison is in `well07-crew.jpg`. After the old reference failed on the newly added lunar and cirrus fields, `well08-roundtrip` regenerated the reference with both pilots. Both agreed through four loads, 381 events and all three transfers. `well08-return` repeated the return, replay and log in High and Low, and the final load on a 320 × 568 layout. The last transfer ended at tick 5146158. This is the standard mission, with orbital duties. [Career](career.md) uses the player's own path.

`well11-well-live` exercised the ordinary browser clock and real buttons from ship practice. Each backend accepted all ten orders, including a pause and resume after the hatch opened, and assisted right, left and centre in turn. Both restored the exact terminal state on leaving replay. High finished at tick 5146217 and Low at 5146282. The operator clicked as soon as controls became available, so the input times differed. See `well11-crew.jpg` for the paused and final views. This check covers interaction after the change. It cannot rule out a hitch on an untested driver.
