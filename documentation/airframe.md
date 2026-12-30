# Build from individual parts

[Current controls](http://127.0.0.1:4529/hangar.html?parts) · **Fly by hand** starts paused. Space launches, resumes and stages. P pauses, M opens the map, O opens orbital planning when available. W/S tip the nose, A/D yaw, Q/E roll. Try steering again after a roll. T toggles stability, R switches the trim jets and F toggles fine control. Hold Shift or Ctrl for liquid throttle, X cuts it and Z requests full power. G delegates steering. Use the automatic staging button independently. The [flight model](../research/manual-steering.md) accounts for engine deflection, jet fuel and a turning limit. The Quick setup editor retains its original cue controls.


Open the [parts bay](http://127.0.0.1:4528/hangar.html?parts) on the local stick18 preview. For the current source use the title screen’s **Build rocket** button. The older stage editor is under **Quick setup**. Each port has its own browser saves. Keep the original tabs for existing campaigns.

## First rocket

1. Choose **New**. Select **Survey probe**, then **L22 tank**, then **Pravah 85**. Each part snaps to the stack. Open **Fins** and add four swept fins. Select **Reach space** or **Free flight**.
2. Right-drag or drag empty space to inspect it. Click a tank on the vehicle or in **Assembly**. Change the fill level and compare wet mass, thrust divided by weight and ideal vacuum speed change. A lighter launch also leaves less time under power.
3. Choose **Fly by hand**. Press Space to fly. After clearing the tower, tap W to turn east. Use S to correct and A/D to turn sideways. Roll with Q/E and try a second pitch input. Use X to cut liquid power. An ignited solid motor burns through. F2 pauses for a picture. F3 records.
4. Press **Space** when each stage empties. Enter also stages. In guided launch, use Enter to stage if you turn off automatic staging. Try a second flight with **Launch** for guided steering and staging. Open the flight log to review, rewind or return to the bench.

## Two stages to orbit

Starting fresh, choose **Survey probe**, **C32** and **Hima 22**. Under **Separators**, fit the push ring. This opens a new lower stage. Add **L55**, then select Tanks and fit a second **L55**. Fit **Pravah 85**, set the engine count to **2**, then attach **S203** in a pair. Keep the core lighting at launch. The full stack should read 617.5 t. Pick **Make orbit**, **Save**, then **Launch**. The tested stack reached a low point of 189.286 km after 850 s of simulation. Change one tank to 50% and compare the propellant available.

## Editing

- [Direct manipulation](construction.md#edit-in-3d) supports click to fit and drag from the tray to the rocket or assembly list. With a tank selected, fit on the upper or lower half for the corresponding position. Select a motor to change the cluster. A stage header opens stage move and removal controls. Tabs swap sides on smaller screens.
- Liquid and cryogenic feed systems have different ports. Use L tanks for Pravah and Prabal, C tanks for Hima. Try fitting the opposite fuel. The bench explains the mismatch and disables launch. Ctrl or Cmd + Z undoes changes. Shift reverses the undo.
- **Save** updates the named design in **My rockets**. Change the name to keep another version. Autosave retains the latest draft in this browser. On current source choose **Resume parts draft** from Quick setup to go back. The original frame18 preview lacks this shortcut and can offer to save the previous design in the library while a new one is incomplete. Use the dedicated Save control on that preview.
- The game’s [component registry and estimates](../research/airframe.md) define masses, engine data and lengths. This version supports up to six coaxial stages, eight serial tanks per stage, one to nine liquid engines per cluster depending on the engine, two or four symmetric solids, two or four fins and eleven payloads. See [the four sizes](construction.md#choose-a-size) for kerosene and heavy stages. Radial positions are fixed. Arbitrary side branches, plumbing, structural flex and hand-placed individual equipment are open. The game kits are fictional, including the upper engines and mounting hardware. They do not establish real flight ratings.

## Fly the instruments

- The top display reads height above the reference sphere, vertical speed and load. At left are the highest and lowest points of the current orbit, dynamic pressure, inclination and the mission. The lower left panel shows what is still attached. Select **Stages** to inspect each tank. A small screen scrolls through them.
- The white wings show the nose. Blue is sky and brown is ground. The mint ring is forward velocity. A red crossed ring marks the opposite direction when in view. A rim arrow points behind you. The orange diamond indicates a commanded direction. Select **Surface** or **Orbit** above the ball to switch the speed and its reference together. Without an override the display changes to orbital speed at 100 km.
- **SAS** captures an attitude when you release the keys. The selector can track velocity, the opposite direction, radial directions and orbit normals. **RCS** spends active liquid propellant on torque. A single engine cannot roll without the jets. A throttle cutoff can still leave jets operating. **Fine** uses 24% of the normal stick demand. **G** returns to orbit guidance. **I** lights a delayed liquid core. **U** toggles sound in hand flight. **C** toggles the mounted camera.
- In the existing Quick setup cue mode and the guided launch shortcut, Space pauses or resumes, Enter stages and 4 opens the map. The hand layout takes over when you take the stick on a parts design. **?** lists controls for the active mode.

## Verification

Run the [native and WebAssembly comparison](../research/airframe.md#reproduce), then serve the built client. From the web directory run `BASE=http://127.0.0.1:4526 ART=../artifacts/verify/new-test ONLY=gl,gpu node --experimental-strip-types test/airframe-stack.mjs`. Pick a fresh output for each of airframe, parts-first and parts-drag too. The last needs current source. The first-flight test uses real elapsed time, the other tests step the actual worker with rendering paused.
