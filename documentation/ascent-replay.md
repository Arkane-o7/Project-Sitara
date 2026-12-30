# Return to an earlier ascent

[Rewind a solo launch](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Open **Flight log → Rewind ascent**. Choose an event or drag back, pause and select **Fly from here**. Both attempts stay under **My rockets → Flight history**.

For an example select **2 solid boosters → Compare starts → No start → Launch**. Set 100×. At the pause, resume with Space and leave the liquid engines off. After the breakup, choose Rewind ascent. In the event menu choose **Pilot cue** and then **Fly from here**. Press **I**, then **Space**. This time try for orbit. Open **My rockets → Flight history → Review loss** to see what happened on the original flight.

The slider and ± buttons move in 0.05 s steps. Before inputs shows the same instant just before a manual command. Use Play at 0.25×, 1×, 5× or 20×. Sound requires normal speed and an audible game. Switch cameras, drag the view or use the arrow keys in the picture. F2 downloads a clean photo. F3 records playback on the device clock. Escape restores the Flight log. Exit again to return to the original controls. A live recording must finish before entering rewind.


## Simulation and storage

The [solo Hangar recorder](../simulation/src/ascent_replay.cpp) follows accepted steering, power, assistance, roll, ignition and separation commands. Each carries its local 20 Hz tick. Decision jumps change elapsed time. They do not steer. A jump through an automatic stage event simulates the stage event again. Replaying a saved flight repopulates the journal. Fleet flights use a shared clock and cannot be rewound in isolation.

The replay covers the first 30 minutes or the time before the first orbital manoeuvre, payload deployment or other post-launch operation. It reconstructs complete state from the latest visited 30 s boundary and the ordered inputs since that point. Only a launch checkpoint exists until the first seek. All subsequent checkpoints are temporary. The altitude graph remains a sparse measurement history and is never the source of 3D motion.

- `shop review 2220` inspects the vehicle after commands recorded at T+111 and before the next physics step. `shop review 2220 before` inspects it before commands at the same tick. Each keeps the current mission and fleet clock in place. The reply contains the normal state, a preview, the latest reviewable tick, the starting checkpoint and event ticks. Events distinguish actual liquid firing from a scheduled command.
- `shop branch 2220 before` replaces the working solo vehicle with that earlier state and returns the exact input prefix for a separate attempt. The application must keep the original command log, including its later controls. The new prefix contains launch, ordinary controls and steps of at most 24,000 ticks. It has no dependency on a cached state or another save.
- At breakup a failed force check may leave the position and clock unchanged. The default view shows the failure. The before view restores the last live state. Branching from an ended vehicle is refused. An actual impact can require an earlier tick.

## Core checks

From the worktree run `python3 tests/ascent_replay.py --wasm build/wasm/pilot.mjs` with both pilot targets built. Return03 compared 136 native and WebAssembly commands. It reproduced the guided insertion at tick 14841 and the loss at tick 7498, then flew an earlier start to tick 13586. It also checked that inspecting a later flight doesn't alter the roster or bring an orbital plan back into ascent. The test covers a roll release and steering at the same tick, splitting a hand-flight decision, both sides of booster jettison, a 36,000 tick prefix and reloading an independent branch.

Return06 measured the native pilot on this Mac using two pairs of `/usr/bin/time -l build/native/pilot` runs with the same vehicle and input stream. Use Aaroh with pilot start, start time 7200 s, step 2220, ignite, step 24000 and step 9779. In the second run in each pair review tick 35999, then the ticks (3493 × i) modulo 36000 for i = 0 through 199. Wall time includes the local process pipes and JSON parsing. Initial seeks took 16.70 and 16.15 ms, median repeated seek 0.219 and 0.229 ms, p95 0.513 and 0.501 ms. Reported native peak footprints were 1.49–1.52 MB for the controls and 3.44–3.49 MB with seeking. These short measurements exclude browser rendering, sound, the WebAssembly heap and device overhead.

## Browser verification

With the development server running, use a fresh ART folder for each command in `web`.

```sh
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/new-flight ONLY=gl,small,short,phone,mid,tablet,wide,wideHD,gpu node --experimental-strip-types test/flight-forks.mjs
ART=../artifacts/verify/new-payload ONLY=gl,gpu,small,short node --experimental-strip-types test/rewind-payload.mjs
ART=../artifacts/verify/new-playback ONLY=gl,gpu node --experimental-strip-types test/rewind-live.mjs
python3 ../tests/workshop_movie.py --muted ../artifacts/verify/new-playback/*-detach.webm
```

Return15 restored the loss at tick 7498, the T+111 rescue at 14841 and an earlier ignition at 13586. Both earlier launches stayed intact. A second experiment restored the two satellites at tick 16000 after returning to an intact rocket at tick 900. Return13 confirmed equal PNG bytes for repeated views within each renderer, successful decoding and muted audio, with the clip track ends 9 and 16 ms apart. These real-time recordings lack offline frame guarantees. The test ran on one Mac in headless Chromium. Small displays use emulation.
