# Quality standards · Evidence for a release

## When work counts

For every player-facing change demonstrate the input, the changed state, the resulting sight or sound and a way back. Verify a normal path, invalid action and retry. Test the adjacent system most likely to break. Build and launch the applicable runtime. Inspect the **actual** rendered output. A green build alone does not close a visual or interactive task.

Use **pass**, **fail**, **blocked** and **untested**. Pass needs a reproducible command or route, build reference, observed result and evidence. An unavailable platform is untested or blocked. A substitute run proves only its own path. Record issues with reproduction steps. Carry incomplete work forward explicitly. Do not weaken a check to obtain a pass.

Keep a short [review report](documentation/REVIEW_TEMPLATE.md) per checkpoint in `documentation/`. Keep raw video, logs, captures and profiler files in ignored `artifacts/<checkpoint>/`. Include enough numbers, settings, reproduction notes and visual findings in Git to repeat a test if local artifacts disappear. Use the tested code revision, or identify the checkpoint commit by subject when the report ships with it.

## Budgets to validate

These are proposed engineering goals. There are no measured FPS, supported GPU or minimum-spec claims yet. Report output size **and** actual internal resolution, native or reconstructed. Time real rendered frames, excluding generated duplicates.

| Profile | Output | Target | Starting renderer strategy |
| --- | --- | --- | --- |
| Low PC | 1280 × 720 | 30 FPS, 33.3 ms | Conventional mesh LOD, baked ambient light, limited shadows, layered clouds, cheap water and capped effects |
| Performance | Adaptive | 60+ FPS, 16.7 ms | Dynamic resolution and selected effects, clear instruments |
| High | 1920 × 1080 | 60 FPS, 16.7 ms | Scalable atmospheric and terrain detail |
| Ultra · primary | 2560 × 1440 | 60 FPS, 16.7 ms | Hero materials, quality lighting, local volumetrics and high-detail Earth |
| Cinematic | 3840 × 2160 | 30 FPS, 33.3 ms | Best validated effects, optional reconstruction explicitly reported |
| Web | Adaptive, record size | 30 FPS minimum, 60 where feasible | Capped pixel ratio, progressive packs, WebGPU and WebGL 2 paths |

### Low-end PC is a first-class build

Design against an initial **four-core, 8 GB Windows PC with an engine-compatible integrated GPU or older entry-level discrete GPU**. Identify an actual test model and driver before claiming support. Start with a 3.5 GiB game working-set budget and a 1.25 GiB resident graphics-resource budget for the low preset. Measure shared memory without counting allocations twice. Adjust estimated budgets with evidence. No assumption that all 8 GB machines can run Unreal.

- Provide a safe first launch, low preset before loading the pad, a settings recovery path, capped frame rate, dynamic scale floor, texture budget, render distance, shadow, cloud, effects, postprocessing and view-count controls. Render text at output resolution. Offer a preview and revert for risky changes.
- Reduce reflections, particle overdraw, volumetric steps, fine meshes, shadow distance and concurrent nonessential feeds first. Stream or evict detailed interiors outside inspection. Use baked or analytic approximations **for appearance**. Keep gameplay, timestamps, inputs, indicators, inspection, trajectory and warnings intact.
- Always test a path without hardware ray tracing, advanced virtual geometry or expensive dynamic GI. Detect capability before use. Provide a local browser path for hardware below the tested native floor. A browser result cannot close the native low-end test.
- Benchmarks on the development Mac at reduced quality are useful for comparisons. Hardware evidence for a Windows claim must come from Windows.

### Benchmark protocol

1. Use a packaged build with named revisions and scenario seed. Record CPU, GPU, RAM, OS, driver, display, power state, graphics backend and settings. Use the same camera track, simulation time and inputs. Capture a cold start and a warmed run separately.
2. Record pad traversal, ignition and tower smoke, staging, cabin, inspection, ground-to-orbit transition and orbital coast. Add reentry, splash and control-room feeds when available. For each workload record three repeatable passes, generally 60 seconds or the entire event for shorter sequences.
3. Collect frame-time median, p95 and p99, average rendered FPS, stalls over 100 ms, CPU and GPU times where available, memory peak and trend, dropped simulation time, asset sizes and load times. State the metric convention. Initial pass target per scene is a median within the profile budget, p95 within 1.25 times it and no reproducible post-warmup stall over 100 ms. Track cold-start stutter separately. Investigate sustained memory growth and regressions above 10%.
4. Test Ultra and Cinematic against the target M4 Max and record equivalent Windows results on identified hardware. Track misses honestly and optimize. Check the browser on desktop WebGPU, forced WebGL 2 and a touch device. Compare recorded commands and flight data after every preset change. Missing measurements remain open.

## Physics and correctness

