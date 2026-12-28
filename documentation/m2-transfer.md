# From the cabin to three places on deck · M2

In the development checkout use `python3 tools/desktop.py --mute` or the matching browser preview. On Earth press **P**, **4**, **Enter**, then follow the [ship sequence](m2-ship-view.md). On dry support open **N**. Choose **Equalize pressure** and watch differential and loading. Choose **Open hatch** when stable. Select one of the three seats. Close the panel to watch each transfer. Try the centre last. The rehearsal ends when all three people have arrived. A person passing the seal has left the cabin but still has to reach a bay. **P**, **7**, **Enter** prepares the finished reference mission.

## What moves

The cabin [mass, gas and restraint model](m2-egress.md) supplies the seat, passage, support share, clear and received times. Each occupied reference represents 70 kg plus 15 kg of garment from G29. The pressure shell uses the current centre of mass. The objects published in `recovery.view.poses` are full ECI transforms at the display epoch. Each person has a moving pelvis and torso, articulated thighs and lower legs, a separate knee panel pair, a head and two independently moving forearms. The selected cabin camera omits its own outer shell. A small pose solver maps the assisted reference to the pelvis and interpolates joint pitch against travel. With a person still in the centre, an outward crew member lifts the knees and tilts through the remaining space. This is constrained visual articulation, not inverse dynamics. Neutral posture and timing are estimates.

A 1.596 m high receiving deck rolls toward the actual hatch normal, even when the capsule yaw differs between recoveries. Its remaining travel is limited to 650 mm. Two original attendants hold the fixed guide. Each carriage rolls from its own bay at 4.42 m to 2.64 m and reclines. The cross track is 3.60 m from the capsule axis. Both changes of direction occur at rest. The torso and rolling chair back rise together. Shins swing down only beyond the rollers. The deck wheels, pad and shoe heights are in metres relative to the well floor. The 2.027 m hip station above that floor is a fitting assumption. The model does not simulate personnel forces, finger contact, trolley motors, suit pressure or fabric strain. Well pack 3 includes the new approach and crossing geometry. Its digest begins `3e0b7977`. Older recordings require their matching build.

## Chest markings revision 6

In `d69c247` the flag and emblem were flat solids at fixed depths. Individual folds broke through the colours, the seat identifiers and part of the valve surround. The shared [jacket panel](../blender/suit_fabric.py) now curves beneath the markings and carries the straps. The emblem, flag and bars [follow that curve](../blender/transfer_crew.py). The patch centres are 80 mm either side of the valve axis and 386 mm above the pelvis. The coloured field is 56.7 × 37.8 mm. These are [model choices](../research/recovery.md), with no new flight hardware measurements.

- Run `python3 tests/chest_fit.py build/assets` on the exported GLBs. The test samples the nearest front-facing triangle every 0.5 mm across each chest and checks materials inside the emblem, tricolour, wheel, bars, valve, straps and buckle outlines. It rejected the previous meshes, then caught a partly buried strap and the upper buckle edges during fitting. It passes all three final torsos on each tier. The authoring, browser and Unreal preparation scripts now require this check.
- At tick 283650 compare the same centre-seat crop of survey 14 in `artifacts/badges/compare.jpg`. Earlier build above, revised below. View 15 checks the profile. The nine views in each of `highfinal.jpg` and `lowfinal.jpg` use a local inspection camera on the live browser scene. In platform coordinates the eye is (seat X plus −0.45, 0 or +0.45, 3.58, 2.61) m. Aim at (seat X, 4.382, 2.386) m with 26° vertical field of view. Seat X is −1.088, 0 or +1.088 m. These camera settings are local to review. The valve can naturally occlude part of either patch from the side. The check covers the torso in its own frame, excluding moving arms.
- High has 429,204 triangles across 593 sections in the full recovery pack. Low has 130,824 across 485. Asset-only change, no recording format change. The earlier standing study and social stills predate this fix.

## Recovery visor revision 5

Compare the centre seat at tick 283650 in browser views 14 and 15 with `4cb7cdf`. The open arch has been replaced by a sealed-looking curved lens. The studio used to have a separate shield with a flat upper edge. Both views now use [the same surface](../blender/visor.py) with a dark inner hood, gasket, retaining bead, pivots and catch. See the [reference limits](../research/recovery.md). The closure is fixed to the suit. The head can still turn inside.

In the game the view ray reflects across the lens normal. It intersects an approximation of the ship's two rows of overhead fixtures in ship coordinates. The warmer glint follows the lamp on the receiving platform. The gallery is a broad reflection and the glass becomes more opaque at grazing angles. The lamps fade near the capsule. This does not simulate refraction, local occlusion or reflections of every actor. The studio uses Cycles lights and a thin transparent layer, so its visor is darker.

