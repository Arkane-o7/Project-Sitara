# Roadmap · Fly a mission and capture the journey

This file defines the work. [Progress](PROGRESS.md) records what actually runs. The milestone numbers identify deliverables. The production order below governs scheduling. Keep a playable trunk. Carry a narrow working example through physics, controls, art and tests before scaling up a system.

## Browser visual work across milestones

Follow the gameplay priorities below during the browser week. Protect the current playable build and validate changes before integrating them.

Follow the approved [visual overhaul and test sequence](documentation/visual-overhaul.md) alongside the browser delivery week. Keep unfinished targets on this roadmap across releases.

## Fly a mission

**Owner direction, 30 December 2026, updated 23:31 IST.** Build a broad single-player rocket construction and spaceflight game. The current production priority is the [open construction sandbox](documentation/construction.md). A new vehicle starts empty in a detailed 3D assembly hall. Direct attachment, moving and copying connected hardware, radial layouts, staging and physical flight take precedence. Keep India's vehicles and missions as a detailed optional path. Keep photographic and video tools inside play. Let someone learn by launching, observing a real result, changing a vehicle and trying again. Integrate free construction, mission selection and direct piloting with the guided rehearsal. Expand the programme across persistent craft, planned burns, rendezvous, docking, exploration, EVA, career and historical missions. Record shortfalls against each outcome and the release criteria below.

Allow both a blank design and a playable example. Keep every milestone and the full release matrix. This order takes precedence over the earlier production order.

1. Make flying the natural first choice. Skip preparation or play it. Show the controls before liftoff, give the player the stick, and let them choose automatic or manual staging. Preserve authentic supervision and the existing crew and ground roles.
2. Make cause and effect readable. Compare commanded and actual pointing. Show the path flown, forecast, remaining resources and orbital objective. Test corrections, a failed attempt, retry and successful orbit using normal commands. Preserve saves, rewind, alternative branches and deterministic replay.
3. Give the player photo and video modes inside that flight. Frame, capture, pause or resume, and return to play with the same vehicle, time and authority. Keep the advanced shot tools below accessible as optional features.
4. Extend hands-on play through the remaining phases alongside environment, sound, animation, native integration and performance work. Make the browser build easy to start on modest hardware. Test portable controls, physically credible outcomes and the release matrix.

## Direct a launch film

Keep this sequence for the optional photo, video and replay tools. Preserve existing M0–M8 work, milestone IDs and regression tests.

