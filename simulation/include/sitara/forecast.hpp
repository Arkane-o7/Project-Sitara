#pragma once

#include "flight.hpp"

namespace sitara {

// Earth-fixed unit directions. A site has no authority over the vehicle.
// SHAR shares the launch desk receiver. Kourou is for geometric passes only.
struct Site {
    const char* name;
    Vec3 normal;
    double height;
};
extern const std::array<Site,2> sites;
Vec3 fixedAt(Vec3 inertial,double world);
double horizon(unsigned station,Vec3 position,double world);

struct Prediction {
    struct Sample {
        double offset;
        State s;
        Vec3 ground; // spherical footpoint, rotating axes
    };
    struct Pass {
        unsigned station;
        double begin,end;
    };
    Elements orbit;
    std::vector<Sample> path;
    std::vector<Pass> windows;
    bool impact{};
};

struct Ballistic {
    double kg{},fixedArea{};
    unsigned attached{};
    double atmosphere{},wind{},dragScale{};
    static Ballistic from(const Flight& flight,unsigned body=0);
};

// Read-only coast at constant mass and configuration. Zero kg selects
// vacuum for analytical tests. No future burns, jettisons or commands.
Prediction forecast(State initial,double world,double j2,Ballistic body={},bool restrained=false);
} // namespace sitara
