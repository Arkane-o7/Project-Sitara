#include "sitara/hall.h"
#include "sitara/rail.hpp"
#include "sitara/mechanics.hpp"
#include <array>

namespace {
using namespace sitara;
constexpr auto size=data::svab_body;
constexpr double centre=size[1]/2.-size[3];
constexpr double west=size[4];
struct Building {
    const rail::Pose track=rail::pose(0.);
    const Vec3 floor=track.enu-Z*data::pedestal_height;
    const Quaternion frame=Quaternion::about(Z,track.yaw);
    Vec3 install(Vec3 p) const {return floor+frame.apply(p);}
    Vec3 local(Vec3 p) const {return frame.back(p-floor);}
};

const Building& hall(){
    static const Building b;
    return b;
}

struct Bank {
    Vec3 at;
    double drop,thousands,radius,inner,outer;
};
// G05 and R13 constrain the levels. Effective sources stand clear of the
// existing gallery, mezzanine and roof fixtures in works.py and approach.py.
// Coefficients are reconstruction choices. See research/pad.md.
constexpr Bank east(double x,int level,double kcd){
    return {{x,-13.12,4.56+3.5*level},14.,kcd,48.,27.,56.};
}
constexpr Bank gallery(double x,int level,double kcd){
    return {{centre+x,west+21.,7.76+10.6*level},17.,kcd,55.,23.,55.};
}
constexpr Bank roof(double x,double kcd){
    return {{centre+x,.5,91.15},30.,kcd,76.,23.,51.};
}
constexpr std::array detailed{
    east(-3.2,6,27.), east(12.,9,29.), east(-3.2,13,20.),
    east(12.,15,46.), east(-18.4,9,83.), gallery(5.,1,295.),
    gallery(5.,3,160.), gallery(-15.,5,217.), roof(-10.,187.)
};
constexpr std::array reduced{
    east(-18.4,7,255.), east(-18.4,17,156.), gallery(5.,4,416.), roof(0.,193.)
};
template<std::size_t N>
auto install(const std::array<Bank,N>& banks){
    std::array<double,N*SI_H_STEP> out{};
    std::size_t n=0;
    for(const auto& b:banks){
        const auto p=hall().install(b.at);
        const auto q=hall().install({0.,0.,b.at.z-b.drop});
        for(double v:{p.x,p.y,p.z,q.x,q.y,q.z,b.thousands*1000.,b.radius,b.inner,b.outer})out[n++]=v;
    }
    return out;
}
double smooth(double a,double b,double x) {
    const auto t=std::clamp((x-a)/(b-a),0.,1.);
    return t*t*(3.-2.*t);
}
} // namespace

const double* si_hall_lights(int low){
    static const auto full=install(detailed);
    static const auto lite=install(reduced);
    return low?lite.data():full.data();
}
int si_hall_count(int low){return static_cast<int>(low?reduced.size():detailed.size());}
int si_hall_stride(){return SI_H_STEP;}

double si_hall_cover(double east,double north,double up,double gate) {
    if(!std::isfinite(east+north+up+gate))return 0.;
    const auto p=hall().local({east,north,up});
    const double front=p.x+size[3];
    const double wall=std::min({front,size[1]-front,size[0]*.5-std::abs(p.y-west),size[2]-p.z});
    // Adapt to the bright opening continuously as the leaves retract. The
    // rolling floor stays sheltered below a lens even at wheel height.
    const auto leaf=[&](int i) {
        const double width=.5*data::svab_front[i]*std::clamp(gate,0.,1.);
        return smooth(0.,3.,width-std::abs(p.y-data::svab_centres[i]));
    };
    double aperture=leaf(0);
    for(int i=1;i<3;++i) {
        const double z=data::svab_roofs[i-1];
        aperture+=(leaf(i)-aperture)*smooth(z-1.,z+1.,p.z);
    }
    aperture*=1.-smooth(data::svab_roofs.back()-2.,data::svab_roofs.back(),p.z);
    const double spill=.46*aperture*(1.-smooth(0.,32.,front));
    return smooth(-2.,3.,wall)*smooth(-1.,.5,p.z)*(1.-spill);
}
double si_hall_fade(double east,double north,double up) {
    if(!std::isfinite(east+north+up))return 0.;
    const auto p=hall().local({east,north,up})-Vec3{centre,west,size[2]*.4};
    return 1.-smooth(150.,230.,p.length());
}
double si_pad_fill(double range) {
    return std::isfinite(range) && range>=0.?1.-smooth(75.,245.,range):0.;
}
