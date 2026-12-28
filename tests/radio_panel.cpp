// Independent of engine headers. Check the exact geometry and controls used by the HUD.
#include "RadioPanel.h"
#include <cassert>
#include <cmath>
#include <initializer_list>
int main() {
    using namespace SitaraRadio;
    for (auto size : {FGrid(1280,720),FGrid(1920,1080),FGrid(1024,768),FGrid(2560,1080),FGrid(800,600)}) {
        for (auto key : {Flight,Change,Hall,Send,Auto,Shar,Kourou,Pause,Normal,Fast,Coast}) {
            double x=size.X+size.K*(key.X+key.W*.5);
            double y=size.Y+size.K*(key.Y+key.H*.5);
            assert(key.Contains(size,x,y) && !key.Contains(size,x+size.K*key.W,y));
            for (auto other : {Flight,Change,Hall,Send,Auto,Shar,Kourou,Pause,Normal,Fast,Coast}) {
                assert((key.X==other.X && key.Y==other.Y)==other.Contains(size,x,y));
            }
        }
    }
    assert(std::abs(SkyPoint(90,45).X-.5)<1e-9);
    assert(std::abs(SkyPoint(180,0).Y-1)<1e-9);
    assert(std::abs(SkyPoint(270,-35).X+1)<1e-9);
    assert(SkyPoint(360,90).Y==0);
    assert(Cycle(0,-1)==2 && Cycle(2,1)==0 && Cycle(2,-1)==1);
    for (auto step : {ECall::Idle,ECall::Queued,ECall::Uplink,ECall::Readback,
                     ECall::Stored,ECall::Downlink,ECall::Received}) {
        assert(CanSelect(step)==(step==ECall::Idle || step==ECall::Received));
        assert(Primary(step,true,false)==(CanSelect(step)?ECommand::Request:
            step==ECall::Queued?ECommand::Cancel:ECommand::None));
        assert(Primary(step,false,false)==ECommand::None);
        assert(Primary(step,false,true)==(step==ECall::Readback?ECommand::Reply:ECommand::None));
        assert(Progress(step,true)==(step==ECall::Idle?0:step==ECall::Queued?1:
            step==ECall::Uplink?2:step==ECall::Received?4:3));
    }
}
