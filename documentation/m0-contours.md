# M0 · Booster contour review · 2026-12-27

**Checkpoint** Reconstruct slanted crowns and audit projected booster contours. Q02, Q11, Q34, Q35, Q37, Q40. LV v2, HS.1 and HS.2, LC and CY interfaces, SLP support corrections. Rehearsal comparison, normal and low. [Dimension conventions](../research/geometry.md). M4 Max, Blender 5.1.2 and the [browser test host](m0-browser.md). Review ranges include neutral front and perspective at whole-stack scale and a joint at about 8 m.

### Observations and exclusions

* G04 and [G05](https://www.isro.gov.in/media_isro/image/index/Latest/Liquid_Stage_L110_Motor_Straps_ons_HS200_HLVM3_integrated_SDSC.webp) show G1 assembly in 2024 and the integrated pair reported on 25 December 2026. G05's elevated oblique angle reveals a rounded, offset nose, broad aft skirt, external housings and exposed engine region. Assembly covers and lifting apparatus are excluded from the flight model.
* [G14](https://www.isro.gov.in/ISRO_EN/mission_GSLVMkIIID1.html?timeline=timeline) identifies the slanted family change. [G16, page 13](https://www.isro.gov.in/media_isro/pdf/Tenders/2024/EOI6155.pdf#page=13) identifies paired fore assemblies, skirt equipment, fairing and interfaces. The engineering drawing shows a conventional launcher. Its payload section does not replace the crew configuration.
* [G15 gallery](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Gallery.html), December 2025. [m67](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m67.JPG.webp) shows the lateral crown slope, seam and ribbed base. [m620](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m620.JPG.webp) shows the inboard gap and external casings in transit. [m621](https://www.isro.gov.in/media_isro/image/index/LVM3M6/m621.JPG.webp) distinguishes plain lettering, taper and checks between the core and both strap-ons. [Img10](https://www.isro.gov.in/media_isro/image/index/LVM3M6/PostLaunch/LVM3M6Img10.jpg.webp) checks the oblique view at liftoff.
* [G17](https://www.isro.gov.in/media_isro/video/LVM3M6_Lift_off_video.webm), 24 December 2025, inspected picture only at about 15, 21, 33 and 39 seconds. The first two show the aft interfaces and deluge occlusion. Later onboard views show rounded tips from above. The cut between cameras precludes elapsed-time inference. [G18, pp. 2–3](https://www.isro.gov.in/media_isro/pdf/LVM3M6/LVM3M6_Brochure_201225.pdf) gives the family staging context. The mission used S200 and C25, not the G1 configuration.
* Searched agency museum material, engineering documents and free models. A [CC Attribution Mk3 model](https://sketchfab.com/3d-models/gslv-mk3-0426922358b4444f9887bcd551d3a5cb) does not establish HS200 dimensions or a G1 variant. No third-party mesh imported. ISRO photographs and film remain local visual reference only, subject to [A01](https://www.isro.gov.in/Copyright_Policy.html). The source repository contains our own mesh recipes.

### Repeat the comparison

Run `python3 tools/assets.py --review artifacts/geometry/v3` and `python3 tests/profile.py build/assets`. The latter reads actual binary32 vertices and accumulated glTF node translations. The initial GLBs failed the inward-shift check at zero. After changing the shape the skirt check exposed a 4.058 m extent including fasteners. Reduced lip and fastener clearance and connected the previously floating central bells. Both GLBs now pass the 53 m extent, 3.2 × 20 m proxies, ±3.92 axes, ±3.27 crown centres and flare checks.

Use this [G15 reference](https://www.isro.gov.in/media_isro/image/index/LVM3M6/PostLaunch/LVM3M6Img13.jpg.webp), native 3280 × 4928, for the approximate frontal camera in `tools/compare_boosters.py`. With the file at `research/local/m6/LVM3M6Img13.jpg.webp`, run

```sh
magick research/local/m6/LVM3M6Img13.jpg.webp -crop 612x1018+1390+1940 +repage artifacts/geometry/holdout.png
python3 tools/compare_boosters.py build/assets artifacts/geometry refined
```

For baseline, generate the GLBs from f68af28 in an isolated directory and substitute that output folder and label before. The tool projects triangles through one camera for the whole pair and checks eight independent scan lines against manually located edges. Registration uses the cylinder and shoulder, independent of the checked side samples. The camera is approximate, edge readings uncertain by about 2 px. No inferred lens model or measured tolerance for G1.

| Metric | Original median / max px | First correction | Final normal | Final low |
| --- | --- | --- | --- | --- |
| 32 side samples across visible 900 px span | 3.35 / 36.14 | 2.02 / 7.19 | 0.76 / 4.02 | 0.74 / 4.02 |
| 20 upper samples, 120 px crown span | 3.11 / 36.14 | 2.32 / 7.19 | 0.59 / 1.91 | 0.58 / 1.87 |

The crown maximum fell from 30.12% to 1.59% of its pictured height. We used Img13 for iteration after the first comparison, so these final numbers are fit residuals. A separate [Img5](https://www.isro.gov.in/media_isro/image/index/LVM3M6/PostLaunch/LVM3M6Img5.jpg.webp) check shows consistent inward tips and light finish. No independent precision claim from a second angle. The silhouette excludes skirt, occlusions and fittings. See `artifacts/geometry/overlay.jpg`, `baseline/`, `v3/`, `family.jpg`, `film.jpg` and `web/`. The Blender joint shows panel ribbing and the section exposes upper tank separation. The dark interstage and slender cable details still need G1 evidence.

**Import** Repeat [the browser checks](m0-browser.md). Reading actual transformed vertex buffers first exposed 19.999999 m when compared to exact decimal 20. The test now also requires the exact rounded difference of both binary32 endpoints and an absolute error below 10 µm. Both backends, low and normal geometry and portrait emulation passed. Original lettering remains sparse. Agency marks omitted. UE, collision, hatch sweep, cut caps, wiring, G1 finish, crew configuration and pad survey are open. No model signed off.
