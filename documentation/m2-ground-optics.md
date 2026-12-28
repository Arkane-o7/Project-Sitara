# Ground optics and lifting reference

28 December 2026 · M2 · feature/pad-readiness · model 62b83e90 · vehicle 9 · ground 3

## What the cameras follow

Each of the 17 jobs now supplies three virtual views in the stack frame. During assembly the camera travels with the load. Switch from Integration to Interface and Upper end to follow seating. At the gate, watch the envelope or the rail itself. During rollout, cycle between a moving overview, a bogie and an alternate view. The withdrawal camera follows the separated carrier. The fixed service views follow the core, upper stage, moving supply arm and booster leads. These are illustrative lenses. Their coordinates do not claim real camera stations.

C changes viewpoint, Home resets pan, tilt and zoom. Use arrows, drag and scroll or + and − to frame a shot. On the Mac try the right shoulder and right stick. The web selector also supports touch. Lens control does not move hardware. A change of job resets the camera, including the transition to boarding. Inputs and display in both clients still need testing after the local hold.

[R01, R11, R12 and G34](../research/pad.md) informed the sightlines. R12 at 14.8 and 38.4 s suggests the close side-on and high junction views. The approximate G34 P10 camera station from the [carrier comparison](m2-carrier.md) is 8.60 m behind the stack, 94.30 m to the side and 1.57 m above rail level. The playable lens widens the reference angle to 40.8° vertical. The uplooking and service views remain virtual. Cues apply to the nominal crewed rehearsal even where the reference campaign or hardware differs.

## Optical and projection checks

The latest native snapshots used an isolated pilot and existing raw exports. No browser, renderer, desktop launch, capture or package ran during quiet hours. Evidence under `artifacts/verify` is local.

1. `ground-sight-red.log` captured the absence of ground lenses. The first 42-state check found a folded member only 0.93 m ahead of the first Interface lens. We moved the mount 2.25 m inboard and 0.20 m away from the wing. The door targets also needed the weather face instead of the structural line. See `ground-sight-first.log`.
2. Sampling 157 live states exposed three more failures. During final approach a core wall hid the cryogenic stage bell, which is recessed in that wall by design. A fixed foot crossed the close view as the transporter withdrew. The revised test requires the incoming component or bogie itself to be first on the centre ray. See `bogie-red-low.log`. The upper target now sits above the joint. The empty-carrier lens looks along the leading end from beyond the fixed feet.
3. The revised casts passed 471 views per tier, `clearance-low.log` and `clearance-high.log`. Both exported pad and vehicle scenes were loaded, with the normal moving transforms and double-sided ray tests. The checks include component hits on the service arm, upper stage, liquid core and ground leads. Wide shots can intentionally frame the space between two subjects. This is a sampled centre-ray test. It cannot establish full-frame visibility, side clearance, exposure or image quality.
4. `yard-projection.log` covers 2,355 camera projections at five aspect ratios using actual pilot snapshots, the web optics, body and launch-site rotations. Checked pan, tilt, optical zoom, screen offsets and field limits. The desktop helper converts vertical to horizontal angle and applies the offset in projection coordinates. Its reverse conversion and 180 layout checks passed in `ground-grid.log`. Native startup, manual and delegated controls, TypeScript and both 2,904-pose ground motion checks passed again.
5. `web/test/ground.mjs` passed syntax checking only. It is prepared to compare a real WebAssembly run through the controls to a native session at every release. The browser and UE input, rendering and replay routes await verification. The last tested playable instructions remain in the [README](../README.md).

After the hold, rerun the [normal 44-state and three-start exports](m2-ground-starts.md). Keep that file separate from the expanded sampling. Repeat once for native and once for Wasm.

```sh
python3 tests/yard_scene.py build/native/pilot --lenses --assets build/assets --output artifacts/verify/yard-optics.json
node --experimental-strip-types web/test/ground-sight.mjs artifacts/verify/yard-optics.json build/assets
node --experimental-strip-types web/test/ground-projection.mjs artifacts/verify/yard-optics.json
python3 tools/stack_survey.py build/assets --output artifacts/verify/g05-direct.json
cd web
BASE=http://127.0.0.1:4175 node test/ground.mjs
```

## G05 · provisional pose from the flight hardware

