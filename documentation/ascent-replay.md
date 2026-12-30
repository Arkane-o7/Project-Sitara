# Return to an earlier ascent

## Simulation and storage

The [solo Hangar recorder](../simulation/src/ascent_replay.cpp) follows accepted steering, power, assistance, roll, ignition and separation commands. Each carries its local 20 Hz tick. Decision jumps change elapsed time. They do not steer. A jump through an automatic stage event simulates the stage event again. Replaying a saved flight repopulates the journal. Fleet flights use a shared clock and cannot be rewound in isolation.

The replay covers the first 30 minutes or the time before the first orbital manoeuvre, payload deployment or other post-launch operation. It reconstructs complete state from the latest visited 30 s boundary and the ordered inputs since that point. Only a launch checkpoint exists until the first seek. All subsequent checkpoints are temporary. The altitude graph remains a sparse measurement history and is never the source of 3D motion.

- `shop review 2220` inspects the vehicle after commands recorded at T+111 and before the next physics step. `shop review 2220 before` inspects it before commands at the same tick. Each keeps the current mission and fleet clock in place. The reply contains the normal state, a preview, the latest reviewable tick, the starting checkpoint and event ticks. Events distinguish actual liquid firing from a scheduled command.
- `shop branch 2220 before` replaces the working solo vehicle with that earlier state and returns the exact input prefix for a separate attempt. The application must keep the original command log, including its later controls. The new prefix contains launch, ordinary controls and steps of at most 24,000 ticks. It has no dependency on a cached state or another save.
- At breakup a failed force check may leave the position and clock unchanged. The default view shows the failure. The before view restores the last live state. Branching from an ended vehicle is refused. An actual impact can require an earlier tick.

## Core checks

From the worktree run `python3 tests/ascent_replay.py --wasm build/wasm/pilot.mjs` with both pilot targets built. Return03 compared 136 native and WebAssembly commands. It reproduced the guided insertion at tick 14841 and the loss at tick 7498, then flew an earlier start to tick 13586. It also checked that inspecting a later flight doesn't alter the roster or bring an orbital plan back into ascent. The test covers a roll release and steering at the same tick, splitting a hand-flight decision, both sides of booster jettison, a 36,000 tick prefix and reloading an independent branch.

Return06 measured the native pilot on this Mac using two pairs of `/usr/bin/time -l build/native/pilot` runs with the same vehicle and input stream. Use Aaroh with pilot start, start time 7200 s, step 2220, ignite, step 24000 and step 9779. In the second run in each pair review tick 35999, then the ticks (3493 × i) modulo 36000 for i = 0 through 199. Wall time includes the local process pipes and JSON parsing. Initial seeks took 16.70 and 16.15 ms, median repeated seek 0.219 and 0.229 ms, p95 0.513 and 0.501 ms. Reported native peak footprints were 1.49–1.52 MB for the controls and 3.44–3.49 MB with seeking. These short measurements exclude browser rendering, sound, the WebAssembly heap and device overhead.
