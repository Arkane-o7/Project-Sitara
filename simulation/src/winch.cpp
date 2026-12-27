#include "sitara/scalar.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
namespace {
Vec3 worldVector(Vec3 up,Vec3 v,double epoch) {
    const auto axes=seaAxes(up);
    return Quaternion::about(Z,spin.z*epoch).apply(axes.east*v.x+axes.north*v.y+up*v.z);
}

double stretch(double force) {
    const auto& e=data::tow_curve;
    const double scale=force/(.1*data::tow_strength);
    if(scale<=1.) return e[0]*scale;
    if(scale<=2.) return e[0]+(e[1]-e[0])*(scale-1.);
    return e[1]+(e[2]-e[1])*(scale-2.);
}
} // namespace

void Well::measure(const State& state,double epoch,double h) {
    const auto axes=seaAxes(gate);
    local=axes.local(fixedAt(state.r,epoch)-gate*data::radius);
    velocity=axes.local(fixedAt(state.v-spin.cross(state.r),epoch));
    if(h<=0.) smooth=velocity;
    else smooth=smooth+(velocity-smooth)*(1.-scalar::exp(-h/1.25));
}

Vec3 Well::fairlead(unsigned index,double epoch) const {
    const auto& lane=data::well_lane;
    const double half=.5*data::well_scale[1]-.35;
    const double front=-data::well_scale[0]+lane[3];
    const std::array<Vec3,5> anchors{{
        {0.,front,.5},{-half,-lane[2],.55},{half,-lane[2],.55},
        {-half,front+5.,.6},{half,front+5.,.6}
    }};
    return worldVector(gate,anchors[index]+Z*data::radius,epoch);
}

SurfaceForce Well::windIn(const Rigid& cm,const Mass& m,double now,double h) {
    const auto& lane=data::well_lane;
    // Demand a horizontal velocity. The lines can only pull towards
    // their own fairleads. Wind, current and inertia decide the path.
    const auto& rate=data::well_motion;
    const double sideways=std::clamp(-local.x*.19,-rate[1],rate[1]);
    const double along=std::clamp(-(local.y+lane[0])*.21,-rate[0],rate[0]);
    const auto target=moving?Vec3{sideways,along,0}:Vec3{};
    const Vec3 demand=(target-Vec3{smooth.x,smooth.y,0})*(m.kg/1.2);
    const auto requested=worldVector(gate,demand,now);
    const auto up=worldVector(gate,Z,now);
    std::array<double,5> previous{},tensions{};
    std::array<Vec3,5> orientation{};
    for(unsigned i=0;i<5;++i) {
        auto& l=lines[i];
        previous[i]=l.tension;
        const auto eye=fairlead(i,now);
        l=cable(cm,m,eye,spin.cross(eye),0.);
        const auto n=(l.eye-l.bridle).unit();
        orientation[i]=n-up*up.dot(n);
    }
    // Bounded coordinate descent distributes the requested pull over
    // taut lines. The remaining force is the unachievable component.
    auto residual=requested;
    for(unsigned pass=0;pass<10;++pass) for(unsigned i=0;i<5;++i) {
        const auto a=orientation[i];
        const double max=data::well_limit[i?1:0];
        const double delta=residual.dot(a)/std::max(.05,a.dot(a));
        const double tension=std::clamp(tensions[i]+delta,0.,max);
        residual=residual-a*(tension-tensions[i]);
        tensions[i]=tension;
    }
    SurfaceForce total;
    for(unsigned i=0;i<5;++i) {
        auto& l=lines[i];
        const double spool=data::well_motion[2];
        const double requestedTension=moving?tensions[i]:0.;
        l.tension=std::lerp(previous[i],requestedTension,1.-scalar::exp(-h/.22));
        if(l.speed < -spool) l.tension=0.;
        l.rest=l.length/(1.+stretch(l.tension));
        l.force=(l.eye-l.bridle).unit()*l.tension;
        l.reaction=-l.force;
        peak=std::max(peak,l.tension);
        total.force=total.force+l.force;
        total.moment=total.moment+cm.att.q.back((l.bridle-cm.s.r).cross(l.force));
    }
    return total;
}

SurfaceForce Well::restrain(const Rigid& cm,const Mass& mass,double now) {
    const auto up=worldVector(gate,Z,now);
    const auto& k=data::well_spring;
    const auto& damping=data::well_damper;
    const auto& q=cm.att.q;
    // Two horizontal constraints centre the cradle. The support pads
    // carry no tension and take weight progressively as water falls.
    const auto offset=Vec3{local.x,local.y+data::well_lane[0],0.};
    const auto rates=Vec3{velocity.x,velocity.y,0.};
    SurfaceForce load;
    load.force=worldVector(gate,-offset*k[1]-rates*damping[1],now);
    const auto rate=cm.att.rate-q.back(spin);
    load.moment=Z.cross(q.back(up))*36000.-rate*18000.;
    const auto floor=data::well_fixture[0]-data::well_depth;
    support=0.;
    for(int i=0;i<6;++i) {
        const double a=tau*i/6.;
        const auto arm=Vec3{scalar::cos(a)*data::hull_r[4],scalar::sin(a)*data::hull_r[4],data::hull_z[4]}-mass.centre;
        const double gap=local.z+q.apply(arm).dot(up)-floor;
        if(gap>=0.) continue;
        const double speed=velocity.z+q.apply(rate.cross(arm)).dot(up);
        const auto force=std::max(0.,-k[0]*gap-damping[0]*speed)/6.;
        support+=force;
        load.moment=load.moment+arm.cross(q.back(up*force));
    }
    load.force=load.force+up*support;
    return load;
}

} // namespace sitara
