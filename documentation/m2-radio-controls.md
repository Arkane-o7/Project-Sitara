# M2 · Operating an orbital pass

27 December 2026 · Source checkpoint on `feature/crew-loop`. The local standalone Mac game and browser distribution still use the earlier [systems model](m2-systems.md). No renderer, input device, audio playback or frame rate has been verified for this panel yet.

## Intended exercise

In the [direct link rehearsal](m2-network.md), open the orbital radio with T or the controller's left trigger after upper stage separation. The K launch desk still has its own local receiver. Both the vehicle and ground screens can enter the radio. A player who changes stations takes over the new role in the same flight.

1. In orbit use left and right to choose Auto, Sriharikota or Kourou for the uplink. The dots on the local sky charts use azimuth clockwise from north and a radius proportional to zenith distance. A hollow marker below the ideal horizon shows bearing only. An estimate of rise or set ignores future thrust. The message may remain queued for several passes.
2. Enter or the lower face button requests a report. Pressing again cancels a request that has yet to be transmitted. Transmission cannot be cancelled. The time rate slows automatically during delivery.
3. K or the left shoulder switches to crew. When asked, press Enter to record current readings. A loss during the reply keeps the recorded values for another station. An open radio circuit can delay the exchange. Restore the radio via flight and F4. If the bus fails the crew must also restore power before recording.
4. Switch back to ground. Compare sample and reception times as well as ages. Ordinary telemetry and the requested report have different cadences. A recently delivered reply can contain older data than a held sample. T or the right face button returns to the pilot. The browser has matching touch controls.

The [agency and technical basis](../research/control.md) describes the rehearsal assumptions. The sky charts use predicted geometry and live tracking in the solver. The cabin values presented on ground come only from `latest` and `report`. Stage prompts are training aids. The ground console has no crew microphone or voice service. The crew position uses the cabin receiver even when the parked flight camera is outside. No vendor console, operational wordings, pass allocation or measured receiver performance are claimed.

## Lightweight checks run

The existing native pilot at model `e1bcadb78eef` was used from the main checkout. Paths below assume a matching build under `build/r-native`. Local quiet hours were active. The radio HTML has 237 unique IDs across the page and the direct radio targets exist. While adding this exercise, plan selection failed on the unknown radio route and the two presentation checks had no implementation. All three now pass.

```sh
python3 tools/quiet.py
python3 tools/check_kit.py
python3 tests/network.py build/r-native/pilot
python3 tests/radio_console.py --native build/r-native/pilot
mkdir -p .local
clang++ -std=c++17 -Wall -Werror -pedantic -Idesktop/Source/Sitara/Private tests/radio_panel.cpp -o .local/radio_panel
.local/radio_panel
python3 tests/radio_console.py --native build/r-native/pilot --frames > .local/radio.json
node --experimental-strip-types web/test/contact.mjs < .local/radio.json
node --check web/test/radio.mjs
(cd web && GOMAXPROCS=1 ./node_modules/.bin/tsc --noEmit)
PYTHONPATH=tests python3 -c 'from demonstration import plan; print(len(plan("radio")))'
```

- The single-worker console trace matched 35 named states. With the visit launch epoch at tick 2400 the unpowered coast predicts Kourou acquisition at 196728. The crew request arrives at 196733, before the first new 2 Hz telemetry packet at 196735. SHAR's launch packet stays frozen.
- The crew records at 207083, two ticks before loss. The next SHAR contact at 240825 delivers the interrupted report at 240830. The six fields exactly match the onboard sample from 1687.35 seconds earlier. The charge differs from current cabin charge. A queued save round-trips through the pilot. The separate network regression passes power loss, missed contacts and two restores.
- The TypeScript display function passed against those same 35 snapshots. Throwing getters guard both the local cabin and the undelivered packet for every ground snapshot. Checks include actual sample and delivery times, charge, age, permitted actions, horizon and zenith mapping. This check uses Node without a DOM.
- The C++ test exercised the same button rectangles as the desktop HUD at five sizes from 800×600 to 2560×1080. It checked role actions at each stage, route wrap and four sky positions. It did not compile the UE module. All seven desktop plans are ordered and end in a report. The new plan has 121 points. The prior systems plan retains 138.

## Deferred verification

After quiet hours check project storage and rebuild both pilots, editor, assets and web preview from matching sources. The local distribution, `artifacts/package/focus` and `artifacts/pass/reference-d925` must stay available until the replacement passes.

- Run `python3 tools/desktop.py --demo radio --offscreen --mute --size 1280x720`. The [controller plan](../tests/radio_console.py) adds actual input, walking, menus, pause guards, a wrong station, replay, a queued restore and the two links. Verify screenshots under `artifacts/ue`, inspect held ages and contrast, and rerun audio checks offscreen without speaker output. Compare the final portable save, event order and reconstructed observations. Check title resume, study and controller layouts.
- Run `cd web && node test/radio.mjs` against the rebuilt preview. The [browser plan](../web/test/radio.mjs) uses the immediate launch epoch, so its horizon ticks are 1200 earlier. It checks keyboard, touch, role changes, the actual DOM, in-game save, replay, ground listener isolation, prevented controls, focus, widths and tap areas. Inspect the images under `artifacts/radio/web` at 1280×720, 1024×576, 393×852 and 320×568. Repeat the systems tests for the shared header.
- Inspect the corrected desktop and web screens before packaging, repeat on the package and compare each flight. Never use this input plan or its arithmetic checks as a substitute for live execution.
