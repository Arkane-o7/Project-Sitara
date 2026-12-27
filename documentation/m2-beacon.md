# M2 · Locating the capsule

27 December 2026 · Development model `b3c136844413874a5bb09bbb47f1e1c2d79ba9a9b0d535708e7348b80f16ab04`. [Trial sources and assumptions](../research/recovery.md) · [parameters](../missions/gaganyaan/recovery.json) · [timed deboost](m2-window.md). Focused native checks only. The packaged game predates the recovery desk.

## How to run the exercise

With a matching native pilot, run `python3 tests/locator.py --native build/native/pilot --restore`. Select `--case signals` for a power interruption, `faults` for three outcomes from one entry, `missed` for the distant vessel or `guards` for a late switch-on. A rebuilt web pilot can join with `--wasm build/wasm/pilot.mjs`. The commands are also available individually.

| Who | Command | Result |
| --- | --- | --- |
| Instructor 5, range 3 | `SI_STATION` 40 before countdown | 1 starts near the short sea exercise, 0 returns to the nominal station |
| Instructor 5, capsule 1 | `SI_AID_FAULT` 39 from orbit through float | 1 disables position, 2 disables visible light, 3 opens both circuits. Single injection. |
| Pilot 1, capsule 1 | `SI_AIDS` 38 after splashdown | Choose 0 off, 1 position, 2 light or 3 both. Setting 0 before automatic operation inhibits it. |

The ship starts 1.8 km south of its exercise centre. Approving a window or committing a manual deboost proposes a station the same distance south of predicted splash. The ship follows a tick-rounded triangular or trapezoidal speed curve up to 6 m/s on a great-circle leg. A moving ship must finish its previous leg. The proposal needs time to arrive two minutes early and an open-sea route. The solver checks the [coast mask](m2-shore.md) at intervals up to 1 km and rejects near-shore samples. This coarse exercise guard cannot resolve all small islands, shoals or obstacles. The ship holds position after arrival. The schedule can be cancelled, clearing the prediction and preserving vessel motion. Approval does not guarantee a pickup.

## What the ship knows

The recovery desk must use `recovery` reports. The observer and simulator separately have the exact trajectory. `estimate` is the deboost forecast with a 10 km initial allowance. `optical` and `radio` carry a position estimate, epoch, receipt tick, range from the ship, true bearing and growing search radius. `best` selects the smallest available radius. Older reports stay at their observed coordinates while uncertainty grows by 1.5 m/s. Dates use 20 Hz ticks. A forecast can refer to the future. A transmitted radio report cannot appear before receipt.

Assumed operations start three seconds after splashdown. A light pulse lasts 150 ms every two seconds. Radio samples run every four seconds and reach the ship 450 ms later. The two selected, intact devices add 12 W and 18 W average load to the capsule bus. The main voice circuit is independent. A switch-off preserves a packet in flight. The solver checks the emitter height above the wave, the geometric horizon to an 18 m receiver and illustrative 3.2 km optical and 12 km radio cutoffs. Angular extinction, antenna pattern, weather, GNSS geometry and nearby wave occlusion remain unresolved. An optical observation has an assumed error radius of 5% of distance, at least 20 m. A radio observation uses 20 m. The direction and magnitude of each displacement depend on the scenario seed and sample time.

The rate guard covers initial contact, the one-minute caution and the last five seconds before the ten-minute missed-contact deadline. These are exercise objectives. No inference about crew survival follows from a missed search.

## Verification

During the owner's quiet hours, ran single-worker Clang checks using the current model and sources with the unchanged local chart objects and low-level library. Normal build targets for later verification are `sea_locator`, `locator_api`, `return_window` and `window_api`.

- [C++ checks](../simulation/tests/locator.cpp), `.local/locCheck`. Rejected a path across Sri Lanka with two wet endpoints and a leg with insufficient time. An attempted reversal at 67 s first failed the check, then preserved the original motion after correction. Checked speed and displacement each tick. Paired flights matched the extra energy draw within 0.01 J. The default Flight seed gave a 12.15 m displacement at the second radio report, below 20 m. Both circuits failed in another run. The battery kept draining up to the missed-contact exit.
- [Command checks](../tests/locator.py), `python3 tests/locator.py --native .local/command_check --case CASE --restore` for all four cases individually. The short deployment travelled 1,399.54 m from tick 193041 to 199507. Splash was 245999. Light acquired at 246059 and radio at 246068, after cutting bus power at 246060. The first pilot fix was 7.54 m from the transmission point. The uncertainty radius grew from 20.675 to 58.175 m in 25 s. Restoring a save during delivery gave identical results. Two independent failures and an undamaged sibling survived rewind. The remote case issued a caution at 247199 and failed at 257999. Late manual operation in the local case obtained optical contact at 247239.
- The same pilot passed both `tests/return_window.py` cases with restore, `tests/splash.py --case normal --restore` and `tests/homeward.py --control --restore`. Verified cancellation removes the estimate while maintaining speed and position. The manual control restored its saved afloat state. `python3 tests/scenario.py` checked field validation including timing.
- Pending full native and WASM integration, nominal continuous flight, independent sea observations, boat physics, tow, extraction, visual assets, controls, sound and performance. No browser, editor, GPU, packaging or audio checks during this hold.