| Test | Initial acceptance |
| --- | --- |
| Ideal orbit | Quarter and full period position error ≤5 m and velocity error ≤0.01 m/s. Maximum fractional energy drift ≤0.000001. The 90% speed case intersects the reference sphere. See [fixture](tests/fixtures/circular_orbit.json). |
| Synthetic separation | Account for all parts and stores, no duplicate IDs, no unmodelled impulse. For isolated tests normalize mass and momentum residuals by the sum of magnitudes with a 1 SI unit floor and bound each by 1e-9. |
| Numerical health | No invalid values, negative resources, duplicate events or impossible body parents. Quaternion norm error ≤1e-8 after normalization. Halving step size must agree within documented per-phase tolerances. |
| Same build | Identical seed and commands give identical canonical state hashes and ordered discrete events at checkpoints across 30, 60, 144 FPS presentation, headless and alternate cameras. Exclude display-only state. |
| Native vs WASM | Same discrete order, ownership and mission outcome. In the ideal case apply the fixture to both. Initially require M1 event times within one nominal tick and matched-time pre-event positions within 10 m and velocities within 0.1 m/s. Compare equivalent sides of discontinuities. Define justified longer-coast budgets before testing. |
| M1 | Pass all [four demonstrations](FIRST_MILESTONE.md). Computed stable orbit and a credible missed-orbit result, with no scripted motion correction. |
| Complete flight | Continuous nominal mission, abort, failure families, no-fault counterpart, accelerated coast against reference, module separation, deployment and recovery. Trace each displayed indicator and alarm to its data. |
| State recovery | Save, reload, branch and replay across stage, time-rate, authority and failure transitions. Test interrupted save, malformed data, unknown versions, pause and device loss. Preserve original saves. |
| Performance independence | Identical flight commands and timing across low and high presets. Under overload slow presentation or effective warp with visible indication. Never discard elapsed simulation steps silently. |

## Visual, interaction and sound review

- Apply [model accuracy](MODEL_ACCURACY.md) to every real-world 3D asset. Require documented dimensions, reference comparisons, corrections, uncertainty and cross-client evidence for the corresponding milestone. Reopen existing models with visible mismatches.
- Inspect at least one actual output for every changed visual path. For M1 cover V01–V09 in their first playable form and the control state on the simple desk. For release cover V01–V12 in [direction](VISUAL_DIRECTION.md), with representative pairs on low and high presets. Compare motion, silhouettes, materials, lighting and atmospheric continuity against matched references. Record a concrete observation per shot. Revisit defects after changes.
- Review the whole shot before calling a scene polished. Save matched gameplay, close and wide views on both presets. In crew scenes inspect faces, posture, hands, seams, restraints and contact with the surrounding equipment. Check the supporting people, materials and lighting at the same scale as the main subject. Record remaining placeholders and repeated poses as open visual issues even when every motion and clearance check passes.
- Test scale markers, horizon, shadows, antimeridian, atmospheric transitions, clipping and picking, exploded restoration, arbitrary sections, restart, role changes, cut-free ascent and attached-camera continuity. Remove development meshes, debug labels and placeholder screens from release builds.
- Complete the core path with keyboard and mouse, keyboard-accessible menus and gamepad. Check remap, focus, input duplication, controller disconnect, small text at 720p, zoom, reduced motion, colour-independent status, touch targets and display resizing. Verify tutorials work offline and are free.
- Listen to near, far, cabin, vacuum, radio and score-free captures. Test both languages, subtitles, interruption, seek, device mute, loud events and speech clarity. Verify the expected acoustic delay against the simulated path. Play back exported video to check sync.
- Exercise each visible action. Hide unfinished interactions in a playable build and list them as unfinished. No decorative active controls, fake telemetry, baked flight movies, uncredited assets or visible placeholders passed off as complete.

## Flight control acceptance

From a new profile enter the cockpit or external chase view and fly without opening an editor. Check active authority, stick response, neutral release, analog input, pause, focus loss, disconnection, disabled actions and accessible alternatives. Inspect the full framing across both graphics paths and compact controls. Compare actual states after opposite inputs, straight automatic flight, a staging decision and an unsuccessful attempt. Replay and branch to a successful outcome. Open photo and video modes on that flight and resume play with the same mission state, including any player deviation. Recheck input on target hardware.

## Film acceptance

- From a fresh profile reach ignition without a checklist, career unlock, developer command or mandatory scene. Use the accessible player controls to save two keyed cameras, make a cut, change focus, undo an edit, reopen the project and scrub through staging twice. Verify unchanged flight hashes, event order and original saves.
- Compare matched WebGPU High and WebGL 2 Low views. Inspect foreground clipping, human contact, horizons, plume continuity, exposure, ghosting and focus at the cut and adjacent frames. Check a stable camera and reduced motion. Report frame times, hardware and peak memory.
- Export a clean still, a numbered image sequence and a playable clip with synchronized audio. Compare the same range rendered at different preview speeds. Verify frame count, dimensions, timestamps, slow motion, no skipped or duplicated source events, no editor elements, and no stale frames after a seek. Check the physical arrival of ignition sound and the selected listener across cuts. Inspect the separate audio tracks.
- Rehearse at low preview settings and render a short 4K sequence offline within the storage budget. Record wall time, cadence, storage and hardware. Test cancellation, insufficient space and recovery. Keep unsupported targets open. Do not infer real-time performance from an offline render.

## Final gate

Run the [M8 checklist](ROADMAP.md) on clean local packages. Require successful macOS and Windows desktop runs, real low-end evidence, the optimized browser mission, verified asset rights, local run instructions, reviewed fixtures and a scope-to-evidence table for Q01–Q41. Separate measured device support from the requested specialist-device interfaces. Keep unresolved evidence, high-impact issues and missed targets visible. A completion claim needs observed evidence or a dated owner change to the requirement.
