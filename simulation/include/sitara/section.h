#pragma once
#include "api.h"

#ifdef __cplusplus
extern "C" {
#endif

// Each handle owns one indexed, consistently oriented surface, including
// its inner faces. Geometry is local to the model and independent of time.
typedef struct si_slice si_slice;
enum si_slice_result {
    SI_BAD_PLANE=-2, SI_OPEN_MESH=-1, SI_REMOVED=0, SI_UNCHANGED=1, SI_PARTIAL=2
};
SI_EXPORT si_slice* si_slice_new(uint32_t vertices,uint32_t index_count);
SI_EXPORT void si_slice_free(si_slice* m);
// Fill interleaved xyz and normal xyz (six floats per vertex), then indices.
SI_EXPORT float* si_slice_input(si_slice* m);
SI_EXPORT uint32_t* si_slice_indices(si_slice* m);
SI_EXPORT int si_slice_prepare(si_slice* m);
// Use only for an explicitly zero-thickness surface such as paint.
SI_EXPORT void si_slice_sheet(si_slice* m, int enabled);
// Retain p dot normalized(n) <= offset. Inputs are in metres.
SI_EXPORT int si_slice_apply(si_slice* m,double nx,double ny,double nz,double offset);
// Indexed alternative. Reuse untouched input triangles and append only
// generated vertices. Every index below the input vertex count refers
// to si_slice_input. Higher indices start at that count and refer to
// si_slice_output. Expansion preserves the exact order of si_slice_apply.
// Read arrays only for SI_PARTIAL and before another call on the handle.
SI_EXPORT int si_slice_indexed(si_slice* m,double nx,double ny,double nz,double offset);
SI_EXPORT const uint32_t* si_slice_elements(const si_slice* m);
SI_EXPORT uint32_t si_slice_element_count(const si_slice* m);
// Only for SI_PARTIAL. Consecutive triples of xyz+normal vertices.
// Body and count refer to this output alone, excluding reused vertices
// in indexed mode. The final count - body vertices are the generated caps.
SI_EXPORT const float* si_slice_output(const si_slice* m);
SI_EXPORT uint32_t si_slice_body(const si_slice* m);
SI_EXPORT uint32_t si_slice_count(const si_slice* m);
SI_EXPORT double si_slice_area(const si_slice* m);
#ifdef __cplusplus
}
#endif
