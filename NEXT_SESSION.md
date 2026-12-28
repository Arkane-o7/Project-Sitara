# Handoff · M2 browser delivery week

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

The owner set a one-week deadline on 28 December 2026, browser first. Follow [the week plan](documentation/browser-week.md). Run `python3 artifacts/package/Sitara-Web-02/serve_web.py --no-open` for the verified rehearsal. Open http://127.0.0.1:4179/flight.html while running. Check for an existing server before starting another. Keep the ZIP and Mac archive as fallbacks. Web-01 drops forced WebGL when entering the lab. Use Web-02.

The package launchers above and below are in the main checkout. Preserve its tested extraction while working in the pad branch. Refresh site data and both pilots together. Check the new grove atlas and stand buffers in the web package, then repeat the extracted launch, lab, abort and return tests. Check controls, crew and camera clearance from the pad through boarding. Keep actual Windows, hardware and remaining roadmap checks open.

Run `python3 tools/desktop.py --packaged --archive artifacts/package/mission-4c7c3b5` for the Mac Development build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Keep the experiment on study/cluster-response in .local/cluster-response, separate from live feature/pad-readiness and main. Check quiet.py and storage.py in the main checkout. Also check the hold in .local/crew-loop. Until the hold expires do only lightweight text and short serial numerical checks. No windows, browser, GPU, audio, recording, packaging or heavy builds. Resume the pad and browser delivery queue in the pad checkout immediately afterward.

After the hold validate the optional CMake targets, re-run both pilots on the stable branch and compare the model before adopting any change to the clock. Keep the original intersection controls and trial results separate. The study changes neither player. See [verification](documentation/m2-cluster.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
