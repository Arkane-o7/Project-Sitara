# M0 · Ideal two-body propagation · 2026-12-27

**Checkpoint** Implement the native ideal orbit and independently verify the full trace. Q06, Q08, Q09, Q39, Q40. macOS 27.3 arm64, M4 Max 36 GB, Apple Clang 21, CMake 4.2.3, Release. No renderer. The fixture is deterministic with no random inputs.

From the root use [the native commands](../README.md). The Python harness supplies initial position and velocity, GM, radius and event boundaries as SI numbers to the standalone C++ executable. Expected states never enter the solver. Each row contains inertial state, time, specific energy, periapsis relative to the fixture sphere and predicted intersection. The ideal point mass continues mathematically inside the sphere in the negative test to check actual crossing. This is not the game's contact model.

| Check | Measurement | Result |
| --- | --- | --- |
| Before implementation | CMake failed on absent solver and CLI, archived in `artifacts/m0/red.log` | Expected failure |
| RK4 with one second grid, split at quarter and final times | 5,556 rows, quarter errors 1.891e−7 m and 3.277e−10 m/s. Closure 1.496e−6 m and 1.702e−9 m/s. Max fractional energy error 6.4615e−15 | Pass |
| Half step | 11,110 rows, quarter 1.997e−8 m and 2.573e−11 m/s. Closure 7.900e−7 m and 8.054e−10 m/s. Max fractional energy error 2.154e−14 | Pass |
| 90% speed | Periapsis −1,764,446.981513 m and actual intersection | Pass |
| Headless repeat, 30, 60 and 144 Hz presentation budgets | Byte-identical CSV across five runs | Pass |
| Full scenario, ABI, browser, UE and rendering | Separate work. No ascent or player build claimed | Untested |

Run `python3 tests/orbit.py build/native/orbit --trace artifacts/m0/orbit.csv` to repeat. See [fixture](../tests/fixtures/circular_orbit.json) and [physics budgets](../QUALITY_STANDARDS.md). First SDK bootstrap failed with Python 3.9 on a match statement. A newer local Python is required for emsdk 7.0.5. The kit and numeric harness still run on Python 3.9.
