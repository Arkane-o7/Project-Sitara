// Exercise precisely the hit boxes, selection and guards used by the viewport.
#include "GuidePanel.h"
#include <cassert>
#include <vector>

int main() {
    using namespace SitaraGuide;
    std::vector<FButtonRect> boxes={Flight,Camera,Experiment,Minus,Axis,Plus,Pause,Normal,Fast,Coast};
    for (int i=0;i<6;i++) {
        boxes.push_back(Tile(i));
        assert(Navigate(i,0,3)==i && Navigate(i,2,0)==i);
        assert((Navigate(i,1,0)^i)==1);
        assert(Navigate(Navigate(i,0,-1),0,1)==i);
    }
    assert(Navigate(0,0,-1)==4 && Navigate(4,1,1)==1);
    for (auto size : {FGrid(1280,720),FGrid(1920,1080),FGrid(1024,768),FGrid(2560,1080),FGrid(800,600)}) {
        for (auto key : boxes) {
            double x=size.X+size.K*(key.X+key.W*.5);
            double y=size.Y+size.K*(key.Y+key.H*.5);
            assert(key.X>=0 && key.X+key.W<=1152 && key.Y>=0 && key.Y+key.H<=624);
            assert(key.W*size.K>=27 && key.H*size.K>=24);
            assert(key.X+key.W<=360 || key.X>=792); // Clear centre and sight.
            assert(key.Contains(size,x,y) && !key.Contains(size,x+size.K*key.W,y));
            for (auto other : boxes)
                assert((key.X==other.X && key.Y==other.Y)==other.Contains(size,x,y));
        }
    }
    for (int i=0;i<6;i++) {
        assert(CommandAllowed(i,i,true,true,false)==false);
        assert(CommandAllowed(1,i,true,true,true)==false);
        assert(CommandAllowed(0,i,true,true,false)==(i!=0));
        assert(CommandAllowed(1,i,false,true,false)==(i==0));
        assert(CommandAllowed(1,i,true,false,false)==(i==0));
    }
}
