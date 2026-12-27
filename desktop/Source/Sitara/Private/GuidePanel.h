#pragma once
#include "PanelGrid.h"

namespace SitaraGuide {
using SitaraPanel::FGrid;
using SitaraPanel::FButtonRect;
inline constexpr FButtonRect Flight{222,13,111,43}, Camera{822,279,312,46}, Experiment{822,221,312,46};
inline constexpr FButtonRect Minus{17,351,98,44}, Axis{123,351,104,44}, Plus{235,351,98,44};
inline constexpr FButtonRect Pause{17,562,103,44}, Normal{127,562,53,44}, Fast{187,562,61,44}, Coast{255,562,78,44};
inline constexpr FButtonRect Tile(int I) {return {17+162*(I%2),132+50*(I/2),154,44};}
inline int Navigate(int I,int Dx,int Dy) {
    return ((I/2+Dy+3)%3)*2+(I%2+Dx+2)%2;
}
inline bool CommandAllowed(int Current,int Requested,bool Power,bool Fuel,bool Paused) {
    return Current!=Requested && !Paused && (Requested==0 || (Power && Fuel));
}
} // namespace SitaraGuide
