# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

M1 H. The latest standalone Mac game is `artifacts/package/local` (same payload as `dawn`). Use `python3 tools/desktop.py --packaged` to include the Mac startup workaround. On any source change rebuild into a fresh `--output` and verify before replacing the working copy. `tests/mac_start.py` passed 24/24. Implement all four acceptance demonstrations through the real controller and profile packaged High and Low. The local planning check `PYTHONPATH=tests python3 artifacts/pass/route.py` verified nominal tick 177638, hold 640–1240 and failure tick 14860 with the current core. Keep equipment and visuals under review. Full benchmark protocol in QUALITY_STANDARDS.md. See [verification](documentation/m1-director.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
