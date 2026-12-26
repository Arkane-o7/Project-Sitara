# Native rehearsal from restraint to one revolution

2026-12-27 · checkpoint “Fly a staged rehearsal from Sriharikota through an unpowered revolution”. Headless on Apple M4 Max, Clang 21, Release. No visual client or crew procedure acceptance in this test.

## Reproduction

```sh
cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native -j6
ctest --test-dir build/native --output-on-failure
python3 tests/ascent.py build/native/ascent artifacts/flight
python3 tests/sensitivity.py build/native/ascent > artifacts/flight/sweep.csv
```

The black-box test failed initially because the executable was absent. The first flight (`artifacts/flight/first.csv`, superseded data) lost altitude and hit the sphere at T+648.25 s. Tuning changed the estimated steering programme. Subsequent flights that entered the band and fell out during coast prompted inclusion of the mean radial J2 term in the speed target. A half-step study first found 422 m of divergence. Evaluating thrust pressure and body moments at mid-step reduced that to 0.363 m. No maneuver assigns a desired velocity or moves the vehicle to an orbit.

## Reference check

The reference register is [here](../RESEARCH.md). Corrected the previous pack's attribution of thrust and duration to the M6 brochure. That document gives load and mission events. The [LPSC L110 section](https://www.lpsc.gov.in/propulsionsystems.html) pairs 1.692 MN with 194 s and 110 t. The [IPRC FAQ](https://www.iprc.gov.in/iprcquestion.html) quotes 1.6 MN. Use the high-thrust set together for now. C32 uses the 32 t family loading and 22 tonne-force rating, with no C25 operating data. Real HS200 testing informs duration and loading. Flow shape, dry-mass split, ignition timing, pitch, drag, inertias, moment limits and engine losses remain estimates. The programmed inclination is not a published trajectory.

| Event | Rehearsal time / altitude / inertial speed | [M1 Chandrayaan-2 p. 3](https://www.isro.gov.in/media_isro/pdf/GSLVMkIII_M1.pdf) | [M6 BlueBird p. 3](https://www.isro.gov.in/media_isro/pdf/LVM3M6/LVM3M6_Brochure_201225.pdf) |
| --- | --- | --- | --- |
| Start L110 | 108 s / 40.71 km / 1.566 km/s | 110.84 / 43.939 / 1.745 | 105.98 / 45.133 / 1.56 |
| Drop boosters | 136 s / 66.62 km / 2.013 km/s | 131.30 / 61.995 / 1.956 | 132.46 / 73.203 / 1.85 |
| Release L110 | 302 s / 181.27 km / 4.590 km/s | 308.82 / 170.783 / 4.610 | 301.96 / 261.620 / 3.56 |

These conventional missions had different hardware and targets. Disagreement is substantial at late staging. The simulation is low on altitude at core startup relative to both. G24 gives a general 41.5 km nominal start. The two earlier missions inform an envelope, with no claim that HLVM3 would follow either. Use the rehearsal's spherical acceptance altitude throughout.

## Results

All five native suites pass. `artifacts/flight/` contains CSV and event logs for each trial.

- **Nominal.** At 20 Hz, every available force drives integrated motion. The pad rotates at 451.832 m/s. The initial 640 t vehicle reaches 32.635 kPa peak dynamic pressure and 3.447 g peak proper acceleration. Independent tracks persist after separation. Upper cutoff at T+815.35 s leaves 6,889 kg in the stage. Separation at 818.35 s gives a 176.84 × 410.06 km transfer. A 2.2 kN service burn from 2989.65 to 3216.60 s leaves 1138.37 kg. Qualification at 8757.05 s follows 5540.45 s of engine-off coast. At that point 392.318 × 408.220 km, 21.911°.
- **Independent check.** [The reader](../tests/ascent.py) derives apsides from energy and squared angular momentum and sums angles between successive position samples. Over 1.000001 turns, its sampled apsides remain within 389.347–410.915 km. The simulation checks every tick. A second run matched every CSV byte. A 30 s hold released at world second 90. The [ground test](../simulation/tests/ground.cpp) also exercises an inhibited poll, scrub, arm clearance and independent stage trajectories.
- **Resolution.** With 25 ms primary substeps on the same 50 ms event grid the order and all event timestamps matched. The test limits position differences to 5 cm through upper cutoff and 1 m thereafter, velocity to 1 mm/s, keeping the integration error small compared with transport budgets. Measured maxima 0.3629 m and 0.000412 m/s. The detached models use 50 ms steps in both tests.
- **Failure.** At 550 s a forced upper cutoff leaves an intersecting trajectory and the simulator terminates that attempt. A second deliberately steep test with cutoff at 680 s crosses 400 km, reaches 421.77 km and still fails for surface intersection.
- **Sensitivity.** Drag multipliers 0.75 and 1.25, density 0.9 and 1.1, zero wind and disabled J2 all reached the specified band. No drag missed it. Multiplying launch thrust by 0.99 or 1.01 with unchanged flow and pitch also missed. These are deliberate sensitivity cases. Prediction and adaptive steering remain open.

## Limits

The model uses uniform cylinders, a constrained moment servo, fixed inertial launch plane, estimated symmetric flow, a conservative impulse model and averaged tumbling drag for spent stages. It omits flexible modes, trim propellant, detailed aerodynamic moments, slosh and moving liquid centroids. Detached attitude is constant-rate. Surface contact ends tracking within a tick. Guidance uses estimated angles, a specific energy cutoff, osculating time to apoapsis and an averaged J2 circular-speed correction. Hardware uncertainty dominates the demonstrated numerical error. The pad and checklist booleans are minimal inputs. Desktop, live browser, cadence through the command boundary, save, crew, abort and return are still open.
