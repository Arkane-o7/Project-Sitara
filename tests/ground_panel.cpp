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
    // Recorded camera heights in centimetres before and after the replay jump.
    // The engine applies the new position as a delta from its current location.
    for(double target:{-1962.7269076305222,1398.0634927530828,-354.60325750203174,4165.}){
        const double end=LensCoordinate(target);
        assert(std::abs(end-target)<.0000005);
        for(double prior:{-170000.,-1962.7269076305222,0.,4165.,250000.}){
            const double start=LensCoordinate(prior);
            assert(start+(end-start)==end);
        }
    }
    int count=0;
    for(int height:{540,576,720,1080,1600}) {
        for(double aspect:{4./3.,16./9.,21./9.}) {
            const int width=int(height*aspect);
            const FGrid g(width,height);
            for (const double lens:{40.8,49.,52.,64.,72.,92.}) {
                for (const double ratio:{aspect,390./844.,320./568.}) {
                    for (const double zoom:{.62,1.,1.5}) {
                        const auto view=Projection(lens,zoom,ratio);
                        const double radians=std::acos(-1.)/180.;
                        const double vertical=2.*std::atan(std::tan(.5*view.Horizontal*radians)/ratio)/radians;
                        const double target=std::clamp(lens*zoom*std::clamp(.82/ratio,1.,1.42),12.,99.);
                        assert(std::abs(vertical-target)<1.e-10);
                        assert(std::abs(view.ShiftX-(ratio<.82?0.:.124))<1.e-9);
                        assert(std::abs(view.ShiftY-(ratio<.82?-.174:0.))<1.e-9);
                    }
                }
            }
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
    std::printf("Camera conversion, controller steps and %d in-bounds ground targets at 15 sizes passed.\n",count);
}
