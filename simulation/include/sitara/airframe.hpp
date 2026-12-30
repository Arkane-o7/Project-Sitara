#pragma once

#include "mechanics.hpp"
#include <iosfwd>
#include <vector>

// Modular workshop hardware. Catalogue numbers are stable, one-based and
// private to these fictional vehicles. Zero selects the original stage model.
namespace sitara::works {
struct Motor {
    double dry,span,flow,vacuum,loss,plate;
    int mix;
};
struct Tank {
    double dry,span,capacity;
    int mix;
};
struct Strap {
    double dry,span,radius,offset,centre,load,duration,isp,loss;
    int prompt;
    double flow() const {return load/duration;}
    double jet(double air) const {return g0*(isp-loss*air);}
    Vec3 station(int n) const {return (n==0?-X:n==1?X:n==2?Y:-Y)*offset+Z*centre;}
};
struct Joint {double dry,span,release;};
struct Cell {
    int id{}, fill{};
    const Tank& tank() const;
    double loaded() const {return tank().capacity*(fill*.01);}
};
struct Stage {
    int tank{}, engines{}, fill{};
    int motor{},joint{},fins{};
    std::vector<Cell> cells;
    double capacity() const;
    double loaded() const;
    double dry() const;
    double length() const;
    double rate() const;
    double exhaust(double pressure) const;
    double centroid(double fuel) const;
    const Motor& engine() const;
    const Joint& ring() const;
    void parts(std::ostream&,double fuel) const;
    // Feed the lowest tank first. Iterate from the nose down so liquid
    // left in an upper tank never migrates across an empty tank on replay.
    template<typename F> void contents(double remaining,F each) const {
        double top=length()-ring().span;
        for(auto i=cells.size();i-->0;){
            const Cell& c=cells[i];
            top-=c.tank().span;
            const auto wet=std::min(c.loaded(),remaining);
            each(i,c,top,wet);
            remaining-=wet;
        }
    }
    template<typename F> void pieces(double remaining,F add) const {
        if(!motor){add(dry()+remaining,length()*.5,2.,length());return;}
        const auto& e=engine();
        add(e.dry*engines+e.plate,e.span*.5,2.,e.span);
        if(fins)add(96.*fins,1.34,2.7,2.4);
        contents(remaining,[&](auto,const Cell& c,double base,double wet){
            const auto& t=c.tank();
            add(t.dry+wet,base+t.span*.5,2.,t.span);
        });
        if(joint)add(ring().dry,length()-ring().span*.5,2.,ring().span);
    }
};
struct Design {
    int payload{}, pairs{};
    int coreDelay{};  // 0 at liftoff, -1 on pilot command
    std::vector<Stage> stages;
    int strap{};
    const Strap& booster() const;
    double payloadMass() const;
    double payloadLength() const;
    double base(unsigned index) const;
    double height() const;
    const char* fit(std::istream&);
};
void catalogue(std::ostream&);
}
