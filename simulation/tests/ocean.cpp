#include "sitara/ocean.h"
#include "sitara/sea.hpp"
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <vector>
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
using namespace sitara;
int main() {
    auto* scene=si_ocean_new();
    CHECK(scene);
    auto* s=si_ocean_input(scene);
    auto put=[&](int start,Vec3 v){s[start]=v.x;s[start+1]=v.y;s[start+2]=v.z;};
    const auto axes=geographic(14.5*rad,72.*rad);
    const auto site=geographic(13.7*rad,80.2*rad).rotation();
    s[SI_SURF_SITE]=site.w;put(SI_SURF_SITE+1,site.u);
    auto test=[&](double time,double swell,double height,double well,int low) {
        SeaPatch patch;
        patch.axes=axes;
        patch.phase=2.312;
        patch.swell=swell;
        const Vec3 origin=(axes.up*data::radius+axes.north*77.+axes.east*161.).unit();
        const auto earth=Quaternion::about(Z,spin.z*time);
        const Vec3 cm=earth.apply(origin*(data::radius+height));
        auto local=geographic(std::asin(origin.z),std::atan2(origin.y,origin.x));
        if(well>=0) {
            patch.gate=origin;
            patch.drawdown=data::well_depth-well;
        }
        put(SI_SURF_R,cm);put(SI_SURF_ORIGIN,patch.axes.up);
        put(SI_SURF_GATE,patch.gate);
        put(SI_SURF_EYE,{25.,-53.,6.});put(SI_SURF_SUN,Z);
        s[SI_SURF_WORLD]=time;s[SI_SURF_PHASE]=patch.phase;
        s[SI_SURF_SCALE]=swell;s[SI_SURF_DEPTH]=well;
        const int count=si_ocean_render(scene,low);
        CHECK(count>500 && count<=SI_SURF_LIMIT);
        const int n=si_ocean_count(scene);
        const auto* field=si_ocean_parameters(scene);
        if(well>=0.) {
            CHECK(std::hypot(field[36],field[37])<1.e-5);
            CHECK(field[38]==well && field[39]==data::well_scale[1]*.5);
            CHECK(field[40]==data::well_scale[0] && field[41]==data::well_scale[2]);
        } else CHECK(field[38]<0.);
        const auto* idx=si_ocean_triangles(scene);
        CHECK(n>3 && n<=6*count && n%3==0);
        for(int i=0;i<n;i++) CHECK(idx[i]<unsigned(count));
        const float* points=si_ocean_vertices(scene);
        const auto truthAtOrigin=patch.sample(cm,time);
        CHECK(std::abs(truthAtOrigin.clearance+points[2])<.0003);
        int near=0;
        for(int j=0;j<count;j++) {
            const auto* p=points+j*SI_SURF_STRIDE;
            for(int i=0;i<SI_SURF_STRIDE;i++) CHECK(std::isfinite(p[i]));
            if (std::hypot(p[0],p[1])>=28.)continue;
            ++near;
            const auto pos=cm+earth.apply(local.global({p[0],p[1],p[2]}));
            auto sample=patch;
            if(well>=0 && std::abs(p[0])>=data::well_scale[1]*.5) sample.gate={};
            const auto column=cm+earth.apply(local.global({p[0],p[1],0.}));
            const auto check=sample.sample(column,time);
            const auto slope=local.local(earth.back(check.gradient));
            CHECK(std::abs((pos.length()-data::radius)-check.level)<.0003);
            // Independently check actual wetted vertices at the waterline.
            // Airborne columns use the solver's aircraft altitude datum.
            if(height<2. || !swell)CHECK(std::abs(sample.sample(pos,time).clearance)<.0003);
            CHECK(std::abs(slope.x-p[3])<.00001 && std::abs(slope.y-p[4])<.00001);
        }
        CHECK(near>300);
        if(well==0.) {
            const auto atFixture=(origin*data::radius-local.north*data::well_lane[0]).unit();
            put(SI_SURF_R,earth.apply(atFixture*(data::radius+height)));
            CHECK(si_ocean_render(scene,low)==count);
            CHECK(std::abs(field[36])<1.e-4 && std::abs(field[37]-data::well_lane[0])<1.e-4);
            CHECK(field[38]==0.);
            put(SI_SURF_R,cm);
            CHECK(si_ocean_render(scene,low)==count);
        }
        return std::vector<float>(points,points+count*SI_SURF_STRIDE);
    };
    const auto a=test(12299.95,1.,.65,-1.,0);
    const auto first=si_ocean_revision(scene);
    CHECK(first>0);
    const double oldX=si_ocean_parameters(scene)[9];
    s[SI_SURF_EYE]+=11.;
    CHECK(si_ocean_render(scene,0)>0 && si_ocean_revision(scene)==first);
    CHECK(std::abs(si_ocean_parameters(scene)[9]-oldX)>1.);
    CHECK(std::equal(a.begin(),a.end(),si_ocean_vertices(scene)));
    // A response boat well outside the CM grid must still sit on its own
    // simulated wave. Check absolute level, both origins and a camera cut
    // without advancing the clock or touching the underlying sea state.
    const auto spinAt=Quaternion::about(Z,spin.z*12299.95);
    const Vec3 base{s[0],s[1],s[2]};
    const Vec3 boat=(base+spinAt.apply(axes.north)*1369.).unit()*(data::radius+.15);
    SeaPatch local;
    local.axes=axes;local.phase=2.312;local.swell=1.;
    put(SI_SURF_BOAT,boat);put(SI_SURF_FORWARD,spinAt.apply(axes.north));
    s[SI_SURF_SPEED]=9.5;s[SI_SURF_FOLLOW]=1;
    CHECK(si_ocean_render(scene,0)>0 && si_ocean_revision(scene)!=first);
    const auto* p=si_ocean_parameters(scene);
    CHECK(std::abs(local.sample(boat,12299.95).clearance+si_ocean_vertices(scene)[2])<.0003);
    const Vec3 shift{p[24],p[25],p[26]};
    CHECK((site.apply(shift)+base-boat).length()<1.e-6);
    CHECK(std::abs(std::hypot(p[27],p[28],p[29])-(boat-base).length())<1.e-6);
    CHECK(std::hypot(p[30],p[31])<1.e-6 && p[32]==9.5);
    CHECK(p[34]>.99 && std::abs(p[35]-.173605)<.00001);
    s[SI_SURF_FOLLOW]=0;
    s[SI_SURF_SPEED]=1.4;
    CHECK(si_ocean_render(scene,0)>0 && p[24]==0.);
    CHECK(std::hypot(p[30],p[31])>1368. && std::abs(p[35]-1./std::sqrt(8.))<1.e-6);
    CHECK(std::equal(a.begin(),a.end(),si_ocean_vertices(scene)));
    std::fill(s+SI_SURF_BOAT,s+SI_SURF_INPUT,0.);
    const auto b=test(12299.95,1.,.65,-1.,1);
    CHECK(b.size()*2<a.size() && si_ocean_revision(scene)!=first);
    CHECK(test(12299.95,1.,.65,-1.,0)==a);
    CHECK(test(12300.,1.,.65,-1.,0)!=a);
    test(255307.,0.,2463.,-1.,0);
    test(12100.,1.,1789.,-1.,1);
    test(255400.,3.,1.,-1.,1);
    test(261156.,1.,.43,1.4,0);
    auto drained=test(261230.,1.,.31,0.,1);
    const auto last=si_ocean_revision(scene);
    CHECK(test(261230.,1.,.31,1.,1)!=drained);
    CHECK(si_ocean_revision(scene)!=last);
    s[SI_SURF_WORLD]=std::numeric_limits<double>::quiet_NaN();
    CHECK(si_ocean_render(scene,0)<0);
    si_ocean_free(scene);
}
