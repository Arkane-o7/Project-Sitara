# Pilot the last seconds of the upper burn

[Practice on High](http://127.0.0.1:4185/flight.html?practice=upper) · [Low](http://127.0.0.1:4185/flight.html?practice=upper&quality=low&backend=gl) · [Launch from T−5](http://127.0.0.1:4185/flight.html) · [Research and estimates](../research/upper-light.md)

From the development Mac’s main directory, run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. With [prepared inputs](../README.md) in a single checkout, use `npm --prefix web run dev -- --port 4185`.

1. Press **Enter** in the practice link. You have the stick and the cutoff command. Drag to put space behind the engine. The nozzle is easier to see crossing the bright limb. Use the **Fuel** page on **6** to see the remaining propellant.
2. **F2** pauses for a picture. Drag to face the aft end, press **=** four times and take a still. **Escape** returns to the same flight. Try **I** to [inspect the engine](ce20.md) or **F3** for video.
3. Continue flying. Keep the nose on course and press **Enter** near zero speed error. The engine goes dark on the cutoff tick. Wait for separation and use **4** to watch the transfer. [Timing and retry](upper-cutoff.md).
4. To watch a spent booster leave, start again with **F** at the title. **Y** cycles the four virtual mounts. Choose **West booster**, select manual stages with **V** and press **Enter** at T+136 s. Watch stack range and range rate change as the booster falls behind. Select **West crown** to see the vehicle again. The mounts have simulated locations. No real camera feed is claimed.

## Checks · 30 December 2026 UTC

Use the shared model 62b83e90, seed 271226. Check quiet and storage in both worktrees. Evidence names below are relative to .local/crew-loop/artifacts/verify. The machine here is an M4 Max Mac with 36 GB. Headless Chrome used muted audio, WebGPU and WebGL 2. The images are local review material.

```sh
cmake --build build/native -j2
ctest --test-dir build/native -j1 --output-on-failure
cmake --build build/wasm --target effects -j2
python3 tools/web_data.py
python3 tools/web_inputs.py
node tests/upper_light.mjs build/web-data/effects.mjs
node tests/beam.mjs build/web-data/effects.mjs
node --experimental-strip-types web/test/earthshine.mjs
```

In web, run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/NAME.mjs` with a fresh evidence folder and the test names below. For the paired photos run upper-look again with `CUTOFF_LIGHT=1`. This test requires ImageMagick.

### Compare the photos

Compare the same camera on opposite sides of pilot cutoff at tick 17509. The test holds attitude, position, velocity, mass and flight time constant. A lit pixel has a positive channel difference above six codes of 255. A darkened one has a decrease greater than three. These are image checks on rendered PNGs. They cannot establish absolute radiance. The photo checks also require zero gas submission after cutoff. Inspect vapour24-cut.jpg for the two generations at the powered tick, then open the full-size pairs.

| Setting and folder | Submitted CE20 quads | Against Earth, lit | Against space, lit | Looking into the nozzle, lit | Rear darkened |
| --- | ---: | ---: | ---: | ---: | ---: |
| Web-27 High, vapour06-light | 66 | 107,847 | 182,240 | 159,298 | 32,943 |
| Revised High, vapour20-light | 34 | 22,175 | 79,554 | 27,932 | 0 |
| Revised Low, vapour20-light | 20 | 8,502 | 35,380 | 12,743 | 0 |

High was 1920×1080. Low was 1280×720. The maximum channel change against black dropped from 248 on Web-27 to 98 on High and 97 on Low. The old effect obscured the bell and terminated in visible stripes. Compare vapour04-pair.jpg using the same reconstructed mesh with only the shared gas representation changed. The new glow is intentionally subtle against bright clouds. Do not rely on glow as a thrust gauge.

### Regression record

- vapour02 failed the centreline on the earlier engine effect. The native plumes test also checks the exit width, expansion, transmission, ground clearance, flow change, wind independence, continuity on a repeated frame, camera movement and closed engine. vapour12 and vapour23 reached 109/109, in 155.01 and 143.73 seconds.
- vapour15-angle caught 5.915% variation in projected weighted area across two detail settings and twenty camera orientations. The per-slice discard floor dropped significant samples in the axial view. vapour17 and vapour23 measured at most 0.0375% after correction. This integral is taken before optics, visibility and depth testing. It is a diagnostic for flicker. It does not constrain every real pixel to the same brightness.
- vapour07 and vapour20 checked six actual stills each per backend. vapour20-upper also compared with bell29-upper-look at 17109 under thrust, 17510 after cutoff and 17590 detached. The three serialized states matched byte for byte for each backend.
- vapour08 upper-live cut at 17508 and reached qualifying orbit completion at 176467 on a simulated standard pad on Low and a remapped key over the High map. The slow interval took 6.028 and 6.026 wall seconds for 1.5 simulated seconds. upper matched the native pilot on WebGL 2, WebGPU and 320×568, including saved flight, opposite misses and retry on the large displays. earthlight compared on/off/restore in five poses per setting with unchanged margins. These preceded the final discard change. See the later checks for the final revision.
- Shooting from the old touch test could accidentally pick a crew angle. vapour14 showed the failure. The touch path now addresses the virtual-mount group only and mirrors **Y**. vapour16 found the takeover button overlapping the lower readings by 54 px. vapour19 identified the switch to the top rail at upper ignition. The original pre-separation placement check remains. vapour21 and vapour26 checked both rails in 31 native-referenced poses on touch.
- The first narrow-screen probe included hidden launch instruments and assumed the longer boarding clock. It now measures the visible mounted channels at times relative to simulated release. vapour25 caught three real overlaps involving the header, caption, cue and takeover control. vapour26 checked compact touch staging. vapour27 caught a truncated camera name at 320 px.
- vapour28 mounted-pilot checked automatic and assisted controls, manual release at T+136 and the attached and detached numbers from 320×568 to 1440×900. All seven cases passed. track checked 31 poses each on High, Low and a touch viewport. Worst position error was 1.758e−10 m relative to the native reference. launch-look still separated the two booster jets on both 540×960 renders. The dim channel in the gap measured 177 versus 250 and 249 on High, 167 versus 249 and 248 on Low.
- vapour29 reran TypeScript and upper on the final revision at 320×568, 1280×720 and 1920×1080. Native and browser matched. upper-study showed 49.107 kg/s in the engine view on Small and High before manual cutoff and no thrust on the following tick.

The native effects library is tested independently. A native application render, integrated graphics, physical controllers, touch hardware, Windows and shot-for-shot flight photometry remain unverified.
