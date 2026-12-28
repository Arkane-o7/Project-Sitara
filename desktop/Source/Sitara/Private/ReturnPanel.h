#pragma once
#include "PanelGrid.h"
#include <algorithm>

namespace SitaraReturn {
using SitaraPanel::FButtonRect;
using SitaraPanel::FGrid;
inline constexpr FButtonRect Back{1016,17,118,43}, Minus{822,483,54,44}, Plus{1080,483,54,44};
inline constexpr FButtonRect RoomKey{822,17,182,43};
inline constexpr FButtonRect FlightReport{654,17,182,43}, FlightReplay{848,17,156,43};
inline constexpr FButtonRect Pause{18,560,100,45}, Real{125,560,58,45}, Fast{190,560,63,45}, Coast{260,560,78,45};
inline constexpr FButtonRect Row(int i) {return {822,78+50*i,312,44};}
inline int Move(int row,int count,int delta) {
    return count?(std::clamp(row,0,count-1)+delta+count)%count:0;
}
inline double Display(double value,int digits) {
    const double unit=digits==0?1.:digits==1?.1:digits==2?.01:.001;
    return std::abs(value)<unit*.5?0.:value;
}
inline double Adjust(double start,int delta,double low,double high,double step) {
    const double value=(std::round(start/step)+delta)*step;
    if(high==359. && low==0.) return std::fmod(value+360.,360.);
    return std::clamp(value,low,high);
}
} // namespace SitaraReturn
