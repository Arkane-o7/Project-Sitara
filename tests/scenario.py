"""Exercise clean inputs plus a set of invalid data packs through the build tool."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as directory:
    target = Path(directory) / 'pack'
    shutil.copytree(root / 'missions/gaganyaan', target)
    output = target / 'data.hpp'

    def compile_pack(error=''):
        r = subprocess.run([sys.executable, str(root / 'tools/scenario.py'), str(target), str(output)],
                           text=True, capture_output=True)
        if error:
            assert r.returncode != 0 and error in r.stderr, (error, r.stderr)
        else:
            assert r.returncode == 0, r.stderr
        return output.read_bytes()

    baseline = compile_pack()
    assert b'gaganyaan.rehearsal.01' in baseline
    previous = output.stat().st_mtime_ns
    assert compile_pack() == baseline and output.stat().st_mtime_ns == previous
    for name, key, field, bad, expected in [
            ('vehicle', 'escape_load', 'value', 2100, 'reserve must cover'),
            ('escape', 'escape_disk', 'value', 2.1, 'smaller than shroud'),
            ('escape', 'grid_pins', 'value', [2.305,3.72,1.38,.34], 'invalid hinge or damper clearance'),
            ('escape', 'grid_shadow', 'value', [4.38,5.56,5.01,6.0], 'invalid deployment projection'),
            ('escape', 'escape_q', 'value', [3000,3500,13000], 'invalid pressure envelope'),
            ('escape', 'escape_clocks', 'value', [4,9], 'motor still active'),
            ('escape', 'escape_geometry', 'value', [9,8], 'wake ends before clearance'),
            ('escape', 'escape_lever', 'value', [1.5,36], 'pitch motor below centre'),
            ('escape', 'lem_ground', 'value', 900000, 'must be below vacuum peak'),
            ('escape', 'pitch_times_es', 'value', [3,3], 'outside main burn'),
            ('propulsion', 'booster_load', 'unit', 'tonnes', 'unit'),
            ('propulsion', 'rcs_force', 'value', 0, 'range'),
            ('propulsion', 'rcs_arm', 'value', [1,1,3], 'range'),
            ('propulsion', 'rcs_isp', 'unit', 'm/s', 'unit'),
            ('mission', 'observation_hold', 'value', 1.217, 'expected 20 Hz'),
            ('mission', 'slew_rate', 'value', 240, 'range'),
            ('propulsion', 'booster_load', 'value', -1, 'range'),
            ('propulsion', 'booster_load', 'sources', ['unregistered'], 'sources'),
            ('ground', 'rail_segments','value',[170,434,949,66,287,105,41],'turnout or bay'),
            ('ground', 'rail_level','value',124,'crossing or rail grade'),
            ('ground', 'pedestal_height','value',4.9,'insufficient pedestal clearance'),
            ('ground', 'carrier_clear','value',[.08,164],'invalid ram travel or parking position'),
            ('ground', 'rail_grade','value',2.8,'crossing or rail grade'),
            ('ground', 'rail_pace','value',[.2,.02,.03],'unsafe rehearsal braking'),
            ('ground', 'carrier','value',[13,1.89,1.97,1,3.165,.12],'invalid wheel'),
            ('ground', 'svab_front','value',[19,23,22,22,22,22,22],'insufficient gate'),
            ('environment', 'rail_yaw', 'value', 135, 'range'),
            ('environment', 'latitude', 'value', float('nan'), 'finite'),
            ('mission', 'disconnects', 'value', [40,25,25,7], 'expected distinct'),
            ('mission', 'disconnects', 'value', [45,40,30,5.01], 'expected distinct'),
            ('mission','return_radius','value',10000, 'outside search region'),
            ('mission','return_site','value',[101,72], 'invalid latitude'),
            ('mission','return_prepare','value',201.01, 'expected 20 Hz'),
            ('recovery','aid_period','value',[3,4,2,2,.45],'invalid beacon'),
            ('recovery','aid_period','value',[3,4,2,.15,4],'invalid beacon'),
            ('well','exit_area','value',[.002,.48],'invalid port area'),
            ('well','exit_align','value',.72,'range'),
            ('well','exit_air','value',[.94,.10,.7],'invalid dry fractions'),
            ('well','exit_cross','value',2.6,'invalid handover corridor'),
            ('well','exit_path','value',[1.45,38.1,3.5,3.],'invalid handover corridor'),
            ('well','exit_time','value',[2,2,3.01,4,5,6,7],'expected 20 Hz'),
            ('well','well_lane','value',[47,2.3,1.4,3.5],'invalid clearance'),
            ('well','well_time','value',[7.8,3.01,18,4],'expected 20 Hz'),
            ('well','well_depth','value',2.9,'unsafe simulated depth'),
            ('recovery','tow_curve','value',[.03,.023,.05],'strain must increase'),
            ('recovery','tow_release','value',13000,'outside load'),
            ('recovery','tow_length','value',8,'no slack'),
            ('recovery','buoy_ring','value',[1.9,-.3,-.4],'invalid buoy'),
            ('recovery','boat_reach','value',[14,6,7,10,2],'invalid approach'),
            ('recovery','boat_schedule','value',[23,2300,2301],'invalid response'),
            ('recovery','boat_speeds','value',[9.5,3,3,1],'impossible'),
            ('recovery','ride_froude','value',[0,.23,.5,.5,.68,.9,1.1,1.4,1.6],'invalid speed grid'),
            ('recovery','ride_trim','value',[0,1,2,3,4,5,4,3,2],'neutral at slow tow'),
            ('recovery','ride_lift','value',[0,.02,0,0,0,0,0,0,0],'neutral at slow tow'),
            ('recovery','boat_force','value',1800,'insufficient thrust'),
            ('recovery','boat_stable','value',[3,.23,2],'invalid observation'),
            ('recovery','contact_grace','value',[100,90],'invalid search'),
            ('water','heel_limits','value',[35,35,45], 'invalid tilt'),
            ('water','float_auto','value',[15,2], 'invalid backup'),
            ('water','hull_r','value',[1]*19, 'degenerate hull'),
            ('water','float_volume','value',[.5,0], 'range'),
            ('parachutes','reef_area','value',[1,.22,1,1], 'invalid opening'),
            ('parachutes','cutter_age','value',[0,.2,0,6], 'invalid opening'),
            ('parachutes','launch_speed','value',[22,23,21,12], 'only mains use extraction'),
            ('parachutes','tether','value',[5,10,7,12], 'insufficient separation'),
            ('parachutes','chute_mass','value',[130]*4, 'insufficient capsule'),
            ('entry', 'cm_mach', 'value', [0,1,1,2,3,4,5,6,7,30], 'unordered'),
            ('entry', 'cm_cd', 'value', [1,1,1,.8], 'length'),
            ('entry', 'heat_limit', 'unit', 'MJ/m2', 'unit'),
            ('entry', 'heat_radius', 'value', 0, 'range'),
            ('entry', 'skin_emission', 'value', 1.1, 'range'),
            ('mission', 'service_drop', 'value', 119000, 'invalid descending'),
            ('mission', 'service_early', 'value', 169000, 'invalid descending'),
            ('mission', 'return_floor', 'value', 40000, 'range'),
            ('propulsion', 'cm_load', 'value', 0, 'range'),
            ('mission', 'rocker_return', 'value', .82, 'expected 20 Hz'),
            ('mission', 'countdown', 'value', True, 'number'),
            ('vehicle', 'ejection_span', 'value', 1.11, 'expected 20 Hz'),
            ('vehicle', 'ejection_mounts', 'value', [0,1,15,0,1,2], 'outside nominal'),
            ('vehicle', 'dry', 'value', [1, 2], 'length'),
            ('environment','station_lag','value',.5,'range'),
            ('environment','kourou','value',[91,1],'latitude'),
            ('environment','shar_receiver','value',[-4000,0,-1],'invalid receiver height'),
            ('habitat', 'cabin_volume', 'unit', 'kg', 'unit'),
            ('habitat', 'panel_efficiency', 'value', 1.02, 'range'),
            ('habitat', 'array_rig', 'value', [1.7,1.3,1.7,.08,1.64,1.6], 'insufficient'),
            ('habitat', 'panel_area', 'value', 28, 'exceeds gross'),
            ('habitat', 'service_energy', 'value', 0, 'range'),
            ('habitat', 'o2_day', 'value', .15, 'inconsistent'),
            ('habitat', 'temperature_band', 'value', [299.15,293.15], 'inconsistent'),
            ('vehicle', 'stations', None, None, 'missing')]:
        path = target / f'{name}.json'
        raw = path.read_bytes()
        data = json.loads(raw)
        if field is not None:
            data['fields'][key][field] = bad
        else:
            del data['fields'][key]
        path.write_text(json.dumps(data))
        assert compile_pack(f'{name}.{key}: {expected}') == baseline
        path.write_bytes(raw)
    path = target / 'reference.json'
    data = json.loads(path.read_bytes())
    data['vehicle_reference']['components'].pop()
    path.write_text(json.dumps(data))
    assert compile_pack('reference.vehicle_reference.components') == baseline
    print('Rehearsal loads. Wrong units, ranges, sources, numeric type, shape and missing fields rejected.')
