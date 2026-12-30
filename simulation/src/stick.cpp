#include "sitara/workshop.hpp"
#include <ostream>

namespace sitara::works {
namespace {
Vec3 limited(Vec3 v,double bound) {
    const auto n=v.length();
    return n>bound?v*(bound/n):v;
}
void vector(std::ostream& out,Vec3 v){
    out<<'['<<v.x<<','<<v.y<<','<<v.z<<']';
}
}

// At launch the cockpit's lateral axis points north. Positive pitch tips the
// nose east, positive yaw tips it south. This mount rolls with the rocket.
Quaternion Workshop::Stick::mount(){
    static const auto frame=Quaternion::about(Z,pi*.5-data::rail_yaw);
    return frame;
}

std::string Workshop::Stick::format(int lever,bool automatic) const {
    return "stick "+std::to_string(pitch)+' '+std::to_string(yaw)+' '+std::to_string(roll)+
        ' '+std::to_string(mode)+' '+std::to_string(lever)+' '+std::to_string(automatic)+
        ' '+std::to_string(slew)+' '+std::to_string(jets);
}

Vec3 Workshop::Stick::target(const Rigid& b) const {
    if(!mode||moving())return b.att.q.apply(Z);
    if(mode==1)return lock.apply(Z);
    Vec3 v;
    if(mode<=3)v=b.s.v;
    else if(mode<=5)v=b.s.r;
    else if(mode<=7)v=b.s.r.cross(b.s.v);
    else v=b.s.v-spin.cross(b.s.r);
    if(v.length()<1.e-5)return b.att.q.apply(Z);
    return mode%2?-v.unit():v.unit();
}

Vec3 Workshop::Stick::deviation(const Rigid& b) const {
    if(!mode||moving())return {};
    if(mode==1){
        const auto d=b.att.q.inverse()*lock;
        const auto n=d.u.length();
        return n>1.e-12?d.u*((d.w<0?-2.:2.)*scalar::atan2(n,std::abs(d.w))/n):Vec3{};
    }
    const auto dir=b.att.q.back(target(b));
    const auto cross=Z.cross(dir);
    const auto n=cross.length();
    if(n<1.e-9)return dir.z<0?mount().apply(X)*pi:Vec3{};
    return cross*(scalar::atan2(n,dir.z)/n);
}

Vec3 Workshop::Stick::steer(const Rigid& b,const Mass& m,double power,double arm,
                            double radius,double tank,double dt,Vec3& force){
    // Rate feedback is limited by actual gimbal moment or opposing jets.
    // Free drift has no damping torque. Aerodynamic moments still act.
    constexpr double exhaust=2000.,lever=1.8,maxForce=8000.;
    const auto available=jets?std::min(maxForce,tank*exhaust/dt):0.;
    const double budget=power*scalar::sin(5.*rad);
    Vec3 request{};
    if(moving()||mode){
        const auto error=deviation(b);
        // Limit reference turns by the angular deceleration still available.
        // Large upper stages must start braking well before the desired axis.
        const auto lateral=(arm*budget+lever*available)/std::max(m.inertia.x,m.inertia.y);
        const auto axial=(radius*budget+lever*available)/m.inertia.z;
        auto demand=limited(error*1.8,12*rad);
        const auto cap=[](double delta,double accel){return std::sqrt(1.18*accel*std::abs(delta));};
        const double zLimit=cap(error.z,axial);
        auto tilt=limited({demand.x,demand.y,0},cap(std::hypot(error.x,error.y),lateral));
        demand={tilt.x,tilt.y,std::clamp(demand.z,-zLimit,zLimit)};
        if(moving()){
            // When hold is armed, keep the nominal stop within 9 degrees
            // at the current torque limit. Free flight retains full rates.
            const auto turn=mode?std::min(12.*rad,std::sqrt(18.*rad*lateral)):12.*rad;
            const auto spinRate=mode?std::min(32.*rad,std::sqrt(18.*rad*axial)):32.*rad;
            demand=mount().apply(Vec3{pitch*turn,-yaw*turn,roll*spinRate}*.01);
        }
        const auto rate=b.att.rate;
        auto delta=demand-rate;
        if(!mode){
            auto pilot=mount().back(delta);
            if(!pitch)pilot.x=0;
            if(!yaw)pilot.y=0;
            if(!roll)pilot.z=0;
            delta=mount().apply(pilot);
        }
        request=product(delta*6.,m.inertia);
    }

    // A lateral component F at -arm Z produces (arm*Fy,-arm*Fx,0).
    // A cluster can reserve some vector travel for a differential roll.
    const auto lateral=Vec3{-request.y,request.x,0}/arm;
    const double twist=radius>0?request.z/radius:0.;
    const auto requested=lateral.length()+std::abs(twist);
    const double fraction=requested>budget?budget/requested:1.;
    const double bend=fraction*requested;
    force=lateral*fraction+Z*std::sqrt(std::max(0.,power*power-bend*bend));
    deflection=power>0?scalar::asin(bend/power)/rad:0.;
    torque=Vec3{request.x,request.y,radius>0?request.z:0.}*fraction;

    // Fictional paired trim jets draw from the current stage. A pair firing
    // at opposite stations has no net force. Charge the sum of both impulses.
    const auto shortfall=request-torque;
    const auto impulseRate=(std::abs(shortfall.x)+std::abs(shortfall.y)+std::abs(shortfall.z))/lever;
    const auto portion=impulseRate>available?available/impulseRate:1.;
    flow=impulseRate*portion/exhaust;
    torque=torque+shortfall*portion;
    return torque;
}

void Workshop::Stick::snapshot(std::ostream& out,const Rigid& b) const {
    auto rate=mount().back(b.att.rate)/rad;
    rate.y=-rate.y;
    out<<",\"rates\":";
    vector(out,rate);
    out<<",\"stick\":{\"pitch\":"<<pitch<<",\"yaw\":"<<yaw<<",\"roll\":"<<roll
       <<",\"mode\":"<<mode<<",\"slew\":"<<slew<<",\"jets\":"<<jets
       <<",\"flow\":"<<flow<<",\"deflection\":"<<deflection
       <<",\"error\":"<<deviation(b).length()/rad<<",\"target\":";
    vector(out,target(b));
    out<<",\"torque\":";
    vector(out,torque);
    out<<'}';
}
}
