# Vihari 01 · Restore power outside the lab

[Open the hangar](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Design, evidence and flight model](../research/spacewalk.md)

From main with prepared inputs use `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **My rockets → Vihari 01 → Launch**. Select **100×** until the engines stop in orbit. **Spacewalk** or **Enter** releases the shell and opens the hatch. In **Free flight**, any science lab on a suitable rocket can do the same. The worksite and suit are fictional. The starting rocket carries one operator. You can keep the spacecraft in Fleet while flying another rocket.

## First repair

1. Wait for **At hatch**. Tap **W** to push toward the nose. The suit keeps drifting until you brake. **A / D** move sideways, **S** toward the engine and **Q / E** away from or toward the hull. Above the controls, **In** means toward the wall. All directions are relative to the lab. Turning the camera leaves the controls unchanged.
2. Use **H** to stop drifting, then **Enter** to fly to the panel. A manual pulse takes over from guidance. Press **2** for 5×. Try **V** for a portrait during the crossing and **V** again for a helmet view. **F2** pauses to compose a photo. **F3** records a live clip. **4** toggles the orbital map.
3. At **Connect**, press **Enter** to move the lever. The array unfolds and starts generating power in sunlight. For a manual approach, brake early. Closing within 18 cm at 6.5 cm/s or less lets you take the grip. A fast pass misses it.
4. Press **Enter** for the return, then again to board. The Spacewalk objective requires a working array and a safe return. Read the energy and peak tether load under **Flight log**.
5. For an early return, choose **Reel in**, then **Go inside**. The line can recover an operator without gas. Hard contact triggers retrieval. Retry the flight if the tank has too little gas for a new trip.

Select **Flight log → Back to hangar** and resume under **My rockets** in the same profile and on the same local port. For Fleet, use **L** to switch. **Space** resumes a restored flight.

## ANVESH and VIHARI review · revision 1

[Evidence X17–24](../research/spacewalk.md#evidence-and-design-decisions) informed this original lab and suit. The payload bay, mounting structure, side airlock, arm reach, equipment, tricolour bands, gas pack and thermal details are estimates. The game has no approved BAS-01 exterior or Indian EVA suit drawings. An 8 m pressure structure sits above the adapter. The two-piece ascent shell is discarded before opening the airlock.

At rest the suit is a few centimetres shorter than the NASA model's approximate 2.01 m end-to-end span. The independent pose and wrist tools make an exact image registration inappropriate. Compare X21 with the neutral oblique views, including the shoulder lamps, raised visor edge, chest equipment and wrist card. Compare the rear view and line to X22. The operator has a work pack with exposed jet banks, power fittings and a fictional service label. The original visor, leg creasing and boot pattern remain visibly stylized. Photographic appearance, individual finger contact and native imports are open.

The first run in crew `artifacts/verify/eva09-spacewalk` advanced the pilot while the view still showed a closed shell. The first separate suit camera in eva11 went behind the wall. The change in eva12 shows the astronaut and Earth together. The unaided position test in eva13 left the glove sample 109 mm from a static service point. The next revision uses the control's current rotation and inverse kinematics for both arms. The test tracks the moving handle centre during the actual pull. Those measurements use different targets. They should not be read as a single before-and-after tolerance.

### Measurements on 4185

Crew `artifacts/verify/eva16-lab-clearance` has the front, profile and back views, station dimensions and sampled distances. The barrel measured 3.800 × 8.000 m on both tiers. The folded pose cleared the hatch sides by 203 mm and the top by 108 mm. The camera moved forward after the visor crossed a corner of the view at the panel in eva15.

| Browser | Suit triangles | Lab triangles | Neutral height | Maximum sampled glove error during the pull |
| --- | ---: | ---: | ---: | ---: |
| WebGL 2 Low | 13,690 | 25,642 | 1.994 m | 13.51 mm |
| WebGPU High | 56,722 | 82,828 | 1.992 m | 12.78 mm |

From the crew checkout run these against the development server. Use fresh output names. Only the geometry check imports TypeScript directly.

```sh
cd web
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/walk-new-views node --experimental-strip-types test/lab-clearance.mjs
ART=../artifacts/verify/walk-new-flight ONLY=gl,gpu,short,small node --experimental-strip-types test/spacewalk.mjs
ART=../artifacts/verify/walk-new-live ONLY=gl,gpu node --experimental-strip-types test/spacewalk-live.mjs
```

Crew `eva16-spacewalk` shows the crossing, helmet composition at the switch, array in service, map and log. The deterministic run reached the same tick 16,990 with 0.71063669 kg of gas and 15.08515 Wh generated on both browser backends and two small screens. The early retrieval at tick 15,040 did not earn the goal. The live checks use real elapsed time, so the exact gas remaining and energy differ by flight. A small screen on this Mac does not establish low-end PC performance.

## Web 37

[Open Flight](http://127.0.0.1:4387/flight.html) · [Go to the hangar](http://127.0.0.1:4387/hangar.html). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-37-Vihari/serve_web.py --port 4387`. Keep the same browser profile and port for local saves.

The local ZIP in the crew checkout is `artifacts/package/Sitara-Web-37-Vihari.zip`, 86,655,177 bytes, SHA-256 `9baa714dc46f975109c00d24da6b54a6d66f4c56ed0680a24e5840a061dbd234`. Annotated tag `playable-m5-web-37-vihari` points to `5c79de7d074a4ac296ae0104f935562bdaefe775`. Only source was published.

- `python3 tests/extracted_web.py "$archive" "$folder"` matched 89 files. Inside the extracted directory, `python3 serve_web.py --verify-only` checked 76 site files. Offline Begin appeared in 673 ms and 690 ms on this Mac. The workshop, First flight, docking, lunar flight, shared fleet, shared lunar coast and both spacewalk scripts passed against port 4387. Repeat the web commands above with BASE set to 4387 and omit the geometry import.
- Crew `artifacts/verify/eva19-spacewalk-live` holds two clean PNGs, muted WebMs and the final repair frames. Both videos decoded 95 frames at 1280 × 720. The audio and video end times differed by 34 ms on Low and 24 ms on High. The operator returned at ticks 8,607 and 8,604 with 0.749 kg and 6.18 Wh on both. Run `python3 tests/workshop_movie.py --muted artifacts/verify/eva19-spacewalk-live/*-pilot.webm` in the crew checkout. These muted tests do not establish audible quality.
