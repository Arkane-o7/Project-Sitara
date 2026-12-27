// Tileable water slopes. Sum analytic derivatives of a finite angular spectrum.
// RGB stores east/north slope and signed crest height. No external imagery.
#include "sitara/math.hpp"
#include <array>
#include <cstdint>
#include <cstdio>
using namespace sitara;

namespace {
constexpr int n=512;
std::array<Vec3,n*n> sample{};
uint32_t state=0x07de2671;
double randomUnit() {
    state=1664525*state+1013904223;
    return (double(state)+.5)/4294967296.;
}
uint8_t pack(double x){return uint8_t(std::clamp(127.5+42.*x,0.,255.)+.5);}
}

int main(int argc,char** argv) {
    if(argc!=2)return 2;
    // Independent modes at integer spatial frequencies. Broader spreading
    // across the shorter waves softens repeated patterns in the glint.
    for(int band=0;band<6;band++) {
        const int count=32+18*band;
        const double energy=std::pow(.83,band)/std::sqrt(double(count));
        for(int mode=0;mode<count;mode++) {
            const double k=std::exp2(1.+band+randomUnit());
            const double a=(randomUnit()+randomUnit()-1.)*(1.05+band*.35);
            const int x=int(std::round(k*std::cos(a))), y=int(std::round(k*std::sin(a)));
            const double r=std::hypot(x,y);
            if(!r)continue;
            const double phase=tau*randomUnit();
            const Vec3 slope=Vec3{double(x),double(y),0}*(energy/r);
            std::array<double,n> c{},s{};
            for(int i=0;i<n;i++) {
                c[i]=std::cos(tau*i/n+phase);
                s[i]=std::sin(tau*i/n+phase);
            }
            for(int row=0;row<n;row++)for(int col=0;col<n;col++) {
                const unsigned idx=unsigned(col*x+row*y)&(n-1);
                auto& point=sample[row*n+col];
                point=point+slope*s[idx]+Z*(c[idx]*energy/r);
            }
        }
    }
    double power=0,variance=0;
    for(auto p:sample) {
        power+=p.x*p.x+p.y*p.y;
        variance+=p.z*p.z;
    }
    const double freq=n/std::sqrt(power),amplitude=n/std::sqrt(variance);
    auto* f=std::fopen(argv[1],"wb");
    if(!f)return 1;
    for(int j=0;j<n;j++) {
        std::array<uint8_t,n*3> row{};
        for(int i=0;i<n;i++) {
            auto p=sample[j*n+i];
            row[i*3]=pack(p.x*freq);
            row[i*3+1]=pack(p.y*freq);
            row[i*3+2]=pack(p.z*amplitude);
        }
        if(std::fwrite(row.data(),1,row.size(),f)!=row.size())return 1;
    }
    return std::fclose(f);
}
