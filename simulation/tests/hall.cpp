// Test the SI light table before either renderer applies its exposure.
#include "sitara/hall.h"
#include "sitara/rail.hpp"
#include "sitara/mechanics.hpp"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <limits>

#define CHECK(x) do{if(!(x)){std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);}}while(0)
using namespace sitara;

static Vec3 read(const double* p) {return {p[0],p[1],p[2]};}
static double illuminance(const double* p,Vec3 at) {
    const auto source=read(p+SI_H_AT);
    const auto direction=(read(p+SI_H_FOCUS)-source).unit();
    const auto v=at-source;
    const double d=v.length();
    if (v.z>=0 || d>=p[SI_H_RADIUS]) return 0;
    const double lo=std::cos(rad*p[SI_H_OUTER]),hi=std::cos(rad*p[SI_H_INNER]);
    const double c=std::clamp((direction.dot(v)/d-lo)/(hi-lo),0.,1.);
    const double f=1.-std::pow(d/p[SI_H_RADIUS],4);
    return p[SI_H_CD]*c*c*(3-2*c)*f*f*(-v.z)/(d*d*d);
}

int main(int argc,char** argv) {
    if(argc==2 && std::strcmp(argv[1],"--field")==0) {
        double e,n,u,gate,range;
        while(std::scanf("%lf%lf%lf%lf%lf",&e,&n,&u,&gate,&range)==5)
            std::printf("%.16g %.16g %.16g\n",si_hall_fade(e,n,u),si_hall_cover(e,n,u,gate),si_pad_fill(range));
        return std::feof(stdin)?0:1;
    }
    const auto station=rail::pose(0.);
    const Vec3 base=station.enu-Z*data::pedestal_height;
    const auto local=[&](double x,double y,double z){
        return base+Quaternion::about(Z,station.yaw).apply({x,y,z});
    };
    const auto field=[&](Vec3 p,double opening){return si_hall_cover(p.x,p.y,p.z,opening);};
    CHECK(field(local(0,0,20),0.)==1.);
    CHECK(field(local(-60,0,20),1.)==0.);
    CHECK(field(local(0,0,110),0.)==0.);
    CHECK(field(local(0,-25,35),0.)==0.);
    CHECK(field(local(0,40,35),0.)==0.);
    CHECK(field(local(-20,0,20),1.)<field(local(-20,0,20),0.));
    CHECK(field(local(-20,0,20),0.)==1.);
    CHECK(si_hall_fade(0,0,2)==0. && si_hall_fade(base.x,base.y,base.z)==1.);
    CHECK(field(local(-20,0,87),1.)==1.);
    for(double y:{-11.,-8.,-5.,0.,6.,12.}){
        double prior=field(local(-23.,y,1.),.82);
        for(int i=1;i<=9000;++i){
            const double next=field(local(-23.,y,1.+i*.01),.82);
            CHECK(std::abs(next-prior)<.006);
            prior=next;
        }
    }
    CHECK(si_pad_fill(25)==1. && si_pad_fill(950)==0.);
    CHECK(si_hall_count(0)<=9 && si_hall_count(1)<=4);
    CHECK(si_hall_stride()==SI_H_STEP);
    CHECK(si_hall_cover(std::numeric_limits<double>::quiet_NaN(),0,0,.5)==0.);
    FILE* out=argc==2?std::fopen(argv[1],"w"):nullptr;
    if(argc==2)CHECK(out);
    for (int low:{0,1}) {
        const auto* p=si_hall_lights(low);
        const int n=si_hall_count(low);
        CHECK(n>0 && p);
        for(int i=0;i<n;++i) {
            const auto* l=p+i*SI_H_STEP;
            const auto pos=read(l+SI_H_AT);
            CHECK(field(pos,0.)>.3);
            CHECK(l[SI_H_CD]>0. && l[SI_H_INNER]>0. && l[SI_H_INNER]<l[SI_H_OUTER]);
            CHECK(l[SI_H_OUTER]<80. && l[SI_H_RADIUS]<80.);
            if(out){
                std::fprintf(out,"%d",low);
                for(int k=0;k<SI_H_STEP;++k)std::fprintf(out," %.16g",l[k]);
                std::fprintf(out,"\n");
            }
        }
        double smallest=1e6,peak=0.;
        std::printf("%d banks, open-plane lux (estimated)",n);
        for(double z:{12.5,25.35,31.9,38.75,50.5,62.5}) {
            double mean=0;
            for(int k=0;k<32;k++){
                const double a=tau*(k/2)/16.;
                const double r=k%2?4.35:7.;
                const auto at=local(r*std::cos(a),r*std::sin(a),z+.8);
                double lux=SI_H_BOUNCE;
                for(int j=0;j<n;++j)lux+=illuminance(p+j*SI_H_STEP,at);
                smallest=std::min(smallest,lux);
                peak=std::max(peak,lux);
                mean+=lux/32.;
            }
            std::printf(" %.1f",mean);
            CHECK(mean>=300. && mean<=350.);
        }
        std::printf("  range %.1f to %.1f\n",smallest,peak);
        CHECK(smallest>=200. && peak<=500.);
    }
    if(out)std::fclose(out);
}
