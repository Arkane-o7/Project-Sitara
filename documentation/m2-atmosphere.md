# M2 · Atmospheric flight to the canopy window

27 December 2026 · Model `db9a2dcee68fadb2b82d96c1fd270002805b2698cd666903d35c36ee4fdd689f` in `feature/crew-loop`. Shared C++ source and isolated checks only. The [installed systems build](m2-systems.md) predates these changes. [Evidence for entry and descent](../research/return.md) and the [versioned assumptions](../missions/gaganyaan/entry.json) distinguish published data from game design.

## What can be controlled

Continue the [early return exercise](m2-return.md) through the descending 120 km interface. At tick 214560 the pilot can request a signed bank from −90 to +90 degrees. Example `cmd 214560 7 1 1 31 -60`. This commands attitude. The actual angle, measured incidence, lift, trajectory, consumed propellant and heating evolve separately. Without power, a shield target or remaining gas the command is unavailable. The rehearsal closes the adjustment above the lower atmosphere at 35 km. This limit and all guidance are original exercise design.

A separate branch may use `cmd 210967 7 5 1 30 .05` to reduce the remaining energy budget to 5% before entry. The instructor can introduce the fault once during certified orbit, after cutoff or between service release and entry. The unresolved vehicle thermal capacity is represented by a scenario budget. Breach ends the flight with an explicit cause. Flight commands, controller inputs and user-facing text for the new client panels still need integration.

## Forces, heating and signal

