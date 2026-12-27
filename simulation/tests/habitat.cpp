#include "sitara/habitat.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) { std::fprintf(stderr,"line %d: %s\n",__LINE__,#x); std::exit(1); } } while (0)
namespace {
constexpr double radius=6378136.6;
constexpr double orbit=radius+400000.;
constexpr double period=5553.623823;
constexpr double day=86400.;

void balance(const Habitat& h) {
    const double initial=data::service_energy+data::cabin_energy;
    CHECK(std::abs(h.generated+h.external+initial-h.used-h.curtailed-h.losses-h.serviceJ-h.cabinJ)<.01);
    CHECK(std::abs(h.o2Bottles()+h.o2+h.breathed-data::service_oxygen-data::cabin_oxygen-Habitat{}.o2)<1.e-8);
    CHECK(std::abs(h.co2+h.removed-h.exhaled-Habitat{}.co2)<1.e-8);
    CHECK(std::abs(h.vapour+h.condensed-h.produced-Habitat{}.vapour)<1.e-8);
    CHECK(std::abs(h.water+h.drunk-data::water_store)<1.e-8);
    CHECK(h.o2>=0 && h.co2>=0 && h.cabinO2>=0 && h.serviceO2>=0);
    CHECK(h.serviceJ>=0 && h.cabinJ>=0 && h.water>=0 && h.vapour>=0);
    CHECK(h.serviceJ<=data::service_energy && h.cabinJ<=data::cabin_energy);
    CHECK(h.removed<=data::co2_capacity && h.curtailed>=0 && h.losses>=0);
    CHECK(std::isfinite(h.totalPa()) && std::isfinite(h.kelvin));
}

Habitat full(double dt) {
    Habitat h;
    double minBattery=1,low=1000,high=0;
    int shadow=0;
    for (int i=0;i<int(3*day/dt);++i) {
        double t=dt*i;
        // Analytic test orbit at beta=0. Each crossing of the night side
        // is computed from positions. The flight case uses the dynamic orbit.
        const double angle=tau*(t+.5*dt)/period;
        const Vec3 p=orbit*(X*std::cos(angle)+Y*std::sin(angle));
        HabitatInput input{t,p,{Y,1.},{},true,true,false};
        h.advance(input,dt);
        CHECK(h.powered && !h.warnings);
        if (h.light==0.) { CHECK(h.supplyW==0); ++shadow; }
        minBattery=std::min(minBattery,h.serviceJ/data::service_energy);
        low=std::min(low,h.kelvin);
        high=std::max(high,h.kelvin);
        if (i%180==0) balance(h);
    }
    balance(h);
    CHECK(std::abs(h.breathed-9*.84)<1.e-7);
    CHECK(std::abs(h.exhaled-9*1.01)<1.e-7);
    CHECK(std::abs(h.produced-9*2.27)<1.e-7);
    CHECK(std::abs(h.heatJ-9*11795000)<.1);
    CHECK(std::abs(h.drunk-9*2)<1.e-7);
    CHECK(std::abs(shadow*dt/(3*day)-std::asin(radius/orbit)/pi)<.005);
    CHECK(h.deployed==1 && minBattery>.5 && minBattery<.99);
    CHECK(low>=293.15 && high<=299.15);
    std::printf("72 h dt %.2fs eclipse %.4f min battery %.4f cabin %.3f..%.3f K CO2 %.3f Pa RH %.4f oxygen %.4f kg water %.4f kg\n",
        dt,shadow*dt/(3*day),minBattery,low,high,h.co2Pa(),h.humidity(),h.o2Bottles(),h.water);
    return h;
}
}

