# Simulation specification

**Contract.** Every instrument, cue, condition and debrief entry can be traced to a simulated state or an explicitly labelled forecast, estimate or illustration. The physical model runs without a renderer. Gameplay is educational and fictionalized. This is not an operational flight system.

## 1 · Mission state

For filming, automate routine procedures and let the user enter a completed phase through the same simulated state or a validated checkpoint. Preserve commands, timing and physical outcomes when changing cameras. A visual override can change the grade or a cosmetic cloud layer. A change to wind, trajectory, physical illumination or launch configuration belongs to a separate, labelled scenario with its own inputs and replay. Keep provenance available in the project and export notes even with the HUD hidden.

Model thrust, staging, atmospheric motion, orbital mechanics, re-entry, parachutes, impacts and mechanical movement to the fidelity required by visible shots, sound and meaningful controls. Document and defer extra internal detail with no such effect. Keep existing tests and never invent an instrument reading to fill a gap.

Load the [scenario brief](missions/gaganyaan/reference.json) and resolve referenced datasets before simulation. It contains public goals and test settings only. Create separate versioned vehicle, propulsion, environment and mission files with units, ranges, uncertainty, [sources](RESEARCH.md) and validation. Reject missing physics inputs with field-specific messages. Use transparent game approximations while improving coverage. Keep independent state machines for phase, holds, vehicle membership, controller authority, crew location and tasks.

| Phase | What the player can do | Evidence for advancing |
| --- | --- | --- |
| Assembly and rollout | Inspect modules, observe integration, complete readiness tasks, follow transporter and connections | Required parts present, readiness records and launch site reached |
| Preparation and boarding | Supervise simulated fueling and services, suit up, travel, ride lift, access cabin, check in | Assigned crew aboard and restrained, cabin and ground conditions acknowledged |
| Countdown | Review polls, correct an issue, hold or release, watch the access arm clear | Valid readiness and countdown state. One release event when physically permitted |
| Ascent | Steer, manage stage separation, monitor loads and propellant, check the orbit and choose assistance | Calculated motion, propellant use and vehicle events trigger transitions |
| Staging and insertion | Track detached bodies and monitor orbital module deployment | Correct attachment tree and osculating elements computed from state |
| Circularization | Time service engine start and cutoff, watch speed error and residual resources, or delegate | Actual coast qualifies against the scenario orbit test |
| Orbit | Unstrap, move between stations, inspect systems, monitor consumables, observe Earth, plan manoeuvres and follow communications passes | Objectives and recorded decisions allow a return or contingency |
| Return | Commit a simulated deorbit, check the predicted path and separate modules | Crew module independently propagates before atmospheric entry |
| Entry | Watch descent, loads, heat, cabin state and radio availability | Deceleration and valid transition conditions, with failures handled explicitly |
| Descent | Observe protective cover separation, stabilization, main extraction and inflation | Canopies exert forces over time. Water contact uses position and velocity |
| Sea recovery | Check flotation, righting, beacon, rendezvous, towing and crew extraction | Crew accounted for on the recovery vessel or an explicit alternate outcome |
| Debrief | Inspect objectives, event causes, graphs, branch points and source limitations | Save the run and allow replay, retry or return to menu |

