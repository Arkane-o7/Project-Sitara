#include "sitara/rig.hpp"
#include "sitara/sea.hpp"

namespace sitara {

void Rig::drift(Rigid& cm,Mass m,Tick end,const DescentAir& env,unsigned refinement,const SeaPatch& patch) {
    // Continue the same air and line model for all loose assemblies. In
    // particular the two small canopies still carry the separated cover.
    bool airborne=false;
    for(unsigned i=0;i<nodes.size();++i) if(active(i) && !landed[i]) airborne=true;
    if(airborne) {
        integrate(cm,m,end-1,env,refinement,false);
        inflate(cm,end);
    }
    const auto rotation=Quaternion::about(Z,spin.z*dt);
    for(unsigned i=0;i<nodes.size();++i) if(active(i)) {
        auto& node=nodes[i];
        if(landed[i]) {
            // The active air solver already applied Earth rotation.
            if(!airborne) node.r=rotation.apply(node.r);
            const auto water=patch.sample(node.r,seconds(end)).water;
            node.r=node.r+water*dt;
        } else if(node.r.length()>data::radius+3.) continue;
        const auto w=patch.sample(node.r,seconds(end));
        if(!landed[i] && w.clearance>0.) continue;
        landed[i]=true;
        node.r=w.up*(data::radius+w.level);
        node.v=spin.cross(node.r)+w.water;
        if(i<coverNode) fabric[i].fill=0.;
    }
    if(landed[coverNode]) for(unsigned i=0;i<firstDrogue;++i) if(fabric[i].linked()) {
        fabric[i].released=end;
        fabric[i].tension=0.;
    }
}

} // namespace sitara
