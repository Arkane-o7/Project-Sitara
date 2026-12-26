# Progress · What actually runs

## 2026-12-27 · Starter kit

**Objective**. Deliver a build brief and first task for a separate Codex implementation run. **Current product state**. Pre-implementation. No playable build, runtime physics, authored vehicle, rendering benchmark or platform certification exists yet.

| Item | Evidence |
| --- | --- |
| Agreed scope | [41 decisions](DECISIONS.md) and [M0 through M8](ROADMAP.md) |
| First executable target | [Ideal orbit fixture](tests/fixtures/circular_orbit.json) and [first cycle](FIRST_MILESTONE.md) |
| Scenario and attribution | [Rehearsal](missions/gaganyaan/reference.json) and [research index](RESEARCH.md) |
| Host discovery | `python3 tools/doctor.py` on an Apple M4 Max with 36 GB unified memory. Found Apple Clang 21, CMake 4.2.3, Ninja 1.13.2, Xcode 26.5, Blender 5.1.2, Node 22.23.1 and Python 3.9.6. No Unreal Editor or Emscripten detected by the inventory. |
| Starter checks | `python3 tools/check_kit.py` checks local document links, original decision and milestone IDs, sources, the reference scenario, analytic orbit and negative case. Passed on 2026-12-27 with all 18 documents, 41 decisions and 27 source records. The analytic fixture gives a period of 5553.623823 seconds. These checks are independent of future runtime validation. |

**Next**. Start M0. Preserve gaps in [known issues](KNOWN_ISSUES.md) until they are tested. See [the live handoff](NEXT_SESSION.md).

## Recording the next checkpoint

Prepend the latest result with its date, milestone, decision IDs, revision or checkpoint subject, tested commands, actual values, defects, screenshot or clip observations and a link to the [review](documentation/REVIEW_TEMPLATE.md). Keep older entries as history. Keep the handoff short and current.
