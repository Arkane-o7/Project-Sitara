#pragma once
#include "PanelGrid.h"
#include <algorithm>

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
inline constexpr int Drive(double Feed,int Direction) {
    return std::clamp((Feed<.5?2:Feed<1.?3:4)+Direction,2,4);
}
inline constexpr int Pace(double Requested,int Direction) {
    const int Step=std::clamp((Requested<10?0:Requested<1000?1:2)+Direction,0,2);
    return Step==0?1:Step==1?10:1000;
}
} // namespace SitaraGround
