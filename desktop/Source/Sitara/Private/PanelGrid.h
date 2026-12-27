#pragma once
#include <cmath>

namespace SitaraPanel {
struct FGrid {
    double K,X,Y;
    FGrid(int W,int H) {
        K=std::fmin(W/1224.,H/692.);
        X=(W-1152*K)/2;
        Y=(H-624*K)/2;
    }
};
struct FButtonRect {
    int X,Y,W,H;
    bool Contains(FGrid G,double Px,double Py) const {
        return Px>=G.X+X*G.K && Px<G.X+(X+W)*G.K &&
               Py>=G.Y+Y*G.K && Py<G.Y+(Y+H)*G.K;
    }
};
} // namespace SitaraPanel
