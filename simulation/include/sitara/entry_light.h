#pragma once
#include "api.h"

#ifdef __cplusplus
extern "C" {
#endif

// Presentation only. Every vertex is x,y,z (metres from the CM asset
// pivot in its body frame), linear additive RGB, signed incidence at the
// observer, continuous texture UV and detail contrast. No integration,
// events or flight telemetry depend on these estimated optical weights.
typedef struct si_entry_light si_entry_light;
enum { SI_ENTRY_VERTEX=10 };
SI_EXPORT si_entry_light* si_entry_light_new(int low);
SI_EXPORT void si_entry_light_free(si_entry_light* scene);
// Incoming wind in CM axes (m/s, positive z for shield-first entry).
// Observer in metres from the CM pivot in the same frame.
// Returns the vertex count. Indices cover complete rings from the start
// of a fixed index buffer. A cooling shield uses only its first section.
SI_EXPORT int si_entry_light_draw(si_entry_light* scene,double seconds,double flux_w_m2,
                                  double skin_k,double wind_x,double wind_y,double wind_z,
                                  double eye_x,double eye_y,double eye_z);
SI_EXPORT const float* si_entry_light_vertices(const si_entry_light* scene);
SI_EXPORT const unsigned* si_entry_light_indices(const si_entry_light* scene);
SI_EXPORT int si_entry_light_stride(void);
SI_EXPORT int si_entry_light_count(const si_entry_light* scene);
SI_EXPORT int si_entry_light_capacity(const si_entry_light* scene);
SI_EXPORT int si_entry_light_index_capacity(const si_entry_light* scene);
SI_EXPORT double si_entry_light_gas(const si_entry_light* scene);
SI_EXPORT double si_entry_light_skin(const si_entry_light* scene);

#ifdef __cplusplus
}
#endif
