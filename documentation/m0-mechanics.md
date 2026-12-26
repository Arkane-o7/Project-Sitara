# Native mechanics review · 2026-12-27

Checkpoint “Validate the rehearsal packs and integrate rotating rigid bodies”. Apple M4 Max, Clang 21, CMake Release, no renderer. The browser inspection build is unchanged.

## Reproduce

```sh
cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native -j4
ctest --test-dir build/native --output-on-failure
python3 tools/check_kit.py
```

The new tests failed first with the missing generator and missing mechanics header. After implementing both and correcting the generated include path, all three suites passed. The brief check passed with 41 decisions and 41 sources. The generated input is at `build/native/generated/sitara/data.hpp`. Regenerate it from the five files in [the rehearsal](../missions/gaganyaan/). It carries a SHA-256 digest of canonicalized inputs. Physical calculations use SI. The pack compiler converts source degrees to radians.

## Pass

- [Scenario test](../tests/scenario.py) checks the build pack and eight invalid versions, preserving the last good file. The reference brief fixes crew, vehicle, pad, acceptance and defaults. The mass estimate closes to the published 640 t headline, leaving 234 t attached on depleting only the two solids in a synthetic test.
- [Mechanics](../simulation/tests/mechanics.cpp) checks a rotating point at the SLP, both poles, longitude wrap, handedness, a 20,000-step torque-free run, a driven rotation and nine synthetic releases at 0, 2 and 5 m/s. Normalized linear and angular momentum errors are below 1e−9. The booster pair leaves together. Rates are in body axes. Unit quaternions rotate into inertial coordinates.
- [Atmosphere](../simulation/src/air.cpp) uses dry lapse layers up to 86 km, then exponential interpolation between sparse pressure and density samples. Compared the scans of [Table I, printed pages 68–73](https://ntrs.nasa.gov/citations/19770009539) with the implementation. Corrected the 180 km density from 5.464 to 5.194 × 10⁻¹⁰ kg/m³ and the 800 km pressure from 1.36 to 1.7036 × 10⁻⁸ Pa, among other values. Added regression points and a separate interpolation check at 378 km within 3%. Local reference under `research/local/flight/` is excluded. No acoustic channels above 86 km.

## Limits and next test

[Source register](../RESEARCH.md) G04, G05, G12, G18–G21 and P01–P04. The 640 t total and site coordinates have direct references. Internal mass distribution, individual burn laws, G1 performance, mission epoch, winds and local heights are assumptions. Ranges in each file are loading constraints, not confidence intervals. The model uses a spherical datum, mean rotation, symmetric uniform inertias, a static upper atmosphere and optional J2. It does not resolve slosh, asymmetric boosters, solar weather or ellipsoidal heights. Verify variable-mass flight, stability, sensitivity, save continuity and both clients separately. Desktop and WASM runs are still untested.
