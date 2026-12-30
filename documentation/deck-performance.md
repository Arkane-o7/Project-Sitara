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

## On the access arm

[Board the capsule](http://127.0.0.1:4185/flight.html?arm=1) · [Full procedure](m1-ingress.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Begin mission**, hold **W** to the hatch and use **O** to open both covers. When the passage clears press **F** to board, **B** to buckle and **O** to seal. **Enter** confirms readiness. The same procedure qualifies for the second exercise in **Career**.

In `target04-career` the command to open the hatch took 17.568 s including a WebGPU wait. To isolate the cost, start with the live approach at tick 709 and walk for three seconds. Repeat the shots in the same reduced-motion test at 1280 × 720. Use the setup above and run the following from web.

```sh
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/review-arm node --experimental-strip-types test/boarding-cost.mjs
```

Opening the pressure shell brought up the two cabin lamps. The old renderer rebuilt the materials for the entire arm, tower and visible launcher. An initial fix reserved the lamps on the walk and both port sources in the cockpit but still rebuilt the cockpit when the landscape disappeared. The seated view now omits the tower work spots once inside. The arm's local illumination still reaches the hatch during boarding. This estimates shielding by the cabin, without tracing rays through the hardware. [Cabin construction and lights](../research/cabin.md) remain illustrative.

| 30 December · M4 Max | Whole walk | Release covers | Switch to seat | Seal |
| --- | ---: | ---: | ---: | ---: |
| High pipelines | 187 → 107 | 60 → 0 | 27 → 27 | 18 → 0 |
| Low program links | 146 → 79 | 50 → 0 | 24 → 24 | 15 → 0 |

Use `sill01-boarding-cost`, `sill02-boarding-cost`, `sill03-cost`, `sill04-cost` and `sill05-pairs.log` in the crew verification folder. The same-tick WebGPU step and wait fell from 453 + 7288 ms to 21 + 8 ms at release and from 63 + 4523 ms to 3 + 7 ms at seal. The first switch to the seat still cost 115 + 6732 ms on this run, up from 128 + 725 ms in the earlier sample. Driver caches affect those values. The counts include first use and newly visible parts.

Fifteen of eighteen PNG pairs matched exactly. The other three differed by at most one channel value. Compare `sill05-gl.jpg` and `sill05-gpu.jpg`. This does not cover every camera angle or device. Full motion on entry, career reloads and low-end hardware need separate checks.
