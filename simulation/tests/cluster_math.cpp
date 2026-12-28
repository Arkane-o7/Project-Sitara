#include "../src/cluster.hpp"
#include <cstdio>
#include <cstdlib>
using namespace sitara;
using namespace sitara::cluster;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    constexpr double r=8.625;
    Dome a{{},{},Z,{},{r,0.},{r*.795,0.},{1.,0.},62.};
    auto b=a;
    b.position=X*18.;
    CHECK(reaction(a,b).length()==0.);
    b.position=X*17.5;
    const auto elastic=reaction(a,b);
    CHECK(elastic.dot(X)>0. && elastic.cross(X).length()==0.);
    b.velocity=X;
    CHECK((reaction(a,b)-elastic).length()<1.e-8);
    b.velocity=-X;
    const auto closing=reaction(a,b);
    CHECK(closing.dot(X)>elastic.dot(X));
    CHECK((reaction(b,a)+closing).length()<1.e-8);
    CHECK((b.position-a.position).cross(closing).length()<1.e-8);
    b.position={17.,.5,2.};
    b.axis=Vec3{.13,.2,.84}.unit();
    CHECK((reaction(a,b)+reaction(b,a)).length()<1.e-8);
    CHECK(reaction(a,b).cross(b.position-a.position).length()<1.e-8);

    // Check the support value against a direct meridional section and
    // the support velocity against a finite angular displacement.
    constexpr double change=1.e-5;
    const auto normal=[](double angle) {return X*scalar::cos(angle)+Z*scalar::sin(angle);};
    double worst=0.;
    for (int k=-80;k<=80;k+=4) {
        const double phi=k*rad;
        const auto n=normal(phi);
        const auto s=a.support(n,normal(phi+.5*pi));
        double maximum=-1.e8;
        for (int j=0;j<=1024;++j) {
            const double t=1.36*j/1024.;
            const auto x=r*scalar::sin(t)/scalar::sin(1.36);
            const auto z=a.depth.value*(.44-(1.-scalar::cos(t))/(1.-scalar::cos(1.36)));
            maximum=std::max(maximum,(X*x+Z*z).dot(n));
        }
        CHECK(s.value>=maximum-1.e-12);
        worst=std::max(worst,s.value-maximum);
        const double central=(a.support(normal(phi+change),{}).value-
                              a.support(normal(phi-change),{}).value)/(2.*change);
        CHECK(std::abs(central-s.rate)<1.e-6);
    }
    CHECK(worst<1.e-5);

    // Integrate the area of horizontal slices rather than using the cap
    // volume formula a second time.
    const auto volume=enclosed(a);
    const double extent=a.depth.value/(1.-scalar::cos(1.36));
    double integral=0.;
    constexpr int slices=2048;
    for (int k=0;k<slices;++k) {
        const double z=(k+.5)*a.depth.value/slices;
        const double radius=r*std::sqrt(1.-std::pow(1.-z/extent,2.))/scalar::sin(1.36);
        integral+=pi*radius*radius*a.depth.value/slices;
    }
    CHECK(std::abs(volume.value-integral)<1.e-4 && volume.rate==0.);
    a.position=X*(data::radius+1000.);
    a.velocity=spin.cross(a.position);
    DescentAir env;
    env.wind=0.;
    const auto transfer=entrain(a,env,0.);
    const auto added=a.mass-62.;
    CHECK(std::abs(added-atmosphere(1000.,env.density).rho*integral)<.001);
    CHECK((transfer-spin.cross(a.velocity)*added).length()<1.e-9);

    // A rotating axis can produce a transverse force. At aggressive rates
    // the air-relative force must still oppose the vehicle's motion.
    unsigned count=0;
    for (int deg=0;deg<=180;++deg) for (int rate=-8;rate<=8;++rate) {
        const auto axis=X*scalar::sin(deg*rad)+Z*scalar::cos(deg*rad);
        const auto turn=Y.cross(axis)*rate;
        const auto v=-Z*9.;
        const auto f=clusterLoad(Z*16000.,axis,turn,v,1.2,1.);
        CHECK(f.dot(v)<0. && std::isfinite(f.length()));
        ++count;
    }
    std::printf("Balanced contact, support error %.8f m, volume %.3f m3, air %.3f kg, %u dissipative samples\n",
        worst,volume.value,added,count);
}
