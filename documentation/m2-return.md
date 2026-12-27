# M2 · Finite deboost and free crew module

27 December 2026 · Source checkpoint in `feature/crew-loop`. Model `ed6d1e6f9241ef2d8ed65d6db92913cfb237eb8934c839531ae4f3729aa93ca1`. [Sources and open assumptions](../research/return.md). The saved-flight identity changes because the crew fuel account is now explicit. Earlier packages and reference pilots remain separate. No new client build here.

[The diameter correction](m2-inertia.md) supersedes the measurements below for subsequent builds. Keep this record with its source version.

## Rehearsal semantics

From certified orbit, the crew can command action 29 on the capsule. The clock, actor, target, vehicle configuration, power, pointing, inventory and sequence matter.

| Value | Effect |
| ---: | --- |
| 1 | Arm return, preview a finite burn and turn the real vehicle retrograde. Withhold ignition during the turn. At lock refresh the prediction and slow to real time for review. Update the estimate every 20 simulated seconds. |
| 0 | Before commitment, cancel and coast. The turn has spent actual propellant. |
| 2 | Check present state and fuel again. Five service engines apply thrust along the moving body axis. The service attitude jets draw from that tank too. Cutoff follows measured orbital energy and angular momentum. A two-degree pointing loss, power interruption, timeout or exhausted supply terminates this attempt with a cause. |
| 3 | After the burn and below 200 km on the descending leg, release SM early. Otherwise the rehearsal releases it at 170 km. Track the separate body and use CM stores. A restored bus rearms the heat-shield controller during the independent approach. |

The [preview](../simulation/src/return.cpp) integrates a copy with J2, ideal attitude, variable mass, explicit recoil and automatic separation. Its position is the **entry interface**, distinct from the later water landing. The live spacecraft flies the 20 Hz feedback loop, including RCS quantization, rotating air and drag. Both use current mass and measured state. Main impulse uses the time integral of acceleration, separate from changing inertial speed under gravity. The [command trace](../tests/return_profile.py) also checks the warning interval near every change.

## Observations during quiet hours

- The original test failed to compile with no return command. The focused C++ check then passed automatic and manual release, cancellation, insufficient fuel both before and after a turn, power loss during a burn, a pointing upset, CM bus loss and restoration. The immediate-after-lock case burned 481.10 s and 342.631 kg for 136.30 m/s of main-engine velocity increment. Entry was 1727.85 s from ignition, or 1246.75 s from cutoff. Relative speed 7420.6 m/s, inertial flight-path angle −1.960°, shield error 0.126°. Half steps gave the same entry tick and position within 0.1 m. Manual release near 195 km advanced entry by one tick.
- At manual release the total mass was unchanged. Centre shift was below 10⁻⁸ m, residual centre velocity below 10⁻¹⁰ m/s, normalized angular momentum residual below 10⁻⁶ and the energy increment agreed with the assumed separation impulse to within 10⁻⁶ J. Shield control consumed 0.086 kg to the interface. These are checks on the mechanics of an approximate release.
- The separate pilot case commanded ignition at tick 180000. Rate controls slowed before cutoff at 189622, release at 210867 and interface at 214560. The preview was refreshed at commitment. Independent DOP853 differed from the ideal preview duration by 6.4 microseconds. The live entry differed from that ideal by 0.0271 s and 267.94 m. Propagating independently from the actual split with drag gave differences of 0.000046 m and 0.00000101 m/s at the entry tick. These figures describe integration and the selected models. They give no flight accuracy claim.
- The immediate exercise crosses 120 km at 21.75932° N, 9.97862° W and 7860.026 m/s inertial. This is unsuitable for the planned recovery. A time-of-flight and landing window model is needed. A successful entry crossing alone earns no recovery.
- Invalid inputs left state unchanged. Pilot seek and live return matched the saved states. Individual re-runs from 185000, 210867 and 214560 reproduced the entry save. The pointing test, 35 radio reference states, 42 attitude states, instrument checks, malformed input tests and offline brief checks passed. The source index contains 136 records.

## Reproduce

Only isolated, single-worker checks ran during the hold. The local one-translation-unit harness in `.local` used this tree's changed sources and the existing static library for unchanged dependencies. Its generated inputs came from `python3 tools/scenario.py missions/gaganyaan .local/generated/sitara/data.hpp`. These files stay local. The following names describe the equivalent paths in a standard build, still due.

```sh
python3 tools/quiet.py
python3 tests/scenario.py
python3 tools/check_kit.py
build/native/return_test
python3 tests/return_profile.py --native build/native/pilot --case profile --out .local/entry.json
python3 tests/return_reference.py .local/entry.json
python3 tests/return_profile.py --native build/native/pilot --case guards
python3 tests/return_profile.py --native build/native/pilot --case warp
python3 tests/pointing.py build/native/pilot
python3 tests/radio_console.py --native build/native/pilot
python3 tests/attitude_console.py --native build/native/pilot --frames > .local/observations.json
node --experimental-strip-types web/test/sight.mjs < .local/observations.json
```

Actual local paths for those two executables were `.local/entrycheck` and `.local/command_check`. After quiet hours run ordinary CMake and CTest for native and WASM and `python3 tests/return_profile.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore`. Check timing at multiple launch epochs and burn settings. The longer arc, heat and loading, signal blackout, parachutes, water impact, flotation, Navy control, visual presentation and crew controls still need implementation and client tests.
