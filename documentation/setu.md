# Setu · meet another rocket in orbit

[Meet a spacecraft](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Setu controls](#two-launches). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Meet a spacecraft → Launch → 100×**. At orbit choose **Build second rocket**, launch again and select **Choose target → Meet**. Try **+5 min** and **225 m**. Start the transfer and tap **N** through arrival. **X** stops the transfer. **Space** lets time run, **4** toggles the map, **F2** takes you to photo mode and **F3** records.

## Two launches

1. In the Hangar, keep the starting **Aaroh 01** and change **Mission** to **Meet a spacecraft**. This mission joins the fleet automatically. **Launch** uses guidance. **Fly by hand** keeps the manual ascent controls. In guided flight choose **100×** to reach orbit in a few seconds. Time pauses at cutoff.
2. **Build second rocket** leaves the first vehicle in orbit. Name the new one and edit it if you want. A second Aaroh is a good starting point. Launch and reach orbit again. The first rocket has moved while you were flying.
3. Use **Choose target**, or press **L**. **Fly** changes which ship you control. **Meet** plans a transfer from your current ship to the one you chose. You can also start from other fleet missions with suitable upper stages. Check the flight number if the names are alike.
4. Compare **Travel time** settings. The green path is your forecast, the violet dashes follow the target, and the ring marks the arrival. The fuel estimate shows how much change in speed the stage could still provide after both burns. A longer path can cost less. Changing the preview consumes no propellant.
5. **Start transfer** arms both burns at the current time. Tap **N** to pause at each engine start and cutoff, halfway through the coast, at the start of the turn and at arrival. Or press **Space** to follow the action continuously. **X** stops the transfer where you are. Fuel already spent stays spent. A high orbit after an incomplete transfer may require a separate **Change orbit** burn.
6. Compare the measured result in **Flight log** with the prediction. For a challenge, use **L** during the coast, take control of the target and use **Change orbit** to accelerate it. Switch back to the chaser to see where the original plan takes you.

The game checks the position and velocity against a point behind the target at one instant. Both vehicles continue to move. Drift after arrival is normal. Reload the same local address and use **Fleet → Fly** to resume. The browser replays your commands on the shared clock.

## Test flight

In web, set BASE to your local server and ART to a new evidence directory per run. Use `ONLY=gl,gpu,small,short node --experimental-strip-types test/meeting.mjs`. Repeat with `ABORT=1 ONLY=gl,gpu` or `DETOUR=1 ONLY=gl,gpu` for a partial burn or an evasive target. See [the solver measurements](../research/setu.md) for native and WebAssembly commands, accuracy limits and reference data.

The separate-launch transfer ends at a chosen offset. For close approach and docking from a single launch, fly [Saathi](saathi.md). For separate launches with one satellite each, choose [Sangam](sangam.md). All three missions leave the crew rehearsal independent.

## Formation camera

When two intact final stages from the meeting are within 25 km, choose **Formation**. A successful arrival from the map opens it automatically outside a recording. **5** changes which end you see. **L → Fly** changes the vehicle you control. Both shots use the current positions and rotations of the actual participating rockets. The initial angle favours the sunlit side and stays there as you fly. Drag to change the angle or zoom with the wheel. Viewing a faraway rocket can be difficult at the larger separations.

Try **F2** at 225 m and save a clean PNG. Exit with **Escape**. Resume with **Space**, start a take with **F3**, turn the view around with **5** and press **F3** to finish. On the browser development server, run `ONLY=gl,gpu node --experimental-strip-types test/meeting-live.mjs` in web. From the worktree root check both files using `python3 tests/workshop_movie.py --muted ART/*-formation.webm` with ART replaced by the actual folder.

The first camera comparison at artifacts/verify/setu20-view.jpg shows the same arrival with the original distant framing and the closer pilot view. setu22-angles.jpg compares the new sunward and reverse shots. setu25-fit.jpg compares the 820 × 580 overlap before and after adjusting the composition. See [the flight measurements](../research/setu.md) for the limits of the underlying exercise.

## Web 43

[Play Web 43](http://127.0.0.1:4393/flight.html) · [Meet in orbit](http://127.0.0.1:4393/hangar.html) · [Low graphics](http://127.0.0.1:4393/hangar.html?backend=gl&quality=low) · [Flight guide](#two-launches). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-43-Setu/serve_web.py --port 4393`. Select **Meet a spacecraft → Launch → 100×**. At orbit choose **Build second rocket** and launch again. In the second orbit choose **Choose target → Meet → +5 min → 225 m → Start transfer**. **N** advances to the next manoeuvre, **X** cancels and **Space** resumes. At arrival try **5** for the reverse view, **F2** for a photo or **F3** to record.

From the crew worktree use `python3 tools/package_web.py Sitara-Web-43-Setu --zip-only --include ../.. --include ~/Movies/Sitara` with a fresh name if rebuilding. The local archive was built at `a69da31e99eaf51ab55f50adceca3ce9b05f945d`. The 121,200,161-byte ZIP has SHA-256 `14bf66b80abbe4957dd6e2b2f6d29ac1a5d31b191860ce03471bca52b0b577ea`. Compare the extraction with `python3 tests/extracted_web.py ZIP FOLDER`, then use `python3 FOLDER/serve_web.py --verify-only --no-open --port 4393`. Set BASE to that server for the browser tests.

### Offline results

The 30 December setu28 run used the extracted archive on 4393. Both renderers opened offline and boarded the rehearsal vehicle. The 225 m case arrived at tick 211,920 with a 0.00613 m target-frame position residual across nine layouts from 320 × 568 through 1920 × 1080. On each backend a burn by the target changed this to a 646.817 km miss. A separate run cut under thrust and reloaded. Continuous real-clock launches differed by three ticks between renderers and both stayed within 0.1 mm of the chosen 500 m centre distance in this ideal game model.

See `artifacts/verify/setu28-{offline,views,meeting-live,miss,abort,movies}.log` and the formation comparisons in `setu28-shots.jpg`. The named checks also covered construction, hand flight, the ascent graph, burns, recovery, Moon and Mars flight, EVA, history, first flight and shared clocks. Both silent formation clips decoded. Source tag `playable-m5-web-43-setu` resolves to `a69da31e99eaf51ab55f50adceca3ce9b05f945d`. Test evidence is local. This archive predates Sangam.
