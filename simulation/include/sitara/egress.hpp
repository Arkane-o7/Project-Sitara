#pragma once

#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {

struct HandOver {
    Tick start{-1},released{-1},outside{-1},aboard{-1};
    Vec3 position{}; // local origin of the assisted transfer, vehicle datum
    double weight{1.}; // fraction of suited weight still applied to the vehicle
};

struct Egress {
    std::array<HandOver,3> crew{};
    unsigned active{},unbelted{},received{};
    Tick valve{-1},steady{},balanced{-1},opening{-1},open{-1};
    double flow{},travel{};
    bool moving() const {return opening>=0 && open<0;}
    static Vec3 seat(unsigned index);
    static Vec3 carriage(unsigned index,Tick roll);
    Vec3 position(unsigned index) const;
    Mass redistribute(Mass full,double airChange) const;
};

// Suited motion relative to the cabin. Each push follows a clear straight
// corridor, either from one couch to its overhead grip or across the bank.
// Distances in m, velocities in m/s. Control inputs only act at contact.
struct CabinMotion {
    static constexpr double width=.62, height=.515;
    static constexpr double unitKg=data::exit_mass[0]+data::exit_mass[1];
    static constexpr double pushN=24., gripN=32.;
    enum Goal { Manual, Seat, Port, Starboard };
    unsigned seat{},nextCrew{};
    Goal goal{Manual};
    Vec3 hip{},target{},direction{};
    double speed{};
    Tick pulse{};
    bool braking{},intercept{};

    explicit operator bool() const {return seat!=0;}
    bool moving() const {return pulse>0 || speed>0.;}
    Vec3 origin() const;
    Vec3 grip() const;
    double lift() const;
    const char* activity() const;
    void release(unsigned n);
    bool order(unsigned key);
    void recall(unsigned next=0);
    bool step(double kg); // true on a new contact
    Mass redistribute(Mass full) const;
private:
    bool push(Vec3 to);
    void guide();
};

} // namespace sitara