- Rebuild `blender/rescue.py` and both STRM packs, then refresh the Unreal materials with `SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials --mute`. Rebuild the desktop module and browser bundle. The whole recovery pack is 414,516 triangles across 587 sections on High and 122,034 across 479 on Low. The simulation and recording formats are unchanged.
- Run `python3 tests/visor_fit.py build/native/pilot build/assets`. It checks the exported lens outline and winding, then bounds each moving head and microphone by every lens triangle plane. The first corner triangulation gave a negative margin on seat 3 despite the apparent visual gap. Changing the diagonal toward the lens centre removed thin triangles. Across 110 distinct rotations per seat the minimum plane margin now measures 16.03 mm on High and 16.75 mm on Low. This is a conservative sampled model check. It does not measure clearance to the fabric or certify hardware.
- Local comparisons in `artifacts/visor` include `compare.jpg` at matching camera scale, `final-15.jpg`, `low-14.jpg`, `Unreal-high.png`, `Unreal-low.png` and the standing `Sitara-visor.png`. The silent `Receiving-crew.mp4` uses the same live sequence as revision 4. No build or capture is tracked.

## Receiving motion revision 4

28 December 2026 · `feat(crew): articulate heads, forearms and knee panels during recovery`

Compare the daylight centre seat with `7fdaf6e` in survey views 14 and 15 at tick 283650. The old hands stayed crossed at the chest throughout the transfer. The new crew keep a compact grip through the pressure shell, glance at the receiving party as the chair rises, separate the hands and rest them on the lap. The head moves inside the collar and the knee panel turns halfway between the thigh and shin. Better normal continuity across the front garment removes stepped shadows revealed by the lower hands. The [training references](../research/recovery.md) informed posture. The joint angles and sequencing are illustrative.

The shared pilot derives the motion from the time since each person cleared the hatch and the existing carriage interval. There is no new save field or independent animation clock. Full daylight states at the original 45 checkpoints matched the previous pilot exactly after removing the 12 new joint transforms. Both clients hide the selected seat's upper body in the cabin view. Each rig now has seven moving parts. The recovery pack contains 349,920 triangles across 581 sections on High and 104,532 across 473 sections on Low.

### Fit and playback

- With matching refreshed GLBs and pilots, run `python3 tests/suit_motion.py build/native/pilot build/wasm/pilot.mjs`. The prior pilot failed on the missing head. The new test checks the face and elbow centres each tick, joint continuity, the knee bisector, compact grip through clearance and native versus WASM samples. Head travel from the initial pose reached 7–19° depending on seat.
- Run `python3 tests/glove_fit.py build/native/pilot build/assets`. The first moving pose left a glove up to 67.71 mm high. Fitting each side against both lap meshes brought the twelve measured contacts to −3.03 through +3.04 mm. This samples the closest glove vertex along the local thigh normal. Negative means slight overlap. It does not calculate fabric strain or guarantee continuous collision clearance.
- Run `python3 tests/crew_fit.py build/native/pilot build/assets` and `python3 tests/deck_fit.py build/native/pilot build/assets`. Both tiers passed all six orders. Minimum sampled hatch clearance was 36.66 mm, with no rack hits. The nearest attendant was 56.45 mm away and the closest other passenger or rolling back was 25.51 mm away. The same contact thresholds apply. The final smoothing pass left the sampled vertex positions unchanged.
- Run the browser and Unreal checks below. See `artifacts/suit-v4/compare.jpg` for matched face and lap crops, `Unreal.png` for the normal desktop camera, and `Receiving-crew.mp4` for the first transfer. The clip uses the live browser build with HUD hidden from ticks 282430–282669, moving from director to inspection camera 14 at 282601. Seat order 2, 1, 3. The video is a local review artifact only.

Facial expressions and fingers are fixed. The attendant poses, garment joints and visor still need work. There is no dynamic cloth simulation. Night visibility, standalone packaging and performance on physical low-end hardware remain untested for this revision.

## Model review of revision 1

REC.Suit, REC.Chair and REC.Landing revision 1. See [evidence and rights](../research/recovery.md) and G11, G29 and G112–118. The training garment is a Sokol KV2 analogue. The dark reflective visor, counted seat-code bars, gloves and sling path are game choices. The well access gear is original. No flight garment, actual crew identity or real rescue procedure is asserted.

Compared the head-to-collar transition, piping, sleeves, valve and boots against G115–117 and the training film. For close inspection, camera 14 looks toward the middle seat, camera 15 is inside the guardrail looking across the right seat. The initial glove looked like a rounded plug. The revised one has curled separate fingers. The G115 couch has much higher knees than an upright receiving chair, the neck opening in G116 is uncovered and G117 has different arm placement. These are not calibrated views of this chair or these proportions. No defensible photographic residual is available. Larger suit folds, piping continuity, visor optics, shoulder and hose detail, skinning at joints, the seated harness fit and moving attendants need further work.

