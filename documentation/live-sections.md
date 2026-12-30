# Slice the vehicle in flight

In the [development game](http://127.0.0.1:4185/flight.html), press **F** to launch and **Space** to pause. Open **Inspect** with **I**, then choose **3**. Drag the slider through the stack. See the two solid motors on the outside and the tanks and engines along the centreline. When the slider has focus, press the left or right arrow for a small change. Press **I** again or **Esc** to return to the pilot view. Resume with **Space**. With focus on the view, **W / S** move the cut, **Shift** makes the step finer and **F** reverses the cut. Try the [upper engine](ce20.md) during its burn.

A slice is a measurement of the model. The display clips the triangles in the moving assembly frame. Each closed solid contributes a cap, and intersecting modeled solids can overlap. The paint layer is a sheet. An area sum describes the modeled surfaces and cannot determine the engine flow or usable tank volume. Mass and flow come separately from the current flight.

## Verification · 30 December 2026 UTC

The older expansion path remains available for native clients. The new C++ entry point returns triangle indices in the same order, referencing intact corners and an appended block of clipped faces and caps. The browser keeps original material charts and only calculates new grain coordinates and tangents on that block. It reuses the buffers while the plane intersects the part and releases them as it leaves. The flight step and replay format are unchanged.

In the crew checkout, use prepared assets from the [vehicle build](ce20.md). Build both modules and refresh the local server data before starting the server.

```sh
cmake --build build/native --target section_test -j2
build/native/section_test
cmake --build build/wasm --target section -j2
python3 tools/web_data.py
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
node --experimental-strip-types test/sections.mjs
node --experimental-strip-types test/section-charts.mjs
npm run dev -- --port 4185 --force
```

With the server running, in a second terminal in web, choose a new local output directory per run.

```sh
export BASE=http://127.0.0.1:4185
for test in section-stress section-live study upper-study study-controls lab keyboard keyboard-route
do
  ART="../artifacts/verify/review-$test" node --experimental-strip-types "test/$test.mjs" || exit 1
done
```

### Evidence

See artifacts/verify in the crew checkout. Tests used headless Chrome with audio muted on the development M4 Max. High used WebGPU, Low used WebGL 2. Both stress runs had the sampling profiler enabled with `SECTION_PROFILE=1`. The 1280×720 test changes the plane every animation frame, checks the paused flight and counts the caps after each draw. Timing includes handling the input and submitting the draw. It excludes presentation time, and cannot establish frame rate on a low-end computer.

| 25 cuts in the fourth sweep | Median before and after | p95 before and after | Live geometries at the endpoint | Renderer bytes before and after |
| --- | --- | --- | --- | --- |
| High | 45.0 → 10.0 ms | 56.7 → 12.2 ms | 866 → 866 | 336,149,162 → 334,265,050 |
| Low | 12.4 → 4.3 ms | 16.3 → 5.6 ms | 764 → 764 | 189,222,320 → 188,962,016 |

- blade01-stress at 11b761e and blade13-stress gave the same cap counts and paused flight states for all four sweeps on both tiers. The first reuse attempt in blade11 retained 261 extra geometries on High. blade12-red caught 274 buffers for 264 intersections. The endpoint totals above include only active cuts. These figures refer to Three renderer counters, excluding the Wasm heap and driver caches.
- blade02-red caught the missing API. blade03 compared all 50 planes on each vehicle. High reused 8,116,707 corners and generated 2,134,776. Low reused 2,892,120 and generated 1,236,903. The indexed triangles expanded exactly to the previous corner order. blade19 compared positions, normals and available UVs and tangents for 3,316,017 High and 1,348,932 Low drawn corners on 11 more cuts. Layer isolation and clear released the expected buffers.
- blade08 and the old source in blade10 reproduced the first draw of a new cut being darker than the next when requested twice in one browser task. Three can reuse the shadow map during one renderer frame. The manual test clock now yields a renderer frame if needed before the next inspection draw. blade13 compared the first and held images and revisited previous locations in the opposite direction. The repeated PNG files matched exactly.
- Comparing versions, all three Low images were identical. On High, at −350, 0 and +250 slider units the number of pixels with any RGB difference was 486, 1,133 and 966 of 921,600. At most 14 pixels differed by over four levels in any channel, with a maximum of 19. Differences fell inside the vehicle. The indexed and expanded paths are visually close but exact reproduction between those two GPU submissions is unproven. See blade13-pix.log and blade16-cuts.png for the side-by-side review.
- blade14 passed TypeScript, flight inspection on both backends and a simulated phone, upper stage inspection, camera input and the assembly lab. These checks included engine flow, separation, layer measurements, poses and a return to flight.
- blade17 ran all 109 native tests. blade18 found a focused slider trapped the flight shortcut. blade20 checked the range exit with remapped and disabled letters and isolated native inputs. Its first stick check pressed before ignition. blade21 used a real browser pointer through four sweeps at T−5, revisited the same cap count and checked the held image, single-step arrow, range exit and paused state. The stick remained inhibited before ignition, moved after liftoff and returned to neutral by tick 1221 in both trials. See blade21-section-live/gl-sweep.png and gpu-sweep.png.
