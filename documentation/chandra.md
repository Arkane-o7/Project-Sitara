# Chandra 01 · fly to the Moon

[Open the workshop](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Flight model, source credits and visual comparison](../research/lunar-flight.md)

From main with the prepared crew checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Keep the tab address and profile for local saves.

## Try the sunlit approach

1. Choose **My rockets → Chandra 01 → Launch**. Select **100×** for the ascent. Take over with **W/S** for pitch, **A/D** for heading and **Q/E** for roll. **G** hands steering back. Guidance cuts power and resets to 1× on reaching orbit.
2. Choose **Fly to Moon** or press **N**. Try 100, 200 and 800 km. The dotted path is the simulated transfer, with the Moon marked at the time of the pass. The components are corrections to a computed departure burn. Try −0.5 m/s forward. A small difference in speed can make you hit the Moon. Set it back to zero and select **200 km**.
3. **Depart** flies through the finite burn and pauses. **Watch burn** skips most of the wait and follows ignition at live speed. **X** cancels. **Halfway** coasts half the remaining time. **Approach** stops ten minutes before the forecast pass. **Space** resumes. **4** changes between the map and the outside camera.
4. Press **V** to look over the far-side highlands. Drag to aim. **F2** pauses for a photo. **F3** starts or stops recording. The uncrewed external microphone is silent in vacuum. Accelerating the coast with the jump controls ends a live recording.
5. Choose **Closest pass → Brake**. The speed reduction is measured in the lunar frame. Try a small burn for an open flyby, or **Suggested → Brake now** to attempt capture. Watch the low point. Heavy braking can put it underground. If the high point is open, the craft will leave again.
6. The 200 km evening approach reaches the dark side at about sunset. For another sunlit view use **¼ orbit** twice. **One orbit** advances by one current osculating period. **Flight log** lets you retry or return to the hangar. **My rockets → Resume** replays accepted inputs and pauses at the saved tick.

## Build another rocket

Choosing **Orbit the Moon** preserves your parts and selects the evening window for a solo launch. Leave at least 3 km/s in the active stage for the departure and more for capture. Try a lighter payload or another upper stage. Parking orbits need a low point of at least 150 km and a high point at most 1,200 km. The planner can reject a window even when another route is physically possible. Fleet advances other launches on one clock. For a separate date switch to solo before launching.

This fictional survey exercise is distinct from Gaganyaan and Chandrayaan. The upper stage is assumed to support restarts after several days. The probe remains attached. The pilot simulates arrival, contact, flyby and retrograde braking. Local mountains affect the view. Contact uses a sphere. Landing, surface travel and a guided return to Earth are outside this exercise.

## Repeat the checks

Run `python3 tools/quiet.py --check` and check the storage forecast before automated work. Use a new ART path for each run. With BASE pointing to the development site and the prepared data, run in web with Node 22.

- `ONLY=gl,gpu,small,short node --experimental-strip-types test/lunar-flight.mjs` uses the time hook to reproduce a T+700 s planning case and compares the state at each cutoff, approach, capture, revolution and restore. The two desktop backends and two touch layouts reached tick 7,217,590 in the same state.
- `ONLY=gl,gpu,small,short node --experimental-strip-types test/lunar-controls.mjs` selects the named rocket, stops departure, retries, interrupts the long coast, verifies a predicted surface strike and retries from the log.
- `node --experimental-strip-types test/lunar-live.mjs` uses the time menu and live browser clock with muted output. The time at which a player opens the planner varies. Compare against that flight's forecast. Decode both clips with `python3 tests/workshop_movie.py --muted PATH/gl-survey.webm PATH/gpu-survey.webm` at root.
- `node --experimental-strip-types test/lunar-disc.mjs` loads the real flight and renderer in a development inspection page. See [the comparison](../research/lunar-flight.md#independent-views) for pixel metrics and reference limitations.

WebGL 2 and WebGPU here use a single Mac. Release hardware coverage, long mixed-fleet performance and native visual parity are open.