The exported upper leg pivot separation is 412 mm. The provisional G29 seal is 604 mm high and 820 to 744 mm wide with an estimated 113 mm corner radius. The sweep checks vertices in a conservative wall band and an inclined box covering the panel and protruding switches. Distances to other people are nearest sampled vertex pairs, not continuous triangle clearance. The wall reserve uses the radial bound over all yaw angles centred at the fixture. A positive seat or sole gap is above the surface.

| Test of both exported tiers | First observation | After changes |
| --- | --- | --- |
| Outer shoulder versus opening | About 225 mm inside the wall | Move laterally first. Minimum across seats, orders and tiers 15.75 mm clear |
| Feet versus controls | 28 intrusion samples | Adjust shin pitch. No sampled hits |
| Crew passing occupied centre | Nearest vertices 0.45 mm, visible overlap | Shape the path around the visor. Minimum 33.00 mm in the centre-last order |
| Deck and team | 5.36 m beyond wall on approach, legs crossed arms | 619.63 mm radial reserve, closest team sample 68.83 mm |
| Already received crew | Shared path crossed the work area | 25.29 mm minimum including rolling backs |
| Low soles | Up to 7.15 mm high | Retain heel and toe tread. Both tiers range −1.38 to +1.04 mm |
| Seat cushion | Up to 2.34 mm high | Both tiers range −2.29 to +0.34 mm |
| Detailed glove | Low knuckle crossed by 2.71 mm | Tucked the fingertip and repeated the complete sweep |

High has 151394 triangles over 401 packed sections and Low has 66054 over 344 for the whole recovery set. The hull, draft, lookout, gate, roller and cabin dimensions are tested separately. The under-arm region, rail occlusion on tight portrait views and low-poly silhouette still need attention.

## Receiving deck revision 2

Checkpoint `feat(recovery): rebuild the seated crew and receiving deck`. Compare with `721ac97`. Replay the daylight transfer and inspect tick 282488 from the normal camera, then survey 14 and 15 in the browser test. Local pairs in `artifacts/suit-v2` are `before-282488.jpg` and `final-282488.jpg`, `before-14.jpg` and `final-14.jpg`, and the corresponding views for 15. These are live browser captures at 1920 × 1080 with the HUD hidden. The standard captures below retain the interface.

- From the deck the dark faceplates previously obscured every expression. The open frames, cap edges, earcups and microphones now read across all three seats. The two attendants face inward in hard hats with reflective vest panels. The [training references](../research/recovery.md) support the clothing cues only. They do not establish an Indian flight configuration.
- In front, the old fists were nearly identical. The hands now rest at staggered heights. In profile, sleeves and lower legs show compression folds, lacing and piping. The shoulders and knees still look rigid. The faces, head angles and gloves are fixed per person. The attendants stay at the guide. There is no simulated cloth, visor mechanism or facial performance.
- Chair wheels, pivots, bolsters, handrail feet and deck covers give visible scale. A warm work light follows the platform in both clients. Low omits its shadow and smaller fittings. Browser sky fill fades under the roof. The large wall surfaces still look uniform.

Both tiers passed all six orders at 20 Hz. An early finger hit the panel and an extended toe passed too near the adjacent carriage. The final glove and sole geometry gave zero sampled rack hits, at least 36.66 mm hatch clearance, 58.62 mm to the team and 29.77 mm to another passenger or rolling back. Radial reserve stayed at 619.63 mm. Seat gaps ranged from −2.29 to +0.34 mm and soles from −1.38 to +1.04 mm. These are sampled mesh tests with the limitations above.

The complete recovery pack now contains 270,012 triangles in 491 sections on High and 94,176 in 410 on Low. File sizes are about 7.1 and 3.1 MiB. The increase over revision 1 needs profiling on the intended hardware. The Mac tests check behaviour and appearance, without establishing a Windows frame rate.

## Pressure suit revision 3

Checkpoint `feat(crew): model pressure garment folds and carry fabric shading into Unreal`. Compare the browser survey 14 from `557dd04` with the current one at identical scale. Local pair in `artifacts/suit-v3/compare-game.jpg`. The original rigid knee pads, round harness cords and block soles are now gathered knee panels, flat webbing with metal keepers and rounded tread. The forearms carry a recessed dial and mirror. The [garment evidence](../research/recovery.md) covers these estimates and the visual benchmark.

The near shot now shows shadows under buckles and across the compressed sleeves. The side view shows separate thigh flap fasteners, eyelets and the boot edge. The smaller deck view benefits most from better contrast at the elbows, wrists and waist. On Low, the coarse leg folds and simpler lacing remain visible. Garments still move as rigid segments. Seams along the arms can separate slightly from folds. Neither facial animation nor active handling by the attendants is included.

