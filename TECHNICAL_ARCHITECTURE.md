# Technical architecture · One mission, two renderers

## Ownership

Use a single, engine-independent C++20 library as the owner of simulation time, bodies, state transitions, resources, crew tasks, failures, objectives and replay. Compile it natively and through Emscripten. Unreal and Three.js issue commands and consume immutable snapshots. Presentation never writes position, propellant or mission success.

```text
scenario + vehicle + site + model versions + seed
                         ↓
commands at a tick → simulation → events + state → recorder → replay / fork
                         ↓
                immutable snapshots
                ↙                ↘
      Unreal adapter         browser worker
      desktop views          Three.js views
```

| Path | Owns | First proof |
| --- | --- | --- |
| `simulation/` | Portable numerical library, command-line runner and public boundary | CTest integrates the reference orbit |
| `missions/` | Scenario, vehicle, site, environment and objective data | Load [the rehearsal definition](missions/gaganyaan/reference.json), reject unknown units and missing components |
| `desktop/` | UE5 C++ project, build rules, client adapters, environments, controls and UI | Real executable renders a moving body from the library |
| `web/` | TypeScript, Three.js, WebGPU and WebGL 2, worker bridge, touch UI | Same scenario and command trace through WASM |
| `blender/` | Python recipes, assembly, export and render checks | Rebuild part and inspect cross-section |
| `assets/` and `audio/` | Authored content, licenses, manifests and small offline packs | Resolve one component and event in both clients |
| `research/` | Provenance, uncertainty, measurements | Resolve a displayed claim to a source record |
| `tests/` and `tools/` | Independent fixtures, validators and automation | A negative case fails for the intended reason |
| `documentation/` | Build decisions, review reports, reproduction instructions | Another run can reproduce a result |
| `build/` and `artifacts/` | Ignored build products, captures, profiles and local packages | Clean rebuild without developer caches |

## Portable boundary

Keep the implementation free of Unreal headers, global engine state, DOM access, implicit unit conversions and wall-clock reads. Use CMake for standalone and WASM builds. Let UnrealBuildTool compile the same source as a module through a tested integration or link a matching native library per platform, architecture and configuration. Track source and ABI revisions so stale binaries fail early. Avoid duplicate compilation. Keep allocator ownership on one side.

Begin with a small versioned C interface. Its operations should describe the lifecycle below. Choose concrete names when implementing it.

| Operation | Obligation |
| --- | --- |
| Create | Validate scenario ID, revision, units, seed, checksums and required capabilities. Return an isolated handle or diagnostic. |
| Enqueue | Accept commands with integer tick, stable sequence number, actor and target IDs and typed arguments. Return accepted or a reason. |
| Advance | Advance to a bounded tick or earlier requested event. Return the actual tick reached and event range. |
| Read | Copy a versioned snapshot and ordered events into owned or caller-sized storage. Report buffer requirements. |
| Save and restore | Round-trip a portable, versioned state including PRNG, pending commands, authority and clocks. Reject unsupported versions without damaging the live session. |
| Destroy | Release all instance-owned state and buffers. Test repeated start and teardown. |

Use explicit layouts with lengths and a documented byte order. Never transfer raw C++ object graphs. Avoid exceptions crossing ABI boundaries. Represent 64-bit tick IDs without JavaScript precision loss. Batch event reads. Refresh JS views when WASM memory grows. Test two independent sessions to detect globals.

### Required snapshot and events

| Record | Minimum data |
| --- | --- |
| Header | Schema, scenario and model revisions, run and branch IDs, tick, epoch, countdown, mission elapsed, mode, warp, current phase |
| Entity | Stable ID, parent or free-body status, frame, position, velocity, orientation, angular velocity, mass, resources, health and active actuators |
| Crew and station | Selected crew, location, restraint, tasks, console ownership, checklist, power and availability |
| Environment | Rotation, atmosphere, lighting instant, consistent weather sample and communication visibility |
| Telemetry | Channel ID, source entity, value, units, frame, sample tick, valid/stale/unavailable flag and assumption link |
| Event | Tick and sequence, kind, involved IDs, cause, previous and resulting state, human-readable explanation key |

Presentation interpolates only across compatible snapshots. Split at topology changes. Keep stable child IDs after separation. Never interpolate through a discontinuity or play an event twice after a seek. Use a bounded queue with backpressure. Coalesce obsolete display frames while retaining all recorded commands and events.

## Coordinates and precision

- Use SI metres, seconds, kilograms, radians and double precision in the solver. Define the initial inertial frame explicitly. For a simple reference, +Z is north, +X is the epoch reference direction, +Y completes a right-handed frame. Record epoch convention, orientation model and validity. Store Earth rotation once. Use Earth-fixed geodetic coordinates for site and terrain, and east, north, up for local operations.
- Store the vehicle body axes, principal axes and quaternion direction in one tested header. Document component order and normalization. Transform positions, velocities, ordinary vectors and axial vectors correctly when changing handedness. Check transformed angular motion with a known right-handed rotation.
- Convert local east, north, up to Unreal X north, Y east, Z up in centimetres. For Three.js use X east, Y up, Z south in metres. Define one authoritative asset basis in Blender, export units and GLB node conventions explicitly and verify importer conversions. No double rotation or silent metres-to-centimetres scaling.
- Use [UE Large World Coordinates](https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-in-unreal-engine-5), camera-relative transforms, appropriate depth ranges and rebased local geometry. Keep the core in inertial space when render origins change. Transform particle histories, shadows, decals, camera attachments and velocities at the same boundary. For the web, subtract the camera origin in double precision before GPU upload.
- Use one globe with nested levels from a low-resolution global mesh to local terrain. Match coast, elevation, normals, cloud lighting, horizon and shadows through transitions. Test a near bolt and a distant limb in one flight. Retain one geographic anchor through map transitions and origin shifts.
- A scale rig must include a one-metre gauge, labelled axes, a nonsymmetric object, a rotating socket and a known site point. Test round trips, latitude extremes, antimeridian, a camera at the capsule window and a released stage.

