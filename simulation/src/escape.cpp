#include "sitara/escape.hpp"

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
} // namespace sitara