Both tiers and all six orders pass the same geometry sweep. Minimum sampled clearance to the hatch is 36.66 mm. There were no sampled rack hits. The team, neighbouring passenger or rolling back and wall minima are 56.45, 20.56 and 619.63 mm respectively. The rounded welt reduces clearance to the adjacent occupant compared with revision 2. Seat contact spans −2.23 to −0.21 mm and the soles −1.25 to +1.04 mm.

High now has 349,824 triangles over 527 sections in the full recovery pack. Low has 104,472 over 431. In Blender, each segment samples a fixed 20-ray hemisphere with 45 mm falloff. The result travels in glTF COLOR_0. In the recovery STRM version 3 only, just after each section's vertices, a byte marks whether one grayscale byte per vertex follows. Unreal uses these weights with the matte fabric material and keeps the metallic fittings on their hardware shader. The loader also accepts version 2. Rebuild both the packets and desktop client together. The live solver and recording version are unchanged.

### Standing model study

This is a separate Blender inspection of the same garment geometry. The relaxed grip, stance, studio lighting and fine yarn bump are exclusive to this view. Since revision 5 the closed shield geometry also appears on deck. There is no in-game visor switch. The full figure occupies about 350 pixels at the supplied reference scale. The harness, cuffs, lower leg openings and reflective helmet are readable at that size. The different garment and pose preclude a meaningful dimensional residual. The sleeves still show regular band spacing and cloth bunching is modelled by hand.

From the repository root, with Blender 5.1 and ffmpeg available, run the following. Adjust the Blender path as needed.

```sh
D=artifacts/suit-v3
mkdir -p "$D/studio"
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" -b --factory-startup --python-exit-code 1 --python blender/suit_study.py -- "$D/Sitara-study.png" 2160 24
"$BLENDER" -b --factory-startup --python-exit-code 1 --python blender/suit_study.py -- "$D/studio/look.png" 900 5 96
ffmpeg -framerate 24 -i "$D/studio/look-%04d.png" -c:v libx264 -pix_fmt yuv420p -crf 16 -movflags +faststart "$D/Sitara-study.mp4"
```

## Repeat

Start with the [ship build](m2-ship-view.md), using the new well pack and both rebuilt pilots. Run these in the project checkout. The geometry sweeps use NumPy and SciPy.

```sh
python3 tools/quiet.py
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/rescue.py -- build/assets
python3 tests/launch_boat.py
python3 tests/well_mesh.py
python3 tests/crew_fit.py
python3 tests/deck_fit.py
python3 tests/recovery_scene.py build/native/pilot
python3 tests/recovery_scene.py build/wasm/pilot.mjs
ctest --test-dir build/native --output-on-failure
ctest --test-dir build/wasm --output-on-failure
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/crew-full
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --exercise --output artifacts/crew-early
python3 tests/phase_starts.py --pilot build/native/pilot --day artifacts/crew-full --short artifacts/crew-early --output artifacts/crew-starts/native
```

Repeat the last command with `build/wasm/pilot.mjs` and output `artifacts/crew-starts/wasm`. The runs additionally rejected the previous well recording with `--incompatible artifacts/pass/reference-a65/recovered.sitara`. Flight reports and event histories match across the two clients at 282488 ticks by day and 5148587 in the three-day mission. All six orderings were swept at 20 Hz. The separate browser and desktop inputs use order 2-1-3.

Local evidence includes `artifacts/verify/crew-{fit-red,first-path,rack-red}.log`, `deck-neighbour-red.log`, `gloves-red.log`, `suit-sweep.log` and `deck-fit.log`. Earlier exports and captures remain in `artifacts/verify/pre-crew` and `artifacts/verify/crew-v1`. G115–118 appear only in local reference material under `artifacts/reference/suit`. No photographs, footage or builds are distributed with source.

Offscreen development tests used `python3 tools/desktop.py --rescue-test --mute --offscreen --size 1280x720` and `--low --size 1024x576` after a build. Each produced 45 checks against the native pilot. Inspect frames 29–44 in `artifacts/ue/offscreen/rescue` and `rescue-low-1024x576`. Run `cd web && BASE=http://127.0.0.1:4175 ART=../artifacts/rescue/web node test/rescue.mjs` after rebuilding both data and code. WebGPU, WebGL and the two touch sizes each completed the 21-command flight and 45 views. See the close captures `gpu-suit-front.png` and `gl-suit-side.png`. Phase starts in `artifacts/crew-starts/web` also show the lit well at night. Browser builds warn about the main chunk size. These are development builds on the same Mac. Windows, the physical low-end target and the standalone archive have yet to run this revision.
