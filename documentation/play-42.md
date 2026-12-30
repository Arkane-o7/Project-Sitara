# SITARA · Web 42

[Start at Sriharikota](http://127.0.0.1:4392/flight.html) · [Build a rocket](http://127.0.0.1:4392/hangar.html) · [Low graphics](http://127.0.0.1:4392/hangar.html?backend=gl&quality=low) · [Historical tests](http://127.0.0.1:4392/history.html)

To restart the local game run this from the project folder.

```sh
python3 .local/crew-loop/artifacts/package/Sitara-Web-42-Handflight/serve_web.py --port 4392
```

Your saves belong to this browser profile and port. Use 4391 to continue a Web 41 save. The rehearsal and the rockets in the Hangar are separate flights. The Hangar vehicles are fictional uncrewed test designs, with a separate spacewalk exercise aboard the lab.

## Take the controls

**New to flight** · Pick [First flight](first-flight.md). Press **Space** for the final five seconds. Follow the launch prompts. Press **?** for the controls available at this moment. The rehearsal includes the crewed flight and return.

**Build and fly** · Pick [Aaroh 01](hangar.md) in **Build rocket**. Select a tank, choose the engine count and change its fuel. Watch the wet mass and thrust-to-weight ratio. The pad holds a rocket that cannot climb. Try the unmodified design for the first [manual ascent](handflight.md).

1. Choose **Fly by hand**. The game pauses with guidance and automatic staging off. Use **Space** for real time, or **C** to advance to the next decision.
2. Tap **W** to tip forward and **S** to pitch up. **A/D** change heading. **Q/E** roll. The white wings show the nose. The orange diamond shows where you asked it to point. **R** accepts one pitch suggestion. **G** hands pitch back to guidance.
3. When the boosters empty, press **Enter**. Drop the first tank when empty too. **[** and **]** change liquid thrust. Keep watching the low point of the orbit. Press **X** to cut liquid power when the low point clears 150 km. Try a second burn with **P**.
4. Use **4** for the map. **V** changes the view. **F2** pauses to compose a still and **F3** starts or stops a recording. The flight log offers retry and redesign.

## Choose your next mission

Open **My rockets** and choose a vehicle. **Launch** starts with both assists. For a quick trip to orbit, choose **100×**.

| Vehicle | Try this |
| --- | --- |
| [Sagar 01](sagar.md) | Open **Return**, compare the predicted coastline at different departure times, then fly the braking burn and separate. Use **N** through peak heating and the parachutes. Press **Space** at 150 m for the splash. |
| [Saathi 01](saathi.md) | Deploy the two satellites and try to match their relative motion. A fast impact damages the ports. |
| [Vihari 01](spacewalk.md) | Leave the lab, reach the panel, repair the array and get back inside. |
| [Chandra 01](chandra.md) | Forecast a lunar approach from the orbit you reached. Brake before you escape. |
| [Indu 01](indu.md) | Choose a lunar site, release the lander, steer around a slope and keep the touchdown speed low. |
| [Lohit 01](lohit.md) | Fly a solo interplanetary transfer, correct the approach and try to stay in orbit around Mars. |

**Fleet** lets you launch multiple craft on a shared clock. **L** switches craft. On the title screen [Career](career.md) has five qualifying exercises and [History](history.md) has two escape tests.

## What this build covers

The [local archive](handflight.md#local-web-42) passed 35 offline, gameplay and recording checks. Both renderers completed the manual launch with identical measured orbits. For the separate ascent graph use the [development Hangar](hangar.md#review-ascent).

Current limitations include a modular stack with a fixed catalogue, docking within the deployed pair, a separate training career, and solo Mars transfers. The Moon landing does not yet lead to lunar EVA or ascent. Reference matching, sound review, performance on physical low-end machines, native parity and release qualification are open. See [known issues](../KNOWN_ISSUES.md).
