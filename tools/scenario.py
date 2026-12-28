"""Resolve simulation input packs ahead of time for native, UE and WASM."""
import hashlib
import json
import math
from pathlib import Path
import sys

import shore
import elevation

PARTS = ('HS.1', 'HS.2', 'LC', 'CY', 'SM', 'CM', 'ES')
CONFIG = {
    'ground': {
        'pedestal_height': 'm',
        'carrier_clear': ('m', 2),
        'rail_segments': ('m', 7),
        'rail_radius': 'm',
        'rail_pair': ('m', 2),
        'rail_grade': 'm',
        'rail_level': 'm',
        'rail_stop': 'm',
        'svab_body': ('m', 5),
        'svab_front': ('m', 7),
        'svab_roofs': ('m', 7),
        'svab_centres': ('m', 7),
        'carrier': ('m', 6),
        'rail_pace': ('m/s', 3),
        'rail_accel': 'm/s2',
        'yard_lifts': ('s', 5),
        'yard_services': ('s', 9),
        'yard_loss': 'kg/s'},
    'vehicle': {
        'dry': ('kg', 7), 'stations': ('m', 7), 'offsets': ('m', 7),
        'radii': ('m', 7), 'lengths': ('m', 7), 'drag_scale': '1', 'gap_speed': 'm/s',
        'escape_load':'kg', 'ejection_load': 'kg', 'ejection_isp': 's', 'ejection_span': 's',
        'ejection_share': '1', 'ejection_mounts': ('m', 6), 'ejection_angles': ('deg', 3),
        'ejection_spacing': 'm'},
    'escape': {
        'escape_disk':'m', 'escape_charge':('kg',3), 'escape_peak':('N',3),
        'lem_ground':'N', 'lem_span':'s', 'hem_angle':'deg',
        'escape_span':('s',2), 'escape_loss':('1',2),
        'pitch_charge':('kg',2), 'pitch_times_es':('s',2), 'pitch_isp':'s',
        'grid_span':'s', 'grid_pins':('m',4), 'grid_clock':'deg', 'grid_shadow':('m2',4),
        'escape_aero':('1',4), 'escape_lever':('m',2),
        'escape_clocks':('s',2), 'escape_q':('Pa',3), 'escape_alpha':'deg',
        'escape_geometry':('m',2), 'pad_wind':'m/s', 'pad_ship':('m',2)},
    'propulsion': {
        'booster_load': 'kg', 'booster_span': 's', 'booster_isp': 's', 'booster_loss': 's',
        'core_load': 'kg', 'core_span': 's', 'core_thrust': 'N', 'upper_load': 'kg',
        'upper_thrust': 'N', 'upper_isp': 's', 'service_load': 'kg', 'service_thrust': 'N',
        'cm_load':'kg', 'cm_arm':('m',3),
        'service_isp': 's', 'rcs_force':'N', 'rcs_isp':'s', 'rcs_arm':('m',3)},
    'environment': {
        'latitude': 'deg', 'longitude': 'deg', 'first_latitude': 'deg', 'first_longitude': 'deg',
        'deck': 'm', 'rail_yaw': 'deg', 'mu': 'm3/s2', 'sidereal_day': 's', 'j2': '1', 'wind': 'm/s',
        'density_scale': '1', 'epoch': 's', 'station_lag':'s', 'kourou':('deg',2),
        'shar_receiver':('m',3)},
    'habitat': {
        'cabin_volume': 'm3', 'temperature_band': ('K', 2),
        'humidity_band': ('1', 2), 'pressure_initial': 'Pa',
        'o2_target': 'Pa', 'co2_initial': 'Pa',
        'o2_day': 'kg/person/day', 'co2_day': 'kg/person/day',
        'vapour_day': 'kg/person/day', 'drink_day': 'kg/person/day',
        'heat_day': 'J/person/day', 'sleep_gas': ('g/person/min', 3),
        'sleep_heat': 'J/person/h', 'sleep_start': ('s', 3),
        'service_oxygen': 'kg', 'cabin_oxygen': 'kg',
        'water_store': 'kg', 'co2_capacity': 'kg',
        'solar_flux': 'W/m2', 'array_rig': ('m', 6), 'panel_area': 'm2',
        'panel_efficiency': '1', 'panel_time': 's',
        'panel_slew': 'deg', 'service_energy': 'J',
        'cabin_energy': 'J', 'conversion': ('1', 2),
        'loads': ('W', 6), 'cabin_thermal': 'J/K',
        'cooling_max': 'W', 'scrub_tau': 's',
        'o2_supply': 'kg/s', 'vapour_sink': 'kg/s',
        'warning_gas': ('Pa', 4)},
    'well': {
        'well_scale':('m',3),'well_beam':'m','well_depth':'m','well_lane':('m',4),
        'well_sea':('m',2),'well_time':('s',4),'well_limit':('N',2),'well_motion':('m/s',3),
        'well_fixture':('m',3),'well_spring':('N/m',2),'well_damper':('N s/m',2),'well_drain':'m3/s',
        'exit_air':('1',3),'exit_area':('m2',2),'exit_limit':'Pa','exit_port':('m',3),
        'exit_mass':('kg',2),'exit_time':('s',7),'exit_couch':('m',3),'exit_path':('m',4),'exit_align':'1','exit_cross':'m'},
    'recovery': {
        'exercise_site':('deg',2),'ship_scale':('m',3),'ship_speed':'m/s','station_offset':'m',
        'aid_load':('W',2),'aid_period':('s',5),'aid_heights':('m',2),'aid_ranges':('m',2),
        'fix_error':'m','optical_error':'1','fix_growth':'m/s','contact_grace':('s',2),
        'boat_scale':('m',3),'boat_mass':'kg','boat_force':'N','boat_drag':('kg/m',2),
        'ride_froude':('1',9),'ride_trim':('deg',9),'ride_lift':('1',9),
        'boat_speeds':('m/s',4),'boat_turn':'deg/s','boat_schedule':('s',3),
        'boat_eye':('m',4),'boat_reach':('m',5),'boat_stable':('s',3),'boat_motion':('m/s',2),'boat_radius':'m',
        'responder_mass':('kg',2),'buoy_ring':('m',3),'buoy_time':('s',3),'buoy_reach':('m',3),
        'tow_length':'m','tow_curve':('1',3),'tow_strength':'N','tow_damping':'N s/m',
        'tow_release':'N','tow_approach':('m',3)},
    'water': {
        'hull_z': ('m',19), 'hull_r': ('m',19), 'salt_water': 'kg/m3',
        'wave_period': ('s',3), 'wave_amplitude': ('m',3), 'wave_heading': ('deg',3),
        'surface_current': ('m/s',2), 'impact_gain': '1', 'impact_depth': 'm', 'hydro_drag': '1',
        'float_volume': ('m3',2), 'float_mount': ('m',4), 'float_seconds': ('s',2), 'impact_limit': 'm/s',
        'float_auto': ('s',2), 'heel_limits': ('deg',3), 'steady_seconds': ('s',2)},
    'parachutes': {
        'chute_size': ('m',4), 'chute_mass': ('kg',4), 'chute_station': ('m',4),
        'chute_cd': ('1',4), 'chord_ratio': ('1',4), 'tether': ('m',4), 'line_k': ('N/m',4),
        'launch_speed': ('m/s',4), 'open_span': ('s',4), 'reef_area': ('1',4),
        'cutter_age': ('s',4), 'release_span': ('s',4), 'cover_kg': 'kg',
        'cover_rise': 'm', 'cover_push': 'm/s', 'cover_cda': 'm2', 'cover_gate': 'm',
        'pilot_gate': 'm', 'rig_angle': 'deg', 'rig_height': 'm'},
    'entry': {
        'cm_mach':('1',10), 'cm_cd':('1',10), 'cm_ld':'1', 'trim_angle':'deg',
        'trim_arm':'m','trim_damping':'1','heat_radius':'m','heat_coefficient':'kg^0.5/m',
        'heat_limit':'J/m2','skin_capacity':'J/(m2 K)','skin_emission':'1',
        'blackout_flux':'W/m2','blackout_speed':'m/s'},
    'mission': {
        'powered_band':'deg','bias_time':'s','bias_angle':'deg',
        'return_site':('deg',2), 'return_radius':'m', 'return_interval':'s', 'return_prepare':'s', 'return_drift':'m',
        'return_floor':'m','return_margin':'kg','service_drop':'m','service_early':'m',
        'service_gap':'m/s','entry_level':'m',
        'slew_rate': 'deg/s', 'observation_hold':'s', 'observation_angle':'deg',
        'observation_rate':'deg/s', 'observation_sun':'deg',
        'disconnects': ('s', 4), 'rocker_return': 's',
        'countdown': 's', 'core_start': 's', 'booster_delay': 's', 'upper_delay': 's',
        'escape_ceiling': 'm', 'heading': 'deg', 'upper_yaw':'deg', 'pitch_times': ('s', 11),
        'elevation': ('deg', 11), 'transfer_floor': 'm', 'pitch_trim': 'deg',
        'upper_angles': ('deg', 3), 'upper_knots': ('s', 3)}
}