Use the phase order in G06–G11. Render two cover parachutes, two drogues, three pilot parachutes and three mains in their respective phases per [ISRO’s test description](https://www.isro.gov.in/ISRO_EN/Gaganyaan_Drogue_Parachute_Deployment_Tests.html). Track actual canopy states, inflation, attachments and load consequences. Use a publicly described well deck trial as the basis for one recovery interpretation. Vary sea state, recovery delay and off-target cases.

**Alternate paths.** A hold is reversible. A scrub ends that attempt with explanation. A pad or ascent abort changes the active vehicle and recovery path. A missed orbit must allow a plausible contingency or explicit failed mission. Never award the nominal sequence because an animation ended. Keep scenario start points as validated checkpoints with explicit prior assumptions and the correct parentage, resource levels and controller ownership.

## 2 · Flight model

Start simple enough to validate, then add fidelity one contribution at a time. Run a reference case with each contribution enabled and disabled. Document the domain of each model.

| System | Implementation requirement | Independent check |
| --- | --- | --- |
| Clock and integration | Fixed-step, double-precision state. Start with RK4 for smooth motion. Align or split at events, localize crossings, evaluate simultaneous events in stable order. Refine under rapid changes. | Repeat at half step, compare states, invariant errors and event order. No frame-rate coupling. |
| Translational motion | Integrate net forces including gravity, thrust and aerodynamics. Handle attached restraint on the rotating pad. Advance released bodies independently. | At-rest surface motion agrees with Earth rotation. No engine lift when restrained. Vacuum orbit fixture closes. |
| Rotational motion | Six degrees of freedom, quaternion orientation and body rates. Track centre of mass and inertia as propellant changes. Account for moments and command authority. | Torque-free tests, symmetric loads, normalization, axis and damping tests |
| Mass and propulsion | Separate dry mass, stores and consumption per component. Use documented or labelled estimated thrust histories and operating envelopes. Distinguish solid, liquid and cryogenic behavior. | No negative stores, impossible restarts or throttle inputs. Fuel exhaustion produces a cause and a physical consequence. |
| Separation | Transfer each component exactly once, conserve mass and account for impulses and momentum across all children. Keep stages visible and selectable while tracked. | A zero-impulse synthetic split and a symmetric impulse case conserve the expected quantities. |
| Atmosphere | Density, pressure, temperature, speed of sound, rotating-air-relative velocity, wind and altitude-dependent drag. Track Mach, max dynamic pressure and proper acceleration. | Zero relative flow gives zero drag, drag removes air-relative energy and no meaningful drag remains in the vacuum test. |
| Orbital motion | Central gravity first. Add oblateness, high-altitude drag and further effects where the three-day error study justifies them. State the datum. | Two-body invariants in the ideal model. Compare secular behavior separately once perturbations are enabled. |
| Entry and ocean | Model aerodynamic heating with a stated approximation, accumulated heat load, shield condition, communications effects, changing drag area, wind drift, flotation, waves and righting. | Denser air and velocity affect the display consistently. Canopy deployment changes the descent. A capsized test capsule recovers or reports a fault. |
| Onboard systems | Linked power, cabin pressure, oxygen, temperature, communications, attitude, warnings, consumables and mission state. Model only decisions with visible consequences. | Loss of power changes dependent instruments. Acknowledging a warning does not cure the fault. |

Keep any aerodynamic or thermal approximation clearly identified. Never show a colour overlay as a measured stress field without supporting data. Run parameter sweeps for uncertain inputs. Explain which assumptions materially change the result. Reconcile visual venting and fuel bookkeeping at the fidelity claimed.

### Independent orbital checks

Use the [circular fixture](tests/fixtures/circular_orbit.json). In the ideal test let `r = R + h`, `v = sqrt(mu / r)`, `T = 2π sqrt(r³ / mu)`. At a quarter period the object is on +Y travelling toward −X. After one period it returns to the initial position and velocity within the stated tolerances. The reduced-speed case intersects the reference Earth. The runtime solver must integrate these states independently.

In flight compute specific energy, angular momentum, eccentricity and apsides from the current position and velocity. Handle radial, circular, equatorial and unbound cases without undefined angles, invalid display values or negative orbital periods. For a circular equatorial orbit show a consistent reference longitude in place of undefined angles. Distinguish geocentric test altitude, map height and local terrain clearance.

The default acceptance uses the game band in the scenario. Crossing the target height alone is insufficient. Check a whole coast after circularization, including both apsides and no propulsive assistance. A mission result and an instant predicted orbit are distinct. Store achieved values, elapsed coast, reason codes and initial versus remaining propellant.

## 3 · Time, replay and predictions

Maintain a monotonic world clock, countdown clock and mission elapsed time. Establish the launch epoch on release. A countdown hold does not freeze the world. Pause freezes simulation and resource use but still allows the observer and inspector to move. A radio delay or audio tail is tied to the chosen listening timeline.

- Support 0.01× slow motion, 1×, intermediate rates, and thousands of times normal speed during validated coast. Start with 1× as the upper limit for critical phases. Track requested and effective rate and show why limits apply.
- Fast coasting requires a validated analytic, adaptive or event-bounded solver. Compare with a fine-step reference over the full mission. Scan the interval for events, including thresholds that cross twice. Re-enter fine integration before the earliest possible crossing, command, warning, resource depletion or planned manoeuvre. Never advance past a pending hazard.
- **Next event** stops before an actionable event with time to respond. Jumping to a phase from the menu uses a named checkpoint. A live jump must preserve all consequences to that tick.
- Save scenario and model versions, seeds, event order, crew, resources, pending faults and control authority. Keep replay camera data separate. Seek by restoring the nearest prior snapshot and replaying commands. A new command in the past creates a sibling branch. Preserve the original run.
- Forecasts operate on a copy. In the globe map show current and future arcs, apsides, inclination, velocity, period, ground tracks, station visibility, communication predictions, day and night, separated bodies and a splashdown area with uncertainty. Split antimeridian paths. Timestamp predictions and invalidate stale results after an event. A preview must be cancellable without mutating flight. Commit a manoeuvre only through the normal command system.
- Use the same active entity and follow target when zooming from cabin or chase view to the globe. A detached body retains its last valid identifier and a reason when tracking ends. Make assumptions behind station placements and range forecasts visible.

## 4 · Players, procedures and control

**Authority.** Authentic delegates the nominal launch to a scenario controller with crew supervision. Assisted maps requests to bounded controls and checklist prompts. Direct sandbox allows player action within the modelled capability of the selected system. Reject unavailable actions with a visible reason. A role switch or recording camera must not accidentally seize flight control.

**Hands-on ascent.** Allow flight control from the title or after a normal count. Route pitch, yaw and roll through the physical core. Keep staging separate from steering. Show enabled inputs and safe stage opportunities. Preserve the instrumented automatic trajectory as a reference for an unmodified launch. Make a deviation, a missed orbit, recovery and retry legible. A camera change cannot restore nominal motion. See [pilot handling](documentation/piloting.md).

**Hands-on insertion.** Let the pilot take the service engine controls during transfer and firing. Recompute a time cue from the current orbit, expose signed tangential speed error during the finite burn and allow early and late inputs. Preserve missed windows and fuel depletion. Let the pilot return control to guidance or retry from a branch. See [the timing exercise](documentation/piloting.md#time-the-service-burn).

**Manual attitude in orbit.** After qualification, allow the pilot to hold an inertial direction and slew it with the flight stick. Resolve the input in the same fixed mount as Nav, cap the requested rate and spend propellant through the physical jets. Show attitude error, actual angular speed, jets firing and their cumulative propellant use. End manual slewing at release, handover, power loss, a new target or return preparation. Keep the certified coast unpowered. See [orbital handling](documentation/piloting.md#turn-in-orbit).

**Orbit changes.** Once a complete unpowered lap qualifies, allow a pilot to predict the result of thrusting along or against the local horizontal. Compare with a coast to the same time. Require a settled target and protect an estimated deboost reserve. Separate preview from ignition, allow an early cutoff and record the flown apsides at cutoff. A later manoeuvre cannot replace or extend the original qualification test. See [limits and verification](documentation/piloting.md#orbit-change-model).

**Crew.** Give the player three selectable, original crew members. Track seat, local pose, activity, suit, restraint and task. Unselected crew use simple deterministic procedures. Queue requests until they can transfer safely. In microgravity use inertia, handholds, push-off, damping at contact and collision limits. Restrained players retain camera movement. Provide a reduced-motion route with snap views and assisted movement.

**Cabin.** Prioritize readiness and checklists, restraint, power buses and battery state, atmosphere and temperature, radio, navigation, attitude mode, alert acknowledgement and consequential emergency actions. A usable control has a label, a permitted phase, feedback, a command and an observable effect. Inert hardware can remain visible without an interaction affordance. Use ergonomic reach and optional hand animation for important interactions. Offer guided explanations. Unpublished layouts are reconstructions.

**Mission control.** One shared telemetry service supplies the physical room, graphs and overlays. Each role needs an actionable task.

| Station | Read | Act |
| --- | --- | --- |
| Flight director | Polls, conflicts, mission objectives | Call a poll, hold, release or declare a scrub |
| Vehicle and propulsion desks | Stage readiness, consumption, engine flags | Review a fault, report readiness, request a hold |
| Dynamics and tracking desks | Trajectory residuals, orbit, ground track, forecast validity | Compare a plan, select a track, flag an off-nominal path |
| Crew health and environment desks | Status, pressure, power, trend history | Coordinate a check, select a response or mark no-go |
| Communications | Channel, delay, link state, missed calls | Route a call, request readback, see it delivered or queued |
| Weather | Wind, clouds, lightning, readiness | Report a simulated constraint or clear it after conditions improve |
| Recovery | Last position, uncertainty, sea conditions and crew | Assign a simulated recovery approach and track extraction |

A stale link shows last value and age or no data. The simulation can know more than the ground station. Make omniscient instructor telemetry explicitly distinct. Polls collect live prerequisites. A manual vote never rewrites a sensor reading.

## 5 · Failure matrix

Provide scenario scripts, seeded random triggers and an instructor panel. Default cinematic flight has no random faults. Each fault definition needs phases, preconditions, onset, observable effects, propagating dependencies, possible response, terminal outcomes and replay events. Rates are fictional gameplay settings unless supported.

| Family | Required example and proof |
| --- | --- |
| Ground | Weather or readiness hold, re-poll and scrub. Launch remains inhibited until conditions clear. |
| Ascent | Engine anomaly, failure to separate and navigation error as separate tests. The trajectory and warnings diverge for distinct reasons. |
| Escape | Distinct simulated pad and ascent cases. Correct crew body, escape transition, parachutes and recovery or lost objective. |
| On orbit | Communications loss, power loss, depressurization and life-support malfunction. Explore a recoverable fault and a cascading one. |
| Return | Shield degradation, late or partial canopy deployment and off-target water landing. Display resulting heat, loads, drift and recovery plan. |
| Recovery | Delayed responders, unstable flotation and missed contact. The clock and resources continue to matter. |

For every family run a fault-free control, injection, recovery or explicit failure, replay and a rewind before onset. Include an impossible-phase injection and confirm rejection. Persist the cause, never silently retry.

## 6 · Engineering exploration

Use a visual copy of the assembly graph with the selected snapshot's real attachments, values and status. Shifting a view must never shift a physical mass. Allow live, paused and historical inspection. Selecting the same component in a graph, search result, 3D view or alert resolves the same stable ID. Focus, back, undo, reset and return to the prior camera should be predictable.

| View | Interaction | Proof |
| --- | --- | --- |
| Exterior | Walk or zoom from whole vehicle to a joint. Pick visible parts. | Selection and labels survive LOD changes. |
| Exploded | Spread by stage, then by local subsystem. Adjust separation amount. | Reassemble precisely. Preserve parts already physically detached. |
| Cross-section | Translate and rotate a plane along any axis, flip its side, snap to axes, focus a layer. | Shells have thickness, caps have the correct material, empty volume stays empty and clipped surfaces stop intercepting picks. |
| X-ray | Fade selected shells and filter layers. | Interior remains legible without broken depth ordering. |
| Isolation | Hide everything except a part and optional connections. | Return through the hierarchy with settings preserved. |
| Flow | Follow simulated resource and power links with direction, units and legend. | An inactive path stops. Illustrative connections are labelled. |
| Thermal | Inspect temperatures or estimated heating with scale and time history. | A sensor is distinct from interpolated colour and a missing value. |
| Structural | Inspect loads, vectors and estimated stress indicators. | Distinguish integrated forces from illustrative fields. Never imply a validated finite-element analysis without one. |
| Live | Follow state changes, depletion, deployment and separation in any compatible view. | Pause or seek and compare readings to the underlying log at the same tick. |

A component card should answer what it does, where it is, its current state, supported specifications, units, connected parts, data age and evidence classification. Make a short explanation available before a deeper source view. Use a visible timestamp when examining the past. Maintain a clear route back to the live flight. Verify a section through a moving assembly before, at and after separation.
