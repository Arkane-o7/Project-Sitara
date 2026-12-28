#include "../desktop/Source/Sitara/Private/GroundPanel.h"
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cstdio>
#include <initializer_list>

int main() {
    using namespace SitaraGround;
    static_assert(Drive(0.25,-1)==2 && Drive(.25,1)==3 && Drive(.5,-1)==2);
    static_assert(Drive(1.,1)==4 && Drive(1.,-1)==3 && Drive(.5,1)==4);
    static_assert(Pace(1.,-1)==1 && Pace(1.,1)==10 && Pace(10.,1)==1000);
    static_assert(Pace(1000.,1)==1000 && Pace(1000.,-1)==10 && Pace(10.,-1)==1);
    int count=0;
    for(int height:{540,576,720,1080,1600}) {
        for(double aspect:{4./3.,16./9.,21./9.}) {
            const int width=int(height*aspect);
            const FGrid g(width,height);
            for(const auto& box:Targets) {
                const double x=g.X+(box.X+.5*box.W)*g.K;
                const double y=g.Y+(box.Y+.5*box.H)*g.K;
                assert(g.X+box.X*g.K>=0 && g.Y+box.Y*g.K>=0);
                assert(g.X+(box.X+box.W)*g.K<=width && g.Y+(box.Y+box.H)*g.K<=height);
                for(const auto& other:Targets){
                    if(&other==&box) {assert(box.Contains(g,x,y));continue;}
                    assert(!other.Contains(g,x,y));
                    assert(box.X+box.W<=other.X || box.Y+box.H<=other.Y ||
                           other.X+other.W<=box.X || other.Y+other.H<=box.Y);
                }
                ++count;
            }
        }
    }
    std::printf("Controller steps and %d in-bounds ground targets at 15 sizes passed.\n",count);
}
