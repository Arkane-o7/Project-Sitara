# Tilt your orbit

[Fly from First orbit](http://127.0.0.1:4185/flight.html?practice=orbit). From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. On the title screen, **P → 1 → Enter** reaches the same mission. This is an optional exercise in the fictional Gaganyaan rehearsal.

1. Open **Orbit burn** with **V**. Select **Tilt** or press **Q**. Compare **Normal** and **Anti-normal** with **A/D**. Watch both the inclination at cutoff and the direction of the violet curve. Try 60 seconds. Use **W/S** for five-second steps or the slider for one second.
2. Press **Enter** to align. The service jets turn the spacecraft. Use **2** to accelerate the turn and **1** for real time. Look at the forecast again after alignment. Your position and the forecast have changed.
3. When the button says **Ignite**, press **Enter**. The displayed tilt compares the orbital plane you are flying with the one you would have reached by coasting. Press **Enter** again to stop early or let the timer run out. A shorter burn also saves propellant.
4. Compare **Plan** with **Flown**. For an early cutoff, the two columns describe different durations. To make another change, choose **Plan another burn**. Switch **Tilt** off to plan a prograde or retrograde burn. To see the unpowered spacecraft turn toward either pole, use **G** from the exterior view.
5. Try **4** during thrust. You can still cut from the exterior. **F2** pauses for a photo, **F3** records while you fly. **F5** saves the flight. Use **F8** to review it. Leave the burn controls with **V**. **Q/E** outside the panel still control roll in Hold.

## Read the result

A pole is the direction of the orbital angular momentum, perpendicular to the plane of motion. A Normal burn aims along that pole. An Anti-normal burn aims the other way. At the northbound equator crossing, Normal increases the angle to the equator. Half a turn later it decreases the angle. Near the north or south extreme it can shift the line where the plane meets the equator with little immediate change in inclination. The angle between the two planes can therefore be larger than the change in inclination.

The graph shows separation relative to the unpowered trajectory, with positive values toward the initial pole. The amber coast is the zero line. The violet path starts at projected cutoff. A small angle can mean kilometres of cross-track separation later in the orbit. On larger displays **Peak gap** gives the largest absolute value among the plotted samples. The graph describes a prediction, with no promise of a particular landing area. Plan the return separately with **N**.

## Model and evidence

- [ISRO on propulsion roles](https://www.isro.gov.in/Successful_accomplishment_SMPS_Gaganyaan.html), [the five-engine test](https://www.isro.gov.in/ISRO_EN/SMPS_Test.html) and [the circularization demonstration](https://www.isro.gov.in/smps.html) support the engine roles and firing arrangement. See G07, G20, G65 and G70 in the [register](../RESEARCH.md). A pilot-selected normal burn, restart availability, target accuracy and game limits are original rehearsal decisions. Actual Gaganyaan authority and flight procedures remain unknown.
- [NASA's orbital element equations A3 and A4](https://ntrs.nasa.gov/api/citations/19720005184/downloads/19720005184.pdf#page=14) give the different dependence of node and inclination rates on position around the orbit. [Theoretical study of orbital element control](https://ntrs.nasa.gov/api/citations/19640009043/downloads/19640009043.pdf#page=32) describes the pole construction. G186 and G187 support the generic mechanics. No propulsion values are taken from those missions.
- The two new targets track ±unit(r × v) in Earth-centred inertial coordinates, keeping body +Y radial. The control rate includes the orbital frame rotation. Attitude feedback corrects drift of the pole. The simulation uses body-axis thrust, quantized control jets, integrated angular motion and changing mass. Reaching a target alone spends jet propellant without adding the main impulse.
- The preview uses two-second RK4 steps, J2 and the instantaneous unit normal at every stage. A second prediction coasts under the same gravity with its engines off. During the real burn a second state coasts from the exact ignition position and velocity at 20 Hz. Tilt is atan2 of the length of the cross product and the dot product of the two unit poles. At cutoff both the result and its coast reference freeze. These short coasts omit drag. The actual powered trajectory retains its flight dynamics.
- The map's two orbital forecasts sample independently. Interpolate each signed projection onto the initial pole at 141 common times and subtract. This is a fixed-axis comparison. It measures separation in space at matching times. The second forecast beyond proposed cutoff uses the existing ballistic model. The preview excludes jet fuel and pointing error. Fuel protection includes the estimated immediate return, jet budget and margin from the [service burn](piloting.md#orbit-change-model).
- SI_POINTING values 7 and 8 select Normal and Anti-normal. Value 6 stays reserved for shield alignment. SI_PLANE_BURN (65) takes signed whole seconds from 1 to 120 for SI_PILOT at SI_SERVICE. Positive selects Normal. Zero on either service burn command cuts the active burn. The pilot query `plane -60` is read-only. SI_PREVIEW_NORMAL and SI_PREVIEW_ANTINORMAL take a positive duration. Additional angles in `plane` are radians. The web worker checks direction, duration, model, event count and tick before offering the preview. Existing commands keep their numbers. Older players lack the new orders.

## Verification · 30 December 2026 UTC

Evidence lives in the crew checkout under artifacts/verify. M1, M2, M4 and M7. Model 62b83e9089d0, seed 271226, M4 Max, native arm64 and WebAssembly. Browser runs were headless and muted.

| Case at tick 180595 | Cut after | Predicted inclination | Flown inclination | Measured tilt | Main and jet use during thrust |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal, WebGL 2 | 60 s | 22.037533° | 22.037533° | 0.124401° | 42.731 kg and 0.050 kg |
| Anti-normal, WebGPU | 60 s | 21.795875° | 21.795874° | 0.124401° | 42.731 kg and 0.064 kg |
| Anti-normal, short landscape | 10.5 s of 60 s | 21.795875° | 21.895013° | 0.021726° | 7.478 kg and 0.014 kg |

Both planned 60-second coasts reached 21.916685°. The actual early cutoff used a 10.5-second coast at 21.915961°. The table describes tilt15-plane-burn/{gl,gpu,short}.json. For native and Wasm parity tests, the command-line sequence starts one tick later.

From the crew checkout rebuild the native and Wasm pilot targets, then stage the browser inputs. Check quiet hours and storage first.

```sh
cmake --build build/native -j2
cmake --build build/wasm --target pilot -j2
ctest --test-dir build/native -j1 --output-on-failure
python3 tests/plane_burn.py --peer
python3 tests/manoeuvre.py --peer
python3 tests/manoeuvre_reference.py
python3 tools/web_data.py
python3 tools/web_inputs.py
python3 tests/browser_package.py
python3 tests/attitude_console.py --native build/native/pilot --frames | node --experimental-strip-types web/test/sight.mjs
```

The independent solver uses NumPy and SciPy. With the development server running, use fresh paths for each test from web.

```sh
export BASE=http://127.0.0.1:4185
node_modules/.bin/tsc --noEmit
for test in plane-burn manoeuvre attitude manoeuvre-live
do
  ART="../artifacts/verify/check-$test" node --experimental-strip-types "test/$test.mjs" || exit 1
done
PLANE_BURN=1 ART=../artifacts/verify/check-pole-live node --experimental-strip-types test/manoeuvre-live.mjs
```

- tilt01 rejected the new target on the prior core. tilt02–04 checked both signs, 1–120 seconds, a sign reversal later in the orbit and the original in-plane manoeuvres. tilt06 passed the wrong input path to the bundle check. tilt07 used the recorded model, caught the previous pilot and tilt08 passed the installed module. tilt09 caught the missing pilot button.
- tilt10 exposed a blank live tilt row. tilt11 failed on missing currentTilt. tilt12 checked exact live-to-cutoff continuity, mid-burn restore and an early cutoff branch across native and Wasm, with zero reported position and velocity discrepancy. tilt13 checked 42 recorded attitude states and TypeScript. A separate DOP853 solve agreed within 0.1 mm in position and 0.000001 m/s in velocity for six in-plane and six normal predictions. The independent one-second inclination check used G186 A4. A real 120-second Normal burn finished 0.734 m from the ideal forecast.
- tilt14 checked power, pointing, reserve and return restrictions and reacquired retrograde after each 120-second plane change. Deboost brought perigee to or below the return threshold with 712.2075 and 712.5363 kg of service propellant left. tilt16 passed 110/110 native tests.
- tilt15 flew both graphics paths and seven layouts between 320×568 and 1440×900, checked the plotted samples, changed direction at one duration, entered and left photo mode and flew the new axis. The live worker tests saved and reloaded while thrusting on each backend. A half-second branch and a paused burn retained the actual control history.
- tilt19 passed the previous orbit exercise on all seven layouts. Its keyboard route through the Earth sight landed on a newly added target. tilt21 checked the extra row and wrap to Hold, with the same sunlight crossing, interrupted acquisition, fix, trim and handover checks on four layouts. The original live burn test passed both backends.
- tilt27 caught missing package instructions. tilt28 passed TypeScript and caught an overlong opening guide. tilt29 passed both guides, the updated graph and its accessible peak, seven tilt layouts, four previous burn layouts and keyboard guards. The first Normal preview showed 14.68 km of peak cross-track separation. See tilt29-plane-burn/gl-preview.png and the mid-lock.png comparison.
- The sign of the inclination response depends on where the burn starts. Fuel, jet dynamics and alignment time are estimates. Physical gamepad, phone and low-end performance, UE controls and cross-platform parity still require direct evidence.
