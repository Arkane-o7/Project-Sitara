# M2 · Well deck

27 December 2026 · `86d7d2ef39b253399cf141794e7cb3f0012cdeef8a93daff0cb41e2358379e70`. [Scale and references](../research/recovery.md) · [parameters](../missions/gaganyaan/well.json) · [tow](m2-tow.md). This is a provisional exercise in the shared core. It has been checked with a native command client.

## Working the gate

On the recovery desk use `SI_WELL`, action 46, actor 7, vessel target 6. The bit for a currently available command in `recovery.well.allowed` is `1 << (value - 1)`. Position is local east, north and up relative to the middle of the north-facing stern at still water level. Each queue, order and transition travels with the save.

| Value | Order | Condition and effect |
| --- | --- | --- |
| 1 | Transfer line | Upright and in sight after the tow. Remove the tow load and clear the boat to the side opposite the observed offset. The capsule keeps its position and velocity. |
| 2 | Haul or resume | Wait for the boat to move clear. Pull on the bridle with one winch and four guides. |
| 3 | Ease | Release tension progressively. The module keeps drifting and can leave the exercise area. |
| 4 | Latch | Three steady seconds within the capture volume with low tilt and low relative speed. Centre the CM with compliant restraints and release the lines. Enter `secured`. |
| 5 | Close | One-way closure over 18 s, only after securing. |
| 6 | Drain | Sealed stern. Pump at an estimated 5.5 m³/s. Wait for four seconds of verified support, stow the locators and enter `deck`. |

[Winches](../simulation/src/winch.cpp) allocate the desired horizontal force over the current pull directions with bounded nonnegative tensions. Actuation responds over finite time. Stretch uses the inverse of the [elastic curve](m2-tow.md). The CM receives both force and moment. The moored ship is treated as a fixed support. Cabin demand, drifts, illumination and Earth rotation keep evolving. Excess travel and contact with the stern are explicit failed exits.

[The fixture](../simulation/src/well.cpp) uses six unilateral spring and damper contacts against the lower hull, horizontal restraints and angular damping. Incoming waves and current taper toward sheltered water, with a gradient term in the transition. The contained water budget accounts for submerged hull, collar and bag displacement. Six substeps per tick during restraint resolve the load transfer. The shell and pressure system continue moving while supported. No ship slosh, dynamic ballast, elastic deformation, pumps or rails modelled individually. Keep the class dimensions and the separate trial photographs distinct.

## Checks

During quiet hours ran low-priority single-worker checks with the current C++ sources, unchanged low-level library and local chart objects. After rebuilding use `ctest --test-dir build/native -R 'well_deck|well_api' --output-on-failure`. Run `python3 tests/well.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore` for cross-engine checks.

- [C++](../simulation/tests/well.cpp), `.local/wellCheck`. Ordering haul as soon as the boat clears gave fixture readiness 167.40 s after handoff, minimum clearance during approach 0.82 m and peak line 1,906 N. Waiting 120 seconds before handoff changed these to 145.15 s, 0.88 m and 2,623 N. Both reached dry support after 237.25 s of dewatering, with no displacement left and 46.34 kN on the fixture.
- [Command tests](../tests/well.py), `python3 tests/well.py --native .local/command_check --case CASE --restore` for `entry`, `empty`, `ease`, `adrift` and `guards` individually. Transferred at 272939 and hauled 25 s later. Stern crossing 275268, alignment 276470, latch 276639, closed 276999, initial support 278292 and deck 281744. Removed 1,283.026 m³. Water balance was within one litre at the sampled ticks. During the 27 s easing case the capsule drifted and the crossing moved to 275607. With no haul, drift exceeded the 120 m cross-track bound at 283448. A branch after handoff succeeded. Saved pre-crossing, during pump-out and after failure. The capsule had approximately +502 Pa cabin pressure difference on the dry deck.
- Separate syntax checks of both new source files and the session and snapshot changes passed. `python3 tests/scenario.py` checked pack bounds. Pending full engine tests, long flight, comparison to matched views, cabin opening and crew exit. No release or client verification implied.
