# Build from individual parts

Open the [parts bay](http://127.0.0.1:4527/hangar.html?parts) in the frame18 preview. For the current source use the title screen’s **Build rocket** button. The older stage editor is under **Quick setup**. Each port has its own browser saves. Keep the original tabs for existing campaigns.

## First rocket

1. Choose **New**. Select **Survey probe**, then **L22 tank**, then **Pravah 85**. Each part snaps to the stack. Open **Fins** and add four swept fins. Select **Reach space** or **Free flight**.
2. Drag the rocket to inspect it. Click a tank on the vehicle or in **Assembly**. Change the fill level and compare wet mass, thrust divided by weight and ideal vacuum speed change. A lighter launch also leaves less time under power.
3. Choose **Fly by hand**. On frame18, press Space to run, tap W to turn east, S to raise the nose, A/D to change heading and Q/E to roll. Use X to cut liquid power. An ignited solid motor burns through. F2 pauses for a picture. F3 records.
4. Press **Enter** when each stage empties. Try a second flight with **Launch** for guided steering and staging. Open the flight log to review, rewind or return to the bench.

## Two stages to orbit

Starting fresh, choose **Survey probe**, **C32** and **Hima 22**. Under **Separators**, fit the push ring. This opens a new lower stage. Add **L55**, then select Tanks and fit a second **L55**. Fit **Pravah 85**, set the engine count to **2**, then attach **S203** in a pair. Keep the core lighting at launch. The full stack should read 617.5 t. Pick **Make orbit**, **Save**, then **Launch**. The tested stack reached a low point of 189.286 km after 850 s of simulation. Change one tank to 50% and compare the propellant available.

## Editing

- Click to fit, or drag from the tray to the 3D rocket or assembly list. With a tank selected, fit on the upper or lower half for the corresponding position. Select a motor to change the cluster. A stage header opens stage move and removal controls. Tabs swap sides on smaller screens.
- Liquid and cryogenic feed systems have different ports. Use L tanks for Pravah and Prabal, C tanks for Hima. Try fitting the opposite fuel. The bench explains the mismatch and disables launch. Ctrl or Cmd + Z undoes changes. Shift reverses the undo.
- **Save** updates the named design in **My rockets**. Change the name to keep another version. Autosave retains the latest draft in this browser. On current source choose **Resume parts draft** from Quick setup to go back. The original frame18 preview lacks this shortcut and can offer to save the previous design in the library while a new one is incomplete. Use the dedicated Save control on that preview.
- The game’s [component registry and estimates](../research/airframe.md) define masses, engine data and lengths. This version supports up to six coaxial stages, eight serial tanks per stage, one to four liquid engines per cluster, two or four symmetric solids, two or four fins and seven payloads. Radial positions are fixed. Arbitrary side branches, plumbing, structural flex and hand-placed individual equipment are open. The game kits are fictional, including the upper engines and mounting hardware. They do not establish real flight ratings.

## Verification

Run the [native and WebAssembly comparison](../research/airframe.md#reproduce), then serve the built client. From the web directory run `BASE=http://127.0.0.1:4526 ART=../artifacts/verify/new-test ONLY=gl,gpu node --experimental-strip-types test/airframe-stack.mjs`. Pick a fresh output for each of airframe, parts-first and parts-drag too. The last needs current source. The first-flight test uses real elapsed time, the other tests step the actual worker with rendering paused.