- [Aerodynamics](../simulation/src/entry.cpp) use the crew frontal area, a provisional drag table and a lift component normal to air-relative velocity. High above the continuum model the calculation uses the high-speed end of the curve and the Mach display remains absent. The separate crew body now uses Cd 1.26 during approach. The first entry step adds lift. Reference drag assumes the broad shield is forward. Large angle and tumble aerodynamics, pitch instability and surface pressure distributions are unresolved.
- In the lifting arc, the guidance frame banks around the incoming air direction and requests 11.3° trim. The incidence request fades at low Mach. A weathercock moment, lower pitch and yaw damping near Mach 1.1, changing airflow and propellant-limited thruster couples evolve together. The actual body axis determines the direction and magnitude of lift, reaching L/D 0.2 at trim. The nominal comparison uses zero bank for an interpretable full-lift case. No agency bank schedule or stability derivative is assumed.
- The cold-wall estimate in W/m² is 0.000174153 × √(density / effective nose radius) × airspeed³, reduced between Mach 5 and 3 and inactive below Mach 3. The 5.1 m radius is a spherical equivalent from a 1.75 m half-width and 0.309 m sag in the [authoring model](../blender/cabin.py). Its central region is flat and the shoulder rounded. Neither geometry nor this scalar estimates local ablation accurately.
- The surface is one illustrative 34 kJ/(m² K) layer. Cooling uses the fourth-power difference to a fixed 260 K background, emissivity 0.85 and [P32](https://physics.nist.gov/cgi-bin/cuu/Value?sigma%7Csearch_for=stefan+boltzmann). The incident energy integral, independent of cooling, consumes an assumed 220 MJ/m² margin. The fraction left is a training indicator. No material thickness, heat transfer through the cabin, radiation from the shock layer or personnel exposure is claimed.
- The blackout proxy needs both incident flux above 40 kW/m² and speed above 3 km/s. Reacquisition becomes possible below 85% of either threshold. Frequency, local ionization, antenna orientation and link budgets are unknown. The electrical radio, geometric horizon and decoded carrier remain separate. The two ground paths drop in-flight transmissions. A crew reply or ground request can be queued. Rate limits slow the simulation before the two edges, near shield exhaustion and below 9 km. No light or sound result is implied.

## Results

The [header-level check](../simulation/tests/entry.cpp) failed before the entry functions existed. At 45 km and 6000 m/s the revised model gave Cd 1.2468, L/D 0.2000, flux 738.62 kW/m² and a 1.086 K rise in 0.05 s. Quarter density halves heating and quarters aerodynamic force. Halving speed gives one eighth the flux at hypersonic speeds. Reversing bank reverses lift. Trim torque, angular damping, vacuum and cooling checks passed.

For ignition at world tick 180000, the new approach crosses the interface at 7859.984 m/s inertial and −1.958471°. Independent post-release errors were 0.000041 m and 0.00000102 m/s. Live and ideal crossing positions differed by 194.63 m. The twelve-case maximum was 421.24 m. [Earlier timings](m2-inertia.md) are retained for comparison.

| Bank demand | Separation to 7 km | Peak g | Peak kW/m² | Total MJ/m² | Blackout s | Distance from initial orbital plane, signed km |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| −60° | 691.40 s | 4.507 | 465.11 | 72.97 | 264.05 | −60.2 |
| −30° | 764.40 s | 3.333 | 431.36 | 80.73 | 320.40 | −40.3 |
| 0° | 794.50 s | 3.212 | 420.08 | 83.94 | 344.95 | 18.9 |
| +30° | 764.75 s | 3.328 | 431.30 | 80.75 | 320.60 | 75.1 |
| +45° | 731.35 s | 3.587 | 445.43 | 77.18 | 293.75 | 87.8 |
| +60° | 691.80 s | 4.495 | 465.01 | 72.99 | 264.20 | 87.9 |
| +75° | 652.05 s | 6.185 | 489.15 | 68.91 | 238.65 | 78.6 |
| +90° | 616.90 s | 8.395 | 516.07 | 65.37 | 219.25 | 65.7 |

[G75](https://www.isro.gov.in/System_Demonstration_Model_test.html) used a 650 s ground demonstration. Matching this with a +75° bank almost doubles the peak load relative to lift up. That does not establish the flown profile. The −60° pilot exercise measured −60.16° after 107 s, giving a lower crossing near 18.34° N 12.99° E. The straight test arrived near 18.18° N 16.99° E. Both miss the intended recovery. The eventual itinerary must use the rotation of Earth and an actual descent prediction.

Varying density or drag separately by ±25% gave terminal approach speeds of 132 to 170 m/s. The largest effect on integrated heat was drag, 74.64 to 97.62 MJ/m² versus 83.45 to 84.54 MJ/m² for density. At zero bank the peak surface estimate was 1544 K, peak dynamic pressure 13.15 kPa and remaining CM gas 48.537 kg.

## Numerical and gameplay checks

- Halving the dynamics step retained the same 7 km crossing tick. Errors were 43.615 m, 0.0002 g and 0.00088 MJ/m². [Initial gates](../simulation/tests/descent.cpp) are 100 m, 0.5 s, 0.01 g and 0.1% in integrated heat. The absolute displacement allowance is smaller than one second of final descent, and accommodates changes in binary jet firing. Tighter convergence and a broader envelope remain to be checked.
- [Independent rotating-frame integration](../tests/entry_reference.py) uses Earth-fixed rather than inertial coordinates, rounded P04 base pressures, ideal immediate trim, no jet fuel decrement and an adaptive DOP853 solver. Its largest discrepancies across twelve snapshots were 218.89 m, 0.8952 m/s and 0.00490 MJ/m² against comparison limits of 1 km, 2.5 m/s and 1%. This measures agreement of the approximations and implementations. No actual flight data were available for these loads.
- [Pilot test](../tests/atmospheric.py) measured loss at 216495, peak flux at 219583, clearance at 223394 and peak g at 223572. The session reduced time acceleration before both carrier edges and the canopy window. A [separate fixture](../simulation/tests/plasma.cpp) over Sriharikota had line of sight during plasma loss, invalidated packets in both receiver paths and allowed new data and the queued call through after reducing airspeed. The early return itself is over Africa with no visible station at blackout onset.
- The 5% fault consumed 11.008 MJ/m² at tick 218164 and terminated at 73127 m. The initial terminal reading incorrectly lost lift. Keeping the actual force in the failure snapshot fixed the discrepancy. The fault, healthy counterfactual, mid-blackout restore, live return, pre-injection rewind, branch, rejected commands and restored branch save passed. The 35-state orbital radio trace and earlier return guards, timings and pulse tests passed.

## Reproduce

Quiet hours still apply. As in the [return check](m2-return.md), these used source-only local single-worker harnesses. The normal-build equivalents below are for after the hold. Substitute `.local/aero`, `.local/fall`, `.local/plasma`, `.local/sweepNow`, `.local/returnNow` and `.local/command_check` for the six executables for the local checks. The five atmospheric cases ran individually with `--case`. Use `--restore` for profile and fault.

```sh
python3 tools/quiet.py
python3 tests/scenario.py
python3 tools/check_kit.py
build/native/entry_test
build/native/descent
build/native/descent variants
build/native/plasma
build/native/corridor
build/native/return_test
python3 tests/return_profile.py --native build/native/pilot --case profile --out .local/entryAero.json
python3 tests/return_reference.py .local/entryAero.json
python3 tests/return_profile.py --native build/native/pilot --case warp
python3 tests/return_profile.py --native build/native/pilot --case guards
python3 tests/radio_console.py --native build/native/pilot
python3 tests/atmospheric.py --native build/native/pilot --restore --profile-out .local/hot.json
python3 tests/entry_reference.py .local/hot.json
```

Rebuild the portable pilot and repeat with `--wasm build/wasm/pilot.mjs`. Check desktop and web behaviour after implementing the flight panels. Chute physics, water contact, Navy recovery and the continuous mission are open. Attitude, cloud and material appearance require live inspection. Further work includes high-incidence and thermal damage effects, a landing forecast distinct from the existing ballistic map, qualification of the longer arc and a meaningful officer response to a disrupted link.
