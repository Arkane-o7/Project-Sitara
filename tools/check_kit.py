"""Offline consistency checks for the development brief, NOT flight simulator tests."""
import csv
import json
import math
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
DOCS = (
    "README MASTER_PROMPT AGENTS PROJECT_VISION TECHNICAL_ARCHITECTURE ROADMAP "
    "VISUAL_DIRECTION SIMULATION_SPEC ASSET_MANIFEST QUALITY_STANDARDS RESEARCH "
    "FIRST_MILESTONE CONTINUE_PROMPT PROGRESS DECISIONS KNOWN_ISSUES NEXT_SESSION "
    "STORAGE documentation/REVIEW_TEMPLATE"
).split()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def load(path):
    return json.loads(read(path))


def check_docs():
    links = 0
    for name in DOCS:
        path = ROOT / (name + ".md")
        data = path.read_text(encoding="utf-8")
        require(data.strip().startswith("#") or name.endswith("_PROMPT"), f"{name}: missing heading")
        require(len(data.strip()) > 150, f"{name}: incomplete")
        require(data.count("```") % 2 == 0, f"{name}: unclosed code block")
        if name.endswith("_PROMPT"):
            require(len(data) <= 4000, f"{name}: keep the prompt within 4000 characters")
        for href in re.findall(r"\]\(([^)\s]+)\)", data):
            url = urlsplit(href)
            if url.scheme in ("https", "http", "mailto") or not url.path:
                continue
            target = (path.parent / unquote(url.path)).resolve()
            require(target.is_relative_to(ROOT) and target.is_file(), f"{name}: bad link {href}")
            links += 1
    decisions = re.findall(r"^\| Q(\d\d) \|", read("DECISIONS.md"), flags=re.M)
    require(decisions == [f"{n:02}" for n in range(1, 42)], "Expected the original Q01–Q41 once each")
    milestones = re.findall(r"^## M(\d+) ", read("ROADMAP.md"), flags=re.M)
    require(milestones[:9] == [str(i) for i in range(9)], "Expected milestones M0 through M8")
    print(f"OK  {len(DOCS)} documents, {links} local links, 41 decisions and M0–M8")


def check_sources(mission, fixture):
    records = load("research/sources.json")
    ids = set()
    index = read("RESEARCH.md")
    table = {}
    for line in index.splitlines():
        match = re.match(r"^\| ([A-Za-z]+\d+[A-Za-z]?) \|", line)
        if match:
            key = match.group(1)
            require(key not in table, f"Duplicate source in RESEARCH.md: {key}")
            table[key] = line
    for entry in records:
        key = entry["id"]
        require(key not in ids and key, f"Duplicate or empty source ID {key}")
        ids.add(key)
        url = urlsplit(entry["url"])
        require(url.scheme == "https" and url.hostname and entry["supports"], f"Incomplete source {key}")
        require(entry["url"] in table.get(key, ""), f"Source table out of sync: {key}")
    missing = sorted(table.keys() - ids)
    require(not missing, f"Missing from research/sources.json: {', '.join(missing)}")

    def walk(value):
        if isinstance(value, list):
            for item in value:
                walk(item)
        elif isinstance(value, dict):
            for key, item in value.items():
                if key == "sources" or key.endswith("_sources"):
                    require(isinstance(item, list) and item and set(item) <= ids, f"Invalid sources: {item}")
                elif key.endswith("_source"):
                    require(item in ids, f"Unknown source: {item}")
                else:
                    walk(item)

    walk(mission)
    walk(fixture)
    with (ROOT / "assets/credits.csv").open(encoding="utf-8", newline="") as file:
        rows = csv.DictReader(file)
        require({"asset_id", "review_status", "license_or_permission"} <= set(rows.fieldnames or []),
                "Missing credit columns")
        for row in rows:
            require(row["asset_id"] and row["review_status"] and None not in row,
                    f"Malformed asset row at line {rows.line_num}")
    print(f"OK  {len(ids)} indexed sources, linked reference IDs and credits header (offline)")


def check_scenario(mission):
    require(mission["category"] == "fictional_rehearsal", "Keep the reference flight labelled")
    objective = mission["objectives"]
    require((objective["crew_count"], objective["nominal_altitude_m"],
             objective["nominal_mission_duration_s"]) == (3, 400000, 3 * 86400), "Check G01 goals")
    require(mission["site"]["id"] == "sdsc.slp", "Check G03 launch site")
    require(mission["vehicle_reference"]["scale_anchor"]["overall_height_m"] == 53, "Check G04 scale")
    parts = mission["vehicle_reference"]["components"]
    counts = {part["id"]: part["count"] for part in parts}
    require(len(counts) == len(parts) and counts.get("hs200") == 2 and
            all(counts.get(key) == 1 for key in ("l110_g", "c32_g", "escape", "cm", "sm")),
            "Check rehearsal hardware against G01 and G05")
    band = mission["game_acceptance"]
    require(band["minimum_apsis_altitude_m"] < objective["nominal_altitude_m"] <
            band["maximum_apsis_altitude_m"] and band["unpowered_revolutions"] >= 1,
            "Invalid game acceptance band")
    print("OK  Rehearsal designation, goals, pad, vehicle and orbit band")


def check_fixture(fixture):
    def compare(a, b, label):
        require(math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-9), f"{label}: {a} differs from {b}")

    mu, radius = fixture["earth_mu_m3_s2"], fixture["reference_radius_m"]
    compare(mu, 398600.435507 * 1e9, "P01 Earth GM")
    compare(radius, 6378.1366 * 1000, "P02 equatorial radius")
    compare(fixture["altitude_m"], 400000, "fixture altitude")
    r = radius + fixture["altitude_m"]
    speed = math.sqrt(mu / r)
    period = math.tau * r / speed
    start, expected = fixture["initial"], fixture["expected"]
    compare(expected["period_s"], period, "period")
    compare(expected["specific_energy_j_kg"], speed ** 2 / 2 - mu / r, "specific energy")
    for actual, target, label in (
        (start["position_m"], [r, 0, 0], "position"),
        (start["velocity_m_s"], [0, speed, 0], "velocity"),
        (expected["quarter_position_m"], [0, r, 0], "quarter position"),
        (expected["quarter_velocity_m_s"], [-speed, 0, 0], "quarter velocity"),
    ):
        require(len(actual) == 3, f"Expected three axes in {label}")
        for a, b in zip(actual, target):
            compare(a, b, label)
    factor = fixture["acceptance"]["negative_case_speed_multiplier"]
    require(0 < factor < 1, "Expected a reduced speed for the negative case")
    # A slower tangential start makes r the apoapsis. The other apsis is 2a-r.
    semi_major = 1 / (2 / r - (speed * factor) ** 2 / mu)
    require(2 * semi_major - r < radius, "Negative case does not intersect the sphere")
    print(f"OK  Ideal orbit {speed:.6f} m/s, period {period:.6f} s, failed-orbit control intersects Earth")


def main():
    check_docs()
    mission = load("missions/gaganyaan/reference.json")
    fixture = load("tests/fixtures/circular_orbit.json")
    check_sources(mission, fixture)
    check_scenario(mission)
    check_fixture(fixture)
    print("Starter kit checks passed. No simulator, external links or performance results were tested.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, TypeError, ValueError, ZeroDivisionError) as error:
        sys.exit(f"Kit check failed: {error}")
