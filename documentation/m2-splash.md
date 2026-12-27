# M2 · From first hull contact to an upright capsule

27 December 2026 · Development model `70f1e8fd1ecc5db7401c18491dbd82b4a4dfa9eecaad6418127bad9e1a623d83`. This is an off-target training flight through the command interface. Both client displays, the nominal three-day sequence and interactive Navy recovery still need work.

The [terrain follow-up](m2-terrain.md) supersedes the inland timing and corrects the incoming specific-force field, which previously read zero at water contact.

## Contact and flotation

[Contact](../simulation/src/splash.cpp) searches the last 50 ms of flight for the first wet point on the rotating hull. It uses cubic Hermite translation, normalized linear attitude interpolation and the same time-dependent water plane as the [pressure solver](m2-buoyancy.md). The remaining fraction of the tick advances the floating body. `sea.strike` saves the instant, pose, local point, normal and lateral speeds relative to the moving water, tilt, location, chart confidence and incoming load. The discrete event uses the first tick at or after contact. Unknown or changing chart class fails explicitly. Inland contact is a failed recovery. At this revision land still follows the spherical datum without relief.

Only lines attached to the crew module release at splash. The discarded cover keeps descending under its own pair of parachutes. [Loose assemblies](../simulation/src/adrift.cpp) continue in air, lose projected area after release and advect with the sampled water velocity on contact. Fabric collapse and point flotation are approximations. There is no snagging or hydrodynamic interaction between separate parts. Loose nodes finish their air tick before cutaway.

[Trial imagery and sources](../research/recovery.md) support two sets of three uprighting floats. The [timing, valve and stability assumptions](../missions/gaganyaan/water.json) are illustrative. Primary inflation starts two seconds after splash if the cabin bus is powered. Each healthy bag fills smoothly in five seconds. A shortfall requests the six-second secondary bank. A tilt over 45° after 15 seconds can also call for it. Power is needed to fire a valve. Once opened, it continues inflating. The pilot can command either bank from the first tick after splash. Five continuous seconds at up to 20° tilt and below 0.45 rad/s qualify a stable attitude. More than 35° for one second removes the qualification. Time stays at 1× for at least 20 seconds, during instability and through pending or active primary and active secondary inflation. The limit then rises to 10×. Life support and battery use continue.

| Action | Actor and target | Value and window |
| --- | --- | --- |
| `SI_SWELL` 34 | Instructor 5, range 3 | 0–3 times the wave amplitude, in orbit or returning before local sea acquisition at 2.8 km |
| `SI_FLOAT_FAULT` 35 | Instructor 5, capsule 1 | Once before impact from orbit onward. Bits 0–2 block primary valves, bits 3–5 secondary valves |
| `SI_INFLATE` 36 | Pilot 1, capsule 1 | 1 primary, 2 secondary, after splash with power and an uncommanded bank |

An approach faster than 18 m/s along the water normal fails the exercise outside the pressure model's useful range. This is a simulation limit with no human injury interpretation. The incoming load remains visible. The unsupported impact force and water peak load are null.

## Measured flights

| Check | Observation |
| --- | --- |
| Inland ignition 180000 | Ground contact at tick 232718, 18.1763° N 16.9862° E, centre 1.6804 m above the sphere. Normal speed 8.5621 m/s. No buoyancy |
| Ocean ignition 193041 | Contact at 12299.91276128 s on tick 245999, 5.0211° N 56.3750° E. Wave −0.128 m, centre 1.55419 m. Normal 8.5244 m/s, lateral 3.3640 m/s, tilt 26.926° |
| Pressure step refinement | Same contact tick. Peak specific force 4.969 g and 4.970 g. At 45 s the tilt was 4.101° and 4.118°. Mains in water, two taut lines still supporting the cover above 1.5 km |
| Healthy valves | Primary started 246039, half full 246089, complete 246139. Upright 246234, 10× limit 246399. Seek, live and fresh process restores before impact and during inflation reproduced snapshots and final save |
| Three jammed primaries, triple swell | Backup requested at 246139 and complete 120 ticks later. Still unstable at 246700 with a 1× cap |
| Calm sea | Touch 245998. Pilot fired secondaries at 246000 before automatic primary start at 246038. A separate power interruption prevented firing until power returned |
| Both banks jammed | All fills stayed zero. Rewind to before the fault preserved the impact sample and allowed normal inflation |
| Three failed mains | Impact around 99 m/s. Explicit hard-water failure and no computed water load |

## Reproduce and scope

Checked quiet hours and used small, low-priority single-worker checks with the isolated harness described in [the coastline tests](m2-shore.md). Ran `.local/landing` and `.local/canopies`. The latter continues the free suspension calculation in isolation below four metres to retain the existing one-metre convergence comparison. The complete flight now stops at the actual hull contact above that level.

Ran `python3 tests/splash.py --native .local/command_check --case CASE --restore` separately for `normal`, `missed`, `impact`, `valves`, `manual`, `guards` and `branch`. Also ran `tests/parachutes.py` normal with restore, `tests/water_return.py` and separate Clang warning-as-error syntax checks of splash, adrift, flight, suspension, session and serialization.

Once quiet hours expire, rebuild both pilots. Run `ctest --test-dir build/native -R 'touchdown|splash_api' --output-on-failure` and `python3 tests/splash.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore`. Recheck earlier phase limits, long coasts, communications, saves and both client views. None of the new interactive or rendered water behaviour has been verified in a client.
