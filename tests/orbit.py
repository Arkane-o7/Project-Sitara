"""Independent black-box acceptance for the ideal two-body propagator."""
import argparse
import csv
import io
import json
import math
from pathlib import Path
import subprocess

fixture = json.loads((Path(__file__).parent / "fixtures/circular_orbit.json").read_text())
start, truth, limits = (fixture[k] for k in ("initial", "expected", "acceptance"))
mu, radius = fixture["earth_mu_m3_s2"], fixture["reference_radius_m"]
period = truth["period_s"]


def check(ok, reason):
    if not ok:
        raise AssertionError(reason)


def run(binary, scale=1, hz=0, step=1):
    args = [mu, radius, *start["position_m"], *(v * scale for v in start["velocity_m_s"]),
            step, hz, period / 4, period]
    prefix = ["node"] if binary.endswith(".js") else []
    return subprocess.check_output([*prefix, binary, *map(str, args)], text=True)


def parse(data):
    return [{key: float(value) for key, value in row.items()}
            for row in csv.DictReader(io.StringIO(data))]


def validate(data):
    rows = parse(data)
    expected = [(period / 4, truth["quarter_position_m"], truth["quarter_velocity_m_s"]),
                (period, start["position_m"], start["velocity_m_s"])]
    check(rows[0]["s"] == 0 and rows[-1]["s"] == period, "wrong trace time domain")
    check(all(0 < b["s"] - a["s"] <= 1.00000001 for a, b in zip(rows, rows[1:])),
          "nonmonotonic or skipped step")
    for time, r, v in expected:
        row = next(row for row in rows if row["s"] == time)
        dr = math.dist([row[c + "_m"] for c in "xyz"], r)
        dv = math.dist([row["v" + c + "_m_s"] for c in "xyz"], v)
        print(f"t={time:.12f} s   |dr|={dr:.10g} m   |dv|={dv:.10g} m/s")
        check(dr <= limits["position_error_m"] and dv <= limits["velocity_error_m_s"],
              "state outside fixture tolerance")
    e0 = truth["specific_energy_j_kg"]
    drift = 0
    for row in rows:
        check(all(math.isfinite(x) for x in row.values()), "invalid state")
        r = math.hypot(*(row[c + "_m"] for c in "xyz"))
        v = math.hypot(*(row["v" + c + "_m_s"] for c in "xyz"))
        e = v*v/2 - mu/r
        check(abs(e - row["energy_j_kg"]) < 1e-6, "incorrect energy")
        check(row["intersects"] == 0, "false collision")
        drift = max(drift, abs((e - e0)/e0))
    print(f"max |dE/E|={drift:.10g} over {len(rows)} samples")
    check(drift <= limits["max_fractional_energy_drift"], "energy drift")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary")
    parser.add_argument("--trace", type=Path)
    options = parser.parse_args()
    data = run(options.binary)
    validate(data)
    if options.trace:
        options.trace.parent.mkdir(parents=True, exist_ok=True)
        options.trace.write_text(data)
    validate(run(options.binary, step=0.5))
    scale = limits["negative_case_speed_multiplier"]
    bad = parse(run(options.binary, scale))
    r = math.hypot(*start["position_m"])
    a = 1/(2/r - (math.hypot(*start["velocity_m_s"])*scale)**2/mu)
    check(abs(bad[0]["peri_m"] - (2*a-r-radius)) < 1e-6, "wrong periapsis")
    check(all(row["intersects"] == 1 for row in bad), "slow case accepted as orbit")
    check(any(math.hypot(*(row[c + "_m"] for c in "xyz")) < radius for row in bad),
          "expected actual sphere intersection")
    print(f"negative case periapsis {bad[0]['peri_m']:.6f} m, intersects")
    for hz in [0, 30, 60, 144]:
        check(run(options.binary, hz=hz) == data, f"trace mismatch at {hz} Hz")
    print("identical traces on repeat and at 30, 60 and 144 Hz")


if __name__ == "__main__":
    main()
