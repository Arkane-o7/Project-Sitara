"""Audit one complete daytime parachute survey. Reads the output of the cluster target."""
import argparse
import csv
import math
from pathlib import Path
import re


def audit(path, report, baseline, mask, inland):
    with path.open() as stream:
        rows = list(csv.DictReader(stream))
    assert rows
    first = round(20*float(rows[0]["age"]))
    assert first==(1 if mask==3 else 0)
    start = int(rows[0]["tick"])
    active = [i+7 for i in range(3) if not mask & (1<<i)]
    assert int(rows[-1]["attached"])==len(active)
    for i,row in enumerate(rows):
        assert int(row["tick"])==start+i and float(row["age"])==(i+first)/20
        assert all(math.isfinite(float(v)) for k,v in row.items() if k not in ("gap","bound") or v)
        assert 0.<=float(row["area"])<=1. and 0.<=float(row["load"])<=float(row['peakTotal'])+.001
        assert float(row["min"])<=float(row["mean"])<=float(row["max"])
    log = report.read_text()
    end = re.search(r"^end (\d+) (\w+) ([\w-]+) normal ([\d.-]+) side ([\d.-]+)$",log,re.M)
    assert end and int(end[1])==start+len(rows)
    if inland:
        assert end[2]=="failed" and end[3]=="land-impact"
    else:
        assert end[2]=="afloat" and end[3]=="none"
    if len(active)==1:
        assert not baseline and "crossing" not in log
        assert all(not r["gap"] and not r["bound"] for r in rows)
        print(f'One main only, no pair to measure. Impact tick {end[1]}, normal speed {end[4]} m/s')
        return
    readings = {}
    for x in re.finditer(r"^age\s+([\d.]+) (High|Low)\s+(\d-\d) plane ([\d.-]+) m crossing ([01])$",log,re.M):
        key = float(x[1]),x[2],x[3]
        assert key not in readings
        readings[key] = float(x[4]),int(x[5])
    expected = {(t,level,pair) for t in (5.,12.65,15.,35.) for level in ("High","Low")
                for pair in (f"{i}-{j}" for i in active for j in active if j>i)}
    assert expected<=set(readings) and len(readings)>=len(expected)
    crossed = {k for k,(_,hit) in readings.items() if hit}
    closest = min(v[0] for v in readings.values())
    print(f'{len(rows)} steps, {len(readings)} pairs, {len(crossed)} crossings, least margin {closest:.4f} m')
    print(f'Touch {end[1]}, normal {end[4]} m/s, peak acceleration {rows[-1]["peakG"]} g')
    bounds=[(float(x["bound"]),float(x["age"])) for x in rows if x["bound"]]
    assert len(bounds)>len(rows)-40
    minimum,at=min(bounds)
    print(f'{len(bounds)} ticks with open skins, minimum skirt bound {minimum:.4f} m at {at:.2f} s')
    assert all((at,level,pair) in readings for _,level,pair in expected)
    if baseline:
        assert not mask and not inland
        assert start==241415 and int(end[1])==245999
        assert crossed & expected=={k for k in expected if k[0] in (12.65,15.)}
        assert abs(float(rows[242000-start]["mean"])-17.956937)<.001
        print("Reproduced the recorded mesh intersections in REC.rig 1")
    else:
        assert not crossed, f"Real panel crossing at {min(crossed)}"
        assert minimum>0., f"Unproven separation at {at:.2f} s"
        assert closest>0., "Separating plane did not prove clearance at all samples"


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("survey",type=Path)
    parser.add_argument("report",type=Path)
    parser.add_argument("--baseline",action="store_true",help="reproduce the original fault")
    parser.add_argument("--jam",type=int,choices=range(7),default=0)
    parser.add_argument("--inland",action="store_true")
    args=parser.parse_args()
    audit(args.survey,args.report,args.baseline,args.jam,args.inland)
