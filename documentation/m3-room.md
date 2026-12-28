# Mission control · SHAR rehearsal

## Enter the room

From **Begin mission**, use **K** or **Mission control**, then **B** or **Room**. Choose **Aisle** for a close view, or **Gallery** for the display bank. Drag or press the arrows to look around. The wheel or **+** and **−** change the lens. **Home** centers it. **U** toggles the controls. **B** or **Desk** brings back the full console. **K** changes to crew. These are browser development controls, newer than the Web-06 ZIP.

To exercise a real handoff, call a poll with **P** before boarding. Watch the crew report. Return with **K**, board and confirm readiness, use **X** for the seat and **K** then **B**. Poll again. When cleared press **Enter**, then switch to Vehicle with **E** and call **N** for no-go. The count holds. After a newer packet **R** acknowledges review. **D** returns to Director. A fresh poll must pass before release. Use **K** to see the hold in the capsule and **H** at the director station to resume the cleared count.

## Measured geometry

28 December 2026 UTC. [Source history and assumptions](../research/control.md#m3--physical-launch-room) cover G49 and F28–30. The Blender recipe exports two versions of nine prototypes. Repetition gives 38 consoles, 76 swivel chairs and 41 fictional controllers. Each uses the neutral CC0 source already credited under REC.Face. The two playable positions stay empty to avoid a camera inside a head. The motion follows the simulation clock. The occupied seats, job locations and work gestures are illustrative. All readings come from the live flight. Local clocks and command status are separate from the packet stream. Each picture in the middle bay uses the same optical camera, capped at five updates per second on Low and ten on High. It loses the view outside coverage. Other screens use a single atlas refreshed on packet, event, role, clock or status changes. No additional flight runs behind the wall.

The initial `hall-red.log` had no hall pack. The first two exports in `hall1-mesh.log` contained 23,828 Low and 65,780 High triangles before instancing. Both passed the 150-inch diagonals, pier spacing, chair base, height and aisle checks. Against the 631 × 420 G49 image, 18 independent panel, aisle and front-edge points gave 1.651 px median and 6.991 px maximum discrepancy across the 535 px bank span. In the first gallery comparison `hall6-compare.jpg` the main arrangements match, but the ceiling looks blue and there is very little indirect contrast on the walls and floor.

The F29 validation uses a homography from the four outer picture corners in a separate 2200 × 1329 image, approximating the clocks as coplanar with the display. The first eight clock centres failed in `hall7-wall-red.log` at 1.458% median and 7.809% worst error over 1150 px. Fitting the spacing and heights from G49 reduced these to 0.560% and 1.481% on F29 in `hall8-wall.log`. The extreme right counter differs by 17.03 px. The test cannot resolve mounting depth, and individual clock bezels still need close reference. These comparisons do not certify exact console dimensions.

## Reproduce

Use the documented desktop and browser [build inputs](../README.md). The normal assets and web preparation commands build the hall. The following is a faster repeat with those inputs already present. Choose new evidence folders. Keep quiet checks active.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --threads 3 --python-exit-code 1 --python blender/hall.py -- build/assets
python3 -Werror tests/mission_room.py build/assets
python3 -Werror tests/room_wall.py build/assets
cp build/assets/hall.glb build/assets/hall-low.glb build/assets/hall.json assets/credits.csv research/sources.json build/web-data/
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for suite in room room-review control field controller keyboard-route
do ART=../artifacts/verify/room-run-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

## First browser run

The UI test first stopped at the missing entrance in `hall2-red-room.log`. The runs in `artifacts/verify/hall4-room` and `hall5-room` passed with headless Chrome at 1280 × 720 WebGPU and 1024 × 576, 393 × 852, 320 × 568, 844 × 390 and 568 × 320 WebGL 2. The action path verified the first incomplete poll, board, switch back, all three belt signals, fresh poll, count, vehicle veto, role handoff, pause and actual hold in the seat. The wider station, field and input runs in hall7 passed. Both desktop-sized layouts repeated after the clock correction in hall8.

The independent, unpaused browser animation loop in `hall6-room-review` measured 240 frame intervals for each of Gallery and Aisle. Mean 60.0 fps, median and p95 of 16.7 ms on this M4 Max in WebGPU (1920 × 1080) and WebGL 2 Low (1280 × 720), measured at full internal size. Short, display-limited samples exclude loading. Physical mobile, Windows and low-end hardware remain unverified.

Open work includes diffused lighting, realistic materials, closer staff contact, remaining functional stations and sight lines, first-person movement, physical controllers, transient link review, actual room sound, and the Unreal room. The room silences the external flight listener. The working two-dimensional desk remains available.
