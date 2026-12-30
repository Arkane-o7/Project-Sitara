# Lohit 01 · Orbit Mars

[Play locally](http://127.0.0.1:4185/hangar.html) · [Low preset](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Flight model and evidence](../research/mars-flight.md)

## Fly it

From main on this machine, run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. From a clean checkout follow the [web build instructions](../README.md) including the shared pilot and prepared inputs. Choose **Build rocket** at the title.

1. Open **My rockets → Lohit 01**. Try the preset first. The launch is near local midnight. **Orbit Mars** uses its own clock and preserves your fleet.
2. Choose **Launch**. Guidance and automatic staging are on. Use **100×** to reach parking orbit. To take control use **W/S** for pitch, **A/D** for heading and **Q/E** for roll. Press **G** for guidance. The launch plane and fuel remaining affect the transfer.
3. Select **Fly to Mars** or **N**. The plot shows Earth and Mars along their paths with your calculated crossing in green. Try another flight time, pass height or **Fine adjustments**. A forward change of just 100 mm/s risks losing the probe. **268 days** resets the other fields too.
4. Choose **Depart** for release or **Watch burn** to join before ignition. Press **X** to stop an active burn. After release try **Space** to watch the fairing halves separate and **2** for 5×. The antenna and wing unfold over the next 93 seconds. Use **4** for the orbit map.
5. **Halfway** splits the remaining coast. To fix a bad pass, choose **Correct → 500 km → Correct now**. Choose **Side pass** to arrive over a different part of Mars. **Watch burn** lets you cut the jets with **X**. Check the new forecast before continuing. **Approach** stops an hour before the pass. Press **V** to frame Mars and **V** again for the wingtip camera. Use the mouse or arrows to aim. **F2** opens photo mode. **F3** starts or stops recording.
6. Choose **Braking point → Brake**. Check the proposed low point, high point and fuel. A 300 m/s burn will leave the nominal flight on an open path. Choose **Suggested → Brake now** for orbit. The probe starts turning a minute before ignition. **Fly past** skips the burn.
7. After capture, choose **¼ orbit** or **One orbit**. **Flight log** offers retry and a return to the hangar. **My rockets → Resume** replays the stored control inputs, then leaves the flight paused.

This is a fictional mission. The radiators, propulsion pack and survey instruments are original. No crew is aboard. Low and High use the same simulation. The signal readout is the one-way light time to Earth's centre. Commands take effect on board. The planet tables run until 20 February 2028, 00:25 UT. A trajectory below 125 km terminates at the modeled atmospheric interface.

## Save a flight

Try **Fine adjustments → Forward → 100** on the 268 day crossing. **Depart → Halfway** should leave the pass estimate at **Entry**. Choose **Correct** or press **N**. The probe can adjust its approach after one day in space while closing on Mars with at least two days to the planned encounter and 500,000 km to the planet's centre. Each correction must fit the tank and stay within 0.001–20 m/s. It takes a minute to turn before the jets light.

**Angle** rotates the aim about the incoming velocity. Zero aims toward the sunlit side. In this panel fine adjustments act along the solar orbit and away from the Sun. All three presets clear both fields. After a correction choose **Approach** and fly the rest yourself. Check the low point after braking. A burn that lasts too long can send the probe into the atmosphere. Stop with **X** while the low point is safe and the orbit closed. A live burn earns orbit credit only at cutoff.

## Reproduction

After both quiet checks and the storage forecast, build the native and WASM pilot, prepare `build/web-data` with `python3 tools/web_data.py` and run `python3 tools/web_inputs.py`. For the Mars assets alone run `python3 tools/mars_maps.py`. This needs about 868 MB for sources on a fresh machine. The largest transfer supports resuming an interrupted download. Keep the partial file in the ignored cache and rerun the same command. The game requests just one colour image and one terrain tier when needed, with the shared 95 kB reference surface. The [source register](../RESEARCH.md) and [credits](../assets/credits.csv) identify the imagery and data.

With the server running, set BASE to the served origin and ART to a fresh evidence directory per run. From web use `node --experimental-strip-types test/planet-flight.mjs` with `ONLY=gl,gpu,small,short` to exercise both backends and narrow layouts. The same invocation with `test/planet-live.mjs` and `ONLY=gl,gpu` flies using the visible time controls and saves a PNG and a muted clip. The separate `test/planet-controls.mjs` exercises errors, retry and interrupted burns. Try `test/planet-recover.mjs` for the unsafe departure, cancellation, course change and restored orbit. On the development server `test/mars-disc.mjs` checks apparent Mars orientation, distance, framing and both polar radii.
