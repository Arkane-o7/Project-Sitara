# Moonlight during the rehearsal

The vehicle reaches the Indian Ocean at night on the rehearsal clock. Watch the collar, the envelope of the parachutes, the flotation bags and the waves from the [entry controls](../documentation/entry-piloting.md). The Moon supplies a direction and a relative intensity. This pass does not draw a lunar disc or change the accelerations of the vehicle.

## Starting data and independent checks

Use NASA JPL [Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) P60 and its [observer API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), target 301, DE441. All times in this note are UTC. The following links request the tabular measurements used on 29 December 2026.

- [Initial short arc](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%27301%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&EPHEM_TYPE=%27OBSERVER%27&CENTER=%27500%40399%27&START_TIME=%272026-12-27%2000%3A20%27&STOP_TIME=%272026-12-27%2000%3A30%27&STEP_SIZE=%275%20m%27&QUANTITIES=%272%2C10%2C20%27&ANG_FORMAT=%27DEG%27&RANGE_UNITS=%27KM%27&CSV_FORMAT=%27YES%27&EXTRA_PREC=%27YES%27) at the geocentre. The 27 December 00:25 apparent right ascension of 139.441268417°, declination of 16.173548413° and range of 363277.15739 km give the starting vector. Difference the positions at 00:20 and 00:30 over 600 s for velocity. The target radius in each header is 1737.4 km.
- [Held-out geocentre samples](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%27301%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&EPHEM_TYPE=%27OBSERVER%27&CENTER=%27500%40399%27&START_TIME=%272026-12-27%2000%3A00%27&STOP_TIME=%272026-12-31%2000%3A01%27&STEP_SIZE=%276%20h%27&QUANTITIES=%272%2C10%2C20%27&ANG_FORMAT=%27DEG%27&RANGE_UNITS=%27KM%27&CSV_FORMAT=%27YES%27&EXTRA_PREC=%27YES%27) at six-hour intervals using observer quantities 2, 10 and 20. The tests reserve five times after initialization. The comparison uses the apparent equator and equinox of date.
- [Recovery target](https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND=%27301%27&MAKE_EPHEM=%27YES%27&OBJ_DATA=%27NO%27&EPHEM_TYPE=%27OBSERVER%27&CENTER=%27coord%40399%27&COORD_TYPE=%27GEODETIC%27&SITE_COORD=%2772%2C14.5%2C0%27&START_TIME=%272026-12-29%2022%3A20%27&STOP_TIME=%272026-12-30%2000%3A21%27&STEP_SIZE=%2710%20m%27&QUANTITIES=%274%2C10%2C20%27&ANG_FORMAT=%27DEG%27&RANGE_UNITS=%27KM%27&CSV_FORMAT=%27YES%27&EXTRA_PREC=%27YES%27) with quantities 4, 10 and 20 at 72° east, 14.5° north, zero altitude, airless. This is a separate line-of-sight check. At 23:20 on 29 December Horizons gives azimuth 133.77904°, elevation 66.09783°, range 374249.40 km and illuminated fraction 58.47078%. The simulated azimuth is 133.77531° and elevation 66.09187°. An off-target landing sees a different sky. The renderer uses the actual camera position.

The original local tables are in artifacts/reference/moon in the crew checkout. No network request runs in the game. [Mechanics tests](../simulation/tests/mechanics.cpp) contain the comparison samples.

| Time after epoch (s) | Direction error (°) | Range error (km) | Illuminated fraction error (percentage points) |
| ---: | ---: | ---: | ---: |
| 20100 | 0.00001 | −0.16 | −0.0037 |
| 84900 | 0.00031 | −2.78 | −0.0038 |
| 171300 | 0.00142 | −10.96 | −0.0041 |
| 257700 | 0.00349 | −23.82 | −0.0049 |
| 344100 | 0.00660 | −40.51 | −0.0066 |

## Approximation

[The C++ model](../simulation/src/lunar.cpp) uses the flight's inertial basis fixed at the epoch Greenwich meridian, the existing spherical Earth and solar models, and the [JPL parameters](https://ssd.jpl.nasa.gov/astro_par.html) P01. Integrate the geocentric state with Earth and Moon mass plus differential solar gravity. Compute each read from a deterministic six-hour RK4 boundary. The last fractional step uses the requested world time. The dot product of the directions from the Moon toward the Sun and toward Earth gives the cosine of phase angle. Add one and divide by two for the geocentric illuminated fraction.

An apparent short arc, the existing sidereal clock, approximated solar ephemeris and ideal sphere introduce errors. No detailed Earth figure, lunar eclipses, light-time iteration, evolving equinox or planetary perturbations. Use only for lighting. Over days 31–32 and the day before the epoch, blend toward the low-order series in [PLANECHG, PDF p. 90](https://ntrs.nasa.gov/api/citations/19890004071/downloads/19890004071.pdf#page=90) P61, after the 1984 Astronomical Almanac D46. That fallback can miss by more than the apparent radius of the Moon. The table above gives no precision guarantee for extended dates.

## Exposure and water

The renderer subtracts the camera position before projection. The lunar angular radius and spherical horizon dip control occultation. P62 [Krisciunas and Schaefer](https://articles.adsabs.harvard.edu/pdf/1991PASP..103.1033K#page=3) gives the relative magnitude term 0.026α + 4×10⁻⁹α⁴ for phase angle α in degrees. The relative signal uses 10 raised to −0.4 times this difference and inverse squared distance. Taper it to zero below 2% illumination. Direct light fades in deep twilight with estimated cloud loss and air mass. Reuse the directional shadow pass after sunlight disappears. Chase adapts to darkness, with the exposure lift falling away as heating increases. A fixed exposure and the optional camera settings retain their own controls.

P63 [NASA's orbital view](https://science.nasa.gov/earth/earth-observatory/city-lights-glow-along-moonlit-waters/) and P64 [a low view from the sea](https://www.dvidshub.net/image/212050/uss-cole) informed the broken directional glint and sky-to-water contrast. The first pass had a bright sea beneath an almost black sky. The revision lights the existing marine cloud field, adds a veil toward the horizon and allows the solved slopes to break the reflection. It removes a spurious darkening of the capsule by the distant launch-pad light. Flotation colours and immersion still need comparison against the [recovery evidence](recovery.md).

The brightness curve, tint, atmospheric scattering, diffuse fill, shadow strength, adaptation and foam response are photographic estimates. No lux calibration, local weather reconstruction or fully scattered night cloud volume. The hull and bag reflections use the existing simplified intersections. Reference photographs supplied no textures.

## Repeat the view comparison

Use the same staged pilot for both runs. Start at the pre-light web renderer with that pilot and the [camera test](../web/test/return-light.mjs) present. Set BASE to the preview server. From web run `ART=../artifacts/verify/before node --experimental-strip-types test/return-light.mjs`. Repeat with the current renderer and a fresh after directory. From the checkout run `python3 tests/return_light.py artifacts/verify/before artifacts/verify/after`. The script checks framing, state, exposure response and retained daytime detail in both graphics modes. Run `node --experimental-strip-types web/test/moon.mjs` for the horizon and phase boundaries independently.
