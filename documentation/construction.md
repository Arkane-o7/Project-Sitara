# Open construction

Owner direction, 30 December 2026. Build original rockets from individual parts. The sandbox can represent different vehicle traditions. Keep the Indian missions and research, the fast stage editor and the in-flight cameras.

## First rocket

Open [Build rocket](http://127.0.0.1:4526/hangar.html?parts). From the main checkout launch the development service with `npm --prefix .local/airframe/web run dev -- --port 4526`. A fresh profile has an empty workshop. The last draft, including an unfinished design, comes back on reload. Use **New** to clear the stand and **Undo** to bring it back. Each port has separate browser storage.

Choose a survey probe, L22 tank and Pravah 85 engine. Select the tank in Assembly to change its fill. Choose **Fly by hand** then **Space**. Read the [flight controls](airframe.md#fly-the-instruments). Return to the workshop between flights. To see a larger vehicle on an empty stand, choose **Load example rocket**. My rockets has other starters.

## Reference review

- The [official construction guide](https://www.kerbalspaceprogram.com/files/KSPedia-XB1.pdf#page=10) describes part categories, temporary placement, attachment, symmetry, rotation, offset, staging and craft diagnostics. Its controller mappings are platform specific.
- Watched the blank-to-flying workflow in [Mike Aben's Rocket Building Basics, KSP 1.8.1](https://www.youtube.com/watch?v=HN8dus_zZbE) on 30 December. Checked 5m24s for a held pod, 6m16s for an engine, 8m49s for staging, 11m00s for fin properties and 11m18s through 11m48s for selection feedback and symmetry.
- Inspected [an open-door view](https://images.steamusercontent.com/ugc/1298675058331549845/61450A6593DE6BFCB8CE5E0830133814F17EB3B4/) and [a view toward the equipment](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/283740/ss_5fb7da87642f1f7387d82520bb3c8c0a298289eb.jpg) for sight lines and the visual separation of parts, vehicle and stage order. Reference only. Sitara uses original graphics, layouts, geometry, names and mechanisms.

## Fictional building

The assembly room is a designed game space. The [site research](../research/pad.md) and R03–R13 in the [source register](../RESEARCH.md) informed its scale. The floor spans 52 m between outer walls and 70 m between ends. The first roof is 96 m high and the twin steel tracks have 14 m spacing. These are design datums. The tall vehicle extension is fictional. The guided assembly and launch locations are separate assets.

Compared views from the bench with ISRO's [elevated integration photograph](https://www.isro.gov.in/media_isro/image/media/Missions/lvm3m3/resized/10_large.jpg.webp), [upward lifting view](https://www.isro.gov.in/media_isro/image/index/GSLV_F15_NVS_02/Pre_launch/07.jpg.webp) and [floor view](https://www.isro.gov.in/media_isro/image/media/Missions/lvm3/4.jpg) (X65–67). The old blue plane had no structural or equipment scale. New blue columns, bracing, edge rails, bands of lights, suspended tackle and wheeled handling equipment supply those cues. The early render showed faceted foliage and equipment floating on unshaded concrete. Added a layered canopy, local contact shading and adjacent service aisles. Gallery pitch, crane positions, the open door, graphics, work platform, trolley and arrangement of the yard are original estimates. No reference image, game mesh, third-party model or paid content is included.

## What to verify next

The goal is to pick up a part, see its real shape under the pointer, snap it at a mechanically meaningful connection and fly the resulting hardware. The first room pass retains the existing drop operation. Moving and copying attached groups, radial layouts, more structural sizes and staging controls still need their own validation. The physical model and limits of the initial parts family are in [Airframe](../research/airframe.md). Keep the core and browser in agreement for every new family.
