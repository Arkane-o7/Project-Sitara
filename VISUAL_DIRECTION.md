# Visual and sound direction

## The first minute

Put flying first. Make the launch vehicle readable at a glance against the horizon. Keep the first steering inputs and the effect of changing course clear. Leave the centre of the view open for flight. Keep the title sequence skippable, the longer mission available and photo and video controls close at hand.

Open on a slowly turning Earth with the Indian subcontinent emerging into morning. The terminator runs across the land at an angle. Clouds cast shadows long enough to give the atmosphere depth. Let the player's eye find the coast before showing the title. Put **SITARA** in the dark part of the frame. Lead with **Fly HLVM3** and keep **Begin mission** and **Explore** within immediate reach. A returning player gets **Resume**. A slow device can start with the lowest globe level. Do not block play behind a logo reel.

On the ground, compose from a human eye line. Let a lit stairwell, a pair of workers and a railing establish scale before revealing the vehicle. The ocean horizon is far behind wet concrete. At the tower, the player's hand, a short gap and the capsule hatch should be the most important objects in view. In orbit, make a nearly silent look through that same window the reward for ascent.

## Material, light and place

| Surface | Look for | Reject on review |
| --- | --- | --- |
| Flight hardware | Fresh painted surfaces, slightly differing gloss, panel seams, restrained markings, fasteners and functional joints | Uniform plastic whites, decorative noise, arbitrary grime or invented plumbing presented as verified |
| Cryogenic regions | Localized frost, moisture, venting and changing roughness where justified | Frost covering every stage, a repeating smoke loop or baked highlights |
| Tower and pad | Steel structure, grated landings, cable runs, worn rails, drainage, subtle concrete repairs, water, work lights | Identical tiling, toy proportions, unused floating cables |
| Cabin | Readable switches within reach, tactile straps, fabric, realistic glare, legible dark adaptation | Vast empty cockpit, inaccessible controls, hovering labels and arbitrary flashing |
| Sriharikota | Lake and sea on the correct sides, low coastal vegetation, humid distance, local service vehicles and credible signage | Generic inland mountain ranges, wrong shoreline or identical vegetation at every distance |
| Recovery | Canopies under load, trailing lines, partially wet fabric, capsule bobbing, swimmers, boats and ship-scale water | Motionless ocean, instant canopy opening or boats clipping through the module |

Use physically based materials and consistent scene scale. Establish neutral light and grey-card renders before grading. Preserve detail on sunlit whites and a readable silhouette against exhaust. Keep the main vehicle maintained. Age infrastructure selectively around stress, moisture, traffic and repair. Use original graphics for crew and mission patches. Confirm permissions for logos and other markings before shipping.

## Earth and space

- Begin with one lighting clock, a rotating georeferenced globe, a visible coast at the correct heading and an atmosphere that behaves from ground to orbit. Use Rayleigh and aerosol scattering, gradual density falloff, slant-path extinction, physically plausible sun size and a thin limb. A blue ring painted around a sphere fails review.
- Build a streaming hierarchy for global terrain, elevation, land and sea, night lights, ocean glint and local launch detail. Keep an offline base. Validate India and Sri Lanka by comparing coastlines to a georeferenced reference at the same viewpoint. No double cloud layers baked into the surface and rendered again above it.
- Cast cloud shadows onto land and water. Use wind fields common to cloud motion, smoke and descent. Add fair weather, monsoon, cyclone and lightning scenes as controllable environments. At low detail use layered moving coverage with consistent illumination. Never displace a storm visually while leaving its effect elsewhere.
- Compute the Sun, Moon, star field and eclipses for the scenario epoch with stated model precision. Bright Earth and a correctly exposed sunlit spacecraft suppress most stars. Let dark adaptation or manual exposure reveal stars and the Milky Way. Use restrained airglow. No constant nebula backdrop.
- **Scientific** is the calibration view. **Cinematic** adds reversible grading, modest optical effects and intentional exposure. Both retain the same phase, terrain, weather and shadow geometry. Offer manual EV, camera shake, flare, motion blur and reduced-motion controls.

## Camera grammar and review frames

A director reacts to semantic events and checks sightlines. Allow instant player override and a continuous no-cut ascent. Retain focus, scale and horizon through changes. Use procedural camera motion from forces, mounts and wind, with bounded amplitude, no spurious roll and a stable accessibility option.

