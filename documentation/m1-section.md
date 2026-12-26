# M1 · Section geometry and engineering lab

27 December 2026 · Q03, Q09, Q11, Q25. This checkpoint covers the section implementation, both numerical targets and the standalone browser lab. The lab still has a separate, labelled recorded orbit test.

## What the measurement means

A cut retains the part of a triangle on or behind the oriented plane. Plane offset is signed distance in metres from the assembly origin along the displayed normal before the optional side flip. Vertex normals interpolate along clipped edges. In a plane-local basis the cap sweep splits at vertices and crossings, then fills intervals with non-zero signed winding. A reversed interior wall removes the cavity. The cap faces the removed half and uses that batch's original material. Stroke lettering has no thickness and contributes no cap.

The layer readout sums exposed face areas in its material batches. Overlap within one batch with consistent outward normals counts once. Different materials can intersect in estimated fittings so a sum across separate finishes can include overlap. The mesh resolution affects area. These readings describe the reconstruction at the selected detail level. They cannot establish production gauges, physical remaining propellant or a hot engine's condition. See [geometry evidence](../research/geometry.md) and [vehicle recipe](../blender/vehicle.py). No dimensions were changed by this checkpoint.

## Reproduce

After the [build steps](../README.md), run the preview on 4173. In another shell from the project root run

```sh
ctest --test-dir build/native -C Release --output-on-failure
ctest --test-dir build/wasm --output-on-failure
cd web
node --experimental-strip-types test/sections.mjs
BASE=http://127.0.0.1:4173 ART=../artifacts/section/lab node test/lab.mjs
```

- Both Release suites passed 10/10. The native section test also passed an Apple Clang build with `-fsanitize=address,undefined -O1`. It covers annular holes, tangencies, flips, diagonal cuts, intersecting and separate solids, paint and malformed inputs. Output triangles are checked for orientation, planarity and integrated area.
- The WebAssembly binding swept 46 planes across the complete launch vehicle at each detail level. Of 173 high and 155 low primitives, 1,912 and 1,625 intersections required partial cuts over the sweep. No open solid reports. Verified every output point against a 4 μm plane tolerance and every cap normal against the requested direction. On each booster at 13 m the casing area matched the polygonal annulus with outer radius 1.6 m and estimated inner radius 1.545 m within 0.00001 m².
- On this Mac the Node test measured 3.24 ms median and 8.46 ms peak per full high geometry pass. Low measured 1.30 and 3.48 ms. The measurements exclude UI, mesh upload and rendering. No frame-rate or low PC conclusion follows.
- Packaged Chrome passed WebGPU at 1440 × 900, WebGL 2 Low at 1280 × 720 and touch emulation at 393 × 852. Tested picking, isolation, reversing and rotating the section, changing layers, axial sweep, X-ray, exploded reset, keyboard camera, scale and numerical orbit. Corrected a hidden touch checkbox and excessive distance in axial view after the first run. Repeated all three and inspected the resulting images. Local evidence under `artifacts/section/` includes `{native,wasm,glb,lab,web}.log`, `lab/`, `game-check/`, `lab-board.jpg` and `final.jpg`.
- The section module adds approximately 51 KiB of WASM and 10 KiB of loader. Even `--bridge-only` needs this client-side geometry module. Flight code remains independent.
- Live inspection, repeated slider upload profiling, arbitrary unclosed imports, historical seeking and hardware targets remain open at this checkpoint. Test sweeps cover authored surfaces only. The cutter assumes coherently oriented solids and is not a mesh repair tool.
