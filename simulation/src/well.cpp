#include "sitara/scalar.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
double wetClearance(Vec3 local,const Rigid& cm,const Mass& mass,const Fills& fill) {
    const auto& lane=data::well_lane;
    if(local.y>lane[1]) return 100.;
    const auto& size=data::well_scale;
    const auto up=cm.att.q.back(cm.s.r.unit());
    double top=(Z*data::hull_z.back()-mass.centre).dot(up)+.48*scalar::hypot(up.x,up.y);
    for(unsigned i=0;i<6;++i) if(fill[i]>0.) {
        top=std::max(top,(floatStation(i)-mass.centre).dot(up)+floatRadius(i,fill[i]));
    }
    const double roof=size[2]-data::well_depth;
    const double low=(Z*data::hull_z[0]-mass.centre).dot(up)-data::hull_r[1]*scalar::hypot(up.x,up.y);
    return std::min({size[0]+local.y-lane[1],.5*size[1]-std::abs(local.x)-lane[1],
                     roof-top-local.z,local.z+low+data::well_depth});
}

bool Flight::mayWell(unsigned action) const {
    if(phase!=Phase::Afloat && phase!=Phase::Secured) return false;
    const auto& w=well;
    const auto& r=rescue;
    switch(action) {
        case 1: return r.tow.deployed() && r.tow.arrived>=0 && !w.active() &&
                       sea.upright>=0 && r.boat.sight(tick);
        case 2: return w.clear>=0 && !w.locked() && !w.moving;
        case 3: return w.moving && !w.locked();
        case 4: return w.ready>=0 && !w.locked();
        case 5: return w.locked() && w.closing<0;
        case 6: return w.closed>=0 && w.drain<0;
        default: return false;
    }
}

bool Flight::wellCommand(unsigned action) {
    if(!mayWell(action)) return false;
    auto& w=well;
    switch(action) {
        case 1: {
            auto& b=rescue.boat;
            auto& t=rescue.tow;
            t.transferred=tick;
            t.line={};
            w.start=tick;
            w.gate=rescue.ship.at(tick);
            w.measure(primary.s,world(),0.);
            // Clear the line of travel on the opposite side of the gate.
            const auto axis=seaAxes(w.gate);
            b.goal=displace(w.gate,axis.east*std::copysign(27.,-w.local.x)+axis.north*28.);
            b.order=BoatOrder::Hold;
            b.limit=data::boat_speeds[1];
            mark("winch-transfer",bit(CM));
            break;
        }
        case 2:
            w.moving=true;
            if(w.begin<0) w.begin=tick;
            mark("winch-haul",bit(CM));
            break;
        case 3:
            w.moving=false;
            w.brake=tick;
            mark("winch-slack",bit(CM));
            break;
        case 4:
            w.latch=tick;
            w.moving=false;
            w.lines={};
            transition(Phase::Secured,"fixture-secured",bit(CM),w.tightest);
            break;
        case 5:
            w.closing=tick;
            mark("stern-closing");
            break;
        case 6:
            w.drain=tick;
            w.volume=data::well_scale[0]*data::well_scale[1]*w.depth-
                     (sea.now.hydro.volume+sea.now.hydro.collar+sea.now.hydro.bags);
            mark("dewatering");
            break;
    }
    return true;
}

void Flight::advanceWell(double h) {
    auto& w=well;
    const double area=data::well_scale[0]*data::well_scale[1];
    const auto mass=bodyMass();
    const unsigned steps=w.locked()?6:1;
    const auto step=h/steps;
    auto shelter=sea.patch;
    shelter.gate=w.gate;
    double peak=0.;
    for(unsigned i=0;i<steps;++i) {
        const auto now=world()-h+i*step;
        if(w.drain>=0 && w.depth>0.) {
            // A floating hull displaces water. Once supported it gives
            // up that volume as the surface falls. Conserve the liquid.
            const auto& loads=sea.now.hydro;
            const double previous=w.depth;
            w.pumped=std::min(w.volume,w.pumped+data::well_drain*step);
            w.depth=std::max(0.,(w.volume-w.pumped+loads.volume+loads.collar+loads.bags)/area);
            shelter.drainRate=(previous-w.depth)/step;
        } else shelter.drainRate=0.;
        shelter.drawdown=data::well_depth-w.depth;
        const auto force=w.locked()?w.restrain(primary,mass,now):w.windIn(primary,mass,now,step);
        const double sky=w.exposure();
        sea.now=advanceWater(primary,mass,shelter,sea.fill,now,step,now-sea.when,force,
                             options.wind*sky,options.j2,options.refinement,24,rescue.tow.fill);
        w.measure(primary.s,now+step,step);
        peak=std::max(peak,sea.now.peakG);
    }
    sea.now.peakG=peak;
}

void Flight::checkWell() {
    auto& w=well;
    const auto& timings=data::well_time;
    if(w.clear<0 && tick-w.start>=ticks(timings[0])) {
        const auto offset=seaAxes(w.gate).local((rescue.boat.up-w.gate)*data::radius);
        if(std::abs(offset.x)>data::ship_scale[1]*.5+6.) {
            w.clear=tick;
            mark("boat-clear");
        }
    }
    const double gap=wetClearance(w.local,primary,bodyMass(),sea.fill);
    w.tightest=std::min(w.tightest,gap);
    if(gap<=0.) return fail("well-contact");
    if(w.entered<0 && w.local.y<=0.) {
        w.entered=tick;
        mark("stern-crossing",bit(CM),gap);
    }
    if(!w.locked()) {
        const auto offset=scalar::hypot(w.local.x,w.local.y+data::well_lane[0]);
        const bool still=offset<data::well_fixture[1] && w.velocity.length()<.18 && sea.now.tilt<5.*rad;
        w.steady=still?w.steady+1:0;
        if(w.ready<0 && w.steady>=ticks(timings[1])) {
            w.ready=tick;
            mark("fixture-aligned",bit(CM),offset);
        } else if(w.ready>=0 && !still) {
            w.ready=-1;
            mark("fixture-offset",bit(CM),offset);
        }
        if(w.local.y>150. || std::abs(w.local.x)>120.) return fail("well-adrift");
    }
    if(w.closing>=0 && w.closed<0) {
        const double f=std::min(1.,seconds(tick-w.closing)/timings[2]);
        w.gateFraction=f*f*(3.-2.*f);
        if(f>=1.) {
            w.closed=tick;
            mark("stern-sealed");
        }
    }
    if(w.drain>=0 && w.dry<0) {
        const auto& loads=sea.now.hydro;
        const double weight=bodyMass().kg*g0;
        if(w.resting<0 && w.support>0.) {
            w.resting=tick;
            mark("fixture-bearing",bit(CM),w.support);
        }
        const bool clear=w.depth<.00001 && loads.volume+loads.collar+loads.bags<.001 &&
            w.velocity.length()<.01 && std::abs(w.support-weight)<weight*.03;
        w.supported=clear?w.supported+1:0;
        if(w.supported>=ticks(timings[3])) {
            w.dry=tick;
            requestAids(0);
            mark("locator-stowed",bit(CM));
            transition(Phase::Deck,"well-drained",bit(CM),w.support);
        }
    }
}
} // namespace sitara
