# Saathi 01 · two spacecraft in one launch

[Fly from the hangar](http://127.0.0.1:4185/hangar.html) · [Pilot controls](hangar.md#dock-a-pair) · [Source notes and physical assumptions](../research/saathi.md)

The two spacecraft are fictional. Launch any suitable workshop rocket with **Twin satellites**, or select **My rockets → Saathi 01**. Use guidance and 100× to reach orbit. When **Deploy twins** appears, return to Follow and deploy. Try the onboard view as the range closes and watch the last few centimetres at 1×. A stiff strike damages the port. The flight log reports actual contact speed.

## Exterior review · SAATHI revision 1

X01–X04 in the [source register](../RESEARCH.md) cover the published engineering perspectives, a test photo, a brochure, onboard cameras and the electrical test. The reconstruction uses original geometry, cable paths, foil surface relief, cell artwork and lettering. Materials follow the blanket and radiator references where identifiable. The coloured engineering renders do not establish paint. The launch adapter, arms for the dispenser and two-piece fairing are fictional workshop parts.

X01 figures 3 and 4 show the front and left side of each deployed bus in nearly parallel projection. The orthographic registration uses the wing edge directions, estimated 450 mm ring and a common physical model. The two fits use 259.43 and 266.36 px/m. Keep the camera fixed across revisions. The 19 measured points per view include eight leaf corners, six outer plate corners, the port centre, both vertical ring extrema and two sensor centres. Reference pixels, angle and scale are explicit in `web/test/saathi-views.mjs` and `web/test/saathi-room.ts`. The test samples the browser mesh vertices, including joint transforms. Endpoint selection in these undimensioned drawings is uncertain by several pixels. This measures agreement with those drawings. It cannot establish real manufacturing dimensions or validate folded clearances.

| View | First median / worst | Revised median / worst | Visible span | Low / High triangles |
| --- | --- | --- | --- | --- |
| A, chaser | 3.11% / 5.79% | 0.434% / 1.590% | 870 px | 9,118 / 32,102 |
| B, target | 2.99% / 6.08% | 0.427% / 1.896% | 774 px | 9,118 / 32,118 |

Both tiers measured 0.4500 m across the outer ring. Adopting the mechanism size for the ring is an assumption. The leaf edge span fell from 3.870 m to 3.608 m, chord increased from 0.585 m to 0.732 m, the hinge moved down and the launch deck and sensor offsets changed. The open framework behind the ring, the three guides, thermal coverings, lugs and lower brackets were revised after comparing both sides. Trims and feed lengths on the upper deck, central aperture, actual camera optics, internal packaging, jet hardware, guide contact and cable routing remain uncertain. The largest residual is at B's near lower plate corner. The paired undocking clips X03 provide a qualitative check on the open frame and opposing fittings. Our camera is stabilized and can follow a different line of sight. Native imports and real hardware fit are open.

## Verification

Under `artifacts/verify` in the crew worktree, compare `sathi12-saathi-views` with `sathi14-saathi-views`. The local `*-contours.png` files show the reference outlines in green. Reference media and overlays stay outside the package and Git. The repeated geometry checks are in `sathi16-saathi-views`. For the deployment camera, compare `sathi11-rendezvous/gl-split.png` and `sathi15-rendezvous/gl-shell.png`. The original close-up obscured the shell opening. Follow now starts above the dispenser and eases into a two-spacecraft composition.

From `web` with the development server running, set ART to a new directory for each run.

- `node --experimental-strip-types test/saathi-views.mjs` checks both models in isolation on both browser renderers. This uses the development server's test module.
- `ONLY=gl,gpu,small,short node --experimental-strip-types test/rendezvous.mjs` uses the real flight core and manual time. Deployment, the 15 m hold, translation, braking, approach, capture, both power directions, restore and undock passed. All four runs measured a 10.001 mm/s contact and 0.600 Wh total delivered.
- `node --experimental-strip-types test/rendezvous-live.mjs` uses the live clock and time menu. Both runs returned to 1× at insertion, the holding point, final approach and capture. They produced clean 1280 × 720 PNGs and VP8/Opus WebM files. Run `python3 tests/workshop_movie.py --muted PATH/gl-docking.webm PATH/gpu-docking.webm` at the repository root. Each silent capture had 32 decoded samples at 4 Hz and 14 ms between final audio and video packet times. The earlier two launch movies passed the separate audible test. A short live check does not certify synchronized offline export.

## Web 35

The local archive `artifacts/package/Sitara-Web-35-Saathi.zip` in the crew worktree contains 44,756,991 bytes. SHA-256 is `754c60e4a5f15dc72a1797e30e5010fda0ea165996a7971d02ee53bb661b3cd3`. The verified annotated source tag `playable-m5-web-35-saathi` points to `7f605d4510ebe3438b00f7ef85df794ad6f121cf`. No binary was published.

Extract to a fresh folder. Run `python3 serve_web.py --port 4385` there and open [Flight](http://127.0.0.1:4385/flight.html) or [Hangar](http://127.0.0.1:4385/hangar.html). Keep the same port and browser profile for local saves. Do not open the HTML file directly. Use `--verify-only` to check the site without starting a server.

The archive and extraction matched in 83 files. The server verified 70 site files. With BASE set to the extracted site, package, workshop, flight-school, rendezvous and programme tests passed. The first two backend paths reached the title in 602 and 482 ms on this host. Both renderers reached the same docking exercise release tick 20,800, matched the fleet after reload and passed the separate guided controls. See `artifacts/verify/sathi19-*` and `sathi21-*`. No hardware Windows, native docking, full performance matrix or release acceptance claim.
