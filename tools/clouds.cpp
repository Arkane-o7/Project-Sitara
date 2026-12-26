// Deterministic density field sampled on the sphere. Not observed weather.
#include "sitara/math.hpp"
#include <cstdio>
#include <cstdint>
#include <array>

using namespace sitara;

namespace {
double hash(int x, int y, int z) {
    uint32_t u = uint32_t(x)*1597334677u ^ uint32_t(y)*3812015801u ^ uint32_t(z)*2798796415u;
    u = (u ^ (u>>16))*0x7feb352du;
    u = (u ^ (u>>15))*0x846ca68bu;
    return double(u ^ (u>>16))/4294967295.0;
}
double blend(double t) { return t*t*(3-2*t); }
double noise(Vec3 p) {
    int x=int(std::floor(p.x)), y=int(std::floor(p.y)), z=int(std::floor(p.z));
    double u=blend(p.x-x),v=blend(p.y-y),w=blend(p.z-z);
    auto pair=[&](int j,int k){return std::lerp(hash(x,j,k),hash(x+1,j,k),u);};
    return std::lerp(std::lerp(pair(y,z),pair(y+1,z),v),
                     std::lerp(pair(y,z+1),pair(y+1,z+1),v),w);
}
double field(Vec3 p, int layers) {
    double sum=0, a=.54;
    for(int i=0;i<layers;++i) {
        sum += a*noise(p);
        p = Vec3{p.z-p.y*.33,p.x+p.z*.23,p.y+p.x*.1}*2.04 + Vec3{1,5,-3};
        a*=.51;
    }
    return sum;
}
double clouds(Vec3 pos) {
    Vec3 broad=pos*6;
    Vec3 wind{field(broad,4),field(broad+Y*9,4),field(broad-X*5,4)};
    Vec3 d = pos + wind*.147;
    d.x+=.08*sin(7*d.z);
    double humidity=field(d*12,7)*.72+field(d*98,4)*.28;
    double belt=.025*cos(12*pos.z);
    double layer = blend(std::clamp((humidity+belt-.459)*4.2,0.,1.));
    return std::clamp(layer + .15*std::pow(field(d*55,4),3),0.,1.);
}
}
int main(int argc, char** argv) {
    if(argc!=2) return 2;
    auto file=std::fopen(argv[1],"wb");
    if(!file) return 1;
    constexpr int width=2048, height=width/2;
    std::array<unsigned char,width> row{};
    for(int j=0;j<height;j++) {
        const double b=pi*((j+.5)/height-.5);
        for(int i=0;i<width;i++) {
            double l=tau*((i+.5)/width-.5);
            row[i]=static_cast<unsigned char>(255*clouds({cos(b)*cos(l),cos(b)*sin(l),sin(b)}));
        }
        if (std::fwrite(row.data(),1,width,file)!=width) return 1;
    }
    return std::fclose(file);
}
