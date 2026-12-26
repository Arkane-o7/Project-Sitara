#include "sitara/mechanics.hpp"
#include <iostream>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(condition) do { if (!(condition)) { std::cerr << __LINE__ << ": " #condition "\n"; std::exit(1); } } while (0)

int main() {
    const auto pack = inventory();
    const auto mass = aggregate(pack, allParts);
    CHECK(std::abs(mass.kg - 640000) < 1e-6);
    auto spent = pack;
    spent[HS1] = spent[HS2] = 0;
    auto burnt = aggregate(spent, allParts);
    CHECK(burnt.kg == 234000 && burnt.centre.z > mass.centre.z);
    CHECK(burnt.inertia.y < mass.inertia.y);
    CHECK(std::abs(mass.centre.x) < 1e-14);
    for (double lat : {-90., -70., 0., 13.7199, 90.}) for (double lon : {-180., 0., 180.}) {
        const auto b = geographic(lat*rad,lon*rad);
        CHECK((b.east.cross(b.north) - b.up).length() < 1e-13);
        const auto q = b.rotation();
        CHECK((q.apply(X)-b.east).length() < 1e-13);
        CHECK((q.apply(Y)-b.north).length() < 1e-13);
        CHECK((q.apply(Z)-b.up).length() < 1e-13);
        CHECK((q.back(q.apply({12,34,56}))-Vec3{12,34,56}).length() < 1e-12);
    }
    CHECK((toThree(X).cross(toThree(Y))-toThree(Z)).length() == 0);
    CHECK((toUnreal(X).cross(toUnreal(Y))-axialToUnreal(Z)).length() == 0);
    for (double time : {0.,13.,88.,1080.,72000.}) {
        const double delta=.001;
        const auto at=cloudDeck(time,data::wind);
        const auto gradient=(cloudDeck(time+delta,data::wind)-cloudDeck(time-delta,data::wind))/(2*delta);
        const auto local=launchFrame(time);
        const auto expected=windAt(local.up*(data::radius+at.z),time,data::wind);
        CHECK((local.east*gradient.x+local.north*gradient.y-expected).length()<1e-6);
        CHECK(cloudDeck(time,0).x==0 && cloudDeck(time,0).y==0);
    }
    const auto site = launchFrame(0);
    const auto r = site.up * data::radius;
    const auto v = spin.cross(r);
    CHECK(std::abs(v.length() - 451.83) < 0.1);
    CHECK((launchFrame(1).up * data::radius - r - v).length() < 0.02);
    // P07 is an independent annual series, valid for this non-leap year.
    for (int i=0;i<72;i++) {
        const double t=i*3600., hour=25./60+i;
        const double gamma=tau/365*(360+(hour-12)/24);
        const double equation=229.18*(.000075+.001868*std::cos(gamma)-.032077*std::sin(gamma)-
                .014615*std::cos(2*gamma)-.040849*std::sin(2*gamma));
        const double dec=.006918-.399912*std::cos(gamma)+.070257*std::sin(gamma)
            -.006758*std::cos(2*gamma)+.000907*std::sin(2*gamma)
            -.002697*std::cos(3*gamma)+.00148*std::sin(3*gamma);
        const double hourAngle=(hour*15+equation/4-180)*rad+data::longitude;
        const double sine=std::sin(data::latitude)*std::sin(dec)+
              std::cos(data::latitude)*std::cos(dec)*std::cos(hourAngle);
        const auto sun=solar(t);
        CHECK(std::abs(sun.direction.length()-1)<1e-13);
        const double el=std::asin(launchFrame(t).up.dot(sun.direction));
        CHECK(std::abs(std::asin(sine)-el)<0.6*rad);
        if (i==0) {
            CHECK(el<0 && el> -12*rad);
            std::printf("Initial solar elevation %.3f deg\n",el/rad);
        }
    }
    const auto air = atmosphere(0);
    CHECK(std::abs(air.rho-1.225) < 0.001 && std::abs(air.sound-340.29) < 0.1);
    CHECK(std::abs(atmosphere(10000).rho-0.4135) < 0.001);
    CHECK(std::abs(atmosphere(30000).rho-0.01841) < 0.0001);
    CHECK(std::abs(atmosphere(80000).rho-1.846e-5) < 3e-7);
    CHECK(std::abs(atmosphere(180000).rho/5.194e-10-1)<1e-10);
    CHECK(std::abs(atmosphere(400000).rho/2.803e-12-1)<1e-10);
    CHECK(std::abs(atmosphere(800000).pressure/1.7036e-8-1)<1e-10);
    CHECK(std::abs(atmosphere(378000).rho/4.162e-12-1)<0.03);
    CHECK(atmosphere(400000,0).rho == 0);
    CHECK(drag(air,{},30).length() == 0);
    CHECK(drag(air,v,30).dot(v)<0);
    CHECK((attraction(r,0)-gravity(r,data::mu)).length()<1e-13);
    CHECK(attraction(X*data::radius,data::j2).length()>data::mu/(data::radius*data::radius));
    const Attitude initial{site.rotation(),{0.01,0.2,0.03}};
    auto a = initial;
    const auto momentum = a.q.apply(product(mass.inertia, a.rate));
    for (int i=0;i<20000;i++) a = rotate(a,mass.inertia,{},0.005);
    CHECK(std::abs(a.q.norm2()-1)<1e-13);
    CHECK((a.q.apply(product(mass.inertia,a.rate))-momentum).length()/momentum.length()<1e-9);
    a = rotate({}, {1,1,1},Z*2,0.1);
    CHECK(std::abs(a.rate.z-0.2)<1e-12 && (a.q.apply(X)-Vec3{std::cos(0.01), std::sin(0.01), 0}).length()<1e-7);

    for (double kick : {0.,2.,5.}) for (unsigned mask : {boosters,bit(ES),bit(CY)}) {
        const Rigid parent{{r,v},initial};
        const auto split = separate(parent, pack, allParts, mask, kick);
        auto residual = v * -mass.kg;
        double total = 0;
        auto moment = -momentum;
        for (unsigned i=0;i<split.count;i++) {
            const auto& x = split.pieces[i];
            const auto m = aggregate(pack,x.mask);
            total += m.kg;
            residual = residual + x.body.s.v * m.kg;
            moment = moment + (x.body.s.r-r).cross((x.body.s.v-v)*m.kg)
                     + x.body.att.q.apply(product(m.inertia, x.body.att.rate));
            CHECK(x.body.att.q.norm2() > 0.999999);
        }
        CHECK(std::abs(total-mass.kg)/mass.kg<1e-9);
        CHECK(residual.length()/(v.length()*mass.kg)<1e-9);
        CHECK(moment.length()/momentum.length()<1e-9);
        CHECK(split.count==(mask==boosters ? 3u : 2u));
    }
    std::cout << "Mass, frames, atmosphere, drag, free rotation, torque and separation passed.\n";
}
