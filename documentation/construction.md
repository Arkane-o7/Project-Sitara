# Open construction

Owner direction, 30 December 2026. Build original rockets from individual parts. The sandbox can represent different vehicle traditions. Keep the Indian missions and research, the fast stage editor and the in-flight cameras.

## First rocket

[Build a rocket](http://127.0.0.1:4530/hangar.html?parts) · [Low graphics](http://127.0.0.1:4530/hangar.html?parts&backend=gl&quality=low) · [Title](http://127.0.0.1:4530/flight.html) · [Flight controls](airframe.md). From main run `python3 -m http.server 4530 --bind 127.0.0.1 --directory .local/airframe/artifacts/verify/size13-site`. Try **1.2 → Sounding nose → K0.8 → Quill**. Choose **Fly by hand** then press **Space**. Or open **My rockets → Swift** and try a nine-engine cluster. **W/S** pitch, **A/D** yaw, **Q/E** roll, **P** pause, **M** map.

For live changes launch the development service from main with `npm --prefix .local/airframe/web run dev -- --port 4526` and [open 4526](http://127.0.0.1:4526/hangar.html?parts). A fresh profile has an empty workshop. The last draft, including an unfinished design, comes back on reload. Use **New** to clear the stand and **Undo** to bring it back. Each port has separate browser storage.

Choose a survey probe, L22 tank and Pravah 85 engine. Select the tank in Assembly to change its fill. Choose **Fly by hand** then **Space**. Read the [flight controls](airframe.md#fly-the-instruments). Return to the workshop between flights. To see a larger vehicle on an empty stand, choose **Load example rocket**. My rockets has other starters.

## Choose a size

**All** shows every diameter. Choose one of the other numbers to narrow the tray to that size in metres. Use one diameter and fuel per stage. A separator starts a new stage underneath. Select another diameter before fitting the next tank. The workshop makes the transition and counts its length and weight. Double-check the extra shell in Assembly. The ring is sized to the upper stage, the fins to their own stage.

- **Sounding flight**. Choose **New**, then **1.2**. Install a Sounding nose, K0.8 tank and Quill. These three pieces suffice to fly.
- **Swift**. At **1.2** choose Micro probe, K2, Quill Vac, Soft release, K8 and Quill. Select the lower engine and choose **9**. Focus it with **F** and orbit underneath to see the cluster.
- **Mixed diameters**. Start with Swift’s upper stage. Fit a Push ring, change to **2.4** and fit K14 and two Torch engines. Try a 1.2 m K2 in the lower stage. Both tanks contain kerosene, but the narrower tank will block launch until you remove it or undo.
- **Cargo**. At **5.4** fit Cargo fairing, H32, Beacon Vac, Push ring, K300, four Forge engines and a pair of S203 solids. On the way up, monitor both liquid and solid fuel. Cutting the liquid throttle cannot stop a burning solid.

## Move a design between builds

Under **My rockets**, choose one of five editable examples. This opens a copy in Free flight. Undo brings back the previous parts draft in the same session. Save a named design to keep it locally. A saved design of the same name is updated.

Use **Export rocket** on a complete assembly or Quick setup design to download a small `.sitara.json` file. Open **Import rocket** in another current build and select the file. A collision with a saved name gets a numeric suffix. The file stores the design only. Launch telemetry, history and mission progress stay with that browser profile. Import rechecks the installed parts and computes performance again. Files from older builds that had no Export control cannot be transferred with this feature.

## Edit in 3D

- **Pick up** by dragging from Parts, Assembly or the model. On a phone, drag the icon. Swipe the text to scroll. Click or tap the name once for automatic fitting. Tab and Enter operate the same controls.
- **Place** by moving to a socket or the upper or lower half of a tank. Blue shows loose hardware, green previews the proposed fit. Read the text for the operation and stage. The readout belongs to the installed design until release. Mismatched fuel can be fitted on the stand. The bench explains the problem and blocks launch.
- **Move** an attached part to another position. Hold Alt or Option when you start dragging to make a copy. A moved or copied tank carries its fill fraction. Two installed engine clusters exchange places if you move one onto the other.
- **Move a stage** with Shift-drag on a part, or drag its stage heading. Hold Alt when starting the same gesture for a duplicate. The stage carries its tanks, engines and fins. Separation rings stay at stage boundaries. Boosters remain on the liftoff stage.
- **Remove** by returning the part to the parts tray or selecting Remove. Release in empty space or press Escape to cancel. Ctrl or Cmd + Z undoes one drop. Add Shift to redo.
- **Look around** by dragging the background or holding the secondary button. Scroll to zoom and middle-drag vertically to move the view up or down. Shift-wheel and Page Up and Page Down also change height. To frame a selected part use Focus or F. Choose Fit or Home to see the whole stack.

A placement is a proposed draft. The preview draws temporary hardware at the same scale as the completed rocket when snapped. Free parts are scaled for legibility. Ghosts have no worker time, mass or flight effects. Dropping over a valid target swaps in the checked draft in one undo step. Every installed, launchable vehicle is passed to the C++ pilot.

## Reference review

- The [official construction guide](https://www.kerbalspaceprogram.com/files/KSPedia-XB1.pdf#page=10) describes part categories, temporary placement, attachment, symmetry, rotation, offset, staging and craft diagnostics. Its controller mappings are platform specific.
- Watched the blank-to-flying workflow in [Mike Aben's Rocket Building Basics, KSP 1.8.1](https://www.youtube.com/watch?v=HN8dus_zZbE) on 30 December. Checked 5m24s for a held pod, 6m16s for an engine, 8m49s for staging, 11m00s for fin properties and 11m18s through 11m48s for selection feedback and symmetry.
- Inspected [an open-door view](https://images.steamusercontent.com/ugc/1298675058331549845/61450A6593DE6BFCB8CE5E0830133814F17EB3B4/) and [a view toward the equipment](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/283740/ss_5fb7da87642f1f7387d82520bb3c8c0a298289eb.jpg) for sight lines and the visual separation of parts, vehicle and stage order. Reference only. Sitara uses original graphics, layouts, geometry, names and mechanisms.

## Fictional building

The assembly room is a designed game space. The [site research](../research/pad.md) and R03–R13 in the [source register](../RESEARCH.md) informed its scale. The floor spans 52 m between outer walls and 70 m between ends. The first roof is 96 m high and the twin steel tracks have 14 m spacing. These are design datums. The tall vehicle extension is fictional. The guided assembly and launch locations are separate assets.

Compared views from the bench with ISRO's [elevated integration photograph](https://www.isro.gov.in/media_isro/image/media/Missions/lvm3m3/resized/10_large.jpg.webp), [upward lifting view](https://www.isro.gov.in/media_isro/image/index/GSLV_F15_NVS_02/Pre_launch/07.jpg.webp) and [floor view](https://www.isro.gov.in/media_isro/image/media/Missions/lvm3/4.jpg) (X65–67). The old blue plane had no structural or equipment scale. New blue columns, bracing, edge rails, bands of lights, suspended tackle and wheeled handling equipment supply those cues. The early render showed faceted foliage and equipment floating on unshaded concrete. Added a layered canopy, local contact shading and adjacent service aisles. Gallery pitch, crane positions, the open door, graphics, work platform, trolley and arrangement of the yard are original estimates. No reference image, game mesh, third-party model or paid content is included.

## What to verify next

The current unit of group editing is one stage. Free-form branches, variable radial placement, changing the root and editable ignition events still need implementation and validation. The physical model and limits of the initial parts family are in [Airframe](../research/airframe.md). Keep the core and browser in agreement for every new family.
