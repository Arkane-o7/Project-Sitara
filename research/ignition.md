# Starting the core in flight

Aarambh 01 is an uncrewed Hangar experiment. It shares Aaroh 01's parts. It holds back the liquid engines for 111 seconds. Changing this setting affects actual thrust, fuel depletion, mass and the pitch cue. The Gaganyaan rehearsal keeps its separate motor history and flight software.

## Timing evidence and limits

The [ISRO launcher overview, G24](https://www.isro.gov.in/ISRO_EN/GSLVmk3_CON.html) places L110 ignition at a nominal 41.5 km. The [M1 flight sequence, G25, p. 3](https://www.isro.gov.in/media_isro/pdf/GSLVMkIII_M1.pdf#page=3) lists T+110.84 at 43.939 km, then strap-on separation at T+131.30 at 61.995 km. The [M2 table, X59, p. 4](https://www.isro.gov.in/media_isro/pdf/Missions/LVM3/LVM3M2OneWebBrochure.pdf#page=4) lists T+111 at 42.696 km and separation at T+130.2. Two independent flights support a late overlap. Both sequences describe conventional launchers. Neither establishes the timing of a crewed mission.

With the fictional two-stage probe at 7200 s and a 111 s delay, read the core directly at the closest physics ticks. The predicted heights miss both missions low. At T+110.85 the centre is at 34.081 km, 9.858 km below the M1 number. At T+111 it reaches 34.203 km, 8.493 km below M2. At T+131.30 it is at 52.241 km and each solid still carries 5.564 t of propellant. The Hangar drops empty boosters at 135 s and 55.823 km. Repeat with `shop build 0 2 2 1 2 100 2 1 100 light 111`, `shop clock 7200`, `shop go` and successive `shop step` counts 2217, 3, 384, 22 and 74.

The same motor timing cannot reproduce flight altitudes across different masses, thrust curves, launch azimuths and guidance. This sandbox uses the [modular vehicle model](workshop.md), including constant solid flow, estimated nozzle losses, a simplified atmosphere and no ignition ramp or chilldown. It flies freely. No fit to a reference altitude or status override. A more faithful motor profile needs a separate calibration and a migration path for saved flights.

## Try a different start

A build string without a suffix fires the liquid engines at liftoff as before. With two or four boosters, append `light N` for a whole second from 1 through 135, or `light -1` to require a pilot command. `shop ignite` cancels any remaining wait and enables the core for the next integration step. It requires positive liquid power. A jump to the next decision stops before the scheduled start or at a manual reminder at 111 seconds. The reminder never fires the engine. The snapshots distinguish a scheduled tick, an actual first propellant draw and the throttle lever.

The bench computes pad thrust from enabled engines only. Its ideal vacuum estimate integrates solids alone, overlapping engines and the remaining serial burns. For a pilot command it assumes starting at booster burnout. For the in-flight comparison, `shop trial N F` flies an isolated copy with guidance, automatic staging and full requested power to insertion, loss or 1,200 seconds. N may be 0 for simultaneous ignition. With −1 the pilot never commands ignition. F selects the solo epoch (0) or current programme clock (1). Neither advances any live craft. No timer or intervention is logged from the comparison. A vehicle that cannot lift stays on the bench.

| Start | End of trial | Peak load | Ideal current-stage reserve at insertion |
| --- | ---: | ---: | ---: |
| Liftoff | 633.80 s | 5.83 g | 4,497 m/s |
| 60 s | 679.30 s | 4.99 g | 4,561 m/s |
| 111 s | 742.05 s | 4.99 g | 4,364 m/s |
| 135 s | 772.60 s | 3.91 g | 4,279 m/s |
| Omit | Breakup at 374.90 s | 3.91 g | — |

The values apply only to the stated design. The no-start trajectory reaches 107.189 km and returns into dense air. The existing structural check runs before translation on the failing step. At tick 7498 the next attempted step detects the loss. Replaying the preview therefore uses the reported step count, 7499, for this case. Compare the full position, velocity, orientation, fuel, separated hardware and trace with `python3 tests/ignition_trial.py --wasm build/wasm/pilot.mjs`. Run `python3 tests/core_ignition.py --wasm build/wasm/pilot.mjs` for a second calculation of the vacuum estimate, failure to lift, power interlocks, cue timing, early override, omission and concurrent flight.
