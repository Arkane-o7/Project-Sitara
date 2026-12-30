# Decision record

The owner approved the following scope in four interview rounds. Later answers supersede earlier suggestions. Keep these IDs stable. When a decision changes, append the change with its reason, date and affected tests, and update the active spec. A recommendation in the engineering section is open to improvement with evidence.

| ID | Accepted decision | Accounted for in |
| --- | --- | --- |
| Q01 | Cinematic, assisted and full simulation play | M1, M3 |
| Q02 | Photorealistic environments, scale and materials | M1, M6, M8 |
| Q03 | Browser first for delivery week, plus native Mac and Windows | M0, M1, M7 |
| Q04 | Assembly to recovery, skippable phases | M2, M3 |
| Q05 | Observer, astronaut, director and ground engineer in one world | M1, M3 |
| Q06 | Maximum credible physics with explicit limits | M0–M4 |
| Q07 | Start with Gaganyaan, design for further Indian missions | M0, M5 |
| Q08 | Flagship project with early playability and iterative builds | All |
| Q09 | Unreal Engine 5 on macOS and Windows, Three.js for the web, shared core | M0, M1, M7 |
| Q10 | Both Sriharikota pads, assembly, surrounding landscape, interiors and vehicles | M1, M3, M6 |
| Q11 | Detailed HLVM3 inside and out, cabin access, cutaways and exploded views | M1, M4 |
| Q12 | Physical Earth and optional cinematic grading | M1, M6 |
| Q13 | Exposure-aware sky, realistic space and sound propagation | M1, M6 |
| Q14 | Uninterrupted liftoff and ascent with optional direction | M1 |
| Q15 | Full camera set, replay, shot editor, stills and video | M1, M4, M6 |
| Q16 | Instruments and displays appropriate to each role | M1, M3 |
| Q17 | Original score with Indian instrumentation, English and Hindi, spatial effects, score-off mode | M1, M6 |
| Q18 | Free assets and original production only. Q34 supersedes the earlier mixed budget | All |
| Q19 | Playable preparation, boarding, launch, microgravity and return | M1–M3 |
| Q20 | Consequential cockpit interaction. Omit inconsequential switch logic | M1, M3 |
| Q21 | Automated, assisted and sandbox direct flight | M1, M3 |
| Q22 | Configurable failures, scripted, seeded or instructor-triggered | M2, M4 |
| Q23 | Functional mission control and procedural unattended desks | M3 |
| Q24 | Slow motion, warp, event jump, save, rewind, branching replay | M1, M2, M4 |
| Q25 | All nine engineering views during flight, pause and replay | M1, M4 |
| Q26 | Live 3D orbital map with prediction and planning | M1, M4 |
| Q27 | Single-player only. Omit multiplayer code and services | All |
| Q28 | Direct crew selection and simple routines. No AI crew project | M3 |
| Q29 | Open sandbox, astronaut career and historical campaign | M5 |
| Q30 | Keyboard, mouse and controller first. Design for specialist inputs, displays and VR | M1, M7 |
| Q31 | Sitara is provisional. Keep the public title configurable | M0 |
| Q32 | First playable release from Sriharikota through verified orbit | M1 |
| Q33 | 1440p/60 primary target, 4K cinematic, viable low-end PC path and adaptive browser | M0–M8 |
| Q34 | Blender pipeline. Paid models for public visual reference only. Engineering documents welcome | All |
| Q35 | Credible manufacturing and environmental wear | M1, M6 |
| Q36 | Streamlined complete web mission, inspection, essential consoles and mobile exploration | M7 |
| Q37 | Verified, derived, estimated and illustrative provenance with optional details | All |
| Q38 | Restrained Indian aerospace identity | M1, M6 |
| Q39 | Persistent autonomous work, check-ins, evidence, local version history and handoffs | All |
| Q40 | Honest quality gates, functional controls, measured performance and visual review | All |
| Q41 | Starter kit, ready-to-paste prompt and continuation prompt | Starter kit |

## Initial implementation choices · 2026-12-27

These are defaults selected to make the project executable. The user did not specify their exact values.

- **Core**. C++20, CMake and a small C-compatible boundary. Compile the same numerical source for Unreal and WebAssembly. Test the second route early.
- **Scenario**. The default is a composite crewed rehearsal with the public G1 hardware baseline. Public programme targets guide play. The nominal orbit test band, scene epoch, fault seeds and art treatments are game choices.
- **Low end**. Begin by testing 1280 × 720 at 30 FPS on an entry-level Windows machine with 8 GB system memory. A browser fallback supplements the native target.
- **Production**. Use local Git and a release candidate on disk. Public release, licensing agreements, paid services and store submissions remain separate owner decisions.
- **Specialist hardware**. Require working input and view abstractions with emulation tests. Record actual device support only after real-device tests. VR certification and buying devices are outside the agreed scope.

## Future changes

Append a dated decision here when new evidence or explicit direction changes a material choice. Keep open questions in [issues](KNOWN_ISSUES.md).

### 28 December 2026 · Q03

The owner set a maximum of seven days and prioritized the browser while retaining the other platforms. This changes the delivery order from desktop first. Verify the extracted browser build first, including WebGPU, WebGL 2, recovery, abort and restore. Keep native checks and the full release criteria active. See [delivery week](documentation/browser-week.md).

### 29 December 2026 · Earlier filmmaking emphasis

This earlier order applied until the subsequent gameplay instruction below.

- **Promoted** Q02, Q10–15, Q17, Q24, Q33, Q35 and Q38. Pull the M6 filmmaker tools and M4 replay work forward. Test a complete edit and export before expanding engineering coverage.
- **Revised** Q06. Physical credibility remains essential where it affects visible motion, event timing, sound, instruments or decisions. Exhaustive simulation of invisible subsystems is no longer a goal. Document approximations, compare visible effects against evidence and preserve numerical and replay tests.
- **Retained** Q01, Q04–05, Q16, Q19–23, Q25–26, Q28–30 and Q36 as optional player experiences. Filming is immediately accessible. Defer added procedural depth, rare failure variants and engineering analysis that do not affect the footage or meaningful gameplay. Keep existing features and tests. Optional for a player does not mean verified or removed from the roadmap.
- **Unchanged** browser delivery week, native platforms, rights, storage, evidence, accessibility, Git and release safeguards. Other decisions stand. Apply the new [film acceptance tests](QUALITY_STANDARDS.md#film-acceptance) alongside the existing checks.

### 29 December 2026 · Latest owner direction

Make SITARA a spaceflight game with direct rocket control and an integrated photo and video mode. Give Q19, Q21 and Q30 immediate priority alongside visual quality, physical motion and performance. Offer automatic and assisted handling as choices. Preserve the camera, replay and export capabilities as optional in-game tools. The [flight-first order](ROADMAP.md#fly-a-mission) supersedes the earlier filmmaking emphasis. Preserve all 41 decisions, platform targets and evidence requirements.

### 30 December 2026 · Open construction

The owner broadened the game to any rocket-making, beginning with an empty hangar and directly manipulating individual parts. Prioritize the [construction loop](documentation/construction.md), flight controls and visible failures. Keep the Indian missions, sites, launchers, career, guided controls, capture tools and research requirements. Q01–Q41 retain their original IDs. Earlier wording that confines the sandbox to one national programme is superseded. This changes scope, without claiming the new capabilities passed a release check.
