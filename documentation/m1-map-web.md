# Coast predictions on the browser map

M1 G · 27 December 2026 · Local production browser build, Apple M4 Max, Chrome 159.0.8154.113

## Try it

Open the [rehearsal](http://127.0.0.1:4173/flight.html). From **Begin mission**, press Enter three times. Use **4** to follow the orbital module during coast or enter the map from **West booster** after separation. Use D or **Target** to select an airborne part. Its prediction stops at the reference surface. When contact actually occurs, the flight follows the crew and explains the change.

Use G to switch between paths. On a small screen choose **Passes** for upcoming line of sight, **Hide** for a larger globe or **Data** for orbital elements. W and S or the time slider move a prediction cursor. Drag the globe to change the view, pinch or scroll to zoom, and select **Follow** or press Home to return to the active body. Press 4 again to leave. No action here commits a burn.

## Method and limits

The C++ [coast model and reference checks](m1-map.md) apply unchanged. The worker reads the selected forecast before issuing its next clock command, checking tick, model and event count. The UI also checks target identity. A forecast failure leaves the flight running and reports the error. Inertial samples and rotating ground coordinates are kept separate. Reprojection uses the same local frame, camera and solar vector as the flight atmosphere. Camera interaction is independent of the simulation.

The yellow line ignores subsequent thrust and staging. Red marks a projected surface crossing. Blue shows history, cyan the future ground track and pale green the illustrative stations. The line-of-sight times are geometric, independent of receiver power or a scheduled contact. The present flight model uses the reference sphere. See [geography, lighting and cloud limits](../research/earth.md). Camera comparison between the two clients measures agreement, without establishing physical accuracy.

## Repeat

Build as described in the [README](../README.md). Run the desktop map checks first for both tiers, start preview on port 4173 and the local comparison bridge on 4174, then run from the repository root.

```sh
cd web
export UE=../artifacts/ue
ART=../artifacts/mapweb/reg-orbit node test/orbit.mjs
BASE=http://127.0.0.1:4174 ART=../artifacts/mapweb/reg-native-orbit node test/orbit.mjs
python3 ../tests/web_map.py ../artifacts/mapweb/reg-orbit
python3 ../tests/web_map.py ../artifacts/mapweb/reg-native-orbit
MAP=1 ART=../artifacts/mapweb/pacing node test/atmosphere-cost.mjs
```

- Initially the shortcut kept the director camera. Then a surface notification obscured the phone instruments and stayed after fast-forward. Anchor notices near the bottom, expire travel and save notices after 12 simulation seconds or 4.2 wall seconds, and keep errors visible for their wall duration. Repeated tests found no intersection between panels, navigation, notices and header or footer at the captured views. Checked 1280 × 720, 1366 × 768, 393 × 852, 320 × 568 and 667 × 375. Sent two touch contacts for pinch and used the touch selectors.
- The original title globe gave different night exposure. The map now renders with the same ray and atmosphere as flight. See local `artifacts/mapweb/ab.jpg` for before, after and Unreal, `phone.jpg` for compact layouts. The Unreal image is brighter in direct sun. The title still uses separate globe shading.
- Compared every trajectory, history and visibility sample within 0.0001 in its native units at the pad, separated booster, surface loss, transfer, qualifying coast and certified orbit with UE High or Low. Matched the forecast exactly after saving tick 100000 and reloading, then again on reaching tick 178000. Preview and inspection left the flight unchanged.
- The independent tangent test detected 15 apparent far samples behind Kourou on a phone. The station name shared the track colour. Changed the station colour. The same 7 × 7 pixel window then reported 0 coincidences among 2148 far points and 2003 hits among 2040 visible points for each transport. These samples can overlap markers, labels, one another and dash gaps. Individual missed pixels are not certified. No overlapping label pairs in the checked set. See `artifacts/mapweb/{check,native-check}.log` and `reg-{orbit,native-orbit}/`.
- Short pacing diagnostic at 1280 × 720 on three passes of 45 warmup and 180 measured frames each for ascent, separation and coast. RequestAnimationFrame paced a 20 Hz manual simulation update. WebGPU High and WebGL 2 Low showed 60.0 fps, p95 frame intervals 16.9–18.1 and 17.1–17.5 ms respectively, maximum p95 update and draw submission 4.8 ms. This preceded the station colour change. Local `artifacts/mapweb/pacing/cost.json`. No physical phone, Windows, low-end PC, sustained load or release performance claim.
- Additional browser tests under `web/test` passed for handling, flight, study on both transports, control, control-fit, control-live, services, plume, track, survey, cross-runtime with Python parity, sound, ingress, walk, lab, cadence and hearing. See `artifacts/mapweb/reg-*.log` and the development terminal for hearing. Vite still warns about chunk size. No generated data or captures are distributed with this checkpoint.
