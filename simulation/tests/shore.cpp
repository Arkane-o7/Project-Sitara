#include "sitara/shore.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <string_view>

using namespace sitara;
int main(int argc,char** argv) {
    if (argc==2 && std::string_view(argv[1])=="--survey") {
        double lat,lon;
        while(std::scanf("%lf%lf",&lat,&lon)==2) {
            const auto at=surface(lat,lon);
            std::printf("%d %d\n",int(at.kind),at.nearShore);
        }
        return 0;
    }
    int errors{};
    auto spot=[&](double lat,double lon,SurfaceKind expected,bool coast) {
        const auto at=surface(lat,lon);
        if(at.kind!=expected || at.nearShore!=coast) {
            std::fprintf(stderr,"%.6f %.6f %d coast%d expected %d coast%d\n",
                         lat,lon,int(at.kind),at.nearShore,int(expected),coast);
            ++errors;
        }
    };
    constexpr auto land=SurfaceKind::Land, water=SurfaceKind::Ocean, unknown=SurfaceKind::Unknown;
    spot(18.175,16.987,land,false);
    spot(14.,67.,water,false);
    spot(13.7199,80.2304,land,true);
    spot(13.733,80.235,land,true);
    spot(13.72,80.32,water,false);
    spot(13.72,79.98,land,false);
    spot(11.57671,92.55775,land,true);
    spot(11.57671,92.44,water,false);
    spot(0.,0.,water,false);
    spot(0.,180.,water,false);
    spot(0.,-180.,water,false);
    spot(14.,427.,water,false);
    spot(65.,-150.,land,false);
    spot(-89.,0.,land,false);
    spot(89.,0.,water,false);
    spot(-90.,0.,land,false);
    spot(90.,180.,water,false);
    spot(20.95795675,107.05670596,land,true);
    spot(51.5,-.13,land,false);
    spot(-25.,135.,land,false);
    spot(91.,30.,unknown,false);
    spot(0.,std::numeric_limits<double>::infinity(),unknown,false);
    spot(std::nan(""),0.,unknown,false);
    if(errors) return EXIT_FAILURE;
    std::puts("Surface classification and nearshore warnings OK");
}
