// Sixteen original masks. R is opacity, G is illumination, B is spare.
// Integrate layered density along the view with an estimated overhead key.
#include "field.hpp"
#include <cstdio>
#include <array>
using namespace sitara;
using namespace sitara::volume;
namespace {
constexpr int tile=128, side=tile*4;
double clamp(double x){return std::clamp(x,0.,1.);}
uint8_t byte(double x){return uint8_t(255.*clamp(x)+.5);}
std::array<uint8_t,3> sample(double x,double y,int i) {
    const double d=x*x+y*y;
    double opacity=0., light=1.;
    const Vec3 o{47.*i,12.3,6.*i};
    if(i<12){
        if(d>.945) return {};
        double sum=0;
        const Vec3 delta{.064,-.091,-.043};
        for(int j=0;j<22;j++){
            const Vec3 v{x,y,j/11.-1.};
            const double radius=v.dot(v);
            if(radius>.94)continue;
            const Vec3 p=v*3.1+o;
            const double vapour=field(p,6);
            const double rho=clamp((.476-radius+(vapour-.54)*1.87)*2.66);
            if(rho<=0) continue;
            const double exposed=clamp(.51+(vapour-field(p+delta,3)-.051)*3.1-.37*y);
            const double w=(1.-opacity)*(1.-std::exp(-.208*rho));
            sum+=w*(.22+.78*exposed);
            opacity+=w;
        }
        light=opacity>0?sum/opacity:.5;
        opacity*=clamp((.94-d)*5.);
    } else if(i==12 || i==13){
        const double grain=field(Vec3{x*4.,y*2.3,2.6}+o,5);
        opacity=clamp((.87-d+.32*(grain-.5))*1.85);
        light=.62+.42*grain;
    } else if(i==14){
        // Outside the disc both factors would turn negative and relight the corners.
        opacity=d<1.?clamp((std::exp(-d*4.)-.02)*(1-d)):0.;
    } else {
        const double jets=std::abs(std::cos(7.5*pi*x));
        opacity=clamp((1.-std::abs(x))*12.)*clamp((1.-std::abs(y))*3.)*(.52+.48*jets);
        light=.53+.39*jets;
    }
    return {byte(opacity),byte(light),0};
}
}
int main(int argc,char** argv){
    if(argc!=2)return 2;
    auto* file=std::fopen(argv[1],"wb");
    if(!file)return 1;
    std::array<uint8_t,3*side> row{};
    for(int y=0;y<side;++y) {
        for(int x=0;x<side;++x) {
            auto data=sample(2*(x%tile+.5)/tile-1.,2*(y%tile+.5)/tile-1.,x/tile+4*(y/tile));
            std::copy(data.begin(),data.end(),row.data()+x*3);
        }
        if(std::fwrite(row.data(),1,row.size(),file)!=row.size())return 1;
    }
    return std::fclose(file);
}
