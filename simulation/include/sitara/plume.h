#pragma once
#include "api.h"
#include "vent.h"

#ifdef __cplusplus
extern "C" {
#endif

// Pure presentation model. All distances are metres in camera-relative ENU.
// A single frame has no dependence on previous render cadence or camera order.
// Input triples: camera right/up, pad, direction of exhaust, local pad wind,
// vent (fixed launch location), four spray banks, two duct exits, then the
// attached nozzle exit centres: HS1, HS2, LC x2, CY, SM x5. Finish with the
// five propellant mass flow rates (one per part) in kg/s. Twelve booster
// separation motors follow, each holding exit XYZ, unit jet XYZ and kg/s.
// RESTRAINED is one when the crew has left a fueled launcher on its stand.
// ESCAPE has HEM x4, LEM x4, CJM x4, pitch, each exit XYZ, unit direction,
// then force (N) per HEM or total axial group force for each shared motor.
// PATH uses SAMPLES knots from the launch ENU escape trail (tick, xyz cm,
// g/s, jettison, body x/y axes x 1e4 and local wind cm/s).
enum { SI_FX_RIGHT=0, SI_FX_UP=3, SI_FX_PAD=6, SI_FX_AXIS=9, SI_FX_WIND=12,
       SI_FX_VENT=15, SI_FX_BANK=18, SI_FX_DUCT=30, SI_FX_NOZZLE=36,
       SI_FX_FLOW=66, SI_FX_EJECT=71, SI_FX_RESTRAINED=155, SI_FX_ESCAPE=156,
       SI_FX_SAMPLES=247, SI_FX_PATH=248, SI_FX_STEP=15,
       // As in si_listen_from. Negative when dry, zero on preloaded starts.
       SI_FX_VENT_AGE=SI_FX_PATH+83*SI_FX_STEP, SI_FX_VENT_TRAIL,
       // Service attitude jets only. Body torque in N m, nozzle count,
       // combined pulse flow (included in SM flow) and sixteen ENU exits.
       // Zero the count, flow and torque after service module separation.
       SI_FX_RCS_TORQUE=SI_FX_VENT_TRAIL+SI_VENT_WORDS,
       SI_FX_RCS_COUNT=SI_FX_RCS_TORQUE+3, SI_FX_RCS_FLOW, SI_FX_RCS_EXIT,
       SI_FX_INPUT=SI_FX_RCS_EXIT+16*3,
       SI_FX_STRIDE=9, SI_FX_LIMIT=1280 };
enum { SI_MIST, SI_WATER, SI_STEAM, SI_EXHAUST, SI_BURN, SI_HALO, SI_EJECTION, SI_RCS, SI_CHANNELS };
typedef struct si_plume si_plume;
// Relative indirect exposure for near-ground nautical twilight.
SI_EXPORT double si_twilight(double solar_sine);
// RGB transmittance on the spacecraft. Buffer belongs to the scene until
// the next call. Radius and geocentric altitude in metres.
SI_EXPORT const double* si_plume_sun(si_plume* scene,double radius,double altitude,double solar_sine,double distance_au);
SI_EXPORT si_plume* si_plume_new(void);
SI_EXPORT void si_plume_free(si_plume* scene);
SI_EXPORT double* si_plume_input(si_plume* scene);
SI_EXPORT int si_plume_input_size(void);
// age = -1 before actual release, otherwise seconds since release.
// Returns the number of quads, or -1 on invalid input or capacity overflow.
SI_EXPORT int si_plume_render(si_plume* scene,double world,double age,double pressure_pa,
                               uint32_t seed,uint32_t firing,int low);
// Vertices in groups of four, each ENU xyz, uv, linear RGB (HDR), opacity.
SI_EXPORT const float* si_plume_vertices(const si_plume* scene);
SI_EXPORT int si_plume_count(const si_plume* scene, int channel);
// False when the last successful render reused the previous buffer.
SI_EXPORT int si_plume_changed(const si_plume* scene);
// Four transient near-field lights, xyz metres from the camera and
// illustrative intensity. Reuse the booster light slots when they are idle.
SI_EXPORT const double* si_plume_spill(const si_plume* scene);
SI_EXPORT double si_plume_lamp(const si_plume* scene);
#ifdef __cplusplus
}
#endif
