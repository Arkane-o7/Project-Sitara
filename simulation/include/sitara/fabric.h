#pragma once
#include "api.h"

#ifdef __cplusplus
extern "C" {
#endif

// Display only. Input doubles in metres. CM and all node coordinates are
// inertial. SITE is ENU to inertial [w,x,y,z]. EYE is CM-relative ENU.
// PIXEL = metres per pixel at unit distance. Ten canopies then the cover.
// Each block holds visible, connected, fill, centre xyz, anchor xyz, seconds
// since disconnect. Ignore the anchor once disconnected. With the cover
// still mounted, its special block is [1,2,0,body quaternion wxyz,com xyz].
// BODY is body to inertial [w,x,y,z]. Each uprighting bag supplies
// a CM-relative centre in body axes and the current hydrostatic radius.
// COLLAR is inflation fraction and body Z. Up to five lines provide
// inertial eye and bridle followed by unloaded length (zero if absent).
// SPRAY receives boat r, q, forward through-water speed, time, trim in
// degrees and running heave. The spray is optical and has no force.
enum { SI_RIG_CM=0, SI_RIG_SITE=3, SI_RIG_EYE=7, SI_RIG_PIXEL=10,
       SI_RIG_NODES=11, SI_RIG_NODE=10, SI_RIG_BODY=121,
       SI_RIG_FLOATS=125, SI_RIG_FLOAT=4, SI_RIG_COLLAR=149,
       SI_RIG_LINES=151, SI_RIG_LINE=7, SI_RIG_SPRAY=186, SI_RIG_INPUT=197,
       SI_RIG_STRIDE=10, SI_RIG_LIMIT=48000 };
typedef struct si_fabric si_fabric;
SI_EXPORT si_fabric* si_fabric_new(void);
SI_EXPORT void si_fabric_free(si_fabric* scene);
SI_EXPORT double* si_fabric_input(si_fabric* scene);
// Returns number of active objects in range, or -1 for invalid inputs.
SI_EXPORT int si_fabric_render(si_fabric* scene,int low);
SI_EXPORT int si_fabric_floats(const si_fabric* scene);
// Index span of the rigid apex cover within the opaque sheet. Both zero
// when absent. Keep either side of the span on its original material.
SI_EXPORT int si_fabric_cover_start(const si_fabric* scene);
SI_EXPORT int si_fabric_cover_count(const si_fabric* scene);
// Group 0 is opaque. Group 1 carries fractional coverage for fine lines.
// Vertex layout: CM-relative ENU xyz, outward normal xyz, linear RGB, coverage.
SI_EXPORT int si_fabric_size(const si_fabric* scene,int group);
SI_EXPORT int si_fabric_indices(const si_fabric* scene,int group);
SI_EXPORT const float* si_fabric_vertices(const si_fabric* scene,int group);
SI_EXPORT const uint32_t* si_fabric_triangles(const si_fabric* scene,int group);
#ifdef __cplusplus
}
#endif
