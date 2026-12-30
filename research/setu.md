# Setu · orbital rendezvous

Two fictional launchers leave Sriharikota separately. Each flight retains its own mass, attitude, acceleration and state. This is a game exercise. Neither a real mission timeline nor the planned Gaganyaan rehearsal is being reproduced.

## What guided the design

- [ISRO SpaDeX, X01 and X56](https://www.isro.gov.in/ISRO_EN/mission_SpaDeX.html) lists intermediate distances from 20 km through 225 m to 15 and 3 m. ISRO also reports delaying an approach after excessive drift. These are useful choices for the player. SpaDeX used a common launch. A Setu intercept starts from separate player flights and ends at a chosen offset of at least 225 m.
- [NASA JSC-49686, X54](https://ntrs.nasa.gov/api/citations/20240003182/downloads/Introduction%20To%20Space%20Shuttle%20Rendezvous.pdf), fourth edition, pages 152–174, describes Lambert targeting, offsets and prediction. Setu implements its own long-way initial estimate and a six-variable numerical correction. The power, guidance, frame and timing assumptions are game-specific.
- [ESA's ATV operations, X55](https://blogs.esa.int/orion/2011/02/23/atv-johannes-kepler-rendezvous-docking-step-by-step/) distinguish approach legs, supervised holds and stop authority. The game lets the player inspect each leg or cancel a pending manoeuvre. An event pause stops simulation time. Cancelling ends thrust and leaves both bodies in flight.

## Simulated flight

The solver uses the measured target phase and osculating orbit period to choose a long prograde arc. The player sets a wait between 60 and 3,600 seconds, alters duration by up to five minutes either way and chooses a point behind the target. The target keeps coasting while the first burn raises the orbit and the second matches its motion. The starting estimate uses a Kepler transfer. Corrections re-fly the finite turns and burns in the vehicle solver, including depletion, J2 and atmospheric drag. The same forces apply to the real flight.

The requested position offset is along negative local horizontal, normal to the target radius and orbital angular momentum. Its offset velocity is the target frame's angular velocity crossed with that arm. Even a perfect match therefore has relative inertial velocity. No placement, velocity reset, infinite thrust or station keeping follows arrival. The two ships keep moving. The forecast plots 141 evenly spaced samples per body. Altitude and mutual separation limits are checked at every 50 ms step, separately from plotting.

Only intact, coasting final stages with osculating low and high points in the 150–950 km band, at least 25 km apart and sufficiently close in inclination and node are eligible. The dot product of unit orbit normals must reach 0.96. The transfer must remain at least 150 km above the sphere and at least 200 m from the target. The solver demands under 1 m and 0.005 m/s predicted offset error. One target reserves one approach at a time. Other spacecraft do not participate in the clearance test. These are design restrictions, not flight rules.

A scheduled pair records independent states on the same tick, even across a change of active craft. The exercise scores the actual offset errors against 5 m and 0.05 m/s. A target manoeuvre can invalidate a previously good plan. A lost measurement cannot pass. Phase uses a spherical Earth, ideal navigation, no sensor bias, no communication outages or missed thruster commands, and no estimator. This single transfer family can be expensive or fail where a longer phasing plan would work. Programme time and rocket reserves still apply.

## Checks

From the crew worktree build the native and WebAssembly pilots. Run `python3 tests/meeting.py --wasm build/wasm/pilot.mjs` and `python3 tests/meeting_cases.py --wasm build/wasm/pilot.mjs`. For the independent SciPy check run `python3 tests/meeting_reference.py`. Evidence for the first implementation is in crew artifacts/verify/setu05-mission.log, setu06-cases.log and setu07-reference.log.

| Experiment | Measured outcome |
| --- | --- |
| Two Aaroh launches, 700 s apart, 80 s wait, 500 m aim | Starting range 4,982,851.57 m. Both burns consumed 2,956.39 m/s and left 1,540.67 m/s. Actual range at chaser tick 205,920 was 500.00004 m. Inertial relative speed was 0.58570 m/s. |
| DOP853 propagation from the first cutoff to the second ignition | Over 9,235.65 s the final position differed by 0.001108 m and velocity by 0.00000110 m/s. The reference receives measured attitude samples to reconstruct drag area, uses the same gravity and density assumptions and independently integrates translation. |
| Independent offset construction from both arrival vectors | 0.0002034 m position and 0.000000239 m/s velocity residual. Numerical consistency only. Physical uncertainty is far larger. |
| Change target speed by 20 m/s after accepting | Both burns finished. The aim point was missed by 641,301 m. No match awarded. |
| Other vehicle selected across arrival | Observations persisted through a further 135 seconds of coasting. |
| Abort after 324.25 m/s of departure | Fuel stayed consumed. Coasting continued without a second burn. |
| Heavier 8,100 kg payload and two upper engines | 1,697.10 m/s available. All three tested durations rejected with unchanged position, velocity and fuel. |

Setu has no historical or operational accuracy claim. See [Saathi](saathi.md) for the different close-range experiment with two spacecraft deployed by one rocket.
