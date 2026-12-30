# Flight path · desktop play review

[Build and fly](http://127.0.0.1:4526/hangar.html?parts) using `npm --prefix .local/airframe/web run dev -- --port 4526` from main.

1. Choose **Try an example** and **Fly by hand**. Press **Space**. When you clear the pad press **P**, then **M**.
2. The solid blue line follows recorded positions. The dashed orange line shows a possible coast if thrust and air forces disappear. **Surface** marks a crossing of the reference sphere in space. Earth turns beneath the path. A real impact can happen at a different place and time.
3. Pick **Globe** to check the scale or **Flight path** for a close view. Drag to turn, scroll to zoom and use **Home** to reset the map. **M** returns to flight. The clock keeps its previous state.
4. For a full orbit, try the same example with **Autopilot**. Press **4** and increase speed. The map fits the orbit when it clears the reference sphere. Read the high and low points. Once coasting, press **P** to plan a burn. Use **O** for this command in hand flight.

## Review · 31 December IST

M1 and M4, decisions Q21, Q26, Q30 and Q40. Development port 4526, after f5d3057. Starter rocket, default environment. Apple M4 Max, 36 GiB, macOS 27.3 and headless muted Chrome 159.0.8154.113. WebGPU High and WebGL 2 Low. Compare the [reference interface for orbit markers](https://www.kerbalspaceprogram.com/files/KSPedia-XB1.pdf#page=29) and the [coast calculation](../research/workshop.md#path-from-a-partial-orbit). The original interaction uses full words and keeps all flight controls live. It does not require a pointer hover to read the altitude.

In web use `node --experimental-strip-types test/NAME.mjs`. For browser checks supply BASE=http://127.0.0.1:4526, ONLY=gl,gpu and a new ART path. Add desk,wideHD to the two path tests. Evidence under artifacts/verify in .local/airframe.

| Check | Expected | Observed | Evidence |
| --- | --- | --- | --- |
| Short hop | Resolve arcs shorter than 1° | Old chart returned one point. Six new sphere crossings within 0.1351 m of the independent integration. Circle, escape and radial cases passed | path01 and path02 coast-geometry logs |
| Focus and reset | Show craft in both views | Earlier globe obscured the vehicle. Corrected tangent. Short flight showed You, High 2.5 km and Surface at 23 s. Zoom, Home and M preserve flight state | path03-before, path04, path08 and path09 path-map |
| Orbit | Keep both apses clear of the dial | High 240 km and Low 191 km at tick 14,000 for all four desktop cases. Closing the live burn preview restored the original state | path08-path-orbit |
| Other flights | No change to worker results | Pilot, navigation, partial burn, saved ascent, docking, camera and attitude tests on both backends | path08 and path09 logs |

The label layout suppresses overlapping pins. The path fitting and labels cover desktop parts flight. Planning, rendezvous and planetary transfers use their dedicated maps. The inertial approximation is not a ground-track or debris prediction. No new Windows, integrated GPU, native client or audio performance claim.