## Desktop first

1. Probe the actual Unreal Editor version and path, available disk, Metal toolchain or Windows SDK and compiler. Match the engine's requirements in [technical sources](RESEARCH.md). Pin the tested combination in the build notes. A launcher icon is insufficient. If the engine requires a manual account, license decision or privileged setup, report exactly what is needed and continue independent work.
2. Establish the C++ adapter, one map and a simple native view of the simulation. Use UE for landscape, rendering, local character motion, interaction, sound and UI. Treat local ragdoll and secondary motion as cosmetic. If contact affects mission outcomes, it needs a core command or core-owned model. Do not let engine rigid-body simulation fight the flight model.
3. Build ordinary LOD meshes and scalable lit materials first. Test advanced geometry, virtual shadows, ray tracing, global illumination and high-cost volumetrics per backend. Make them optional. Keep a conventional shadow, baked lighting and cheap atmosphere path in regular tests.
4. Automate project generation, cooking and packaging for each platform after a minimal working build. Launch from a clean local directory. A passing editor session does not establish packaged support. Preserve module code and content required to regenerate the packages.

## Browser companion

Use TypeScript with a pinned Three.js revision and a lockfile. Run the numerical core in a worker, send transferable buffers or compact snapshots, and start with single-threaded WASM to avoid a shared-memory hosting requirement. Prefer the [WebGPU renderer](https://threejs.org/docs/pages/WebGPURenderer.html) and test forced WebGL 2, missing contexts, resize, orientation, suspend, visibility changes, keyboard focus and touch. Offer a clear capability message when no backend works.

Provide the entire nominal mission in streamlined form, essential controls and director panels, full component selection, optimized section views, camera and map access, adaptive Earth and touch-friendly exploration. A lite pack can reduce geometric detail and optional shots. Retain the core flight outcomes. Defer heavy assets until selected. Bundle a small baseline locally. Resume after context loss from the last intact state. Pause safely when backgrounded unless the player explicitly selected a different policy. No sign-in or cloud service required.

## Interactions and devices

Define named actions with semantic arguments, never raw key codes in flight logic. Separate movement, seated, map, inspection, replay and UI contexts. Indicate which one has focus. Support remapping, dead zones, inversion, sensitivity, hold and toggle choices. A focused slider cannot also command the craft. Confirm consequential actions and prevent duplicates.

Ship keyboard, mouse and gamepad operation first. Expose adapters for sticks, throttles and switch panels. Separate view pose from command authority for head tracking and VR. Support independent monitor views and a local tablet instrument layout with a read-only default. Keep any connection opt-in, local and scoped to the player. This is one player's session. Do not build multiplayer or a hosted backend. Validate interfaces using recorded input and mock devices and list actual hardware tested separately.

## Reproducible state

Persist immutable scenario revision, data/model checksums, integrator configuration, random streams, tick and ordered input log. Save periodic checkpoints and before major phase changes. Rewind by restoring and simulating forward. Fork by assigning a new branch without changing the old log. Store camera edits separately. Use bounded memory, incremental on-disk storage, atomic replacement, integrity checks and explicit migrations. If a replay needs old data, name the missing version and preserve the original.

Prove one known trace at multiple render rates, both native and WASM, before adding more systems. Use exact same-build event and state comparisons and tolerance-based cross-platform checks in [quality standards](QUALITY_STANDARDS.md). Use [simulation rules](SIMULATION_SPEC.md) for player-visible behavior. Track deployment-specific limits as issues, never as hidden changes to physics.

## Cinematic project and offline rendering

Store the edit separately from mission saves. Reference the scenario revision, model checksums, recording and branch. Version the camera tracks, named targets, lens units, focus keys, cuts, interpolation, time mapping, listener, mix, frame size and output rate. Report incompatible recordings or missing targets and preserve the original edit.

Map output frame numbers to source times using a rational frame rate and explicit speed segments. Restore the preceding checkpoint and advance the shared core to the requested tick. Interpolate presentation only within continuous motion. Never blend across separation, impact or a cut. Reconstruct or reset history-dependent effects and audio on seek. Apply shutter sampling within each shot.

Separate interactive preview quality from final rendering. Stream frames to bounded local storage with progress, cancellation, integrity checks and an explicit resume point. Forecast peak storage including temporary frames, audio and encoding. Offer numbered image sequences when direct encoding is unavailable and report format limitations. Verify the finished movie independently. Keep web and native project data portable and record actual support per client.