The [agency G1 high-bay image](https://www.isro.gov.in/media_isro/image/index/Latest/Liquid_Stage_L110_Motor_Straps_ons_HS200_HLVM3_integrated_SDSC.webp) in [the 2026 programme review](https://www.isro.gov.in/Achievements_of_Department_of_Space_2026.html) provides a second perspective on the [first stacking photograph](https://www.isro.gov.in/LVM3_first_uncrewed_flight_Gaganyaan.html). The 3840 × 2160 G05 view shows two booster crowns and the liquid core with a yellow circular cover and beam. It is a different operation from placing the nozzle end segment in R11.

A pinhole estimate uses near and far booster crown silhouettes, near shoulder width, the flared base and the apparent cover ellipse. The temporary cover is assumed to follow the nominal upper ring. Fit translation, yaw, pitch, roll, focal length and the unknown height of the core above its final seat. Seven independent checks use the service pod ends, two visible shoulder edges, both lower shell edges and the lowest visible nozzle lip. The pod ends each give two coordinates. Pixel reads, shell radius and cover identification all have uncertainty. The long side of the combined reference spans about 1,516 px.

| Export | Fitted RMS | Withheld RMS, 9 coordinates | Median, 7 distances | Maximum, 7 distances |
| --- | --- | --- | --- | --- |
| Low | 9.40 px | 11.34 px | 9.52 px / 0.63% | 21.93 px / 1.45% |
| High | 9.33 px | 11.31 px | 9.26 px / 0.61% | 21.49 px / 1.42% |

Largest withheld error is on the far shoulder. The fitted near skirt shows opposite errors of about 23 and 18 px. Recheck the skirt diameter, support boundary and upper shoulder before changing measured dimensions. An initial matrix multiplication raised numerical warnings. The independent scalar projection reproduced the fitted residuals within 0.000006 px with warnings treated as errors. See `g05-pose.log`, `g05-direct.json` and `g05-compare.log`.

The best High fit places the eye at approximately −38.14, −22.23, +46.93 m in a symmetric vehicle frame. Rotating the entire solution half a turn exchanges indistinguishable boosters. The estimated field is 36° vertical. Do not assume that the signed coordinates lie inside the correct bay. Check the mirrored pose, real gallery corners and folded platforms. The fitted apparent core rise is 1.37 m. Inverting the two visible lines at the assumed cover plane yields about 3.75 m between pins, and 3.21 and 3.11 m apparent heights to the upper attachments with horizontal residuals of 32 and 49 mm. A representative symmetric 3.75 m spacing and 3.16 m drop are suitable for a visual trial only. They are inferred from one image. This is not an engineering design, operational procedure or a passed asset gate.

Upcoming comparisons need the actual lifting geometry, registered renders, both tiers, collision sweeps and before-and-after frames. Keep the folded white beams, local task lights, green platforms, dark trusses and red guardrails in scope.

## Web-04d · Rollout wheel view

28 December 2026 · model 62b83e90 · Sitara virtual camera. The frame, suspension, rail geometry, events and operating limits are unchanged. The camera location is a game choice. See [carrier evidence](m2-carrier.md) for the underlying estimates.

The old centre ray hit the bogie even when a pedestal support filled the left side of the picture. Three of seven horizontal rays met the support within two metres across 56 snapshots. Moving the lens to the first candidate position exposed a second obstacle near the final stop. The shared camera now looks through the space between the supports, with a 67° vertical field at default landscape zoom. Withdrawal keeps its separate leading view.

The browser measures the free vertical space between the actual instruments and actions on small portrait displays. The optical offset places the hub in this space. Captions travel with the instruments. The projection check samples both sides of the frame and the near wheel from crown to rail. The Chrome check resizes during the same command sequence at rollout, anchoring and withdrawal, then checks the simulation state after each resize.

Rebuild both pilots and the effects module as in [the browser instructions](../README.md). Refresh the prepared data before packaging. The verification commands below assume the normal build products, an extracted Web-04d and its server on port 4191.

```sh
D=artifacts/bogie
python3 tests/yard_scene.py build/native/pilot --assets build/assets --lenses --output $D/native.json
python3 tests/yard_scene.py build/wasm/pilot.mjs --assets build/assets --lenses --output $D/wasm.json
cmp $D/native.json $D/wasm.json
node --experimental-strip-types web/test/ground-sight.mjs $D/native.json build/assets
node --experimental-strip-types web/test/ground-projection.mjs $D/native.json
python3 tests/yard_starts.py build/native/pilot --output $D/ground/native
python3 tests/yard_scene.py build/native/pilot --assets build/assets --output $D/route.json
python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output $D/continuous --full
cd web
export D=../artifacts/bogie BASE=http://127.0.0.1:4191
INDEX=$D/Sitara-Web-04d/build-info.json ART=$D/start-04d node test/package.mjs
REF=$D/ground/native SCENE=$D/route.json ART=$D/ground-04d node test/ground.mjs
```

The Mac editor check needs the native `hall_lighting` target as well as `pilot`. Rebuild with `python3 tools/desktop.py --mute --build`, run `python3 tools/desktop.py --mute --offscreen --ground-test` and repeat with `--low --size 1024x576`. Inspect ground-42 for the wheel and ground-44 for manual framing. The shaded chassis is still dark, especially on High. The existing standalone Mac package predates this change.
