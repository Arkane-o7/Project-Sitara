# Asset manifest · Production register

Everything below is planned. Nothing is imported by this brief. Each family needs individually tracked parts as it enters production. Use stable IDs to bind geometry, sockets, inspection descriptions, source claims, simulation entities and levels of detail. Keep an asset's **review status** separate from its **rights status**.

## Work order

| ID family | First use | Deliverable and moving parts | Review at closest intended view |
| --- | --- | --- | --- |
| CAL | M0 | Metre gauge, asymmetric axis rig, sample socket and shell | Unit, winding, scale, pivot and handedness after each import |
| LV | M0–1 | HLVM3 master assembly, joints, adapters, protective covers, markings, separation interfaces | Orthographic silhouette, matched reference angles, full stack and per-stage bounds |
| HS | M1 | Two individually selectable HS200 boosters, external joints, attachment detail, nozzle regions, illustrative sections | Both remain distinct after separation, correct parented mounts |
| LC | M1 | L110-G core, outer sections, internal volumes, engine region, service connections | Correct interfaces, no open seams on intended sections |
| CY | M1 | C32-G upper stage, insulation, domes, representative interior, nozzle and adapters | Check variant, frost boundaries and internal clearance |
| ES | M1 | Crew Escape System, shroud, supports, external fairings and release states | Correct shape in current variant, separate from test vehicle |
| OM | M1 | Crew and service module assembly, exterior shell, heat shield, hatch, windows, service interfaces, propulsion and power hardware | Separate bodies, working hatch, inspectable interior, no accidental doubles |
| SM | M2 | [Service module](documentation/m2-arrays.md), insulation, propulsion sockets, `wingL0` and `wingR0` yokes with leaves 1–5 on each side | Original reconstruction, G06 and G66–69. Stowed fit, sampled sweep and both runtime imports checked. Rear hardware and finishes remain estimated. |
| CAB | M1–3 | Three seats, restraints, windows, storage, panels, atmosphere hardware, signs, lights and handholds | Seated sightlines, reachable controls, collision and free movement |
| SLP | M1 | Second Launch Pad, mobile platform, tower trusses, stairs, lift, crew arm, umbilicals, trench, deluge, lightning towers, tanks, lights and mount | Walk, lift ride, clearance, distant tracking and night silhouette |
| GEO | M1–6 | Sriharikota terrain and shore, Pulicat Lake, Bay of Bengal, vegetation, roads and local water | Matched coordinates from ground to space, no tile seams |
| SKY | M1–6 | Earth base, elevation, reflectance, lights, water, atmosphere, cloud fields, Moon, stars, Sun and eclipse shadows | Day, night, oblique limb, glint and high-altitude transitions |
| FX | M1–6 | Vapour, frost, deflected exhaust, steam, spray, shock features when physically justified, dust, heat distortion and light spill | Compare stages and pressure regimes, no visible emitter boundaries |
| CREW | M1–3 | Three original crew, hands, launch suits, cabin attire, ground personnel, controllers and recovery staff | Scale, articulation, restraints, walking, push-off, grip and seated pose |
| REC | M2 | Cover, canopy types, bridles and lines, flotation, beacon, boats, recovery ship with well deck, swimmers, tow and cradle | Deployment order, changing tension, wet materials and buoyancy |
| ENT | M2 | Shield heating, plasma, cabin glow, window effects and splash interaction | State-driven response and believable motion from each camera |
| LIFT, GATE | M1–3 | [Bubble lift erection study](documentation/m3-lift.md), working barrier, moving car and fixed landing equipment | [G120 and G123](research/pad.md#bubble-lift--erection-state-29-december-2026). Check the 48 edges, gate sweep and both runtime routes. Car dimensions and final fit remain estimated. |
| VAB | M2–3 | Assembly buildings, preparation spaces, high bay, lifting fixtures, rollout transport, tracks and supporting equipment | [Bogie review](documentation/m2-carrier.md#running-gear-and-reflected-light) checks 32 wheel faces, 24 pivot retainers and light from the building to the first bend. Equipment finish and loading estimates remain open. Verify full route continuity. |
| BAY | M2–6 | [Assembly work lighting](documentation/m2-bay-light.md) from four or nine effective banks. Output and indirect fill estimated from R18 and R19. | Open-plane coverage, actual fixtures, colour, spill at doors and both tier profiles. |
| HOIST | M2 | [Bridge, two drums, falls, main block and five temporary frames](documentation/m2-hoist.md). Original SVAB reconstruction from R06, G05 and R11. | Check bridge and cable clearance, contact, G05 matched view, reverse seeks and reset after changing entry. |
| AP2 | M2 | [Six working levels](documentation/m2-platforms.md) on eastern folding and western swinging supports. Level two moves through three independent pivots. | Measured the new GLB sweep and the G05 brace run. Peak held-point error 4.13%, over target. Western depth, other levels, manual inserts, under-deck gear, paint, lighting and maintenance access remain estimates. |
| FLP | M3 | First Launch Pad and its distinct service infrastructure | [B7](documentation/m3-first.md#b7--player-registration-and-hall-lighting) checks three registered camera poses, graded route, PIF and lighting in both clients. The door-state review is in A4. [C1](documentation/m3-first.md#three-lightning-towers) adds the separate three-mast group. [MST](documentation/m3-first.md#mobile-service-tower) checks the open enclosure in three portraits. [The launch end](documentation/m3-first.md#exposed-launch-end) checks fixed tower, unloaded pedestal and trench. [Night setup](documentation/m3-first.md#night-work-at-first-pad) compares three additional short standards, daylight glass and night exposures. Resolve ambient spill, C60 and C61 alignment, surroundings, loaded motion and clearance. Keep Gaganyaan on the Second Pad. |
| SITE | M3 | Suits and checks area, transport, roads, floodlights, ground crews and supporting facilities | Connected, navigable and skippable route to the vehicle |
| MCC | M3 | [SHAR training hall](documentation/m3-room.md), screens, consoles, paired seats, intercom and lighting | Verify the live tracker, receiver, status and clocks in both clients. Check all working views against G49, F28–31. [Mac room evidence and gaps](documentation/m3-room.md#unreal-room) |
| CUT | M1–4 | Cut surfaces, internal layers, section caps, selection proxies, overlay channels and exploded offsets | Arbitrary plane tests and restoration after staging |
| HIS | M5 | Separate historical demonstrators, supporting sites, original context material and training objectives | Source, date and configuration checked for each scenario |
| UI | M1–7 | Original identity, mission insignia, type, map glyphs, HUD and physical instruments, localized captions | Keyboard focus, controller, muted play and low resolution |
| SND | M1–6 | Original speech, score, field ambience, cabin, mechanism, launch, radio and ocean stems | Rights, clean loops, phase transitions, silence and timing |

## From reference to tested part

Before authoring or signing off a part, follow [model accuracy](MODEL_ACCURACY.md). For HLVM3, start from the [current reference comparison](research/geometry.md).

1. **Identify.** Assign an ID, variant, date, intended closest distance, bounding dimensions, evidence IDs, uncertainty, owner file and state channels. Track *planned → blockout → authored → integrated → reviewed*. Blockouts stay identifiable as development work.
2. **Research.** Compare at least two useful angles where available. Align perspective before inferring scale. Record which features are supported, estimated or reconstructed. Cite public engineering documents by edition and page. When evidence is sparse, show the limitation in the viewer.
3. **Author.** Keep Blender source or a deterministic, headless Python recipe under version control. Work in metres. Separate functional parts, use applied transforms, stable origins, named sockets, correct normals, sensible UV density, instanced repetitions and simplified collision. Keep the hero vehicle's silhouette at every level. Store seeds and the tested Blender version.
4. **Section.** Make cuttable shells closed with intentional thickness. Model internal assemblies as separate solids. Supply a consistent section ID, material, pick proxy and hierarchy even at reduced resolution. Test a moving section through an interface, through nested shells and at a grazing angle. Cap only legitimate solids. Never fill the air between tanks or the cabin volume.
5. **Export.** Use versioned neutral material maps and metre-scale GLB for the web. Verify the installed UE importer on a small assembly. If needed generate engine-specific interchange or materials from the same Blender source. Emit a sidecar with component IDs, bounds, pivots, sockets, materials, LODs, units, checksums and provenance. Never rely on importer-renamed display names.
6. **Optimize.** Keep microdetail on nearby hero surfaces. Bake distance details into normals and roughness, instance repeated trusses, stream hidden internals on demand and use cheaper collision proxies. Share maps, mipmap and compress per target, cap transparent overlap and avoid loading every 4K texture at startup. Preserve readable markings and selectable interiors in low mode.
7. **Verify.** Rebuild in a fresh output location. Compare dimensions, orientation, part count, IDs, missing textures and triangles per LOD. Render front, side, three-quarter, close-up and section views. Inspect a matching in-engine image and browser image. Compare under neutral light before applying the final grade. Record unresolved defects in [issues](KNOWN_ISSUES.md).

## Rights and storage

Use original work and free assets with explicit reuse and distribution rights compatible with each intended target. A public preview of a paid model may help identify what to research. Never buy, download, import, trace, extract, retexture or redistribute that model, its textures or previews. Derive new geometry independently using public measurements and documentation. Prefer a recreated approximation when permissions are unclear.

Add a row in [credits](assets/credits.csv) before integrating any shipped model, texture, font, sound, geographic layer or other third-party content. Record original recipes too. Group derived variants by the parent ID and document changes. Keep redistribution and engine restrictions visible. Exclude third-party exceptions, unattributed web imagery and unapproved marks. Do the same for required software notices. Generate offline credits and test they travel with the package.

Keep temporary downloads under ignored `assets/cache/`, research notes under `research/` and renders in `artifacts/`. Preserve original sources and recipes necessary for clean builds. Review large binaries deliberately before committing. Do not depend on an uncommitted workstation-only asset for a reproducible build.
