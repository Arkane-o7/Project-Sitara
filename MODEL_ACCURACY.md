# 3D model accuracy · Sitara

**Match a named piece of real hardware at a specific point in its history.** Apply this to existing and new vehicles, modules, engines, pad structures, interiors, suits, ground equipment, parachutes and recovery craft. Review the current HLVM3 first. A working export is the start of this review.

## Before modelling

Use the [reference guide](research/reference-guide.md) to search for real imagery, public drawings, 3D scans, reusable CAD and mesh files, and site data. Inspect the originals and check date, scale, variant and rights before adopting any part.

1. Identify the component ID, mission, revision, assembly state and intended viewing distance. Distinguish a test article, a partially assembled vehicle, a flight configuration and a crewed reconstruction. Give different variants separate references and parameters.
2. Find the best available public ISRO or Department of Space photographs, technical reports, mission brochures, test footage and engineering drawings. Record the direct URL, date, page or frame, viewing angle, perspective and what is visible. Use the [source index](RESEARCH.md) and [geometry sheet](research/geometry.md). Prefer measured dimensions and photographs of the chosen variant over older diagrams or promotional art. Paid listings can inform research only. Use original or rights-cleared free assets.
3. For every major shape, record the datum, endpoints, measurement units, source precision and classification. Separate verified, derived, estimated and illustrative features. If sources disagree, compare variants and dates and state why one applies. Do not silently average them. Keep temporary reference imagery out of shipped assets and Git unless cleared for redistribution.
4. Reserve an independent reference angle for checking the result whenever possible. Record missing views and uncertainty. Continue an explicitly labelled reconstruction if the real detail is unavailable.

## Build and compare

- **Scale first.** Work in metres at 1:1. Parameterize measured dimensions in the authoring source. Check axial landmarks, cross-sections at multiple heights, taper, offsets, hardware counts, orientations and handedness. Fit the assembled structure before detailing individual parts. Derive a shape from its own references rather than stretching another launcher's mesh.
- **Match the camera.** Reproduce the source viewpoint, focal length or field of view, perspective and crop using known landmarks. Align the entire assembly with one camera. Never stretch individual regions of the render to conceal drift. Use an orthographic view for dimensioned elevations. Mask occlusions, temporary fixtures and unresolved edges when comparing.
- **Measure.** Save side-by-side views, translucent edge overlays and the largest discrepancies. Use distinct landmarks for fitting and checking. Measure the real exported mesh and the imported runtime mesh. Bounding-box metadata, triangle counts and a realistic material alone cannot prove fidelity.
- **Correct in order.** Fix overall profile, relative proportions, negative space and interfaces first. Then refine large panels, seams, cable runs, insulation, nozzle forms, visible brackets, fasteners and paint. Repeat comparisons under neutral lighting before cinematic grading. Inspect from pad distance and up close. Preserve genuine asymmetry. Avoid invented decoration to fill unknown areas.
- **Inspect physical fit.** Sweep doors, arms, lifts, restraints, separation and deployment through their full visible ranges. Check contact, clearances, alignment, hidden faces and the correct attachment after separation. Distinguish removable covers and ground fixtures from flight hardware.
- **Check every representation.** Verify the authoring mesh, normal and low-detail exports, desktop and browser imports, collision and selection. Reduce texture cost and small details on slower PCs. Preserve silhouette, dimensions, cutaway boundaries, markings, important gaps, motion pivots and attachment locations.

## What to inspect

| Family | Compare against the chosen configuration |
| --- | --- |
| HLVM3 | Twin booster shoulder contours, individual profiles and placement, core and upper-stage boundaries, transitions, shroud and escape tower, nozzle shapes and counts, seams, external runs, access panels and livery |
| Orbital module | Capsule taper and heat-shield edge, service-module envelope, apertures, hatch and window positions, seats and sightlines. Review closed, open, separated, exploded and sectioned states. |
| Sriharikota | Distinguish the two pads. Check tower proportions and spacing, truss patterns, landings, lift, access arm relative to the hatch, mount, flame trench, service connections, surrounding buildings and human scale. |
| Supporting assets | Check suit shape and joint motion, vehicle wheelbase and doors, canopy type and geometry, suspension lines, recovery boat proportions, ship and floating capsule scale. |
| Interior and sections | Match documented layout and visible structure. Check wall thickness, nesting, cut surfaces, empty volumes and player reach. Mark unsupported cabin, engine and tank internals as illustrative in the viewer. |

## Review criteria

These are **Sitara modelling targets**, not stated ISRO manufacturing tolerances.

| Check | Required evidence |
| --- | --- |
| Published dimension with matching endpoints | Target the nominal value. Flag deviations over 0.5% for correction. State rounding and source uncertainty separately. A test-article dimension mapped to a different part stays an estimate. |
| Matched photograph or drawing | Where calibration permits, check at least five independent visible landmarks across the part. Target median projected error ≤1% and maximum ≤2% of the pictured component's longest span. Use the component's own span even in close-ups. Record actual residuals and inspect contour overlays for local shape errors. |
| Weak reference | When the source resolution, perspective or configuration cannot support a numeric comparison, report uncertainty and keep the feature unverified. Do not assign a fabricated score. |
| Identity and fit | No known wrong part count, wrong variant, mirrored lettering, false connection, floating component, blocked hatch or major contour mismatch. A low average error cannot excuse a visible defect. |
| After export | Recheck unit conversion, extents, transforms, orientation, sockets and cut surfaces for each level of detail and client. Report unavailable clients as untested. |

For each major asset add a review under `documentation/`. Include revision, source IDs, comparison frames, nominal and measured values, error, uncertainty, open defects and corrections. Retain before-and-after captures under `artifacts/`. Use **verified** only for checked features. An asset with inferred internals can be a reviewed reconstruction with disclosed limits. Never label a whole model exact from a few known measurements.

**Completion rule.** Resolve known supported mismatches and repeat the comparison before calling a model finished. Keep unresolved questions visible in the inspection panel and review. At M1 require the vehicle and Second Launch Pad review. Apply the same rule to each later asset before its final acceptance.
