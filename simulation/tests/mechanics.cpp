#include "sitara/mechanics.hpp"
#include "sitara/lunar.hpp"
#include <iostream>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(condition) do { if (!(condition)) { std::cerr << __LINE__ << ": " #condition "\n"; std::exit(1); } } while (0)

int main() {
    const auto pack = inventory();
    // G30 and the actual exported crew shield are 3.50 m across.
    const auto capsule=aggregate(pack,bit(CM));
    CHECK(data::radii[CM]*2==3.5 && data::lengths[CM]==3.);
    CHECK(std::abs(capsule.inertia.z-5000.*1.75*1.75/2)<1e-9);
    CHECK(std::abs(capsule.inertia.x-5000.*(3*1.75*1.75+9.)/12)<1e-9);
    // H13 qualification inventory plus estimated pitch reserves. TV-D1
    // itself flew without the additional low-altitude group.
    const auto escape=aggregate(pack,bit(CM)|bit(ES));
    CHECK(pack[ES]>=2098.+4*271.+753.);
    CHECK(escape.kg==21500. && pack[ES]==3950. && data::radii[ES]==2.22);
    auto fired=pack;
    fired[ES]=0;
    const auto empty=aggregate(fired,bit(CM)|bit(ES));
    CHECK(escape.kg-empty.kg==pack[ES] && escape.centre.z>empty.centre.z);
    CHECK(empty.inertia.x<escape.inertia.x && empty.inertia.z<escape.inertia.z);
    const auto mass = aggregate(pack, allParts);
    CHECK(std::abs(mass.kg - 640000) < 1e-6);
    auto spent = pack;
    spent[HS1] = spent[HS2] = data::ejection_load; // main propellant exhausted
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
        const auto local=launchFrame(time);
        CHECK(cloudDeck(time,data::wind).z==6000);
        for (double h : {6000.,cirrusHeight}) {
            const auto at=cloudDeck(time,data::wind,h);
            CHECK(at.z==h);
            const auto gradient=(cloudDeck(time+delta,data::wind,h)-cloudDeck(time-delta,data::wind,h))/(2*delta);
            const auto expected=windAt(local.up*(data::radius+h),time,data::wind);
            CHECK((local.east*gradient.x+local.north*gradient.y-expected).length()<1e-6);
            CHECK(cloudDeck(time,0,h).x==0 && cloudDeck(time,0,h).y==0);
        }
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
    // P60. Apparent equatorial of date at the geocentre, sampled
    // independently of the three short-arc measurements at the epoch.
    struct LunarRow { double time,ra,dec,lit,km; };
    constexpr LunarRow checks[]{
        {20100,142.697487256,14.830814827,.8555493,364384.50372},
        {84900,152.788826523,10.287035271,.7889248,368330.63381},
        {171300,165.451216967,3.966445218,.6898323,374184.20946},
        {257700,177.508558732,-2.330865389,.5848724,380258.09163},
        {344100,189.282339986,-8.332982083,.4795242,386124.63651}
    };
    const double meridian=(18.697375+24.065709824279*((1798331100.-946728000.)/86400.))*tau/24.;
    for(const auto& expected:checks) {
        const auto m=lunar(expected.time);
        const auto direction=geographic(expected.dec*rad,expected.ra*rad-meridian).up;
        const double angle=std::acos(direction.dot(m.centre.unit()))/rad;
        std::printf("Lunar residual %.5f deg, %.2f km, %.4f percentage points\n",angle,
            m.centre.length()/1000.-expected.km,100*(m.illuminated-expected.lit));
        CHECK(angle<.03);
        CHECK(std::abs(m.centre.length()/1000.-expected.km)<100.);
        CHECK(std::abs(m.illuminated-expected.lit)<.001);
    }
    // Topocentric airless observer at the recovery target, 23:20 UTC.
    const auto sea=geographic(14.5*rad,72.*rad+spin.z*255300.);
    const auto sight=lunar(255300.).centre-sea.up*data::radius;
    const double azimuth=std::atan2(sight.dot(sea.east),sight.dot(sea.north))/rad;
    const double elevation=std::asin(sight.unit().dot(sea.up))/rad;
    std::printf("Moon at sea %.5f azimuth %.5f elevation\n",azimuth,elevation);
    CHECK(std::abs(azimuth-133.779041013)<.06);
    CHECK(std::abs(elevation-66.097830185)<.03);
    CHECK(std::abs(sight.length()/1000.-374249.40214)<70.);
    // Cross the fixed integration boundaries and both ends of the
    // fallback blend in either direction. Repeat out of order.
    for (double t:{-86400.,0.,21600.,86400.*31.,86400.*32.,86400.*65.}) {
        const auto now=lunar(t);
        const auto after=lunar(t+.05);
        const auto before=lunar(t-.05);
        CHECK(now.centre.length()>340e6 && now.centre.length()<414e6);
        CHECK(now.illuminated>=0. && now.illuminated<=1.);
        CHECK((after.centre-before.centre).length()<140.);
        CHECK((now.centre-lunar(t).centre).length()==0.);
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
    const auto t=data::ejection_span;
    CHECK(ejectionRate(0)==0 && ejectionRate(t)==0 && ejectionRate(t/2)>0);
    CHECK(ejectionSpent(-1)==0 && ejectionSpent(2*t)==data::ejection_load);
    // Isolated one-step flux balance including all six spent parcels. The
    // rotation test above checks the time integrator independently.
    CHECK(ejection(CY,1).force.length()==0);
    for(unsigned i:{HS1,HS2}) {
        double sum=0;
        for (int k=0;k<128;k++) {
            const double h=t/128;
            const auto dm=ejectionSpent((k+1)*h)-ejectionSpent(k*h);
            const auto load=ejection(i,dm/h);
            CHECK(load.force.y<0 && load.torque.x>0);
            CHECK((i==HS1 ? -1 : 1)*load.force.x>0);
            Vec3 impulse=load.force*h, moment=load.torque*h;
            const double momentumScale=impulse.length(),momentScale=moment.length();
            for(int j=0;j<6;j++) {
                const double fraction=j<3?data::ejection_share:1.-data::ejection_share;
                const auto& a=data::ejection_angles;
                auto jet=Quaternion::about(Z,(i==HS1?-1:1)*(a[0]+(j%3-1)*a[1]))
                         .apply(Quaternion::about(X,a[2]).apply(Y));
                const auto& c=data::ejection_mounts;
                const int offset=j<3?0:3;
                const Vec3 exit{(i==HS1?1:-1)*(c[offset]+(j%3-1)*data::ejection_spacing),
                    c[offset+1],c[offset+2]-data::stations[i]};
                const auto exhaust=jet*(g0*data::ejection_isp*dm*fraction/3.);
                impulse=impulse+exhaust;
                moment=moment+exit.cross(exhaust);
                sum+=dm*fraction/3.;
            }
            CHECK(impulse.length()/std::max(1.,2*momentumScale)<1e-9);
            CHECK(moment.length()/std::max(1.,2*momentScale)<1e-9);
        }
        CHECK(std::abs(sum-data::ejection_load)/data::ejection_load<1e-9);
    }
    std::cout << "Mass, frames, atmosphere, drag, free rotation, torque, separation and jet momentum passed.\n";
}
