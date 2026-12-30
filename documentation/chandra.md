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

WebGL 2 and WebGPU here use a single Mac. Release hardware coverage, larger fleet performance and native visual parity are open.

## Web 36

From the crew checkout, the local archive `artifacts/package/Sitara-Web-36-Chandra.zip` is 86,634,314 bytes. SHA-256 is `e16c61e7492639473dcfdf7531d5e5a641a337d38bb3562054575156c494493f`. The verified annotated source tag `playable-m5-web-36-chandra` points to `0efa7805f28edf11234b0a75bf18996dcb210d46`. No binary was published.

Extract to a fresh folder. Run `python3 serve_web.py --port 4386` there and open [Flight](http://127.0.0.1:4386/flight.html) or [Hangar](http://127.0.0.1:4386/hangar.html). Use `--verify-only` for the site file check. Leave the server port and browser profile unchanged to keep your saves.

All 89 files matched the archive. The server checked 76 site files. With BASE set to the extracted site the title appeared in 480 and 468 ms on this Mac. Both desktop renderers passed the workshop, First flight, orbital programme, docking, lunar control and live-flight checks. Both desktop and the two smallest touch layouts reproduced the lunar test above. The live pass heights were 202,183 and 201,672 m with different player timing. Both live captures decoded 139 frames at 1280 × 720. Video and audio end times differed by 11 and 8 ms. The microphone was silent in vacuum. See crew `artifacts/verify/lune42-*`, `lune43-*` and `lune44-*`. The local photos and clips stay outside Git.

## Two spacecraft on one clock

The development build after Web 36 displays the number of commands restored. It adjusts the number of ticks requested between frames during a shared coast to aim for about 40 ms of worker time. There is no change to the physics clock or the step size. Older journals retain their own command boundaries.

Start **Fleet → Launch with fleet** in a fresh profile. Choose **Orbit the Moon**, launch, depart, then open **Flight log → Back to hangar**. Choose **Make orbit**. Launch again and wait for orbit. Use **Fleet** to fly the first craft. Select **Closest pass** and check the other craft. Reload and compare both.

- `python3 tests/lunar_fleet.py --wasm build/wasm/pilot.mjs` flies the coast with the first vehicle selected, then repeats the experiment by controlling the second craft in short steps. The Earth spacecraft goes around approximately 65 times. Both cases agree on the entire Earth and lunar states before and after lunar braking.
- With BASE on the preview in web, `ONLY=gl,gpu node --experimental-strip-types test/lunar-fleet.mjs` checks both craft through the shared coast, switch and local reload. The final clock is 7,858,600 ticks. Observed waits on this Mac were 3.52 / 3.80 s to coast and 3.07 / 3.38 s to reopen on Low / High. The initial packaged Low pass took 4.88 s to coast and 3.06 s to reopen. These are single observations including the browser overhead.
