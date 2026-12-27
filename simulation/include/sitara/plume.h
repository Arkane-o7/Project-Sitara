#pragma once
#include "api.h"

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
enum { SI_FX_RIGHT=0, SI_FX_UP=3, SI_FX_PAD=6, SI_FX_AXIS=9, SI_FX_WIND=12,
       SI_FX_VENT=15, SI_FX_BANK=18, SI_FX_DUCT=30, SI_FX_NOZZLE=36,
       SI_FX_FLOW=66, SI_FX_EJECT=71, SI_FX_RESTRAINED=155, SI_FX_INPUT=156, SI_FX_STRIDE=9, SI_FX_LIMIT=1280 };
enum { SI_MIST, SI_WATER, SI_STEAM, SI_EXHAUST, SI_BURN, SI_HALO, SI_EJECTION, SI_CHANNELS };
typedef struct si_plume si_plume;
SI_EXPORT si_plume* si_plume_new(void);
SI_EXPORT void si_plume_free(si_plume* scene);
SI_EXPORT double* si_plume_input(si_plume* scene);
// age = -1 before actual release, otherwise seconds since release.
// Returns the number of quads, or -1 on invalid input or capacity overflow.
SI_EXPORT int si_plume_render(si_plume* scene,double world,double age,double pressure_pa,
                               uint32_t seed,uint32_t firing,int low);
// Vertices in groups of four, each ENU xyz, uv, linear RGB (HDR), opacity.
SI_EXPORT const float* si_plume_vertices(const si_plume* scene);
SI_EXPORT int si_plume_count(const si_plume* scene, int channel);
// False when the last successful render reused the previous buffer.
SI_EXPORT int si_plume_changed(const si_plume* scene);
SI_EXPORT double si_plume_lamp(const si_plume* scene);
#ifdef __cplusplus
}
#endif
