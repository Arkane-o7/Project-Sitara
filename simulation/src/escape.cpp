#include "sitara/escape.hpp"
#include "sitara/scalar.hpp"

namespace sitara {
namespace {
struct Knot { double t, level; };
// LEM time is in nominal burn spans. H07 Fig. 8 informs only the shape.
// The tail continues after the knee. The other curves are estimates.
constexpr Knot low[]={{0,0},{.023,.91},{.065,1},{.32,.97},{.66,.71},
                      {1,.51},{1.14,.21},{1.35,.074},{1.6,.019},{1.88,0}};
constexpr Knot shortPulse[]={{0,0},{.014,.92},{.075,1},{.46,.96},
                             {.67,.81},{.83,.43},{.94,.065},{1,0}};

template<std::size_t N>
struct Curve {
    const Knot (&points)[N];
    double area{};
    constexpr Curve(const Knot (&p)[N]) : points(p) {
        for(unsigned i=1;i<N;++i)
            area+=.5*(p[i].t-p[i-1].t)*(p[i].level+p[i-1].level);
    }
    MotorSample sample(double age,double span,double kg,double peak) const {
        const double effective=span*area;
        MotorSample result{0,0,0,peak*effective/kg};
        if(age<=0) return result;
        if(age>=span*points[N-1].t) { result.spent=kg; return result; }
        const double t=age/span;
        double integral=0.;
        for(unsigned i=1;i<N;++i) {
            const auto a=points[i-1],b=points[i];
            const double width=std::min(t,b.t)-a.t;
            const double y=a.level+(b.level-a.level)*width/(b.t-a.t);
            integral+=.5*width*(y+a.level);
            if(t<=b.t) {
                result.spent=kg*integral/area;
                result.flow=kg*y/effective;
                result.force=peak*y;
                return result;
            }
        }
        result.spent=kg;
        return result;
    }
};
constexpr Curve longCurve(low);
constexpr Curve shortCurve(shortPulse);
} // namespace

double actionTime(EscapeMotor m) {
    switch(m) {
        case EscapeMotor::Low: return data::lem_span*low[std::size(low)-1].t;
        case EscapeMotor::High: return data::escape_span[0];
        case EscapeMotor::Jettison: return data::escape_span[1];
        case EscapeMotor::Pitch: return data::pitch_times_es[1];
    }
    return 0.;
}

MotorSample pulse(EscapeMotor m,double age,double pressureRatio) {
    const double p=std::clamp(pressureRatio,0.,1.);
    const auto& peak=data::escape_peak;
    if(m==EscapeMotor::Low)
        return longCurve.sample(age,data::lem_span,data::escape_charge[0],
            peak[0]-(peak[0]-data::lem_ground)*p);
    const double span=actionTime(m);
    if(m==EscapeMotor::Pitch) {
        const double load=data::pitch_charge[0];
        return shortCurve.sample(age,span,load,load*g0*data::pitch_isp/(shortCurve.area*span));
    }
    const unsigned i=m==EscapeMotor::High?1:2;
    return shortCurve.sample(age,span,data::escape_charge[i],peak[i]*(1.-data::escape_loss[i-1]*p));
}

namespace {
// Hydraulic end stops, no angular speed jump at either end.
double gridStroke(double age) {
    const double u=std::clamp(age/data::grid_span,0.,1.);
    return u*u*(3.-2.*u);
}
}
double Escape::grids(Tick now) const {
    return active()?gridStroke(seconds(now-fired)):0.;
}

std::array<GridPose,12> gridPoses(double stroke) {
    std::array<GridPose,12> result{};
    const auto& pin=data::grid_pins;
    const double angle=std::clamp(stroke,0.,1.)*tau/4;
    const double lean=-scalar::atan2(pin[2]*scalar::sin(angle),pin[3]-pin[2]*scalar::cos(angle));
    for (int i=0;i<4;++i) {
        const double azimuth=data::grid_clock+i*tau/4;
        const Vec3 face{scalar::cos(azimuth),scalar::sin(azimuth),0.};
        const auto axis=Z.cross(face);
        const auto hinge=face*pin[0]+Z*pin[1];
        const auto turn=Quaternion::about(axis,angle);
        const auto tilt=Quaternion::about(axis,lean);
        const auto barrel=hinge+Z*pin[3],eye=hinge+Z*pin[2];
        const auto lug=hinge+turn.apply(Z*pin[2]);
        result[3*i]={hinge-turn.apply(hinge),turn};
        result[3*i+1]={barrel-tilt.apply(barrel),tilt};
        result[3*i+2]={lug-tilt.apply(eye),tilt};
    }
    return result;
}
double gridArea(double stroke) {
    const double sample=std::clamp(stroke,0.,1.)*4.;
    const int slot=std::min(3,int(sample));
    const double prior=slot==0?0.:data::grid_shadow[slot-1];
    return prior+(sample-slot)*(data::grid_shadow[slot]-prior);
}

EscapeLoads pullAway(Rigid vehicle,Mass mass,double time,double age,double step,double wind,
                     double density,double dragScale,double thrustScale) {
    const auto& s=vehicle.s;
    const auto& a=vehicle.att;
    const auto air=atmosphere(s.r.length()-data::radius,density);
    const auto ratio=air.pressure/101325.;
    const auto sample=[&](EscapeMotor id,double delay) {
        const double t=age-delay;
        auto point=pulse(id,t,ratio);
        if(step>0.) {
            // Integrate across ignition and slope changes, including the tail.
            const auto first=pulse(id,t-.5*step,ratio);
            const auto last=pulse(id,t+.5*step,ratio);
            point.flow=(last.spent-first.spent)/step;
            point.force=point.exhaust*point.flow;
        }
        return point;
    };
    const auto lowMotor=sample(EscapeMotor::Low,0.);
    const auto high=sample(EscapeMotor::High,0.);
    const auto pitch=sample(EscapeMotor::Pitch,data::pitch_times_es[0]);
    EscapeLoads result;
    result.flow=lowMotor.flow+4.*high.flow+pitch.flow;
    const auto side=X*(pitch.force*thrustScale);
    result.thrust=Z*((lowMotor.force+4.*high.force*scalar::cos(data::hem_angle))*thrustScale)+side;
    // Symmetric thrust groups share an axis. The single pitch motor
    // acts near the nose along body X, parallel to the rail at liftoff.
    result.torque=Z.cross(side)*(data::escape_lever[1]-mass.centre.z);

    const auto flow=a.q.back(s.v-spin.cross(s.r)-windAt(s.r,time,wind));
    const double speed=flow.length();
    const double mach=air.sound>0.?speed/air.sound:0.;
    const double disk=pi*data::escape_disk*data::escape_disk;
    const double load=.5*air.rho*speed*speed*disk*dragScale;
    const auto& aero=data::escape_aero;
    const double transonic=(mach-1.06)/.24;
    // The measured extra area acts in axial drag. The normal slope
    // already uses the reference disk and the moving pressure centre.
    const double stroke=gridStroke(age);
    const auto resistance=load*(1.+gridArea(stroke)/disk)*
        (aero[0]+aero[3]*scalar::exp(-transonic*transonic));
    const auto axial=Z*flow.z;
    const auto normal=(flow-axial)*(-.5*air.rho*speed*disk*aero[1]*dragScale);
    result.force=a.q.apply(result.thrust+normal-flow.unit()*resistance);
    // Normal load acts behind the instantaneous mass centre. Estimate
    // rotational damping as a fraction of the local critical value.
    const double arm=data::escape_lever[0]*(.18+.82*stroke);
    const auto rates=a.rate-a.q.back(spin);
    const double damping=2.*aero[2]*std::sqrt(load*arm*aero[1]*mass.inertia.x);
    result.torque=result.torque-Z.cross(normal)*arm-(rates-Z*rates.z)*damping;
    return result;
}
} // namespace sitara
