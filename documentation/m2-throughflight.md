# M2 · Running a flight from the first seat to the last handover

27 December 2026. Development core only. [Short exercise](../tests/mission.py) and [phase controls](../tests/return_desk.py). Data model `09905b60`.

## What is under test

The driver asks the pilot to stop at an event or a change in permitted speed. Every event must belong to the tick actually returned. It requests 1,000× before release and checks the effective rate, not the requested setting. The duration of each operation is up to the core. No predicted position, event recording or crew state is written into the simulation. All changes go through the same command boundary as a player.

Two routes share the approach and recovery logic. The short exercise chooses the training vessel at the pad and a manual ignition at tick 193041. The nominal route plans from the certified orbital state, sends the recovery vessel, handles a radio exchange at the next pass and holds the right window on a sunlit point. A second check of the predicted landing is required at the scheduled ignition. Both routes require the actual receiver and flotation state, boat motion, line loading, well clearance, pressure equalization and three separate receipts. The driver waits on each live interlock, with a finite test deadline that fails if an expected condition never arrives.

For the verified day-three run and updated short exercise on the new integrator see [flight agreement](m2-flight-agreement.md).

## Initial results

Quiet-hours checks used the current core in the same single-worker isolated probe as [the handover tests](m2-egress.md). Ran `python3 tests/mission.py --native .local/command_check --exercise --restore NAME` with one bookmark at a time. Orbit, entry and afloat resumed separately before adding the panel data. The recovered bookmark passed afterwards. Each process recreated the exact final save and complete event log. The continuous exercise also rewound to all three earlier points and returned to live without changing the result. Raw local evidence for the panel run is in `.local/desk/native/flight.json` beside the four command saves. Recreate it with `--output .local/desk`. Each fresh load currently re-integrates from the initial command, which can be slow for long coasts.

| Bookmark | Tick | Elapsed hours | Mass, kg | Events |
| --- | ---: | ---: | ---: | ---: |
| Orbit | 176437 | 2.4338 | 7938.655 | 36 |
| Entry | 227759 | 3.1467 | 4999.907 | 51 |
| Afloat | 245999 | 3.4000 | 4700.504 | 102 |
| Recovered | 282475 | 3.9066 | 4483.474 | 154 |

21 accepted commands, 205 observations and 20 critical events at 1×. Reaching recovery 45.8 seconds ahead of the [fixed-time exercise](m2-egress.md) reflects different orders and response times. The capsule struck water near 5.02109° N, 56.37502° E. The immediate pre-burn estimate missed by 876.3 m and 0.611 s. The short landing is outside the nominal mission region.

## Shared panel data

The first test failed because a manual burn could not be requested on the panel. The core now presents a role-specific title, guidance, exactly six measured or computed readings and a list of actions. Boolean eligibility covers the current panel and the authority checks are repeated on receipt. Estimates and absent measurements have distinct representations. For a dial, `step` is nonzero and the panel provides bounds and the starting value. Confirmation in the clients is required for the marked settings. The control boundaries remain live while the player looks at the panel.

All three `python3 tests/return_desk.py --native .local/command_check --case NAME` checks passed. `plan` tested nominal approval, a live ground report, a sunlit observation at 7.49193° N, 50.17282° E, a station change, pause, cancellation and manual preparation. The observation used 0.5582 kg of jet propellant by the time of the sample. This test stopped before the multi-day coast. `water` covered bank, blackout, locator switching, boat heading, throttle and automatic tracking. `deck` followed the tow into the dry fixture and switched to the next occupied seat. The short flight required the enabled option corresponding to each deorbit and recovery action.

## Remaining checks

Run `python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/through` for the nominal route, and add `--exercise` with a separate output directory for the diagnostic route. Run `python3 tests/return_desk.py --native build/native/pilot --wasm build/wasm/pilot.mjs`. Compare both pilots and check player access, labels, limits, confirmations, replay, visuals and performance on both clients. The input model, panels, automatic checks and player are separate verification steps.
