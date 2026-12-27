#include "sitara/entry.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
int main() {
    const auto air=atmosphere(45000);
    const double speed=6000;
    const auto flow=-Z*speed;
    const auto m=aggregate(inventory(),bit(CM));
    const double q=.5*air.rho*speed*speed;
    const auto flat=entryLoad(air,flow,{},1.);
    CHECK(flat.force.z>0 && flat.force.dot(flow)<0);
    CHECK(flat.force.x==0 && flat.force.y==0 && flat.drag>0 && flat.lift==0);
    CHECK(std::abs(flat.drag/(q*pi*1.75*1.75)-flat.cd)<1e-12);
    CHECK(flat.cd>=1.15 && flat.cd<=1.35);
    CHECK(entryCd(.3)<entryCd(.85) && entryCd(1.4)>entryCd(4));
    const auto trim=Quaternion::about(X,entryTrim(air,speed));
    const auto lifted=entryLoad(air,flow,trim,1.);
    CHECK(lifted.force.y<0 && std::abs(lifted.lift/lifted.drag-.2)<1e-10);
    const auto reversed=entryLoad(air,flow,Quaternion::about(Z,pi)*trim,1.);
    CHECK(std::abs(lifted.force.y+reversed.force.y)<1e-10);
    CHECK(std::abs(lifted.force.z-reversed.force.z)<1e-10);
    CHECK(entryTorque(lifted,{trim,{}},m.inertia,{}).length()<1e-6);
    CHECK(entryTorque(flat,{},m.inertia,{}).x>0);
    CHECK(entryTorque(lifted,{trim,X},m.inertia,{}).x<0);
    const auto thin=entryLoad(atmosphere(45000,.25),flow,trim,1.);
    CHECK(std::abs(thin.force.length()/lifted.force.length()-.25)<1e-10);
    CHECK(std::abs(thin.heat/lifted.heat-.5)<1e-10);
    CHECK(std::abs(entryLoad(air,flow*.5,trim,1.).heat/lifted.heat-.125)<1e-10);
    CHECK(std::abs(lifted.heat-1.74153e-4*std::sqrt(air.rho/5.1)*std::pow(speed,3))<1e-7);
    CHECK(entryLoad(air,{},trim,1.).heat==0 && entryLoad({},flow,trim,1.).force.length()==0);
    CHECK(entryLoad(air,-Z*310,trim,1.).heat==0);
    ThermalShield shield;
    shield.advance(lifted,.05);
    const auto start=shield.skin;
    CHECK(start>295 && shield.load>0 && shield.left()<1 && shield.left()>.9);
    const double dose=shield.load;
    shield.advance({},1.);
    CHECK(shield.skin<start && shield.load==dose);
    std::printf("At 45 km and 6 km/s, Cd %.4f, L/D %.4f, %.2f kW/m^2, %.3f K after 50 ms\n",
        lifted.cd,lifted.lift/lifted.drag,lifted.heat*.001,start);
}
