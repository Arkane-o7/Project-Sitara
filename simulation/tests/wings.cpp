#include "sitara/wings.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define VERIFY(X) do { if (!(X)) { std::fprintf(stderr,"wing check failed at %d\n",__LINE__); std::exit(1); } } while(false)

int main(){
    double maxRadius=0,largestGap=0;
    const auto [root,z,pitch,step,width,height]=data::array_rig;
    constexpr int count=840;
    for (int frame=0;frame<=count;++frame) {
        const double deployed=double(frame)/count;
        const auto angle=opening(deployed);
        VERIFY(angle>=0 && angle<=tau/4);
        const auto tracking=(deployed-.5)*tau;
        const auto norm=Vec3{0,std::cos(tracking),std::sin(tracking)};
        const auto rig=panels(deployed,tracking);
        for (int side=0;side<2;++side) {
            const double s=side?1.:-1.;
            const auto* chain=&rig[6*side];
            auto tip=chain->transform({s*root,-pitch/2,z});
            VERIFY((chain->transform({s*root,0,z})-Vec3{s*root,0,z}).length()<1.e-12);
            for (int i=0;i<5;++i) {
                const auto& part=chain[1+i];
                const double t=i%2?-1.:1.;
                const double x=s*(root+(i+.5)*step);
                const auto start=part.transform({x-s*step/2,-t*pitch/2,z});
                largestGap=std::max(largestGap,(tip-start).length());
                VERIFY((tip-start).length()<1.e-12);
                tip=part.transform({x+s*step/2,t*pitch/2,z});
                VERIFY(std::abs((tip-start).length()-std::hypot(pitch,step))<1.e-12);
                const Vec3 cells=part.rotation.apply({-s*t,0,0});
                VERIFY(std::abs(cells.dot(norm)-std::sin(angle))<1.e-12);
                VERIFY(std::abs(part.rotation.norm2()-1.)<1.e-12);
                if (frame==count)VERIFY((cells-norm).length()<1.e-12);
                for (double dx:{-.014,.014})for (double y:{-width/2,width/2})for (double h:{-height/2,height/2}){
                    const auto corner=part.transform({x+dx,y,z+h});
                    VERIFY(corner.x*s>root);
                    if (frame==0)maxRadius=std::max(maxRadius,std::hypot(corner.x,corner.y));
                }
            }
        }
    }
    VERIFY(maxRadius<2.16);
    std::printf("841 poses, 2 drives, 10 leaves. Max joint error %.3g m. Board radius %.6f m.\n",largestGap,maxRadius);
}
