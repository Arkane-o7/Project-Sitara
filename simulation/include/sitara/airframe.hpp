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
    double diameter{4};
    int limit{4};
};
struct Tank {
    double dry,span,capacity;
    int mix;
    double diameter{4};
};
struct Strap {
    double dry,span,radius,offset,centre,load,duration,isp,loss;
    int prompt;
    double flow() const {return load/duration;}
    double jet(double air) const {return g0*(isp-loss*air);}
    Vec3 station(int n,double spacing) const {return (n==0?-X:n==1?X:n==2?Y:-Y)*spacing+Z*centre;}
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
    double above{4}; // mating diameter, set once the next stage is known
    double diameter() const {return motor?engine().diameter:4.;}
    double scale() const {return diameter()*.25;}
    double finMass() const {return fins*96.*scale()*scale();}
    double adapterLength() const {return .9*std::abs(above-diameter());}
    double adapterMass() const;
    double jointMass() const {return ring().dry*(above*.25)*(above*.25);}
    double jointLength() const {return ring().span*(above*.25);}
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
        double top=length()-jointLength()-adapterLength();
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
        add(e.dry*engines+e.plate,e.span*.5,diameter()*.5,e.span);
        if(fins)add(finMass(),1.34*scale(),2.7*scale(),2.4*scale());
        contents(remaining,[&](auto,const Cell& c,double base,double wet){
            const auto& t=c.tank();
            add(t.dry+wet,base+t.span*.5,t.diameter*.5,t.span);
        });
        if(adapterLength()>0){
            // First moment of the tapered side wall, averaged around
            // the axis. The sleeve leaves with this propulsion stage.
            const double u=(diameter()+2*above)/(3*(diameter()+above));
            const double z=length()-jointLength()-adapterLength()*(1-u);
            add(adapterMass(),z,(diameter()+above)*.25,adapterLength());
        }
        if(joint)add(jointMass(),length()-jointLength()*.5,above*.5,jointLength());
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
    double payloadDiameter() const;
    double diameter(unsigned first=0) const;
    double boosterOffset() const {return booster().offset+(diameter()-4.)*.5;}
    Vec3 station(int n) const {return booster().station(n,boosterOffset());}
    double base(unsigned index) const;
    double height() const;
    const char* fit(std::istream&);
};
void catalogue(std::ostream&);
}
