# Desktop controls

Choose **Build a rocket** to assemble your own design. **First flight** starts a guided lesson. **Quick launch** starts a rehearsal five seconds before liftoff. **Gaganyaan mission** starts earlier, at the pad. Resume uses a locally saved flight. History and recordings remain at the top. **More** opens career, the film editor, launch preparation and the vehicle study. **Esc** closes the list and returns to the button.

**First Signal** is a separate three-photo challenge. Its **Full game** link returns to the main menu. Both openings let you stop the movement, or select another of ten compositions. The setting for reduced motion on the computer is respected. The characters are separate animated geometry. Opening time never advances the launch.

## Interaction references

- The [assembly screenshot](https://steamcommunity.com/sharedfiles/filedetails/?id=2144756111) shows parts grouped on one edge, room to work in the middle and a compact assembly order on the other edge. A part should be identifiable by its silhouette. A player should not have to know its name, or change scenes to see where it fits.
- The [flight screenshot](https://steamcommunity.com/sharedfiles/filedetails/?id=152678470) separates flight altitude and attitude. Use stable landmarks on screen. Leave the area around the moving vehicle clear. Show more engineering detail on request.
- The [KSPedia manual](https://static-files.kerbalspaceprogram.com/pd/KSPedia-PS4.pdf) illustrates the interaction between the part palette, attachment, staging and piloting. The console button map is specific to its platform. SITARA uses its own keyboard, mouse and touch inputs.

The references informed these choices. No game assets, interface art or screenshots are distributed. SITARA's control shapes, type treatment, symbols, missions and 3D work are original.

## Opening comparison

The inspection used the existing [spacewalk evidence](../research/spacewalk.md) including the NASA images of Morgan and McClain, the EMU geometry study and the dated repair sequence. The first pass at this scale exposed angular sleeves, broad uninterrupted cuffs and an almost featureless visor. The larger foreground suit now has radial cloth shaping and procedural surface normals, hardware on the wrist and chest, extra hood and helmet fittings, individual folds and reflected light. The smaller figures have their own detail tier. The new gold visors use a reflected ray, an estimated Earth disc, day and cloud photographs and simplified intersections with the moving satellite body and solar panels. The fingers curve around the palm, with separate thumb, tool pads, seams and moving wrists. The gameplay gloves keep their existing grip points. The light rig and three-person performance are illustrations. The equipment fit and the coat pattern do not establish a configuration for Indian crew.

Compare the earlier sky06-opening captures in artifacts/verify with still04, still06-title, still07-opening and menu-inventory.jpg. Run the browser checks with separate empty ART paths for test/title.mjs, test/title-art.mjs, test/opening.mjs with CONTACT=1, test/career.mjs and test/apron-motion.mjs. Use BASE pointing to a local server. The independent landmark check still uses opening=dawn. The title check also tests the new menu at the minimum desktop dimensions with a save present. Frame cost on an integrated PC remains unmeasured.

## Build and fly

1. Choose **Build a rocket**. Start with a payload. Drag it onto the centre line or click to fit it. The parts panel follows the next open connection. You can also tab to a part and press **Enter**.
2. Add tanks and engines. A tick picks out parts compatible with the current stage. Hover or focus a part for fuel and diameter information. A mismatch can be installed for experimentation. Fix the highlighted problem before launch.
3. Add a separator to start another stage, then tanks and engines. Adjust the booster count, check thrust against weight and save. Drag fitted parts to move them. Hold **Alt** to copy or **Shift** to move a stage. Undo and redo sit beside the craft name.
4. Choose **Fly by hand** or **Autopilot**. In hand flight press **Space** for ignition and the next manual stage. Check the stage list at lower left. The centred attitude ball has a throttle on the left and stability and jet controls on the right.
5. **W/S** pitch, **A/D** yaw, **Q/E** roll. **Shift** increases liquid throttle, **Ctrl** decreases it, **Z** gives full power and **X** cuts it. Solid motors burn until exhausted. **P** pauses. **M** opens the [flight path](path-map.md). Switch from the close view to the globe or press **M** to return. Select **Engine**, **Hold** or **Flight data** to expose more controls and readings. Return with **Steer**.

These controls apply to hand flight in the construction sandbox. The guided rehearsal and First Signal have different assignments. Read the key hints in each mode.

### Reproduce the evidence

Use Node with experimental type stripping in web, the Vite server at BASE=http://127.0.0.1:4526 and a fresh ART directory per run. Use test/assembly-desk.mjs with ONLY=gl,gpu,mid,wide and test/pilot-desktop.mjs with ONLY=desk,gl,gpu,wideHD. Test/pilot-deck.mjs and test/stick.mjs cover the controls and restored flights. The comparisons are in artifacts/verify/newh-before.jpg, shelf03, pilotbefore.jpg and glass05-pilot-desktop. Use test/part-studio.mjs with UNMARKED pointing to the expanded [static package](challenge-package.md) to render the 47 tiles. Check the inventory and sheet before replacing the artwork.

## Slow connections

[Edit immediately](http://127.0.0.1:4526/hangar.html?parts) · [Main menu](http://127.0.0.1:4526/flight.html) · [First Signal](http://127.0.0.1:4526/signal.html). Use `npm --prefix .local/airframe/web run dev -- --port 4526` from main. Start with a payload and add a tank, then an engine. **Fly by hand** holds at the pad until **Space**. **Esc** cancels a pending transfer to flight while the launch site loads.

The builder reads the validated vehicle, catalogue and simulation first. The separate pad and surface data start after the page loads. If a launch, resume or switch requires the site, **Preparing for flight** shows the resource groups loaded. The counter counts groups, not bytes or remaining time. Choose **Cancel** to continue editing or **Try again** after a failed transfer. Starting the launch, selecting a craft and resuming a flight require the full scene. The clock stays at the last simulation tick while waiting.

Run test/early-bay.mjs to hold the pad and weather requests, build a two-stage rocket, cancel, reopen and launch. WebGPU also deliberately interrupts one response before retry. Measure a public run separately from this test.

The two default openings need only a small set of [Earth images](../research/earth.md), the live game state and the menu scene. The graphics use dedicated light directions for each composition and an illustrated atmosphere. Dawn, the mission globe, the range map and the flight cameras keep their original inputs. First Signal checks actual liftoff thrust and waits for the vehicle before ignition. Press **Esc** to stay on the opening screen if the download is in progress.

Use test/early-title.mjs to hold the vehicle, pad, Sriharikota and weather, exercise the moving crew and change the composition. Cancel a First Signal launch, release the responses and fly from both menus. Use test/launch-load.mjs for the guided route. Keep cold HTTPS timings separate from the local checks and distinguish the first interaction from ignition.
