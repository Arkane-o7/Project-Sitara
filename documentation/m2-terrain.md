# M2 · Surface height in the return loop

27 December 2026 · Development model `e2d69b67dc06b56d24f2b824e826433acb17c7d1f48482af09d5d0ca5bdfbe8c`. The [previous flight](m2-splash.md) used a sphere on land. The two control flights remain deliberately short. [Sources, data rights, filter comparison and datum limits](../research/earth.md) cover A10, A12–14 and A29–34.

## How it works

The [height pack](../tools/elevation.py) is 1,675,979 bytes. It contains an ice-surface ETOPO1 grid thinned to ¼° with a shared tile for zero values, a two-arcsecond inland exercise patch and one-arcsecond SHAR patch. The [lookup](../simulation/src/elevation.cpp) interpolates these on the sphere and blends at local boundaries. Heights below sea level clamp to zero. The [shore chart](m2-shore.md) decides between a land candidate and the wave field.

At low altitude the forecast and physical flight use the same relief. The [hull solver](../simulation/src/splash.cpp) estimates the local tangent with centred differences over ten metres. It searches the last step for the actual surface crossing at the capsule's lowest projected hull point. Inland contact fails the ocean recovery. The landing estimate still uses the reduced centre trajectory. The final descent rate limits use clearance over the local grade or mean sea level. The earlier 7 km and 2.5 km geometric altitude gates still use the sphere. `terrain` reports chart class, near-shore warning, level and centre height below 8 km in entry and descent. `sea.water` reports the local wave-relative values at sea. It is absent over land.

The global samples can miss high peaks and small landforms. They are suitable for a coarse estimate of a missed arrival. The map omits geoid corrections, ground deformation, detailed water boundaries, waves against a shore and elevation of detached debris contacts. The current launch-site renderer uses its own mesh. Matching terrain rendering and level transitions elsewhere is pending.

## Evidence

| Check | Observed result |
| --- | --- |
| Global lookup | 5,000 random points within 10⁻⁶ m of direct netCDF interpolation by SciPy. C++ seam, poles, padding, both pad grades, known grid nodes and invalid-input tests passed |
| Initial 5 × 5 median against a separate GLO-30 surface | 3,192 points on each side of 17° E. Median absolute differences 7.47 and 6.62 m, p95 14.87 and 12.39 m |
| Final 11 × 11 lower quartile | Western comparison median 3.24 m, p95 7.06 m, max 11.69 m. Eastern validation median 2.79 m, p95 5.82 m, max 9.29 m |
| Early ignition 180000 | Terrain 361.54 m versus GLO-30 356.16 m. Time 11594.035710 s, tick 231881, 41.86 s earlier than on the sphere. Tilt relative to the slope 24.34°, incoming normal 8.798 m/s. Ground failure with the centre 1.640 m above grade |
| Preview from commitment | Predicted level 347.15 m at 18.173333° N 16.992380° E. Actual 18.176548° N 16.987278° E. About 648 m away and 0.047 s earlier. The unusually close time is not a general precision bound |
| Descent | Rate fell to 5× at 399.84 m clearance on tick 230989 and to 1× at 89.70 m on tick 231681. Three, two and one main canopy gave 8.716, 10.653 and 14.984 m/s vertical speeds at ten metres above ground |
| Independent suspension calculation to one metre above grade | Halving the step moved the endpoint by 4 mm. Peak-load difference 0.0008 g. Ground contact itself is checked separately |
| Ocean ignition 193041 | Unchanged tick 245999, 8.5244 m/s normal. Forty-five seconds later 4.101° tilt. Backup and unpowered cases require a full suite rerun |

A separate regression showed `sea.strike.approachLoad` read back its own default zero during the transition to water. Save the last specific force in air before setting the wet flag or releasing the lines. Both normal and failed-mains tests now check the field. The unsupported pressure impulse in a hard-water failure remains unavailable.

## Checks and reproduction

Checked `python3 tools/quiet.py` and used the [isolated native method](m2-shore.md) with `.local/elevation.o` alongside `.local/shore.o`. Ran `python3 tools/elevation.py --cached`, generated the embedded data, then ran `.local/levels`, `.local/landing`, `.local/canopies` and `.local/dropElevation`. Used `python3 tests/elevation_reference.py .local/levels --blocks .local/demTile .local/demTile17` with two public reference blocks. Scenario tests, the starter kit check and individual Clang warning-as-error syntax checks passed.

Ran `tests/return_profile.py` profile and `tests/return_reference.py`, `tests/parachutes.py` normal with restore and warp, `tests/water_return.py` and `tests/splash.py` normal, missed and impact with restore against `.local/command_check`. The independent entry calculation still differed by 342.97 m from the live burn. The inland regression ticks now reflect moving the ground up. The original descent-speed, forecast, timing and convergence tolerances still apply.

An ordinary build verifies and embeds the committed pack offline. Optional fresh comparison requires NumPy and SciPy. Run `python3 tools/elevation.py --rebuild` then `python3 tests/elevation_reference.py build/native/elevation_test --copernicus`. These commands fetch only data inputs or measurement samples. The reference blocks are excluded from the delivered pack. After quiet hours rebuild and run the matching native and browser pilots, corridor, full descent, time, recovery, visual and save tests.
