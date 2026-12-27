#include "sitara/scalar.hpp"
#include "sitara/rig.hpp"
#include "sitara/entry.hpp"

namespace sitara {
double Rig::weight(unsigned i) const {
    return i==coverNode?data::cover_kg:data::chute_mass[canopyGroup(i)];
}
double Rig::stationZ(unsigned i) const {
    return i==coverNode?data::cover_rise:data::chute_station[canopyGroup(i)];
}
double Rig::areaCd(unsigned i) const {
    if (i==coverNode) return data::cover_cda;
    const auto g=canopyGroup(i);
    return .25*pi*data::chute_size[g]*data::chute_size[g]*data::chute_cd[g]*fabric[i].fill;
}
Mass Rig::retained(Mass intact) const {
    // Treat each packed assembly as an axial point within the previously
    // established inertia. Remove its first and second moments once.
    double moment=0.,second=0.;
    auto mass=intact;
    for (unsigned i=0;i<nodes.size();++i) if (active(i)) {
        const double kg=weight(i), z=stationZ(i);
        moment+=kg*z;
        second+=kg*z*z;
        mass.kg-=kg;
    }
    mass.centre.z-=moment/mass.kg;
    mass.inertia=mass.inertia-(X+Y)*(second+moment*moment/mass.kg);
    return mass;
}
void Rig::deploy(unsigned i,Tick tick,Rigid& cm,Mass intact,Vec3 spread) {
    if (i>=nodes.size() || active(i)) return;
    const auto parent=retained(intact);
    const double kg=weight(i);
    const auto& q=cm.att.q;
    const auto offset=Z*(stationZ(i)+data::stations[CM]-parent.centre.z);
    const auto axis=q.apply(offset);
    const double speed=i==coverNode?data::cover_push:data::launch_speed[canopyGroup(i)];
    // Split at the packing station, carrying its rigid-body tangential
    // velocity. Equal opposite axial impulse keeps the CM recoil physical.
    const auto delta=q.apply(cm.att.rate.cross(offset)+Z*speed);
    nodes[i]={cm.s.r+axis,cm.s.v+delta};
    cm.s.r=cm.s.r-axis*(kg/(parent.kg-kg));
    cm.s.v=cm.s.v-delta*(kg/(parent.kg-kg));
    if (i==coverNode) cover=tick;
    else {
        auto& canopy=fabric[i];
        canopy.phase=Opening::Stretch;
        canopy.fired=tick;
        canopy.spread=spread;
    }
}

double rigLine(double rest,double length,double speed,Group g) {
    if (length<=rest) return 0.;
    const double k=data::line_k[g];
    const double damping=.9*std::sqrt(k*data::chute_mass[g]);
    return std::max(0.,(length-rest)*k+speed*damping);
}

const char* name(Opening step) {
    switch (step) {
    case Opening::Packed: return "packed";
    case Opening::Stretch: return "extracting";
    case Opening::Inflating: return "inflating";
    case Opening::Reefed: return "reefed";
    case Opening::Expanding: return "expanding";
    case Opening::Full: return "open";
    case Opening::Failed: return "failed";
    }
    return "unknown";
}

int Rig::parent(unsigned id) const {
    if (!fabric[id].linked()) return -2; // No riser attached
    const auto g=canopyGroup(id);
    if (g==CoverLines && cover>=0) return coverNode;
    if (g==Pilots && active(id+3)) return static_cast<int>(id+3);
    return -1; // Capsule
}
State Rig::root(unsigned id,const Rigid& cm,const ChuteNodes& points) const {
    const int partner=parent(id);
    if (partner>=0) return points[partner];
    const auto g=canopyGroup(id);
    // G29 Fig. 1. Tilt the effective attachment toward the hatch (+Y).
    // Tension and gravity determine the actual capsule attitude.
    const double angle=g==Mains?data::rig_angle:0.;
    const auto offset=(Z*scalar::cos(angle)+Y*scalar::sin(angle))*data::rig_height;
    return {cm.s.r+cm.att.q.apply(offset),cm.s.v+cm.att.q.apply(cm.att.rate.cross(offset))};
}
State Rig::anchor(unsigned id,const Rigid& cm) const {
    return root(id,cm,nodes);
}

double Rig::openingAt(unsigned i,double time) const {
    const auto& c=fabric[i];
    if (c.stretch<0 || c.phase==Opening::Failed) return 0.;
    const auto g=canopyGroup(i);
    const double age=time-seconds(c.stretch);
    const auto rise=[](double t) {
        const double u=std::clamp(t,0.,1.);
        return u*u*(3.-2.*u);
    };
    const double first=data::reef_area[g];
    if (age<data::open_span[g] || first==1.) return first*rise(age/data::open_span[g]);
    const double since=age-data::cutter_age[g]-c.delay;
    return first+(1.-first)*rise(since/data::release_span[g]);
}

void Rig::inflate(const Rigid& cm,Tick tick) {
    for (unsigned i=0;i<fabric.size();++i) {
        auto& c=fabric[i];
        if (!c.linked()) {
            c.tension=0.;
            if(c.released>=0 && tick>c.released)
                c.fill=landed[i] || c.fill<1.e-8?0.:c.fill*scalar::exp(-dt/.8);
            continue;
        }
        const auto g=canopyGroup(i);
        c.extension=(nodes[i].r-anchor(i,cm).r).length();
        // A snatch can end within one 20 Hz tick. Remember tension
        // observed by the dynamics substeps, even after a rebound.
        if (c.stretch<0 && (c.peak>0. || c.extension>=data::tether[g])) c.stretch=tick;
        if (c.stretch<0 || c.phase==Opening::Failed) continue;
        c.fill=openingAt(i,seconds(tick));
        const Tick age=tick-c.stretch;
        if (seconds(age)<data::open_span[g]) {
            c.phase=Opening::Inflating;
        } else if (data::reef_area[g]<1. && age<ticks(data::cutter_age[g]+c.delay)) {
            c.phase=Opening::Reefed;
        } else {
            if (data::reef_area[g]<1. && c.cut<0) c.cut=tick;
            if (data::reef_area[g]<1. && seconds(tick-c.cut)<data::release_span[g]) c.phase=Opening::Expanding;
            else {
                c.phase=Opening::Full;
                c.fill=1.;
                if (c.full<0) c.full=tick;
            }
        }
    }
}
} // namespace sitara