int main() {
    CHECK(illumination(X*orbit,{X,1.})==1.);
    CHECK(illumination(X*orbit,{-X,1.})==0.);
    const auto limb=Vec3{-std::sqrt(orbit*orbit-radius*radius),radius,0};
    CHECK(std::abs(illumination(limb,{X,1.})-.5)<1.e-6);
    CHECK(illumination(limb-Y*5000,{X,1.})<.5 && illumination(limb+Y*5000,{X,1.})>.5);
    CHECK(std::abs(vapourPressure(293.15)-2339.)<5.);
    CHECK(std::abs(vapourPressure(298.15)-3169.)<5.);
    CHECK(crewAsleep(0)==0 && crewAsleep(8*3600)==1 && crewAsleep(12*3600)==3);
    CHECK(crewAsleep(16*3600)==6 && crewAsleep(day)==0);
    const Habitat base;
    CHECK(std::abs(base.totalPa()-101325)<1.e-6 && std::abs(base.o2Pa()-21200.)<1.e-6);

    auto a=full(1.);
    auto b=full(.5);
    CHECK(std::abs(a.serviceJ-b.serviceJ)<5000.);
    CHECK(std::abs(a.co2Pa()-b.co2Pa())<.15 && std::abs(a.humidity()-b.humidity())<.001);
    CHECK(std::abs(a.kelvin-b.kelvin)<.01);

    HabitatInput env{0,X*orbit,{Y,1.},{},true,true,false};
    auto run=[&](Habitat& h,int n) {
        for (int i=0;i<n;++i) { h.advance(env,1.); ++env.met; }
        balance(h);
    };
    Habitat away,normal;
    run(normal,500);
    CHECK(normal.supplyW>normal.demandW && normal.radioLive());
    env.sun.direction=X;
    run(away,500);
    CHECK(away.supplyW<1 && away.serviceJ<normal.serviceJ);
    env.sun.direction=Y;

    Habitat clogged;
    clogged.set(ScrubDevice,false);
    run(clogged,1600);
    CHECK((clogged.warnings&HighCO2) && clogged.removed==0);
    const double alarm=clogged.co2Pa();
    clogged.acknowledge();
    run(clogged,10);
    CHECK((clogged.acknowledged&HighCO2) && (clogged.warnings&HighCO2) && clogged.co2Pa()>alarm);
    clogged.set(ScrubDevice,true);
    run(clogged,1300);
    CHECK(!(clogged.warnings&HighCO2) && !clogged.acknowledged);

    Habitat hot;
    hot.set(CoolingDevice,false);
    run(hot,4000);
    CHECK((hot.warnings&Temperature) && (hot.warnings&Humidity));
    hot.set(CoolingDevice,true);
    run(hot,9500);
    CHECK(!hot.warnings && hot.condensed>0);

    Habitat gas;
    gas.set(OxygenDevice,false);
    run(gas,4400);
    CHECK(gas.warnings&LowOxygen);
    gas.set(OxygenDevice,true);
    run(gas,1200);
    CHECK(!(gas.warnings&LowOxygen));

    Habitat black;
    black.set(ArrayDevice,false);
    run(black,20000);
    CHECK(!black.powered && !black.radioLive() && (black.warnings&BusOff));
    CHECK(black.cabinJ==data::cabin_energy && black.serviceJ<1.e-6);
    CHECK(black.deployed==1 && black.supplyW==0);
    black.set(ArrayDevice,true);
    run(black,6000);
    CHECK(black.powered && black.radioLive() && black.serviceJ>0);

    // If the service battery is flat before unfolding, solar cannot
    // restart the drive unaided. Select the protected CM feed manually.
    Habitat dark;
    dark.set(ArrayDevice,false);
    env.deploy=false;
    run(dark,20000);
    env.deploy=true;
    dark.set(ArrayDevice,true);
    run(dark,200);
    CHECK(!dark.powered && dark.deployed==0 && dark.serviceJ<1.e-6);
    dark.set(ReserveDevice,true);
    run(dark,10);
    CHECK(dark.powered && dark.deployed>0 && dark.deployed<1 && dark.cabinJ<data::cabin_energy);
    const auto low=dark.cabinJ;
    run(dark,50);
    CHECK(dark.powered && dark.deployed==1 && dark.cabinJ>low && dark.serviceJ<1.e-6);
    dark.set(ReserveDevice,false);
    run(dark,700);
    CHECK(dark.powered && dark.serviceJ>0 && dark.radioLive());

    Habitat separated;
    const double smJ=separated.serviceJ, smO2=separated.serviceO2;
    env.service=false;
    run(separated,600);
    CHECK(separated.serviceJ==smJ && separated.serviceO2==smO2);
    CHECK(separated.cabinJ<data::cabin_energy && separated.cabinO2<data::cabin_oxygen);
    CHECK(separated.supplyW==0 && separated.powered);
    std::puts("Verified energy, gas and water ledgers, eclipse edges, panel incidence, alarms, recovery and module isolation.");
}
