#include "sitara/forecast.hpp"
#include <cstdio>
#include <string_view>
#include <cstdlib>
using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    // Independent circular fixture, with a nonzero epoch and a Greenwich crossing.
    constexpr double R=6378136.6, r=R+400000., v=7668.558341145794;
    constexpr double T=5553.623822572;
    const State initial{X*r,Y*v};
    const double start=4960.;
    const auto arc=forecast(initial,start,0.);
    CHECK(!arc.impact && arc.path.size()==193);
    double dr=0,dv=0,dg=0;
    for (const auto& sample:arc.path) {
        const auto a=sample.offset*v/r;
        const auto b=a-tau*(start+sample.offset)/86164.09054;
        dr=std::max(dr,(sample.s.r-(X*std::cos(a)+Y*std::sin(a))*r).length());
        dv=std::max(dv,(sample.s.v-(Y*std::cos(a)-X*std::sin(a))*v).length());
        dg=std::max(dg,(sample.ground-(X*std::cos(b)+Y*std::sin(b))*R).length());
    }
    std::printf("Ideal prediction max %.9f m, %.9f m/s, ground %.9f m\n",dr,dv,dg);
    CHECK(dr<.1 && dv<.001 && dg<.1);
    CHECK(std::abs(arc.path.back().offset-T)<.001);
    CHECK((arc.path.back().ground-arc.path.front().ground).length()>2.5e6);
    CHECK(arc.windows.size()>=2);
    for(const auto& w:arc.windows) {
        CHECK(w.station<sites.size() && w.begin>=0 && w.end>w.begin && w.end<=arc.path.back().offset);
        for(double t:{w.begin,w.end}) if(t>0 && t<arc.path.back().offset) {
            const double a=t*v/r;
            CHECK(std::abs(horizon(w.station,(X*std::cos(a)+Y*std::sin(a))*r,start+t))<.2);
        }
    }
    // No isolated extrema or crossings on a circular equatorial orbit.
    CHECK(forecast(initial,start,0.,{},false,true).marks.empty());
    const auto tilted=forecast({Z*r,X*v},start,0.,{},false,true);
    CHECK(tilted.marks.size()==2);
    for (int i=0;i<2;++i) {
        const auto& m=tilted.marks[i];
        CHECK(m.kind==std::string_view(i?"north":"south"));
        CHECK(std::abs(m.offset-(i?.75:.25)*T)<1.e-5 && std::abs(m.position.z)<.001);
    }
    const auto low=forecast({X*r,Y*(.9*v)},0,0.);
    CHECK(low.impact && low.path.size()<arc.path.size());
    const double a=r/(2-.81),e=1-.81;
    const double E=tau-std::acos((1-R/a)/e);
    const double dtFall=(E-e*std::sin(E)-pi)*std::sqrt(a*a*a/398600435507000.);
    std::printf("Ballistic crossing %.9f vs %.9f s\n",low.path.back().offset,dtFall);
    CHECK(std::abs(low.path.back().offset-dtFall)<1.e-4);
    CHECK(std::abs(low.path.back().s.r.length()-R)<.001);
    for (const auto& p:low.path) CHECK(p.s.r.length()>=R-.001);
    CHECK(forecast({X*R,-X*100.},0,0.).impact);
    const auto radial=forecast({X*r,{}},0,0.);
    CHECK(radial.impact && !radial.orbit.planeDefined);
    const auto escape=forecast({X*r,Y*(v*1.8)},0,0.);
    CHECK(!escape.impact && !escape.orbit.bound && escape.path.back().offset==7200.);
    // A fast prediction is not allowed to influence the nominal run.
    Flight f;
    CHECK(f.board() && f.ready() && f.start());
    while(!f.terminal() && f.quiet<0 && f.tick<ticks(6000)) f.step();
    CHECK(f.phase==Phase::Qualify);
    const auto test=forecast(f.primary.s,f.world(),f.options.j2,Ballistic::from(f));
    CHECK(!test.impact && test.path.size()==193);
    const auto at=f.tick;
    dr=dv=0;
    for(const auto& p:test.path) {
        // Compare at matching fractional ticks using sub-tick interpolation.
        const auto whole=static_cast<Tick>(std::floor(p.offset*hz));
        while(f.tick<at+whole) f.step();
        const auto s=f.primary.s;
        const double h=p.offset-seconds(whole);
        const Vec3 a0=attraction(s.r,f.options.j2);
        dr=std::max(dr,(p.s.r-s.r-s.v*h-a0*(.5*h*h)).length());
        dv=std::max(dv,(p.s.v-s.v-a0*h).length());
    }
    std::printf("Nominal J2 vs live max %.9f m %.9f m/s, %zu windows\n",dr,dv,test.windows.size());
    CHECK(dr<.5 && dv<.002);
}
