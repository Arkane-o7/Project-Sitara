#pragma once

#include "flight.hpp"

namespace sitara {
struct TrainingArea {
    double lat{},lon{},radius{};  // radians, radians, metres
    double first{},last{};       // allowed splash times, world seconds
    double preferred{};          // nearest to this time, zero selects earliest
};
TrainingArea returnArea(const Flight& f,bool soon);
ReturnWindow searchWindow(const Flight& f,TrainingArea area,unsigned refinement=1);
ReturnWindow recommend(const Flight& f,bool soon);
}
