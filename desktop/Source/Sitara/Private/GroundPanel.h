#pragma once
#include "PanelGrid.h"
#include <algorithm>
#include <cmath>

namespace SitaraGround {
using SitaraPanel::FGrid;
using SitaraPanel::FButtonRect;
enum ETarget { Primary,Delegate,Quarter,Half,Full,Pause,Real,Fast,Coast,Inspect,Report,View };
inline constexpr FButtonRect Targets[]{
    {812,412,145,49},{965,412,171,49},
    {897,473,75,46},{979,473,75,46},{1061,473,75,46},
    {771,0,111,46},{889,0,72,46},{968,0,75,46},{1050,0,102,46},
    {0,578,126,46},{134,578,124,46},{266,578,147,46}
};
static_assert(sizeof(Targets)/sizeof(*Targets)==View+1);
// SceneComponent applies (destination - old) to the old location. Store
// the rendered lens on a binary centimetre grid so returning from another
// shot gives the same double. The eye moves by at most 4.77 nm per axis.
// This is solely a render transform. Solver and tape values stay untouched.
inline double LensCoordinate(double Centimetres) {
    return std::round(Centimetres*1048576.)/1048576.;
}
struct FProjection {
    double Horizontal,ShiftX,ShiftY;
};
// UE holds the horizontal angle. The browser holds the vertical angle.
// The offset uses NDC in Unreal and fractions of the viewport in Three.
inline FProjection Projection(double Vertical,double Zoom,double Aspect) {
    const double Radians=std::acos(-1.)/180.;
    const double Angle=std::clamp(Vertical*Zoom*std::clamp(.82/Aspect,1.,1.42),12.,99.);
    return {2.*std::atan(Aspect*std::tan(.5*Angle*Radians))/Radians,
            Aspect<.82?0.:.124,Aspect<.82?-.174:0.};
}
inline constexpr int Drive(double Feed,int Direction) {
    return std::clamp((Feed<.5?2:Feed<1.?3:4)+Direction,2,4);
}
inline constexpr int Pace(double Requested,int Direction) {
    const int Step=std::clamp((Requested<10?0:Requested<1000?1:2)+Direction,0,2);
    return Step==0?1:Step==1?10:1000;
}
} // namespace SitaraGround
