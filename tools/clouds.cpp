// Non-geographic fine detail. Repeat in longitude and reflect in latitude.
// A sphere here collapses whole rows to single values at each repeated pole.
// The separate historical mask supplies the global and regional coverage.
#include "field.hpp"
#include <cstdio>
#include <cstdint>
#include <array>

using namespace sitara;

namespace {
using namespace sitara::volume;
double clouds(Vec3 pos) {
    Vec3 broad=pos*6;
    Vec3 wind{field(broad,4),field(broad+Y*9,4),field(broad-X*5,4)};
    Vec3 d = pos + wind*.147;
    d.x+=.08*sin(7*d.z);
    double humidity=field(d*12,7)*.72+field(d*98,4)*.28;
    double layer = blend(std::clamp((humidity-.459)*4.2,0.,1.));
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
            row[i]=static_cast<unsigned char>(255*clouds({cos(l),sin(l),b}));
        }
        if (std::fwrite(row.data(),1,width,file)!=width) return 1;
    }
    return std::fclose(file);
}
