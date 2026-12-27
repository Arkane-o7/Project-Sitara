#include "sitara/sea.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static Rigid start(double height,double tilt=0.,double drop=0.) {
    const Vec3 r=X*(data::radius+height);
    const auto q=geographic(0.,0.).rotation()*Quaternion::about(Y,tilt*rad);
    return {{r,spin.cross(r)-X*drop},{q,q.back(spin)}};
}
static void still() {
    SeaPatch pool;
    pool.swell=0.;
    pool.current={};
    pool.setOrigin(X*data::radius,0.);
    const auto wet=pool.sample(X*(data::radius-4.),0.);
    CHECK(wet.level==0 && wet.water.length()==0.);
    const auto m=aggregate(inventory(),bit(CM));
    const auto body=start(-4.);
    const auto hydro=waterLoads(body,m,wet,{});
    double vol=0;
    for(unsigned i=1;i<data::hull_z.size();++i) {
        const auto a=data::hull_r[i-1],b=data::hull_r[i];
        vol+=pi*(a*a+a*b+b*b)*(data::hull_z[i]-data::hull_z[i-1])/3;
    }
    CHECK(std::abs(hydro.volume-vol)<1.e-7 && hydro.moment.length()<1.e-5);
    CHECK(std::abs(hydro.force.x-vol*g0*data::salt_water)<1.e-4);
    const auto inflated=waterLoads(body,m,wet,{1.,1.,1.,1.,1.,1.});
    CHECK(std::abs(inflated.bags-3*(.4+.72))<1.e-9);
    CHECK(std::abs(inflated.volume-hydro.volume)<1.e-9);
    // A common translation with the surrounding water produces no drag.
    auto stillWater=wet;
    stillWater.water={.1,.2,-.15};
    auto moving=body;
    moving.s.v=moving.s.v+stillWater.water;
    CHECK((waterLoads(moving,m,stillWater,{}).force-hydro.force).length()<1.e-6);
    // Reference displacement and metacentric height from tests/hull_profile.py.
    auto light=m;
    light.centre.z=37.876125;
    light.kg=4702.;
    const auto afloat=start(.64621);
    const auto check=waterLoads(afloat,light,pool.sample(afloat.s.r,0.),{});
    CHECK(std::abs(check.force.x/g0-light.kg)<.1);
    const auto heel=start(.64621,.1);
    const auto small=waterLoads(heel,light,pool.sample(heel.s.r,0.),{});
    const double gm=-small.moment.y/(light.kg*g0*std::sin(.1*rad));
    CHECK(std::abs(gm-.52967)<.001);
    std::printf("Pressure integration %.3f kg, GM %.5f m\n",check.force.x/g0,gm);
    auto drop=start(1.254,0.,8.5);
    const auto plane=pool.sample(drop.s.r,0.);
    const auto hit=hullContact(drop,m,plane);
    CHECK(std::abs(hit.gap)<1.e-7 && std::abs(hit.normalSpeed-8.5)<1.e-7);
    auto rising=plane,falling=plane;
    rising.water=X*.8;
    falling.water=-X*.8;
    CHECK(std::abs(hullContact(drop,m,rising).normalSpeed-9.3)<1.e-8);
    CHECK(std::abs(hullContact(drop,m,falling).normalSpeed-7.7)<1.e-8);
    rising.clearance-=.1;
    falling.clearance-=.1;
    CHECK(waterLoads(drop,m,rising,{}).force.x>waterLoads(drop,m,falling,{}).force.x);
    const auto bank=hullContact(start(1.254,27.,8.5),m,plane);
    CHECK(bank.gap<-.3 && std::abs(bank.local.y)<1.e-10);
    drop=start(2.5,27.,8.5);
    CHECK(waterLoads(drop,m,pool.sample(drop.s.r,0.),{}).force.length()==0.);
    std::printf("Sealed volume %.4f m3, tilted contact %.3f m\n",vol,1.254-bank.gap);
}

static void waves() {
    SeaPatch patch;
    const double t=701.5;
    const auto r=Quaternion::about(Z,spin.z*t).apply(X*data::radius);
    patch.setOrigin(r,t);
    const auto sample=patch.sample(r,t);
    const double e=.001;
    const auto later=Quaternion::about(Z,spin.z*e).apply(r);
    const auto prior=Quaternion::about(Z,-spin.z*e).apply(r);
    const auto rate=(patch.sample(later,t+e).level-patch.sample(prior,t-e).level)/(2*e);
    const auto slope=(patch.sample(r+e*Z,t).level-patch.sample(r-e*Z,t).level)/(2*e);
    CHECK(std::abs(sample.water.dot(r.unit())-rate)<1.e-6);
    CHECK(std::abs(sample.gradient.z+slope)<1.e-6);
    CHECK(sample.gradient.length()>1. && std::abs(sample.gradient.dot(r.unit())-1.)<1.e-10);
    std::printf("Wave %.3f m, heave %+.4f m/s, north slope %+.4f\n",sample.level,rate,slope);
}

int main() {
    still();
    waves();
}
