# From the high bay to the launch team

28 December 2026 · M2 · feature/pad-readiness · ground 3 · 62b83e90

## Starts that run the earlier work

**Prepare launch** on the title screen opens a three-entry list with A. P still selects the eight flight entries. These controls are implemented in both clients and await runtime checks. Use the previous verified launch in the [README](../README.md) until both players have been rebuilt.

| Entry | Pilot ID | Tick | Last prerequisite | Action still required |
| --- | --- | --- | --- | --- |
| Vehicle assembly | 9 | 0 | High bay entered with the first booster seated | Review the second booster |
| Rollout | 10 | 17700 | Escape system seated | Check the bay doors |
| Propellant loading | 11 | 340542 | Empty transporter withdrawn | Connect the services |

`si_prepare_start` executes the normal commands in a candidate session. Only the second and third entries delegate preceding work. Each stops before approval of its first task. All three have an empty cabin, engineering authority and the unopened T−60 count. The clock in the ground view measures elapsed preparation. The [model and assumptions](m2-carrier.md) apply throughout. The first checkpoint starts at the final vertical approach of the second booster. The earlier manufacturing and transfer moves are outside the current simulation.

## Operating the equipment

- Enter checks the current job. Enter again starts it. While equipment is working, Enter or H holds or resumes. A moving transporter must brake. Pump hold allows cryogenic evaporation. Space pauses the simulation.
- D hands over the remainder of this phase or takes back manual control. Each new phase stops for the player. The last inspection hands the vehicle to the flight crew.
- 1, 2 and 3 request 1×, 10× and 1000×. The clock slows at transitions. 4, 5 and 6 set a manual actuator, speed ceiling or pump to 25%, 50% or 100%. These change the actual progress of work.
- On the Mac controller use the bottom face button for the primary order, left face button to delegate, D-pad up and down for requested time rate and left and right for manual equipment settings. The right menu button pauses. Physical controller verification is pending.
- I opens the inspector. F5 saves, F6 opens events and F8 opens replay. Ground controls are unavailable during review. The web client guards queued actions by step, command sequence, action and value. It rejects outdated presses instead of operating the next job.

The simulator sends four readings and the permitted orders with each active step. The job interlocks are checked both when describing an order and at execution. Reversing travel has negative speed. Stop distance is the current speed squared divided by twice the braking magnitude. Lift readings report the position of the pedestal above its seated elevation. Tank readings distinguish delivery from retained mass. The rehearsal uses estimated ground procedures, timing and equipment schedules.

## Verification during the local hold

Only small, single-worker checks ran. The isolated pilot was linked against the existing native library with the affected source files recompiled. This did not update any installed build. Local evidence is under `artifacts/verify`.

| Test | Observed result | Local evidence |
| --- | --- | --- |
| `tests/yard_starts.py` | The original eight-entry pilot failed. All three new entries matched the uninterrupted command stream, events, state and save byte for byte. Cancellation preserved the other session. Each restored route reached crew handover at 620242 and boarded all three seats. | `ground-starter-red.log`, `works-test.log`, `works/native/{9,10,11}.json` |
| `simulation/tests/session.cpp` and `tests/phase_starts.py` guards | Zero-tick desktop slice, acquisition exactly once, isolation, invalid entry 12, lock, premature adoption, cancellation and damaged input passed. | `session-result.log`, `works-guard.log` |
| `tests/yard_panel.py` | The new test first found no panel. It then exposed an order rejection at tick 310910. A stationary pedestal check was also testing the empty carrier. Once the rams are fully below the anchored deck, handoff now succeeds at 0.025 m/s with unchanged speed, poses and retreat. Role, pause and manual settings passed. | `ground-panel-red.log`, `withdraw-blocked.log`, `ground-panel.log` |
| `tests/yard.py` through preparation and `simulation/tests/readiness.cpp` | Manual and delegated releases each reached tick 620242. With holds the clock reached 626247, 142022.360 kg delivered, 22.360 kg lost and 142000 kg retained. Local readiness unit reached ascent. | `ground-panel-path.log`, `readiness-result.log` |
| `tests/ground_panel.cpp` and `tests/return_panel.cpp` | Controller steps and 180 in-bounds desktop button positions at 15 dimensions passed. Existing return layout checks passed. This is geometry only. | `ground-grid.log`, `ground-return-grid-test.log` |
| `tests/yard_scene.py` and `web/test/work-orders.mjs` | All 17 jobs in 44 genuine snapshots. The shortcut test checked 152 enabled selections and rejected stale choices. Single-worker TypeScript passed. | `yard-scene.json`, `work-orders.log`, `ts-ground.log` |

After the hold, rebuild native and WebAssembly together. Use the normal desktop and web builds in the README. Repeat the full ground and named-flight regressions from [the earlier verification](m2-yard.md). Run these checks on each pilot, replacing the pilot path and output folder as appropriate.

```sh
python3 tests/yard_starts.py build/native/pilot --output artifacts/cleared/ground/native
python3 tests/yard_panel.py build/native/pilot
python3 tests/yard_scene.py build/native/pilot --assets build/assets --output artifacts/verify/yard-scene.json
node --experimental-strip-types web/test/work-orders.mjs artifacts/verify/yard-scene.json
```

The live interfaces, equipment cameras, labels, clearances, pointer and controller routes, runtime saving and replay, browser layout and sound remain open. The old exports still need the [wheel contact verification](m2-carrier.md). No new visual acceptance, packaging, hardware or performance claim here.