1. **Finish the launch image.** Review the current crew poses, apron, tree line, ignition, plume and cooling wake. Match the Dawn reference cameras on both browser backends. Correct clipping, lighting and discontinuities on cuts.
2. **Give the player one editable take.** Jump to countdown or ignition from the interface. Pause, choose a mount or fly freely, track a subject, set a lens, save two camera keys, scrub and reopen the take. Export a clean still. Preserve the original recording.
3. **Cut a sequence.** Add a second camera, editable cuts, easing, rack focus, speed changes, reusable shot templates and undo. Compare a continuous ascent with a cut from the pad to a tracking lens and an onboard view of the same events.
4. **Finish an offline export.** Render numbered frames at a chosen cadence independent of preview speed. Add synchronized video and separate audio outputs. Play the result on another run, inspect every cut and prove that slow rendering preserves timing. Apply [film acceptance](QUALITY_STANDARDS.md#film-acceptance).
5. **Extend the workflow across the mission.** Apply it to preparation, orbit, separation, re-entry, splashdown and recovery. Add reversible creative controls and independently saved scenario variants. Continue optional gameplay and remaining platform work without blocking access to scenes.

Use an evidence gap or a visible failure to prioritize additional engineering. Record deferred low-impact detail with its reason and affected checks. Preserve the M8 evidence matrix. A scripted capture alone cannot pass the player workflow.

## M0 · Prove the foundation

Run the local inventory, numerical checks, vehicle asset test and render integration in [the first milestone](FIRST_MILESTONE.md). Establish a versioned scenario, a deterministic clock, input recording, an automated core run, a reusable Blender export and desktop and browser consumers. Check transport between them early. Keep the first scene small enough to profile on modest hardware.

**Exit.** A clean local build runs the independent orbit test. A visibly numbered, oriented part and one moving object agree in Blender, a real Unreal scene and a browser parity test. The same event stream has been examined in both runtimes. Real platform blockers stay open while other work continues.

## M1 · Sriharikota to orbit

Build the first playable desktop release to [all M1 criteria](FIRST_MILESTONE.md). Put the effort into one launch site, an excellent vehicle, a useful cabin, a connected countdown, continuous ascent and genuine orbital insertion. Start the benchmark capture set here. Establish meaningful controls for keyboard, mouse and controller.

**Exit.** Play the complete M1 demonstration twice with different camera choices, repeat with a hold and a deliberately unsuccessful ascent, and show the evidence for each. Keep the full mission objective active.

## M2 · Complete the flight loop

Implement orbital duties, three-day accelerated coast, communications passes, resource use, attitude tasks, deorbit, module separation, atmospheric entry, parachutes, flotation and interactive Navy recovery. Connect assembly, rollout and fueling as skippable playable readiness phases. Let players jump into validated starting states. Add manual save, recovery checkpoints, debrief and a first abort scenario.

**Exit.** One continuous default mission ends in crew recovery and an inspectable event log. Separately load into orbit, entry and sea recovery. Compare these outcomes with the continuous run. Exercise an abort and a failed recovery condition. Verify that acceleration never skips a critical transition.

## M3 · Inhabit the mission

Complete both pads, facility routes, ground logistics and physical mission control. Implement suit-up, transport, elevator, access arm, boarding, restraint, free movement in orbit and postflight extraction. Switch among three crew and four roles. Deliver the three play modes, three flight authority options, guided checklists, interactive consoles and deterministic unattended duties.

**Exit.** A hold from a console is visible in the capsule. Taking over and handing back a crew member preserves the checklist. A cabin action changes the correct display at mission control. Fly through a headset-free, fully keyboard-accessible path with no mandatory cinematic or walk.

## M4 · Investigate and experiment

Finish the nine inspection views, arbitrary section planes, component data and live overlays. Implement prediction, manoeuvre preview, ground tracks, line of sight, impact uncertainty, stage tracking and planning. Complete instructor tools, seeded failure families, replay, rewind and branch saves. Add scenario-specific explanations and evidence labels.

**Exit.** From one ascent checkpoint fly two different outcomes, scrub through separation on each, inspect an internal component at a past tick and return without corrupting either branch. Test every fault family and view in [the simulation spec](SIMULATION_SPEC.md).

## M5 · Teach and extend

- **Sandbox** opens every completed phase, scenario, role, time tool and inspection mode. Provide reset and reproducible seeds.
- **Career** moves from pad familiarization to cockpit readiness, an abort exercise, an orbit task and a full crewed rehearsal. Advance on observable objectives, give a specific debrief, persist qualifications and support retry.
- **Historical campaign** connects at least two distinct publicly documented events in chronological order. Suggested starting pair is the 2018 Pad Abort Test and 2023 TV-D1. Research each and use its own vehicle and objectives. Distinguish documented events from playable reconstruction. Unlock contextual material without restricting sandbox.

**Exit.** A fresh profile can complete, save, resume and repeat all three paths. A second mission definition changes configuration and objectives without a copy of the physics engine. Test incompatible save data and a clean restart.

## M6 · Finish the world and the filmmaking tools

Bring every asset family to its final review distance. Complete terrain, clouds, severe weather presets, astronomy, eclipses, day and night lighting, exposure, scalable reflections, inspection lighting and audio. Deliver English and Hindi mission communications, original adaptive music and a score-free mix. Complete the director workflow started in the browser week, including free and mounted cameras, focus, editable camera tracks, slow motion, clean stills, image sequences and synchronized video export. Replay must drive exports independent of device frame rate.

**Exit.** Inspect the reference shots and hear the mixes in [visual direction](VISUAL_DIRECTION.md) at day, night and dawn. Export and play a continuous launch clip with audio, then export a HUD-free still. Reproduce the same mission events in the low preset.

## M7 · Reach more machines

Ship local release builds for macOS and Windows, test low-end PC play and the target Mac, and finish the optimized local browser build. Exercise WebGPU and forced WebGL 2 fallback. Support touch-first inspection and the essential web mission. Complete remapping, input adapters, independent views and the specialist device interfaces in [architecture](TECHNICAL_ARCHITECTURE.md). Test disconnected and unsupported devices.

**Exit.** A clean player can run each primary build and complete its specified mission. Record real hardware, backend, memory, frame times, controls, audio and browser limitations. An unavailable test machine remains a named gap. Never treat a lower internal resolution on a powerful Mac as a low-end PC result.

## M8 · Release candidate on disk

Pass [film acceptance](QUALITY_STANDARDS.md#film-acceptance) from a fresh profile. Run the full [release matrix](QUALITY_STANDARDS.md) from clean build directories. Resolve crashes, false telemetry, progression blockers, visual defects, broken saves, rights gaps and target misses. Inspect a complete run from each role across the suite. Include local startup instructions, controls, preset advice, offline behavior, acknowledgments, known limitations, tested hardware, artifact locations and a reproducible build record.

**Exit.** A fresh player can install or run the local deliverables without developer caches. The release report covers Q01–Q41 with links to the evidence or a dated owner revision, all required checks pass, and the Git checkpoint reproduces the build. Stop here. Verify the final source push under the [GitHub workflow](AGENTS.md). Do not upload releases, submit to stores or create a public project.

## What to do while a dependency is blocked

Move to testable work that shortens the path to the current milestone. For example, if Unreal is unavailable, exercise the same C++ source natively, produce asset turntables, validate scale and section caps, render simulation snapshots in the browser and run headless flight tests. If imagery lacks rights, create a procedural or public-domain substitute and log the visual difference. Keep incomplete gates visible. A blocker is resolved by rerunning the failed operation successfully.
