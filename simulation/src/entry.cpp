#include "sitara/scalar.hpp"
#include "sitara/entry.hpp"

namespace sitara {
namespace {
double ramp(double x,double lo,double hi) {
    const double t=std::clamp((x-lo)/(hi-lo),0.,1.);
    return t*t*(3.-2.*t);
}
double freeMach(Air air,double speed) {
    // There is no continuum Mach reading above 86 km. Use the upper
    // coefficient limit there for fast flow. Keep telemetry untouched.
    return air.sound>0?speed/air.sound:(speed>1500?data::cm_mach.back():0.);
}
}

double entryCd(double mach) {
    for (unsigned i=1;i<data::cm_mach.size();++i) {
        const double a=data::cm_mach[i-1],b=data::cm_mach[i];
        if (mach<=b) {
            const double t=std::clamp((mach-a)/(b-a),0.,1.);
            return data::cm_cd[i-1]+(data::cm_cd[i]-data::cm_cd[i-1])*t;
        }
    }
    return data::cm_cd.back();
}
double entryTrim(Air air,double speed) {
    return data::trim_angle*ramp(freeMach(air,speed),.6,3.);
}

double entryHeat(Air air,double speed) {
    // P27/P28 SI cold-wall correlation. Fade below Mach 5 to avoid
    // applying the hypersonic approximation to the parachute descent.
    return data::heat_coefficient*std::sqrt(air.rho/data::heat_radius)
        *speed*speed*speed*ramp(freeMach(air,speed),3.,5.);
}

EntryLoad entryLoad(Air air,Vec3 relative,Quaternion attitude,double scale) {
    EntryLoad l;
    const double speed=relative.length();
    if (speed<1.e-8 || air.rho<=0.) return l;
    l.incident=-relative/speed;
    const double mach=freeMach(air,speed);
    l.q=.5*air.rho*speed*speed;
    l.cd=entryCd(mach);
    l.trim=entryTrim(air,speed);
    const auto axis=attitude.apply(Z);
    const double along=std::clamp(axis.dot(l.incident),-1.,1.);
    const auto crossflow=axis-l.incident*along;
    const double transverse=crossflow.length();
    l.alpha=scalar::atan2(transverse,along);
    // Approximate lift from the actual axis projected normal to the wind.
    // Limit beyond trim and fade it as the shield faces away. The constant
    // drag reference area is only appropriate near shield-first flight.
    l.drag=l.q*crewArea*l.cd*scale;
    const auto slope=data::cm_ld/scalar::sin(data::trim_angle);
    const double liftScale=l.drag*slope*ramp(along,0.,.65)
        *std::min(1.,1.5*scalar::sin(data::trim_angle)/std::max(transverse,1.e-12));
    l.lift=liftScale*transverse;
    l.force=l.incident*l.drag+crossflow*liftScale;
    // This is a sensitivity to lower damping, not a prediction of stability.
    const double transonic=(mach-1.1)/.38;
    l.damping=data::trim_damping*(1.-.72*scalar::exp(-transonic*transonic));
    l.heat=entryHeat(air,speed);
    return l;
}

Vec3 entryTorque(const EntryLoad& l,Attitude a,Vec3 inertia,Vec3 flowRate) {
    // A small effective offset trims the capsule. Damping acts only on
    // pitch/yaw relative to the air stream, leaving bank for the CM jets.
    const auto reference=Z*scalar::cos(l.trim)+Y*scalar::sin(l.trim);
    const auto delta=reference.cross(a.q.back(l.incident));
    const auto rate=a.rate-a.q.back(flowRate);
    const double k=l.q*crewArea*data::trim_arm;
    const double damping=2.*l.damping*std::sqrt(k*inertia.x);
    const auto moment=k*delta-rate*damping;
    return {moment.x,moment.y,0.};
}

void ThermalShield::advance(const EntryLoad& now,double interval) {
    // One indicative surface layer with net radiation to an effective
    // background. Integrated incident load is kept independently of cooling.
    constexpr double sigma=5.670374419e-8;
    constexpr double background=260.;
    const auto fourth=[](double k) {return k*k*k*k;};
    const auto rate=[&](double k) {
        const double loss=data::skin_emission*sigma*(fourth(k)-fourth(background));
        return (now.heat-loss)/data::skin_capacity;
    };
    skin+=interval*rate(skin+.5*interval*rate(skin));
    load+=interval*now.heat;
}
} // namespace sitara
