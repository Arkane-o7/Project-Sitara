#include "sitara/elevation.hpp"
#include "sitara/shore.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <string_view>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main(int argc,char** argv) {
    if (argc==2 && std::string_view(argv[1])=="--sample") {
        double y,x;
        while(std::scanf("%lf%lf",&y,&x)==2)
            std::printf("%.9f\n",relief(y,x));
        return 0;
    }
    CHECK(std::isnan(relief(90.1,3.)));
    CHECK(std::isnan(relief(89.,std::numeric_limits<double>::infinity())));
    CHECK(std::isnan(relief(std::nan(""),3.)));
    CHECK(relief(-90.,-180.)==2745.);
    CHECK(relief(90.,0.)==0.);
    CHECK(relief(27.75,87.)==5241.);
    CHECK(relief(25.,85.)==85.);
    CHECK(relief(-25.,135.)==273.);
    CHECK(relief(-75.,40.)==3529.);
    CHECK(relief(36.,-112.)==2233.);
    CHECK(relief(14.,67.)==0.);
    for (int i=-900;i<=900;++i) {
        const double a=.1*i;
        CHECK(relief(a,-180.)==relief(a,180.));
        CHECK(std::abs(relief(a,179.9999999)-relief(a,-180.0000001))<1.e-6);
    }
    CHECK(std::abs(relief(13.7199,80.2304)-5.24)<1.e-6);
    CHECK(std::abs(relief(13.733,80.235)-7.)<1.e-6);
    CHECK(std::abs(relief(18.1763,16.9862)-358.54)<18.);
    CHECK(std::abs(relief(18.1731,16.9914)-352.02)<18.);
    CHECK(std::abs(relief(18.1763,17.0000001)-relief(18.1763,16.9999999))<.1);
    for(double lon:{16.9,17.1,80.1,80.3}) {
        const double y=lon<20.?18.1763:13.7199;
        CHECK(std::abs(relief(y,lon-1.e-7)-relief(y,lon+1.e-7))<.1);
    }
    std::printf("Local terrain %.2f and %.2f m. Global nodes, poles, pad grades, seams and independent heights passed.\n",
                relief(18.1763,16.9862),relief(18.1731,16.9914));
}