def require(test, path, message):
    if not test:
        raise ValueError(f'{path}: {message}')


def numeric(v, path):
    require(type(v) in (int, float), path, 'number required')
    require(math.isfinite(v), path, 'finite value required')
    return v


def resolve(root):
    sources = {row['id'] for row in json.loads(
        (Path(__file__).resolve().parents[1] / 'research/sources.json').read_text())}
    inputs = {k: json.loads((root / f'{k}.json').read_text()) for k in ['reference', *CONFIG]}
    ref = inputs['reference']
    require(ref['id'] == 'gaganyaan.rehearsal.01' and ref['schema_version'] == 1
            and ref['revision'] == 1, 'reference', 'unsupported scenario version')
    require(ref['site']['id'] == 'sdsc.slp' and
            ref['vehicle_reference']['id'] == 'hlvm3.rehearsal', 'reference', 'wrong site or vehicle')
    expected = dict(hs200=2, l110_g=1, c32_g=1, escape=1, cm=1, sm=1)
    components = ref['vehicle_reference']['components']
    require(len(components) == len(expected) and
            {x['id']: x['count'] for x in components} == expected,
            'reference.vehicle_reference.components', 'incompatible stage inventory')
    require(tuple(inputs['vehicle']['parts']) == PARTS, 'vehicle.parts', 'wrong ID order')
    goal, band = ref['objectives'], ref['game_acceptance']
    require(goal['crew_count'] == 3 and ref['defaults']['random_failures'] is False
            and ref['defaults']['authority'] == 'authentic'
            and ref['defaults']['play_mode'] == 'cinematic', 'reference', 'unsupported defaults')
    out = dict(seed=ref['defaults']['seed'], radius=band['reference_radius_m'],
               duration=goal['nominal_mission_duration_s'], target=goal['nominal_altitude_m'],
               lower=band['minimum_apsis_altitude_m'], upper=band['maximum_apsis_altitude_m'],
               revolutions=band['unpowered_revolutions'])
    for key, val in out.items():
        require(numeric(val, 'reference.'+key) > 0, 'reference.'+key, 'positive input required')
    require(out['lower'] < out['target'] < out['upper'] and band['reference_source'] == 'P02'
            and out['radius'] == 6378136.6 and out['revolutions'] == 1
            and type(out['seed']) is int and out['seed'] < 2**32, 'reference', 'invalid test settings')
    for name, spec in CONFIG.items():
        file = inputs[name]
        require(file['schema'] == 1 and file['id'] == name and file['applies'] == ref['id']
                and type(file['revision']) is int and file['revision'] >= 1 and file['reviewed'],
                name, 'incompatible data pack')
        fields = file['fields']
        require(not fields.keys()-spec.keys(), name, 'unknown field')
        for key, form in spec.items():
            path = name + '.' + key
            require(key in fields, path, 'missing')
            f = fields[key]
            unit, size = form if isinstance(form, tuple) else (form, 0)
            require(f.get('unit') == unit, path, 'unit must be '+unit)
            require(f.get('sources') and set(f['sources']) <= sources, path, 'sources unresolved')
            require(f.get('note') and f.get('basis') in ('verified','derived','estimated','illustrative'),
                    path, 'missing evidence classification')
            bounds = f.get('range', [])
            require(len(bounds) == 2, path, 'range required')
            lo, hi = (numeric(x, path) for x in bounds)
            v = f.get('value')
            if size:
                require(isinstance(v, list) and len(v) == size, path, f'length must be {size}')
            for x in v if size else [v]:
                require(lo <= numeric(x, path) <= hi, path, f'range [{lo}, {hi}] {unit}')
            # Source angles carry explicit degrees. The library consumes radians.
            if unit in ('deg','deg/s'):
                v = [math.radians(x) for x in v] if size else math.radians(v)
            out[key] = v
    direct, bend, south, tail, fork, front, inside = out['rail_segments']
    width, depth, height, bay, offset = out['svab_body']
    require(south>tail>out['rail_stop']+12 and front>bay and inside>bay+11 and depth>bay+12 and
            bend>fork and max(bend,fork)<1.5*out['rail_radius'],
            'ground.rail_segments','turnout or bay has insufficient length')
    require(out['rail_pair'][0]==out['carrier'][0] and .5<out['rail_pair'][1]<1 and
            out['carrier'][1]>out['carrier'][3] and out['carrier'][5]<.15,
            'ground.carrier','invalid wheel or lift geometry')
    gap,park=out['carrier_clear']
    require(out['carrier'][4]+2<out['pedestal_height']<out['svab_roofs'][0]-1.5,
            'ground.pedestal_height','insufficient pedestal clearance')
    require(.04<=gap<=.09 and 35<park<direct-12,
            'ground.carrier_clear','invalid ram travel or parking position')
    # The innermost through rail crosses the far branch rail. Keep a
    # common top until both 10 m shoulders have cleared the through way.
    flat=out['rail_level']
    radius=out['rail_radius']
    span=south-tail-flat
    require(flat*flat>40*radius and span>0,
            'ground.rail_level','crossing or rail grade outside fit allowance')
    require(1.25*out['rail_grade']/span<.003,
            'ground.rail_grade','crossing or rail grade outside fit allowance')
    roof=out['svab_roofs']
    require(all(a<b for a,b in zip(roof,roof[1:])) and 65<roof[-1]<height and
            all(half-d>need for half,d,need in
                zip([x*.5 for x in out['svab_front']],out['svab_centres'],[10.,6.,4.,4.,4.,4.,4.])),
            'ground.svab_front','insufficient gate aperture')
    require(out['rail_pace'][0]>out['rail_pace'][1]>out['rail_pace'][2] and
            out['rail_pace'][0]**2/(2*out['rail_accel'])<20,
            'ground.rail_pace','unsafe rehearsal braking envelope')
    require(abs(out['kourou'][0])<=math.pi/2,'environment.kourou','latitude out of range')
    require(0<=out['shar_receiver'][2]<100,'environment.shar_receiver','invalid receiver height')
    hinge, z, pitch, spacing, width, height = out['array_rig']
    require(hinge >= 1.5 and spacing > .056 and pitch > width and
            z-height/2 > 0 and z+height/2 < 2.68 and
            math.hypot(hinge+5*spacing,pitch/2)<2.16,
            'habitat.array_rig','insufficient stowed clearance')
    require(out['panel_area']<=10*width*height, 'habitat.panel_area','exceeds gross deployed surface')
    for key in ('temperature_band','humidity_band'):
        lo, hi = out[key]
        require(lo < hi, 'habitat.'+key, 'inconsistent set point limits')
    for key, sleep in zip(('o2_day','co2_day','vapour_day'),out['sleep_gas']):
        require(out[key] > sleep*480/1000, 'habitat.'+key, 'inconsistent daily and sleep budgets')
    require(out['heat_day'] > 8*out['sleep_heat'], 'habitat.heat_day', 'inconsistent heat budget')
    low, high, minimum, maximum = out['warning_gas']
    require(0 < low < out['o2_target'] and high > out['co2_initial'] and
            minimum < out['pressure_initial'] < maximum,'habitat.warning_gas','inconsistent pressure bands')
    require(out['observation_hold']*20 == round(out['observation_hold']*20),
            'mission.observation_hold', 'expected 20 Hz duration')
    low, high, jettison = out['escape_charge']
    require(out['escape_load'] == low + 4*high + jettison + sum(out['pitch_charge']),
            'vehicle.escape_load', 'reserve must cover each motor exactly once')
    require(out['escape_peak'][0] > out['lem_ground'], 'escape.lem_ground', 'must be below vacuum peak')
    require(out['escape_disk'] >= out['radii'][6], 'escape.escape_disk', 'smaller than shroud')
    hub, base, eye, seat = out['grid_pins']
    require(out['radii'][6] < hub < out['escape_disk'] and 0 < eye < seat < base,
            'escape.grid_pins', 'invalid hinge or damper clearance')
    require(all(v>0 for v in out['grid_shadow']) and max(out['grid_shadow']) > out['grid_shadow'][-1],
            'escape.grid_shadow','invalid deployment projection')
    require(sum(out['pitch_times_es']) < out['lem_span'], 'escape.pitch_times_es', 'outside main burn')
    require(out['escape_clocks'][0] > 1.88*out['lem_span'], 'escape.escape_clocks', 'motor still active')
    require(out['escape_q'][1] < out['escape_q'][0] < out['escape_q'][2],
            'escape.escape_q', 'invalid pressure envelope')
    require(out['escape_geometry'][0] < out['escape_geometry'][1],
            'escape.escape_geometry', 'wake ends before clearance')
    require(out['escape_lever'][1] > out['stations'][6],
            'escape.escape_lever', 'pitch motor below centre')
    schedule = [out['countdown']] + out['disconnects']
    require(all(a > b for a, b in zip(schedule, schedule[1:])) and
            all(v*20 == round(v*20) for v in schedule),
            'mission.disconnects', 'expected distinct descending 20 Hz countdown instants')
    require(out['rocker_return']*20 == round(out['rocker_return']*20),
            'mission.rocker_return', 'expected 20 Hz duration')
    require(out['ejection_span']*20 == round(out['ejection_span']*20),
            'vehicle.ejection_span', 'expected 20 Hz duration')
    fore, aft = out['ejection_mounts'][2::3]
    require(22.55 < fore < 25.75 and .62 < aft < 2.55,
            'vehicle.ejection_mounts', 'outside nominal shoulder or skirt')
    knots = out['pitch_times'] + out['upper_knots']
    require(knots[0] == 0 and all(a < b for a, b in zip(knots, knots[1:])),
            'mission.pitch_times', 'unordered pitch profile')
    require(out['core_start'] < out['booster_span'] and out['transfer_floor'] < out['lower'],
            'mission', 'invalid staging or transfer target')
    for i in range(4):
        reefed=i in (1,3)
        require((out['reef_area'][i]<1)==reefed, 'parachutes.reef_area','invalid opening stages')
        require(out['cutter_age'][i]>out['open_span'][i] if reefed else out['cutter_age'][i]==0,
                'parachutes.cutter_age','invalid opening delay')
        require((out['release_span'][i]>0)==reefed, 'parachutes.release_span','invalid opening span')
        require((out['launch_speed'][i]==0)==(i==3), 'parachutes.launch_speed', 'only mains use extraction')
        require(out['tether'][i]>.6*out['chute_size'][i], 'parachutes.tether','insufficient separation')
    require(out['dry'][5] > 4*(out['cover_kg']+sum(n*m for n,m in zip((2,2,3,3),out['chute_mass']))),
            'parachutes.chute_mass','insufficient capsule mass')
    mach = out['cm_mach']
    require(mach[0]==0 and mach[-1]>=12 and all(a < b for a,b in zip(mach,mach[1:])),
            'entry.cm_mach','unordered or incomplete Mach table')
    require(out['entry_level'] < out['service_drop'],
            'mission.service_drop','invalid descending return sequence')
    require(out['service_drop'] < out['service_early'] < out['lower'],
            'mission.service_early','invalid descending return sequence')
    require(out['return_drift']<out['return_radius'], 'mission.return_radius', 'outside search region')
    require(abs(out['return_site'][0])<=math.pi/2, 'mission.return_site', 'invalid latitude')
    require((out['return_prepare']*20.).is_integer(), 'mission.return_prepare','expected 20 Hz lead time')
    require(abs(out['exercise_site'][0])<=math.pi/2, 'recovery.exercise_site', 'invalid latitude')
    delay,interval,flash,width,receiver = out['aid_period']
    require(width<flash and receiver<interval and flash>=1 and all((x*20.).is_integer()
            for x in out['aid_period']), 'recovery.aid_period', 'invalid beacon timing')
    require(out['contact_grace'][0]>delay and out['contact_grace'][1]>out['contact_grace'][0],
            'recovery.contact_grace', 'invalid search times')
    berth,stand,close,reach,cm = out['boat_reach']
    require(.5*out['boat_scale'][0]+cm < close < stand < reach < berth,
            'recovery.boat_reach','invalid approach distances')
    search,approach,tow,swim = out['boat_speeds']
    require(swim < tow < approach < search,
            'recovery.boat_speeds','impossible speed order')
    knots=out['ride_froude']
    require(knots[0]==0 and all(a<b for a,b in zip(knots,knots[1:]))
            and knots[-1]*math.sqrt(9.80665*out['boat_scale'][0])>search,
            'recovery.ride_froude','invalid speed grid')
    require(knots[1]*math.sqrt(9.80665*out['boat_scale'][0])>tow,
            'recovery.ride_froude','neutral range must include slow tow')
    for key in ('ride_trim','ride_lift'):
        require(all(v==0 for v in out[key][:2]),'recovery.'+key,'neutral at slow tow')
    require(search**2*out['boat_drag'][0] < out['boat_force'],
            'recovery.boat_force','insufficient thrust for assigned speed')
    lead,maximum,expiry = out['boat_schedule']
    require(lead+maximum<expiry and all((x*20.).is_integer() for x in out['boat_schedule']),
            'recovery.boat_schedule','invalid response times')
    stable,sample,stale = out['boat_stable']
    require(sample<stale<stable and all((x*20.).is_integer() for x in out['boat_stable']),
            'recovery.boat_stable','invalid observation interval')
    require(out['boat_eye'][0]>=out['boat_eye'][1]>berth, 'recovery.boat_eye','invalid lookout ranges')
    ring,tube,level=out['buoy_ring']
    require(ring>1.7 and 0.<tube<.5 and -.9<level<0., 'recovery.buoy_ring','invalid buoy mounting')
    work,fill,excursion=out['buoy_time']
    require(fill<work<excursion and all((x*20.).is_integer() for x in out['buoy_time']),
            'recovery.buoy_time','invalid buoy timing')
    a,b,c=out['tow_curve']
    require(0<a<b<c, 'recovery.tow_curve','strain must increase')
    require(out['tow_release'] <= .3*out['tow_strength'], 'recovery.tow_release','outside load data')
    require(out['tow_length']>reach-ring, 'recovery.tow_length','no slack at transfer')
    stage,stop,width=out['tow_approach']
    require(stage>stop>width and stop>berth, 'recovery.tow_approach','invalid stern approach')
    length,beam,height=out['well_scale']
    inside,pad,inset,head=out['well_lane']
    require(inside+pad<length-head and head<inside and pad+inset<beam*.5<out['well_beam']*.5,
            'well.well_lane','invalid clearance')
    require(1.2<out['well_depth']<height-3.5 and out['well_fixture'][0]+.65<out['well_depth'],
            'well.well_depth','unsafe simulated depth')
    require(all((x*20.).is_integer() for x in out['well_time']), 'well.well_time','expected 20 Hz')
    require(all((x*20.).is_integer() for x in out['exit_time']), 'well.exit_time','expected 20 Hz')
    require(sum(out['exit_air'][:2])<1., 'well.exit_air','invalid dry fractions')
    bottom,top,rise=out['exit_port']
    vent,hatch=out['exit_area']
    require(vent<hatch<(bottom+top)*.5*rise and top<=bottom,'well.exit_area','invalid port area')
    y,z,outside,finish=out['exit_path']
    spacing,seat_y,seat_z=out['exit_couch']
    require(seat_z<z and seat_y<y<outside<finish and spacing<bottom and finish+pad<beam*.5,
            'well.exit_path','invalid handover corridor')
    require(outside<out['exit_cross']<finish,'well.exit_cross','invalid handover corridor')
    heel = out['heel_limits']
    require(heel[0]<heel[1]<heel[2], 'water.heel_limits','invalid tilt sequence')
    require(out['float_auto'][0]<out['float_auto'][1], 'water.float_auto','invalid backup sequence')
    heights, radii = out['hull_z'], out['hull_r']
    require(radii[0]==radii[-1]==0 and min(radii[1:-1])>0 and max(radii)==out['radii'][5]
            and all((x,u)!=(y,v) for x,y,u,v in zip(heights,heights[1:],radii,radii[1:])),
            'water.hull_r','degenerate hull or inconsistent radius')
    require(heights[0]<out['stations'][5]<heights[-1]
            and all(x<=y for x,y in zip(heights,heights[1:])),
            'water.hull_z','inconsistent stations')
    mass = (sum(out['dry'])+out['escape_load']+2*(out['booster_load']+out['ejection_load'])+out['core_load']+
            out['upper_load']+out['service_load']+out['cm_load'])
    require(abs(mass-640000) <= 5000, 'vehicle', 'mass exceeds tolerance for G04 headline')
    shore.checked(shore.OUTPUT.read_bytes())
    inputs['coastline'] = shore.HASH
    elevation.checked(elevation.OUTPUT.read_bytes())
    inputs['relief'] = elevation.HASH
    # A recording replays the equations as well as the data packs. Invalidate
    # earlier development recordings when the integration rules change.
    inputs['dynamics'] = 'orbital-inertia-midpoint.musl-1.2.6.1'
    digest = hashlib.sha256(json.dumps(inputs, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    return ref, out, digest


def generate(root):
    ref, values, digest = resolve(root)
    lines = ['// Generated by tools/scenario.py. Edit the versioned input packs instead.',
             '#pragma once', '#include <array>', 'namespace sitara::data {',
             f'inline constexpr char scenario[] = "{ref["id"]}";',
             f'inline constexpr int revision = {ref["revision"]};',
             f'inline constexpr char checksum[] = "{digest}";']
    for key, val in values.items():
        if isinstance(val, list):
            lines.append(f'inline constexpr std::array<double, {len(val)}> {key} = '
                         '{' + ', '.join(map(str, val)) + '};')
        else:
            kind = 'unsigned' if key == 'seed' else 'double'
            lines.append(f'inline constexpr {kind} {key} = {val};')
    lines += ['} // namespace sitara::data', '']
    return '\n'.join(lines)


if __name__ == '__main__':
    try:
        result = generate(Path(sys.argv[1]))
        output = Path(sys.argv[2])
        output.parent.mkdir(parents=True, exist_ok=True)
        # A new bibliographic entry may require revalidation but does not
        # require all the native and WASM clients to compile unchanged data.
        if not output.exists() or output.read_text()!=result:
            output.write_text(result)
    except (ValueError, KeyError, TypeError, OSError, OverflowError) as e:
        sys.exit(f'Invalid scenario input: {e}')
