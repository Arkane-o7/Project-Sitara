# First playable release · Sriharikota to orbit

**Player promise.** Start on a living Earth, select Gaganyaan, walk beneath a full-scale HLVM3 on the Second Launch Pad, inspect its internals, take a seat, interrupt the count, launch, switch cameras and verify a stable orbit. Preserve the same world and clock throughout flight.

## First work cycle · Get something observable running

1. Run `python3 tools/doctor.py` and `python3 tools/check_kit.py` from the root. Review the [handoff](NEXT_SESSION.md), [scenario](missions/gaganyaan/reference.json), [fixture](tests/fixtures/circular_orbit.json) and [architecture](TECHNICAL_ARCHITECTURE.md). Detect installed tools again. Keep new dependencies local and pinned where practical.
2. Add a standalone C++20 CMake library in `simulation/`, a small command-line runner and CTest tests. Read the fixture as test input. Implement central gravity, a fixed simulation clock, position and velocity propagation and export of timestamped SI snapshots. Use a tested integrator with an event-aligned final partial step. Start by showing expected failure before implementation. Do not embed the answer in the solver.
3. Make these proposed commands work, or put verified equivalents in the README. `simulation/` is the initial CMake source root.

   ```sh
   cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
   cmake --build build/native --config Release
   ctest --test-dir build/native -C Release --output-on-failure
   ```

4. Produce CSV or JSON for a full reference orbit. Independently check quarter-period orientation, closure, energy and an off-speed negative case. Add repeatability and render-cadence tests. Save a small text summary of the measurements. This proves gravity in an ideal case. The real mission must still accelerate from the pad.
5. In the same development cycle create a Blender Python recipe for a recognizable, proportioned HLVM3 assembly and adjoining access structure. Use the 53 m overall height reported in [ISRO’s G1 assembly note](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html) as the first scale anchor. Check the vehicle alone, excluding the launch mount. Record a source or uncertainty for each other dimension. Use separate named parts, one metre gauge, off-centre axis marker, test socket and at least one cuttable shell with real internal geometry. Render front, side and perspective checks, inspect them and correct scale errors. Keep debug markers out of normal play.
6. Load the export and one changing core snapshot into the first available renderer. Prefer Unreal. If it is unavailable, use the actual native trace for a local, scrub-enabled Three.js engineering preview. Label it **recorded test**, then replace the preview source with live WASM for play. Test the native UE path at the earliest opportunity. Never display the test orbit as a completed ascent.
7. Record verified commands, outputs, one remaining defect, if present, and the next change. Commit the scoped checkpoint. Continue through the tasks below without waiting for a progress review.

## Build in playable increments

| Step | Player action | Implementation and evidence |
| --- | --- | --- |
| A · Scale | Orbit and inspect a real assembly | Resolve axis, handedness, pivot and metre tests through Blender, UE and web. Cross-check the core timestamp and part IDs. Save an annotated development view and a clean view. |
| B · Pad | Walk from the launch mount to the lift and crew arm | Add a continuous collision route, working lift, entry shortcut, cabin and seat. Surround it with pad steel, plausible service connections, coast, water, lighting and moving air. A test pawn should neither clip nor become trapped. |
| C · Inspect | Select a booster, isolate the core, slide a cut across the stack, explode and reassemble | Show shell thickness, caps, tank volumes and engine region. Display provenance and units. Preserve the camera, time choice, and all physical transforms on exit. |
| D · Hold | Take a seat, acknowledge readiness, issue a hold and resume | Connect cockpit, simplified control desk and overlay to one state. Use event-driven arm clearance and checks, time, venting and audio. A hold before liftoff prevents ignition and consumes no imaginary flight time. |
| E · Launch | Switch from tower to seat to remote tracking without restarting | Integrate force, mass, attitude, drag and staging. Drive light, smoke, water, radio and vibration from state. A remote listener hears the event later. Preserve continuous flight with cuts disabled. |
| F · Ascend | Follow separated bodies, inspect dynamic pressure and see the sky darken | Model independent stage states, abort-system disposition, liquid and cryogenic phases, orbital module release and circularization. Use one georeferenced Earth. Ground detail recedes with no teleport, hard sky swap or loss of camera target. |
| G · Verify | Switch to the map and watch one complete revolution | Display computed apogee, perigee, altitude datum, speed frame, inclination, track, mission time and predicted period. Coast, save, reload and confirm the trajectory closes within the test budget for that model. |
| H · Replay | Review ignition and separation and run a different outcome | Support start, safe holds, pause, limited warp, restart and deterministic replay. Check a camera-only rerun and one intentionally failed ascent. Profile the same runs on high and low settings. |

## M1 acceptance demonstrations

**Run 1 · First visit.** From the title screen select the default rehearsal. Traverse the pad, inspect and restore a component, enter the capsule and launch in Cinematic mode. Let the camera director finish a continuous mission through circularization. Save a timeline, mass history, warnings, orbit elements and sample renders. No buttons to future features.

**Run 2 · The same launch, different eyes.** Repeat the seed and flight commands, leave the camera manual, and use a different rendering cadence. View the tracking shot, a separation mount and cabin. Verify identical discrete event ordering and flight-state equivalence. Show what happens to a camera attached to a detached stage.

**Run 3 · A deliberate hold.** Hold before launch for 30 seconds of simulated world time. Move between crew and control. Verify that range time and weather can advance while countdown time is held. Release only when the displayed condition clears. Confirm only one launch and a consistent new epoch. Use pause separately to demonstrate that pause freezes the world.

**Run 4 · A failure with a cause.** Apply a documented test-only loss of available thrust or early cutoff that makes the scenario miss its objective. A suborbital arc crossing 400 km must fail. The display and debrief must identify the missed condition. No state reset, position snap, secret velocity addition or automatic award.

**Orbit criterion.** For the default rehearsal, after the final commanded circularization burn, require a bound orbit with both osculating apsides in the scenario band, engine off, no surface intersection and a full unpowered revolution remaining in that band under the selected nominal model. Use an unwrapped orbital angle or equivalent crossing test. Log propellant, altitude datum, time and any modelled perturbations. This is a game acceptance band, not an ISRO flight tolerance.

**Close M1** only with a real desktop build, all four runs, the [quality checks](QUALITY_STANDARDS.md) applicable to M1, inspected renders at pad, cabin, separation and orbit, and updated run instructions. Advance to the [return journey](ROADMAP.md) immediately.
