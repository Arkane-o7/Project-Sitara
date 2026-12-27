#include "sitara/habitat.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static void exchange(double difference) {
    Habitat h;
    const double initial=h.totalPa();
    Air air{1.22,initial+difference,287.,343.};
    const double weight=h.o2+h.co2+h.vapour+h.nitrogen;
    CHECK(h.vent(air,0.,.05)==0. && h.totalPa()==initial);
    double net=0.;
    for(int i=0;i<900;++i) {
        const double dp=air.pressure-h.totalPa();
        const double flow=h.vent(air,data::exit_area[0],.05);
        const double left=air.pressure-h.totalPa();
        CHECK(flow*dp>=0. && std::abs(left)<=std::abs(dp)+1.e-9 && left*dp>=-1.e-8);
        CHECK(h.massResidual()<1.e-11);
        net+=flow*.05;
        if(i==0 && difference<0.) {
            const double ideal=data::exit_area[0]*std::sqrt(2.*weight/data::cabin_volume*-difference);
            CHECK(std::abs(ideal+flow)<1.e-11);
        }
    }
    CHECK(std::abs(air.pressure-h.totalPa())<1.e-8);
    CHECK(std::abs(net+weight-(h.o2+h.co2+h.vapour+h.nitrogen))<1.e-11);
    for(double v:h.exchanged) CHECK(difference*v>0.);
    air.pressure=initial;
    CHECK(h.vent(air,data::exit_area[1],2.)*difference<0.);
    CHECK(std::abs(initial-h.totalPa())<1.e-8 && h.massResidual()<1.e-11);
    std::printf("Δp %+.0f Pa, net %+.6f kg across bypass.\n",difference,net);
}

int main() {
    exchange(-502.);
    exchange(615.);
    exchange(-2300.);
    Habitat h;
    h.set(BusDevice,false);
    const HabitatInput cabin{1.,{6380000.,0,0},solar(1.),{},false,false,false};
    h.advance(cabin,.05);
    const auto group=h.metabolicW;
    CHECK(group>0.);
    for(unsigned i=0;i<3;++i) {
        h.disembark(1u<<i);
        const auto before=h.breathed;
        h.advance(cabin,.05);
        CHECK(std::abs(h.metabolicW*3.-group*(2-i))<1.e-10);
        CHECK((h.breathed>before)==(i<2));
    }
    CHECK(h.massResidual()<1.e-10 && h.occupants==0);
    std::puts("Three seats, declining metabolic load, sealed and vented ledgers passed.");
}
