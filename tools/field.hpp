#pragma once
#include "sitara/math.hpp"
#include <cstdint>

namespace sitara::volume {
inline double hash(int x, int y, int z) {
    uint32_t u = uint32_t(x)*1597334677u ^ uint32_t(y)*3812015801u ^ uint32_t(z)*2798796415u;
    u = (u ^ (u>>16))*0x7feb352du;
    u = (u ^ (u>>15))*0x846ca68bu;
    return double(u ^ (u>>16))/4294967295.0;
}
inline double blend(double t) { return t*t*(3-2*t); }
inline double noise(Vec3 p) {
    int x=int(std::floor(p.x)), y=int(std::floor(p.y)), z=int(std::floor(p.z));
    double u=blend(p.x-x),v=blend(p.y-y),w=blend(p.z-z);
    auto pair=[&](int j,int k){return std::lerp(hash(x,j,k),hash(x+1,j,k),u);};
    return std::lerp(std::lerp(pair(y,z),pair(y+1,z),v),
                     std::lerp(pair(y,z+1),pair(y+1,z+1),v),w);
}
inline double field(Vec3 p, int layers) {
    double sum=0, a=.54;
    for(int i=0;i<layers;++i) {
        sum += a*noise(p);
        p = Vec3{p.z-p.y*.33,p.x+p.z*.23,p.y+p.x*.1}*2.04 + Vec3{1,5,-3};
        a*=.51;
    }
    return sum;
}
} // namespace sitara::volume
