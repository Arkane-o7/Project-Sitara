# M2 · Planning a timed return

27 December 2026 · Development model `c2d05534b271d961838402258970cc3d8fea3050caee006995cd9b0fdf318a83`. The complete nominal pass is still a prediction. The short regional check flies from the launch pad to the water. See [location, timing and lighting evidence](../research/return.md) and the [exercise parameters](../missions/gaganyaan/mission.json).

## Choices and interlocks

The pilot uses `SI_WINDOW`, action 37, capsule target 1 in certified orbit. These commands run in the native test pilot. They are not in the packaged systems game.

| Value | Result |
| --- | --- |
| 1 | Review a feasible splash near mission day three. Search ±4 h around 259,200 s since release |
| 2 | Review the first suitable pass in the next 48 h |
| 3 | Separately approve the displayed timing. Requires power, adequate stores, no active cabin warnings and time to prepare |
| 0 | Withdraw a pending plan. If the turn has started, return to free attitude |

Review alone cannot cause ignition. The warning arrives 30 seconds before preparation. Missing approval closes the window. A timed request turns retrograde 240 seconds before ignition with finite pulses. It projects a new landing for the planned tick at preparation, pointing lock and every 20 seconds while locked. The retained proposal and refreshed review are separate. At ignition the controller checks power, cabin warnings, pointing, stores, surface, nearshore uncertainty, region and a maximum 10 km change from the approved forecast. A failed recheck leaves the module in orbit with a reason in the event stream. Cancellation before that tick prevents the burn. Commands issued on an already completed tick cannot undo a physical transition.

The [time guard](../simulation/src/session.cpp) steps down from orbital acceleration 90 seconds before preparation. It reaches 1× for the warning, turn initiation, attitude lock and last ten seconds. Between these events it allows up to 10× during turning. Existing alarm and operator interlocks remain in effect. Separate manual arm, cancellation, commit and service-release actions remain available outside a pending scheduled return.

## Forecast method

[The search](../simulation/src/opportunity.cpp) works on position and velocity copies with current mass, J2, rotating atmosphere, wind and drag. A ten-second RK4 coast projects a complete sample trajectory onto the local orbital frame to bracket likely close approaches. Refine each promising pass with finite burn, service release, entry, drag, deployment, terrain and coastline, correcting time using angular rate over the rotating surface. Keep a feasible 50 ms tick near each local minimum. The first option favours time proximity, the second the earliest opportunity. The angular screen is approximate. Very narrow, grazing or discontinuous windows can be missed. The forecast omits future crew actions, resource use and pulse expenditure. These are integrated only in the real flight.

| Sample | Result |
| --- | --- |
| Near three days | At certification, predicted ignition 5,053,356, splash MET 70.9018 h near 14.63914° N 72.04551° E, 16.25 km from the training centre. Ten- and five-second coast samples chose the same tick |
| Earlier opportunity | Predicted ignition 2,922,655 and splash MET 41.3133 h near 15.76192° N 71.63035° E. Still inside the illustrative region at 145.98 km |
| Short exercise | An independent search around 5.02° N 56.37° E found ignition 193038. The live capsule reached the water at tick 245995, 874.5 m and 0.546 s from the prediction. It used the same turn and timing controller |
| Manual control | Preserved the early manual return from tick 193041. The live impact at tick 245999 differed from the final estimate by 876.3 m and 0.611 s. Restoring in a separate process reproduced the floating state and save |
| Faults | Rejected preflight, wrong role, target, value, duplicate and unpowered approval. Withheld ignition on expiration, cancellation, loss of bus or excessive shift. The inland search, a depleted service supply and an already armed vehicle yielded no usable opportunity |

## Reproduction and open work

During quiet hours ran low-priority single-worker checks against the source and generated inputs in the isolated harness from [the relief work](m2-terrain.md). The planner uses a reduced numerical prediction. No three-day live coast, client launches or rendering were performed here. Ran `.local/timedSlot`, `.local/entrySensitivity` with and without `variants` and `tests/return_window.py` selection with restore and guards. Also ran `tests/homeward.py --native .local/command_check --control --restore --output .local/proofs`, the return warp check, `tests/forecast.py`, `tests/scenario.py`, the brief check and separate Clang syntax checks. The timing tests caught a premature preview referenced to the beginning of the turn. The updated version projects ahead to the accepted burn tick instead.

After quiet hours rebuild both pilots. Run `ctest --test-dir build/native -R 'return_window|window_api' --output-on-failure` and `python3 tests/return_window.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore`. For the actual long flight run `python3 tests/homeward.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore --output artifacts/homeward`. Repeat with `--control` for a deliberately remote manual landing. Check schedule rejections, lighting, accelerated approach, delayed blackout and the event log in both clients. Ship staging, signal, recovery, crew extraction, scene construction and rendered comparisons are still pending.
