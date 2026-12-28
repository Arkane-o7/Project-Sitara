#include "../src/control.hpp"
#include <cstdlib>
#include <cstdio>
#include <string_view>
using namespace sitara;

int main() {
    Flight f;
    const auto site=launchFrame(f.world());
    const auto pier=site.up*(data::radius+data::deck)+installation(site).apply(GroundCamera::pier);
    auto check=[&](const Vec3& offset,unsigned firing,std::string_view mode,bool visible) {
        f.primary.s.r=pier+offset;
        const auto observed=GroundCamera::observe(f,site,firing);
        if (mode!=observed.state || observed.visible!=visible) {
            std::fprintf(stderr,"At %.3f m expected %s, got %s\n",offset.length(),mode.data(),observed.state);
            std::exit(1);
        }
    };
    // Controlled edge cases. The nominal climb has no side-on long range
    // interval after the airframe falls below the receiver's sampling limit.
    f.primary.att.q=site.rotation();
    check(site.east*133333.,0,"airframe",true);
    check(site.east*133334.,0,"unresolved",false);
    check(site.east*150000.,bit(LC),"plume",true);
    check(site.up*150000.,bit(LC),"unresolved",false);
    check(site.east*339999.,bit(LC),"plume",true);
    check(site.east*340001.,bit(LC),"unresolved",false);
    check(site.east*400000.,boosters,"plume",true);
    check(site.east*400000.,0,"unresolved",false);
    check(-site.up*(data::radius*2.),boosters,"horizon",false);
    check(-site.up*3.,0,"airframe",true);
    check(site.up*0.,bit(LC),"unresolved",false);
    f.attached=bit(SM)|bit(CM);
    check(site.east*116666.,0,"airframe",true);
    check(site.east*116667.,0,"unresolved",false);
    std::puts("Finite Earth segment, axial and transverse jets, airframe and upper stage cutoffs passed");
}
