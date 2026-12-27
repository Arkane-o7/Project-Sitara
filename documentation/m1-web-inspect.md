# M1 · Live inspection in the browser

27 December 2026 · WebAssembly, native bridge and the same two levels of the [section geometry](m1-section.md) used in [Unreal](m1-inspect.md). Original geometry shared read-only, dedicated camera and on-demand section buffers. The current flight remains active behind the inspection display. Entering and leaving does not issue a pause, steering or time-rate command. Entering from a walk stops the player's current movement.

Use [flight instructions](../README.md). At 4173 choose Begin mission → Inspect → West booster → Isolate → Section. Choose Up, then try Flip side, Filter and Undo. Return to flight and launch, then inspect the same booster during ascent. Outflow is the instantaneous simulated mass flow at the selected tick. The estimated grain and tank construction are static in section. Released bodies remain selectable independently. Reset returns to the attached stack. The three attitude controls use south, east and up. Positive oblique bearing rotates south toward east. Offset is signed distance from the assembly origin in metres along the displayed normal. The scope is the nominal rehearsal.

## Repeat

Run the [build steps](../README.md) first. Launch both local services with `npm --prefix web run preview` and `npm --prefix web run flight`. From the web directory run

```sh
node test/study.mjs
BASE=http://127.0.0.1:4174 ART=../artifacts/section/reg-native-study node test/study.mjs
node test/section-stress.mjs
```

- The first browser run exposed a sign error in the bounds after the change from north to south. Corrected endpoint order and verified the cut height. Corrected exploded framing and skipped cutting invisible layers. The test now requires both the reset state and the element picked by mouse or touch.
- Both runtimes passed 1440 × 900 WebGPU, 1280 × 720 WebGL 2 Low and 393 × 852 touch emulation. They produced the same visible axial booster cut as Unreal at 12.875 m. High has 1,592 cap triangles and 0.54272752 m² of casing. Low has 752 and 0.53993198 m². Web and native flow agreed at 2,016.06249 kg/s at T+14 s, and zero on the released booster at T+142 s. Verified the paused state, flight mesh origins and camera, including return to seat and map. The global map now refreshes the physical origins even when only Earth is visible.
- Repeated lab, flight, walk, ingress, cross-runtime, cadence and real-time handling tests. Both parity runs matched 11 snapshots, 21 events and 30 origins. Maximum position delta against native was 0.29 μm rounded up. Hold, resume, fault and branch restore passed. Local evidence in `artifacts/section/reg-*`, `game-live/`, `web-fixed.jpg` and `mobile-check.jpg`. Reviewed the cabin, split motor, exploded pose and launch controls on large and small viewports.
- Chrome stress run on this Mac, 100 full-stack cuts per mode at 1280 × 720. The last three 25-cut sweeps gave 4.6–4.9 ms medians and 5.7–6.0 ms p95 on WebGL 2 Low, 12.2–12.3 ms medians and 13.8–14.3 ms p95 on WebGPU High. The number of tracked geometries and bytes at the same final plane was stable across four sweeps at 355 and 161,798,039 low, 390 and 211,977,911 high. See local `artifacts/section/stress/{low,high}.json`. Timings include JavaScript, WASM, proxy updates and render submission. They exclude GPU completion. Renderer counters are not process memory.
- Outstanding work includes long-duration profiling, real phones and low PCs, accessible historical exploration and the other engineering views. The common Three.js renderer chunk is approximately 921 kB before compression. The 11 kB inspector-specific script loads on demand.
