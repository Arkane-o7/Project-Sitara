# Indu 01 · Land on the Moon

[Land on the Moon](http://127.0.0.1:4185/hangar.html) · [WebGL 2 Low](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Indu flight guide](#fly-it). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **My rockets → Indu 01 → Launch → 100× → Fly to Moon → Depart → Closest pass → Brake → Brake now → Land**. Compare the slopes and choose **Release lander**. Use **N** through the 150 m stop. Try **Steer**, **Space**, **WASD**, **H** to hover and **G** to resume descent. **V** changes view, **F2** opens a photo and **F3** records.

## Fly it

1. Start in solo mode. The supplied rocket carries a fictional four-engine lander. The **Land on the Moon** mission also fits it to your current stack and changes the launch time to evening if no fleet is airborne. You can change fuel, engines and launch time.
2. Follow the [Chandra route](chandra.md) via Earth parking orbit and a 200 km lunar pass. Brake on the final stage into an orbit between 60 and 1,000 km. Start a landing below 720 km.
3. **Land** runs a predicted descent without releasing the spacecraft. Compare sites by changing the low point. Look for a sunlit site and a slope under 12°. A small change to the launch or departure time moves your site. The descent burns lower the orbit first, then brake on the way down.
4. **Release lander** pauses at separation. Press **Space** to see the shell split and the feet extend. Press **N** for cutoff, braking, final approach and the 150 m survey stop. The next **N** continues guided flight through contact. You can also use **Space** and the rate selector to fly through the phases.
5. At 150 m choose **Steer**. A tap of **W** commands 3.5 m/s forward, **S** commands back, **A** left, **D** right. The new target replaces the last. **Q** commands a 2 m/s climb, **E** a 1 m/s descent. **H** or **Hover** brakes with the engines. It takes time and fuel to come to a stop. **Space** runs the clock or **Fly 5 s** advances five seconds. **G** resumes guided landing.
6. **Direct** takes over thrust and tilt. **WASD** now tilts by 3° per tap, up to 45° on each axis. **[** and **]** change power by two percentage points. **X** cuts the engines immediately. Attitude and velocity still take time to respond. Watch tilt, drift and sink rate. Aim below 7° tilt, 0.5 m/s drift and 2 m/s downward. Impact or excess slope ends the attempt.
7. **V** cycles Follow, Site, Onboard and Map. Site surveys the ground and switches to a surface camera near contact. **F2** works after touchdown too. In a solo **Flight log**, **Retry final approach** starts a new record by replaying the saved commands. Before the survey it starts from release. In **My rockets** use **Resume** for a paused flight and **View site** for a completed solo landing.

## What is measured

The [simulation, references and limits](../research/lunar-landing.md) cover the trajectory, mass, steering, surface and local time. Indu is original. It uses an estimated 1.90 m square body and a 1.166 m deck separation. The deployed foot centres are 3.56 m apart across each side, 1.45 m below the origin. Solar decks, optical heads, capture geometry and blanket seams are visual estimates. Four engines share a thrust command. Arm extension and terrain-following foot stroke are cosmetic. Small rocks and grain do not change contact.

The ground uses the worker's same height field and moving lunar axes. The simulation checks a central envelope. It does not predict individual pad loads or rocks smaller than the grid. Impact ends the flight without a bounce. Only an autonomous uncrewed spacecraft is available. No ascent or lunar EVA is implied.

## Check it

Run both quiet checks and the storage forecast first. From the crew checkout use the pilot checks in [the technical record](../research/lunar-landing.md#verification), then `python3 tools/web_inputs.py` and `python3 tests/browser_package.py`. From web use `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/new-run ONLY=gl,gpu node --experimental-strip-types test/landing.mjs`. Choose a fresh evidence folder each time. Also run with `DIVERT=1`, with `WITH_FLEET=1`, and with `DIRECT=1 CUTOFF=1 ONLY=short,small`. The inputs include the completed transfer from the launch pad. Test normal gameplay and downloads with `test/landing-live.mjs` and check muted recordings with `python3 tests/workshop_movie.py --muted` followed by their paths.
