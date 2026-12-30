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

The separate-launch transfer ends at a chosen offset. For close approach and docking from a single launch, fly [Saathi](saathi.md). Neither mission changes the crew rehearsal.

## Formation camera

When two intact final stages from the meeting are within 25 km, choose **Formation**. A successful arrival from the map opens it automatically outside a recording. **5** changes which end you see. **L → Fly** changes the vehicle you control. Both shots use the current positions and rotations of the actual participating rockets. The initial angle favours the sunlit side and stays there as you fly. Drag to change the angle or zoom with the wheel. Viewing a faraway rocket can be difficult at the larger separations.

Try **F2** at 225 m and save a clean PNG. Exit with **Escape**. Resume with **Space**, start a take with **F3**, turn the view around with **5** and press **F3** to finish. On the browser development server, run `ONLY=gl,gpu node --experimental-strip-types test/meeting-live.mjs` in web. From the worktree root check both files using `python3 tests/workshop_movie.py --muted ART/*-formation.webm` with ART replaced by the actual folder.

The first camera comparison at artifacts/verify/setu20-view.jpg shows the same arrival with the original distant framing and the closer pilot view. setu22-angles.jpg compares the new sunward and reverse shots. setu25-fit.jpg compares the 820 × 580 overlap before and after adjusting the composition. See [the flight measurements](../research/setu.md) for the limits of the underlying exercise.