| Shot | Composition | Motion or sound to verify |
| --- | --- | --- |
| V01 · Dawn | Tall stack against cooling sky, warm lit tower, worker at the foot | Vapour drifts with the crosswind. No obvious particle respawns. |
| V02 · Arm | Railing converges on an open hatch with a sliver of sea | Feet contact the grating. Lift and arm have believable clearance. |
| V03 · Seat | Physical bezel and readable status in foreground, tower through a window | Visor and reflections respond to head movement. Radio call follows the poll. |
| V04 · Ignition | Locked remote long lens across the complex | Light first, then sound at the listener. Exhaust visibly pushes through the deflector. |
| V05 · Tower rise | Track past lit trusses without instant auto-framing | Steam obscures and then reveals structure. Shadows and exposure recover. |
| V06 · Separation | Attached mount with separated vehicle receding | Geometry is continuous. The chosen mount stays with its parent and the view can return to crew. |
| V07 · High ascent | Bay of Bengal below, layered clouds and continuous limb | Sky darkens gradually. Earth geometry survives near/far and origin transitions. |
| V08 · Orbit | India crosses the window in sunlight, then a later night pass | Real changing ground track, dawn, glint, localized lights and quiet cabin |
| V09 · Section | Cut through a joint and its internal volumes | Caps close, labels stay attached and unrelated shell surfaces remain intact. |
| V10 · Control | Shoulder-height shot with two legible screens in focus | Wall and workstation share data, with station latency accounted for. |
| V11 · Entry | Heat glow grazing a capsule rim | Brightness tracks the heating estimate. Sound and radio depend on role. |
| V12 · Sea | Frame from water level below loaded lines, recovery ship for scale | Inflation, drift, contact, spray, flotation and tow have continuous motion. |

Provide handheld or free-flight, ground, long-range tracking, tower, onboard, booster, nozzle, seat, cabin, control broadcast, orbital chase, map and drone views. Engine-mounted views must obey mounting and occlusion. For a lost target show a deliberate reacquisition or clear end-of-track choice. Never trap the player on a discarded stage.

A replay editor places position, orientation, focus target, field of view, aperture and exposure keyframes on a separate track with ease controls and cut markers. Support lenses by focal length and stated sensor size. Keep horizon lock optional. Provide safe-frame guides, HUD toggle, still export and video with synchronized audio at a fixed output cadence. Seeking a shot must yield the same simulation tick every time. Test framing in 16:9, ultrawide, 4:3 and portrait web views.

## Interface

Use near-black `#080E16`, atmospheric blue `#153650`, warm white `#F1F4F4` and sparing saffron `#F59A44` and green `#52C28B`. These are starting tokens. Test contrast over moving images. Reserve warnings for warnings, pair status with text and shape, and keep sustained flashing optional. Use a readable sans with tabular numbers, a compact mono for telemetry and a compatible Devanagari face with shaping. Verify font licenses and Hindi text wrapping.

- **Observer** sees discreet mission time, altitude with datum, velocity with frame and active stage. Hide all overlays with one action. Don't cover the rocket or Earth's limb with a permanent dashboard.
- **Cabin** places information in the world. Allow focus zoom and an accessible instrument overlay that reads the same channels. Inactive switches have no false affordance.
- **Control** uses dense time-aligned plots, event cursors, unit labels, sample age, clear alarm hierarchy and history. Let a player freeze a plot without freezing the vehicle.
- **Inspection** gives the component room to breathe. Use a movable cut handle, labelled plane orientation, reset, focus, system filters, short purpose statement, units and evidence classification. Make all operations possible without precision dragging.

## Sound

Build separate buses for air, structure, crew, radio, interface, ambience and score. Apply distance, travel time and occlusion to outdoor sounds. Use a bounded delay buffer and local sound speed. Reset queued one-shots on seek. At ignition, a tower microphone and a distant tracking position hear different arrivals. Inside, layer restraints, fans, relays, breathing and structure-borne vibration. In external vacuum, suppress airborne roar. Keep a clearly selected radio or internal monitoring channel independent.

Author original event-driven English with Indian voices and Hindi callouts, with subtitles and speaker names. Preserve digits and units in both languages. Use fictional voices with appropriate rights. Avoid impersonating real astronauts or repurposing broadcast audio. Acknowledgements depend on delivered events. Make radio compression, interference and link loss distinguishable from a broken audio device.

Create an original orchestral score with restrained Indian acoustic instrumentation, reflective silences and adaptive transitions at ignition, orbit and recovery. Keep speech intelligible with ducking. Provide a score-free simulation mix, volume per bus, quiet dynamic range and visual equivalents for audio cues. Use original or free, reusable sound assets only. No licensed movie or game music. Check headphone, speaker, mono and caption-only playback. Record the available mixes in the review.

## Directing a sequence

Compose the launch from three positions. Hold a wide view long enough to establish the scale of the tower. Let the booster flame appear before the distant roar. Cut to a tracking lens as the vehicle clears the tower, then to an onboard view as the coastline emerges. Keep a continuous ascent available for comparison.

Let the filmmaker move freely, orbit a selected subject or use a physical mount. Include ground tracking, aerial, onboard and orbital viewpoints. Edit focal length, sensor size, aperture, focus distance, exposure and grading. Animate focus between two subjects. Offer restrained vibration, atmospheric distortion and motion blur with a stable, reduced-motion option. Show framing guides only in the editor.

Give each camera its own editable track. Support adding, moving and deleting keys and cuts, easing, undo, naming, duplicating, saving and reusing shots. Preview slow motion and time compression. Keep a visible route back to live flight. A clean export excludes guides, notifications, debug art and the cursor.

Choose the listener independently or attach it to the active camera. Make the transition audible and controllable across cuts. Supply a synchronized mix and separate effects, ambience, communications and score outputs for post-production. Keep a score-free option.
