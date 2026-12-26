# M0 · Browser engineering preview · 2026-12-27

**Checkpoint** Inspect the exported assembly and scrub a native orbit in Three.js. Q03, Q09, Q11, Q12, Q25, Q30, Q33, Q34 and Q37. Development evidence only. macOS 27.3 arm64, Apple M4 Max 36 GB, Node 22.23.1, Three.js r188, Chrome 159.0.8154.113 headless, Playwright 1.66.1. See [reproduction instructions](../README.md).

For the packaged checks, run `cd web && BASE=http://127.0.0.1:4173 ART=../artifacts/m0/package node test/lab.mjs` against the preview server. The same test defaults to the dev server on 5173. The separate web-game client wanted unavailable shell 1234, so a local copy pointed to this project's Playwright and Chrome. Its short left-key action burst and screenshot ran in forced WebGL 2. The repository test covers the actual interaction assertions.

| Input or adjacent check | Observed | Result |
| --- | --- | --- |
| Boot, click middle of the assembly, reset, focus CY | Selected a visible part, restored the stack, focused the upper stage | Pass |
| Section, flip, change normal, isolate, X-ray, reset, explode and reset | Two distinct tank domes. Isolation returns CY alone. X-ray exposes the plumbing. Restoring returns seven attached components and zero spread | Pass for preview. Caps and fully arbitrary normals pending |
| Scale rig, rotate +90° | Socket in Three axes (1,3,−2) → (−2,3,−1), consistent with ENU. Fixed 01 staff visible | Pass |
| Quarter orbit then play | Native trace at 1388.405955871390 s, +Y within 5 m, progression on advance | Pass. Recorded ideal test only |
| Keyboard, dialog and recovery | Escape dismissed controls. Canvas left arrow changed the eye and Home restored it | Pass |
| Initial visuals | Depth interference on paint, night-side halo, cloud-obscured coast and overlapping mobile header | Fail. See `artifacts/m0/before` |
| Recheck after moving near plane with camera distance, fixing backface illumination, reducing synthetic coverage and adapting portrait layout | Inspected 21 views. Distinct bands and India in twilight, visible mobile socket. Very tight screens still need scrolling. Frontpaint and crown require the [hardware audit](../research/geometry.md) | Pass for defect fixes |
| WebGPU 1440×900, forced WebGL 2 low 1280×720, emulated 393×852 WebGPU low | Output equals internal in these runs. All three cases passed with no console errors | Pass for these configurations only |

**Evidence** Local `artifacts/m0/package/{gpu,gl,mobile}-{pad,section,isolate,xray,spread,scale,earth}.png` and `artifacts/m0/package.log`. The package is about 13 MiB including both mesh levels. Main JS about 943 kB before compression, size warning open. The web checks measure neither frame rate nor actual phone hardware. Earth layers and use limits are in [the pack notes](../research/earth.md). Sun direction and cloud field are illustrative. The test mass is shown with an oversized point. No actual ascent, UE, live WASM, sound, or platform qualification here.
