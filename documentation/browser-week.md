# Browser delivery week · 28 December 2026 to 4 January 2027

The owner has one week at most and will mainly play in the browser. Keep a tested local download ready every day. Aim to freeze on 3 January for a final check before the afternoon of 4 January, India time. Keep native Mac and Windows work moving on the same simulation. The [full roadmap](../ROADMAP.md) and its release criteria still apply. Report remaining gaps explicitly.

## Play the current rehearsal

Extract the whole ZIP. On Mac open **Start Sitara.command**. On Windows the corresponding launcher is **Start Sitara.cmd**. On Linux use `python3 serve_web.py`. The local launcher needs Python 3.9 or newer. Leave its terminal running, then stop it with Ctrl+C when done. Use **Start Sitara Low** or add `--low` to reduce rendering load. If Chrome is your preferred browser, open the printed link there.

- **Begin mission** takes you to the pad. Board, confirm ready and start the count. Press **P** for cinematic cameras, **U** to hide the display and **Space** to pause.
- **Choose phase → Pad escape** starts at T−7. Press **N**, then **Enter** twice to confirm escape. Press **N** again to watch. For a daylight recovery try **Parachute descent**.
- After orbit verification, press **N** to plan your return. Select a window and confirm dispatch. After splashdown select **Recovery team**. Follow the available actions through transfer. **F6** opens the log and **F8** reviews the flight.
- Use the same browser profile at [the package address](http://127.0.0.1:4179/flight.html) for checkpoints. Development previews have separate storage. Both graphics presets share the package address. The site serves only this computer.

## Work in priority order

| Target | Acceptance |
| --- | --- |
| 28 Dec | Preserve a fallback archive. Fly the extracted game from the pad through recovery. Exercise abort, replay, report, low graphics and touch layouts. |
| 29–30 Dec | Integrate verified pad work. Check the boarding route, escape hardware, crew and launch views against references. Retest ordinary flight and failures after shared changes. |
| 31 Dec | Walk through the mission as a new player. Fix unclear controls, lost progress, broken retries and camera obstructions. Inspect both detail levels. |
| 1 Jan | Test a fresh browser profile, long checkpoint restores, WebGL 2 and touch. Measure actual frame times on available machines. Keep hardware gaps open. |
| 2 Jan | Rebuild the native clients where supported. Compare commands and outcomes, address crashes, repeat the browser tests and capture real gameplay. |
| 3–4 Jan | Freeze the strongest passing build. Extract it to a clean directory, repeat the critical routes and document the exact launchers, known limits and evidence. |

Preserve all unverified work including additional roles, sites, campaigns, inspection tools, art reviews and hardware coverage. A local rehearsal does not satisfy the final M8 checks. Keep packages and captures off GitHub. No external publishing.

## Reproduce the browser checks

Follow [browser preparation](../README.md#fly-in-the-browser) first. Refresh the native and WASM pilots, assets and `python3 tools/web_data.py` together after changes. From the project root with quiet hours inactive, use a new package name for each run.

```sh
python3 tools/quiet.py
python3 tools/storage.py --extra-gb 0.7 --destination artifacts
python3 tools/package_web.py Sitara-Web-03
unzip -q artifacts/package/Sitara-Web-03.zip -d artifacts/check-03
python3 artifacts/check-03/Sitara-Web-03/serve_web.py --no-open
```

Use another terminal in the project root for the checks. Only one game server can own port 4179. Keep existing saves intact by using the isolated test profiles.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/check-03/flight
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/check-03/abort
cd web
export BASE=http://127.0.0.1:4179 D=../artifacts/check-03
ART=$D/start node test/package.mjs
ART=$D/escape REF=$D/abort/native/flight.json node test/escape.mjs
ART=$D/return FLIGHT=$D/flight/native node test/return.mjs
```

For the new ground branch, also run the [flight file transfer](m2-flight-files.md) and [preparation](m2-ground-input.md) checks after extracting. Web-02 remains available separately.

Inspect the images. The start check uses ordinary time and blocks off-site requests. The long flight checks advance the real simulation clock under test control. Touch layouts in headless Chrome cannot establish real phone performance.
