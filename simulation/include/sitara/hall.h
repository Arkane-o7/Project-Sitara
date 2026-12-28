#pragma once
#include "api.h"

#ifdef __cplusplus
extern "C" {
#endif

// Static, illustrative high-bay lighting, expressed in the site's true ENU
// frame in metres from the pad. Intensities combine groups of luminaires.
// SI_H_BOUNCE is a diffuse allowance for the open-plane comparison in lux.
enum { SI_H_AT=0, SI_H_FOCUS=3, SI_H_CD=6, SI_H_RADIUS, SI_H_INNER, SI_H_OUTER,
       SI_H_STEP, SI_H_BOUNCE=110, SI_H_LUX_PER_UNIT=125 };
SI_EXPORT const double* si_hall_lights(int low);
SI_EXPORT int si_hall_count(int low);
SI_EXPORT int si_hall_stride(void);
// Eye position relative to the pad. Return the interior weighting and
// distance cull for presentation. Gate is the observed door stroke [0,1].
SI_EXPORT double si_hall_cover(double east,double north,double up,double gate);
SI_EXPORT double si_hall_fade(double east,double north,double up);
// The warm launch-table flood is local to SLP. Range is in metres.
SI_EXPORT double si_pad_fill(double range);

#ifdef __cplusplus
}
#endif
