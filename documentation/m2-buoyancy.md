# M2 · Rigid water entry and uprighting

27 December 2026 · Isolated physics and integrated flight to the last metres. `ef2e02b21097b65c575581de9702d618ce05edacb3c2c059310cbef0fcee82a0`. The new water solver has not yet been connected to the flight phases at this checkpoint. See [Gaganyaan trial photographs, measurements and analogue limits](../research/recovery.md).

## Model

The [wave calculation](../simulation/src/waves.cpp) follows a tangent patch moving with the Earth. The water height, slope and particle velocity come from the same three small-amplitude wave phases and a selectable swell multiplier. An assumed local current adds horizontal drift. Contact uses the lowest point of each capsule ring in the local wave plane and the relative velocity there, including attitude rate and Earth rotation. The plane approximation ignores curvature across the hull, shallow water, breaking waves, spray and wake.

[Pressure integration](../simulation/src/hull.cpp) clips each meridian strip on the hull at the instantaneous waterline. Two Gauss points per wet length integrate linear head times local circumference and arm. The resulting pressure acts along the panel normal. An entering panel has additional one-sided drag and a shallow, incidence-sensitive pressure pulse. The normal pressure formula is a game model. Six independently filled spherical envelopes add partial-cap displacement and water drag. The [midpoint solver](../simulation/src/heave.cpp) integrates the coupled force and torque at 1.25 ms during early entry, relaxing to one midpoint step per tick after ten seconds. The hull receives no commanded levelling torque. Windage uses a reduced projected area. The stand-alone tests include a small near-inverted perturbation. Perfectly symmetric inversion may have no initial righting moment.

## Measurements

| Case | Result |
| --- | --- |
| Independent [frustum ledger](../tests/hull_profile.py) | Closed volume 18.25448 m³. A 4,702 kg released hull displaces 4.59629 m³ with its centre 0.64621 m above calm water, assuming standard gravity. Metacentric height 0.52967 m. |
| Direct integral at that depth and 0.1° heel | Equivalent supported mass 4,701.976 kg and metacentric height 0.52968 m. Fully submerged volume matches the analytic hull within 0.0000001 m³. |
| Shell support, intact reference | 1.254 m for level contact, 1.753 m at 27°. A surface velocity of ±0.8 m/s changes an 8.5 m/s downward crossing to 9.3 or 7.7 m/s. Wave gradient and vertical velocity agree with centred differences. |
| 9.1 m/s vertical, calm, no lateral velocity | 21.182 g at 0°, 4.714 g at 27°, 3.799 g at 39°. At 27° and 6 m/s it fell to 2.861 g. Whole-body model response only. |
| Double time resolution and 48 versus 24 meridians, 27° | Peak 4.702 g, tilt after five seconds 2.75° versus 2.76°. |
| 172° initial tilt, near static, calm at 55 s | No bags 118.65°, primary only 3.39°, secondary only 2.15°, both 3.55°. Separate test with waves, 168° initial and secondary only, finished at 9.01° at 45 s. |

## Regression checks

The vehicle v6 CM station is 46 mm lower through the entire simulation. The old timing assertions caught changes. The exact event checks remain. With the same input, lock was at 179043, entry at 214559, peak heating at 219582 and peak entry load at 223571. Blackout, clearance and the 7 km gate kept their previous ticks. The last two approach slowdowns moved to 231797 and 232512. Both observational sunlight edges were two ticks earlier, still 69 ticks apart in elapsed mission time. The water test preserves absolute ignition 193041. At tick 245980 the actual height is 9.37 m at 5.021085° N and 56.375048° E, 874.35 m from the preview. The inland case reached 0.76 m above the sphere at 232720, 650.5 m from its preview. Twelve cases from the actual entry states gave a maximum 365.99 m interface difference, 1,142.33 m position difference at the forecast surface and 0.77 s time difference. The atmospheric comparison with twelve independent samples differed by up to 306.08 m, 0.9001 m/s and 0.00459 MJ/m².

Checked `python3 tools/quiet.py`. Focused tests used low-priority single-worker Clang C++20 with contraction disabled, generated input from `python3 tools/scenario.py missions/gaganyaan .local/generated/sitara/data.hpp` and the same isolated harness method as the [coastline](m2-shore.md). Ran `.local/checkWater`, `.local/plunge`, `.local/plunge inverted`, `.local/mapEstimate` and `.local/canopies`. Also syntax-checked all five new translation units independently with warning errors. `python3 tests/hull_profile.py`, `python3 tests/scenario.py` and `python3 tools/check_kit.py` passed. The [scenario pack tests](../tests/scenario.py) reject a degenerate profile and nonphysical float capacity.

Against `.local/command_check` ran `tests/pointing.py`, `tests/radio_console.py`, `tests/attitude_console.py` for both epochs, `web/test/sight.mjs` with the 42 reference observations, `tests/return_profile.py` profile and warp, `tests/return_reference.py`, `tests/atmospheric.py` profile, fault and warp, `tests/entry_reference.py`, `tests/parachutes.py` normal and warp, and `tests/water_return.py`. Checked the browser exercise syntax. Its runtime remains untested.

After quiet hours run the complete matching native and WASM suites. New native filters are `ctest --test-dir build/native -R 'hull_profile|water_' --output-on-failure`. Repeat long coasts and radio edges, render registrations, all three instrument demonstrations, browser exercises, package and save parity. Replace the idealized descent end with separate hull-contact checks before accepting splashdown. Measure roll stability for varying orientations, swell, partial inflation, hard landing, tow and crew recovery.
