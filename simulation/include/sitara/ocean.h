#pragma once
#include "api.h"

#ifdef __cplusplus
extern "C" {
#endif

// The existing solver owns the position, wave clocks, amplitude, exposure
// and drawdown. This API projects its surface into the viewer's local frame.
// R inertial metres, SITE launch ENU->ECI quaternion, ORIGIN/GATE Earth-fixed
// unit vectors, EYE CM-relative launch ENU, SUN and WIND inertial vectors.
enum {SI_SURF_R=0, SI_SURF_SITE=3, SI_SURF_ORIGIN=7, SI_SURF_GATE=10, SI_SURF_EYE=13,
      SI_SURF_SUN=16, SI_SURF_WIND=19, SI_SURF_WORLD=22, SI_SURF_PHASE=23,
      SI_SURF_SCALE=24, SI_SURF_DEPTH=25, SI_SURF_AGE=26, SI_SURF_HIT=27, SI_SURF_INPUT=28,
      SI_SURF_LIMIT=15000, SI_SURF_STRIDE=6};
typedef struct si_ocean si_ocean;
SI_EXPORT si_ocean* si_ocean_new(void);
SI_EXPORT void si_ocean_free(si_ocean* scene);
SI_EXPORT double* si_ocean_input(si_ocean* scene);
// ENU metres about the instantaneous CM, horizontal gradient pair, exposure.
SI_EXPORT int si_ocean_render(si_ocean* scene,int low);
// Only changes when a new vertex buffer must be submitted. Camera and
// lighting uniforms still update independently between simulation ticks.
SI_EXPORT uint32_t si_ocean_revision(const si_ocean* scene);
SI_EXPORT const float* si_ocean_vertices(const si_ocean* scene);
SI_EXPORT int si_ocean_count(const si_ocean* scene);
SI_EXPORT const uint32_t* si_ocean_triangles(const si_ocean* scene);
// Local axes in launch ENU (E, N, U), then local eye, sun, three texture
// offsets, and (roughness scale, seconds from impact, normal impact speed).
SI_EXPORT const double* si_ocean_parameters(const si_ocean* scene);
#ifdef __cplusplus
}
#endif
