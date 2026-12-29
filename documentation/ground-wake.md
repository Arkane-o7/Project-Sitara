# Sriharikota and ascent · browser review

## What changed

Use [the pad reference record](../research/pad.md) for camera registration, especially G34 and [G15](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Gallery.html). The concrete at the mount is uneven in tone. Trees read in groups with a dark base under the crown. The low [M5 launch view](https://www.isro.gov.in/Mission_LVM3M5_CMS03_Liftoff_onboard_video.html) and M6 gallery separate bright near exhaust from cooler smoke and lateral discharge. Different vehicles, launches, weather and exposure limit these comparisons. No reference pixels are in the new materials.

- Retain the [geographic inputs](../research/earth.md), terrain cut, rail alignment and [stand survey](m2-groves.md). A repeating material field breaks up bare earth, aggregate and grass at several scales. It uses local metres and blends out to the existing globe without dither across the coastline.
- A raised crown and nearby leaf and scrub instances give each stand depth. A canopy height field darkens ground contact and samples toward the local Sun. A distant pad observer uses the Sun shadow map at the pad. The wider shadow camera requires more depth bias to avoid dark lines across the apron.
- New pad finishes vary slab batches, joints, roughness, deposits, tyre paths and vertical runoff. Fixed footings have a soft contact term. Signs retain their own paint. The moving launcher does not leave a permanent ground shadow.
- The common C++ renderer supplies the near plume, steam and thrust light. A separate browser draw reads the last 20 seconds of Earth-fixed effective nozzle positions from the pilot's sound history. It interpolates at 20 Hz on High and 10 Hz on Low. Seeded eddies, wind drift and cooling depend on simulation time. Expansion along the projected flight path fills gaps at speed without doubling the trail width on Low. Rebuilding from the current snapshot also works after a time jump.

Individual crowns, grass and wear below map resolution are inferred. The smoke uses a single effective source behind the twin jets, an illustrative descent speed, mixing law and visibility envelope. It blends current vehicle wind toward pad wind at low altitude. It cannot preserve older smoke or solve fluid transport and self-shadowing. Daylight survey lenses can show the empty site while the vehicle is in orbit. This work changes neither the trajectory nor the native renderer.

## Reproduce

From the web folder, start each server separately and run the following with a fresh output folder per build. Both tiers use muted, headless Chrome, the same pilot, 1280 × 720 and identical controls. The test checks state hashes, camera position, optics, paused repeatability, wake range and disappearance. The survey also checks the original coast, verge, rail, tower, aperture and lamp thresholds.

```sh
BASE=http://127.0.0.1:4323 ART=../artifacts/dawn-before node test/ground-wake.mjs
BASE=http://127.0.0.1:4324 REFERENCE=../artifacts/dawn-before ART=../artifacts/wake3 node test/ground-wake.mjs
BASE=http://127.0.0.1:4324 ART=../artifacts/gs/reg-survey node test/survey.mjs
```

Compare trees, overview, approach and corridor at tick 177000. Compare the chase looking down at ticks 1510, 1830 and 2190. The first is 15.5 simulation seconds after release. At 1830 the most distant rendered trail sample is approximately 2.95 km behind the nozzle in both tiers. The previous build retains the short near plume alone. At tick 4100 the added trail is empty.

## Web-11b-Ground

The final pass adds wear along the carrier route and at the foot of both halls. Their fixed shadows use the existing VAB and SVAB envelopes from blender/works.py, projected toward the ground opposite the Sun. The approximation assumes a flat rail datum, omits the side supports and limits shadow length near the horizon. Leaf transmission fades with solar elevation.

On 29 December, the archive built with `python3 tools/package_web.py Sitara-Web-11b-Ground` contained 39,256,682 bytes. SHA-256 `27f401627c3c3ac985806ebba8acb9596ae0230c522d945eb4a583c92c47be65`. The extraction matched the build directory byte for byte. The hosting script verified all 55 site files. Run against the extraction from web, with a fresh output location for each run.

```sh
export BASE=http://127.0.0.1:4325
export INDEX=../artifacts/package/Sitara-Web-11b-Ground/build-info.json
REFERENCE=../artifacts/dawn-before ART=../artifacts/g-final node test/ground-wake.mjs
for suite in package flight survey launch-look plume sky-crossing
do
  ART=../artifacts/g-final-$suite node test/$suite.mjs || exit 1
done
GROUND=1 PASSES=1 SAMPLES=90 ART=../artifacts/g-pacing-1 node test/atmosphere-cost.mjs
PASSES=1 SAMPLES=90 ART=../artifacts/g-pacing-0 node test/atmosphere-cost.mjs
ART=../artifacts/trail-stills node test/ascent-reel.mjs --trail
ART=../artifacts/trail-film node test/ascent-reel.mjs --trail --movie
```

In the review worktree the package path starts three levels above web, while captured evidence lives in its own artifacts directory. The comparison checks the 112 × 65 patch of grass inside the road. An intermediate build produced 1,639 large scanline steps on Low. The corrected preview produced zero. In the final 150 × 85 patch below the near plume the mean green code was 53.99 High and 53.30 Low, up from 23.74 and 22.17 in Dawn. Identical exposure and camera poses are essential for this test.

For a second cut use the same movie command against the Dawn extraction on 4323. Use the same simulation ticks and camera commands on each side. The square comparison places the two captures together with a header and credit line. The individual videos are ungraded, silent, 900 × 1600 and 20 fps. The camera change at three seconds skips from tick 1409 to 1580.
