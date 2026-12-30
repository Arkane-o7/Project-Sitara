#pragma once

#include "flight.hpp"

namespace sitara {

// Earth-fixed unit directions. A site has no authority over the vehicle.
// Both feed the orbital network. SHAR also serves the local launch desk.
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
    struct Mark {
        const char* kind;
        double offset;
        Vec3 position; // inertial, metres
    };
    Elements orbit;
    std::vector<Sample> path;
    std::vector<Pass> windows;
    std::vector<Mark> marks;
    bool impact{};
};

struct Ballistic {
    double kg{},fixedArea{};
    unsigned attached{};
    double atmosphere{},wind{},dragScale{};
    static Ballistic from(const Flight& flight,unsigned body=0);
};

// A single numerical coast step for a prediction only.
State coastStep(State initial,double world,double step,double j2,const Ballistic& body);

// Read-only coast at constant mass and configuration. Zero kg selects
// vacuum for analytical tests. No future burns, jettisons or commands.
Prediction forecast(State initial,double world,double j2,Ballistic body={},bool restrained=false,
                    bool landmarks=false);
} // namespace sitara
