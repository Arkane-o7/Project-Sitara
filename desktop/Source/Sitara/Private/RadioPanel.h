#pragma once
#include <cmath>

namespace SitaraRadio {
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
inline constexpr FButtonRect Flight{1004,14,120,46},Change{750,492,374,48},Send{750,433,374,49};
inline constexpr FButtonRect Auto{750,359,105,46},Shar{862,359,140,46},Kourou{1009,359,115,46};
inline constexpr FButtonRect Pause{750,563,150,46},Normal{907,563,56,46},Fast{970,563,62,46},Coast{1039,563,85,46};

// Local sky, north up. Below the plane the rim shows only the bearing.
struct FSkyPoint { double X,Y; };
inline FSkyPoint SkyPoint(double Bearing,double El) {
    const double R=1-std::fmax(0.,El)/90.;
    const double Az=Bearing*.017453292519943295;
    return {std::sin(Az)*R,-std::cos(Az)*R};
}
enum class ECall { Idle, Queued, Uplink, Readback, Stored, Downlink, Received };
enum class ECommand { None, Request, Cancel, Reply };
inline int Cycle(int Route,int Direction) {return (Route+Direction+3)%3;}
inline bool CanSelect(ECall Stage) {return Stage==ECall::Idle || Stage==ECall::Received;}
inline ECommand Primary(ECall Stage,bool Ground,bool Powered) {
    if (Ground && CanSelect(Stage)) return ECommand::Request;
    if (Ground && Stage==ECall::Queued) return ECommand::Cancel;
    if (!Ground && Powered && Stage==ECall::Readback) return ECommand::Reply;
    return ECommand::None;
}
// A ground operator has no knowledge of the contents of a stored reply.
inline int Progress(ECall Stage,bool Ground) {
    if (Stage==ECall::Idle) return 0;
    if (Stage==ECall::Queued) return 1;
    if (Stage==ECall::Uplink) return 2;
    if (Stage==ECall::Received) return 4;
    if (!Ground && (Stage==ECall::Stored || Stage==ECall::Downlink)) return 4;
    return 3;
}
} // namespace SitaraRadio
