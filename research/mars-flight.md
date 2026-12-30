# Lohit 01 · Mars transfer

Lohit is a fictional workshop probe. Build from the bottom up with four solids, L110 × 2, C32 × 3 and C32 × 1. Fill all three stages, fit the survey probe and set the launch time to 66,000 seconds after the shared epoch on 27 December 2026. This is 18:45 UT. The game uses a direct upper-stage departure. The actual Mars Orbiter Mission used a series of orbit raises. See [ISRO's profile](https://www.isro.gov.in/mission_mars_orbiter_mission_profile.html) and [X34–36](../RESEARCH.md).

## Flight

- Choose a crossing time of 230–294 days and an unbraked pass of 180–6,000 km. The design must reach a 150–950 km Earth parking orbit with sufficient fuel and an appropriate launch plane. The first two days are available for planning. Some combinations do not converge or cost too much.
- A short-way Sun-centred Lambert estimate seeds a departure arc. A shooting method varies three components of a finite upper-stage burn. Each trial slews the vehicle, consumes actual fuel, deploys the probe and propagates it to an inbound target on the sunlit side. Optional trims in mm/s change the final burn. The resulting path can miss, enter the atmosphere or demand more braking fuel than is available. Stored commands only request burns and elapsed time.
- The payload is a 1,320 kg probe under two 140 kg fairing halves. Release accounts for the last stage, unused fuel, centres, rotation and equal and opposite separation impulses. Parts remain active for 15 minutes. The storable system carries 720 kg, has an assumed exhaust velocity of 3,080 m/s and four 440 N engines for this fast arrival. These are original design choices. The [MOM brochure](https://www.isro.gov.in/media_isro/pdf/Publications/Brochures/publication%2810%29.pdf#page=7) shows a single 440 N engine.
- Coast uses adaptive blocks of 2 s to 4 h depending on range to Earth and Mars. Short display samples preserve the previous full-step state to make replay independent of the frame schedule. Planetary motion, third-body forces and solar parallax evolve throughout. The Mars approach uses 2 s RK4 within 12,000 km of its centre. A 60 s assisted slew leads into 20 Hz retrograde propulsion with mass flow, tracking and fractional cutoff. The automatic speed estimate targets a high ellipse with a loss allowance. The burn preview runs the simulation to show the actual result. The player can alter braking or skip it.
- Mission credit requires a bound osculating orbit within 500,000 km with an apoapsis below 500,000 km and periapsis above 125 km. The loss interface at 125 km is an explicit game limit for an unshielded vehicle. Contact with it terminates propagation. A loss is not a simulation of atmospheric breakup or ground impact. Radio delay is instantaneous Earth-centre range divided by light speed. Commands act on board.

## Evidence and reproduction

[Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) X30 supplies planetary states. Use `python3 tools/planet_vectors.py --links`, save each reply separately as the indicated name with a .txt extension, then run `python3 tools/planet_vectors.py FOLDER --out simulation/src/planet_track.inc`. The tool verifies bodies, dates, reference frames and sample spacing. It compares rather than replacing an existing table. The table contains no craft positions.

Geometric ICRF vectors span the 420 days beginning 27 December 2026 at 00:25 UT. Earth, Moon, Mars and Mercury use daily samples, Venus every two days, Jupiter and Saturn system barycentres every five days. Cubic Hermite interpolation uses position and velocity. X31 provides gravitational parameters. We use solar gravity, direct and indirect perturbations from those seven bodies and Earth's shared J2. X32 gives the 3,389.5 km Mars mean radius. X33 [NAIF PCK 00011](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) supplies pole and prime meridian terms. The evaluation approximates TDB minus UT by 69.184 s. Longitude is east-positive in game.

Run `python3 tests/planet.py --wasm build/wasm/pilot.mjs` and `python3 tests/planet_benchmark.py FOLDER` with NumPy and SciPy. The latter integrates the departure state separately using DOP853, the original Horizons replies and the same assumed forces. It also checks the ephemeris between samples and spin against independent Horizons requests at 21 September 2027 18:58 UT. Observer quantities 14, 15, 20 and 21 from Earth's centre use emission time, west longitude and planetographic latitude.

| Check | Observed on the nominal test |
| --- | --- |
| At the first pass after 268 days from planning | DOP853 differs by 20.088 m in position, 0.01071 m/s in velocity |
| Between daily samples | Earth 16.691 m, Mars 2.373 m from requested vectors |
| Sub-Earth coordinates | 211.8767° W, 17.4833° N vs 211.876651° W, 17.483290° N |
| Subsolar coordinates | 185.6183° W, 6.0564° N vs 185.622526° W, 6.058367° N |
| Forecast and actual pass | 399.594 km, 5,958.1 m/s |
| After braking | 357.031 × 47,110.390 km, 241.470 kg left |
| +100 and −60 mm/s forward | Loss at 124.951 km and a 2,261.363 km pass |

This checks numerical agreement on one trajectory. It does not measure real flight accuracy. The shared epoch, fixed pole for Earth, interpolated Moon, spherical Mars gravity, simplified probe steering, instant deployment command, assumed hardware, omitted dispersions, solar pressure, drag, minor bodies, moons of Mars and lack of full navigation and communications modelling all limit accuracy. The initial planetary path uses a solo flight because concurrent Earth craft normally advance at 20 Hz.
