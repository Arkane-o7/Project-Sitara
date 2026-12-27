#include "sitara/flight.hpp"
#include <cstdlib>
#include <iostream>
using namespace sitara;
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": "<<#x<<"\n";std::exit(1); } } while(0)

static Flight launch(unsigned refinement) {
    Settings options;
    options.refinement=refinement;
    Flight f(options);
    CHECK(f.board() && f.ready() && f.start());
    while(f.detached[ES].released<0 && !f.terminal() && f.met()<200) f.step();
    CHECK(f.phase==Phase::Ascent && f.detached[ES].released==f.tick);
    CHECK(f.stores[ES]==3950 && f.detached[ES].mass==16500);
    return f;
}

// Numerical quadrature independently checks the analytical time integral.
static void audit(EscapeMotor motor,double charge,double peak,double p) {
    const double end=actionTime(motor);
    CHECK(pulse(motor,-.01,p).flow==0.);
    CHECK(pulse(motor,end,p).spent==charge && pulse(motor,end,p).force==0.);
    double kg=0.,impulse=0.,maximum=0.;
    constexpr int samples=30000;
    const double h=end/samples;
    for(int i=0;i<samples;++i) {
        const auto sample=pulse(motor,(i+.5)*h,p);
        CHECK(sample.flow>=0 && sample.force>=0);
        CHECK(std::abs(sample.flow*sample.exhaust-sample.force)<1.e-8);
        CHECK(std::abs(sample.spent-kg-.5*h*sample.flow)<charge*1.e-6);
        kg+=h*sample.flow;
        impulse+=h*sample.force;
        maximum=std::max(maximum,sample.force);
    }
    CHECK(std::abs(kg-charge)<charge*1.e-7);
    if(peak>0.) CHECK(std::abs(maximum/peak-1.)<.0001);
    const auto isp=impulse/(charge*g0);
    CHECK(isp>155. && isp<270.);
    std::cout<<"Charge "<<kg<<" peak "<<maximum<<" N, impulse "<<impulse<<" Ns, Isp "<<isp<<" s\n";
}

int main() {
    audit(EscapeMotor::Low,2098.,875100.,0.);
    audit(EscapeMotor::Low,2098.,842000.,1.);
    audit(EscapeMotor::High,271.,260700.,0.);
    audit(EscapeMotor::Jettison,753.,732400.,0.);
    audit(EscapeMotor::Pitch,data::pitch_charge[0],0.,1.);
    Flight f=launch(1);
    const auto first=f.detached[ES].body;
    const auto up=first.att.q.apply(Z);
    const auto before=first.s.v.dot(up);
    const double charge=data::escape_charge[2];
    const auto start=f.tick;
    Flight fine=f;
    fine.options.refinement=2;
    auto opening=0.;
    double narrowest=1.;
    while(f.tick-start<ticks(5)) {
        const double prior=f.stores[ES];
        f.step();
        fine.step();
        const auto& track=f.detached[ES];
        CHECK((track.body.s.r-fine.detached[ES].body.s.r).length()<.002);
        CHECK((track.body.s.v-fine.detached[ES].body.s.v).length()<.001);
        const auto deck=f.primary.s.r-f.primary.att.q.apply(f.bodyMass().centre);
        const double gap=(track.body.s.r-deck).dot(up)-data::stations[ES];
        CHECK(gap>opening);
        opening=gap;
        // Aft seam 34.44 and conservative polygonal bore 2.14 are
        // checked independently against each exported resolution.
        const auto normal=track.body.att.q.apply(Z);
        const auto seam=track.body.s.r+normal*(34.44-data::stations[ES]);
        for(const double z:{34.,36.79,39.70}) {
            const auto delta=deck+f.primary.att.q.apply(Z)*z-seam;
            const double radius=z<=36.79?2.11:1.75;
            if(delta.dot(normal)+radius*normal.cross(f.primary.att.q.apply(Z)).length()>=0.)
                narrowest=std::min(narrowest,2.14-radius-normal.cross(delta).length());
        }
        CHECK(f.stores[ES]<=prior && f.stores[ES]>=3950.-charge-1e-8);
        CHECK(std::abs(track.mass-data::dry[ES]-f.stores[ES])<1e-7);
        if(f.tick==start+4) CHECK(f.stores[ES]<3940.);
    }
    CHECK(std::abs(f.stores[ES]-(3950.-charge))<1e-7);
    const auto& last=f.detached[ES].body;
    const double gravity=(attraction(first.s.r,f.options.j2)+attraction(last.s.r,f.options.j2)).dot(up)*2.5;
    const auto gain=last.s.v.dot(up)-before-gravity;
    CHECK(gain>80. && gain<130. && opening>120.);
    CHECK(f.jettison().flow==0. && f.jettison().force==0.);
    std::cout<<"Nominal release fit "<<narrowest<<" m\n";
    CHECK(narrowest>.005 && narrowest<.031);
    std::cout<<"Axial clearance at five seconds "<<opening<<" m\n";
    std::cout<<"Ejected "<<charge<<" kg, axial increment "<<gain<<" m/s\n";
}
