# Web 33 · Hangar

[Play](http://127.0.0.1:4373/flight.html) · [WebGL 2 Low](http://127.0.0.1:4373/flight.html?quality=low&backend=gl) · [Workshop](http://127.0.0.1:4373/hangar.html) · [First flight](first-flight.md) · [Controls](hangar.md)

## Start

The offline package and its matching extracted directory are in .local/crew-loop/artifacts/package under Sitara-Web-33-Hangar. The terminal command from the main project is

```sh
python3 .local/crew-loop/artifacts/package/Sitara-Web-33-Hangar/serve_web.py --port 4373
```

Leave the terminal open. Use the same browser profile and port for saves. For a fresh extraction, use Start Sitara.command on Mac, Start Sitara.cmd on Windows or python3 serve_web.py with optional --low. These use port 4179 by default. Keep the whole folder together. Python 3.9 or newer and a WebGL 2 or WebGPU browser are needed. The package is local only.

Choose **First flight**. Press **Space** to start the countdown. Follow the highlighted controls through steering, the map, stage releases and orbital coast. **?** explains the current task. **Quick launch** starts the same rehearsal without the lesson. **Build rocket** opens a separate uncrewed workshop where the rocket is determined by your choices. A saved rehearsal still has a Resume button.

## Evidence

- Built from the integration of f476dc2, 2152dc4 and f9211f3. In the crew tree use `python3 tools/package_web.py Sitara-Web-33-Hangar --zip-only --include ../.. --include ~/Movies/Sitara` with a fresh output name if the build already exists. The native and WASM pilots now have to agree through custom assembly, launch, booster release and orbital insertion before packaging. Earlier ZIPs have separate launchers.
- Extracted a new copy using ditto. Ran `python3 tests/extracted_web.py artifacts/package/Sitara-Web-33-Hangar.zip artifacts/package/Sitara-Web-33-Hangar`. All 83 files matched. The launcher verified 70 site files. The ZIP is 44,721,869 bytes, SHA-256 `33a75c43034eb4e67c15beebe1d93ea9126fc87d4ae44f8f06307ca7018cd221`. No archive, engine, dependency cache or capture in Git.
- The [title checks](../web/test/title.mjs) passed seven layouts with and without Resume. Both renderers reached tick 3021775 of [the guided recovery](../web/test/flight-school-orbit.mjs), and cmp matched the sampled JSON byte for byte in artifacts/verify/yard14-recovery. The combined development version and this package use the same inputs. The full guided recovery was checked on the development server.
- [Offline opening](../web/test/package.mjs) ran against the extracted server on port 4373 with all nonlocal requests blocked. INDEX pointed to ../artifacts/package/Sitara-Web-33-Hangar/build-info.json from web. Chrome opened the title, launched a custom stack, explored the cutaway vehicle and boarded the rehearsal. The Begin button became visible after 682 ms on WebGL 2 Low and 420 ms on WebGPU in this sample. See artifacts/verify/yard16-offline and yard16-opening.jpg.
- From web with BASE=http://127.0.0.1:4373 the workshop.mjs checks passed on GPU and GL through orbital replay equality. flight-school.mjs passed the small and GPU settings. See yard16-workshop and yard16-school in artifacts/verify.

This is a browser development build, with the [workshop limits](hangar.md#current-limits). These observations on one Mac cannot certify low-end PCs, Windows, touch hardware or a native version. The Mac Daybreak package has different features. No remote release was made.
