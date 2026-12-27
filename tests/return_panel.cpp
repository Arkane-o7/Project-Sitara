#include "../desktop/Source/Sitara/Private/ReturnPanel.h"
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cstdio>

int main() {
    using namespace SitaraReturn;
    assert(Move(0,0,-1)==0 && Move(0,8,-1)==7 && Move(7,8,1)==0 && Move(7,2,0)==1);
    assert(Adjust(0,-1,-90,90,5)==-5 && Adjust(-90,-1,-90,90,5)==-90);
    assert(Adjust(359,1,0,359,1)==0 && Adjust(0,-1,0,359,1)==359);
    assert(std::abs(Adjust(1.4,-1,0,1.4,.1)-1.3)<1.e-7);
    assert(!std::signbit(Display(-0.,3)) && !std::signbit(Display(-.004,2)));
    assert(Display(-.006,2)==-.006 && Display(-.004,3)==-.004);
    for(int height:{540,720,1080,1600}) {
        for(double aspect:{4./3.,16./9.,21./9.}) {
            const int width=int(height*aspect);
            const FGrid grid(width,height);
            for(auto key:{FlightReport,FlightReplay,Back}) {
                const double x=grid.X+(key.X+.5*key.W)*grid.K;
                const double y=grid.Y+(key.Y+.5*key.H)*grid.K;
                assert(x>0 && y>0 && x<width && y<height);
                assert(FlightReport.Contains(grid,x,y)==(key.X==FlightReport.X));
                assert(FlightReplay.Contains(grid,x,y)==(key.X==FlightReplay.X));
                assert(Back.Contains(grid,x,y)==(key.X==Back.X));
            }
            for(int i=0;i<8;++i) {
                const auto box=Row(i);
                const double x=grid.X+(box.X+box.W*.5)*grid.K;
                const double y=grid.Y+(box.Y+box.H*.5)*grid.K;
                assert(x>0 && y>0 && x<width && y<height && box.Contains(grid,x,y));
                assert(!Back.Contains(grid,x,y) && !Minus.Contains(grid,x,y) && !Plus.Contains(grid,x,y));
                for(int j=0;j<8;++j) assert(Row(j).Contains(grid,x,y)==(i==j));
            }
        }
    }
    std::puts("Selection, heading wrap, bank, speed and 12 return panel layouts passed.");
}
