#include "sitara/scalar.hpp"
#include "sitara/sea.hpp"

namespace sitara {

Immersion advanceWater(Rigid& b,const Mass& m,const SeaPatch& patch,const Fills& inflation,
                       double world,double duration,double age,SurfaceForce external,
                       double wind,double j2,unsigned refinement,unsigned sectors,double collar) {
    Immersion state;
    const auto sample=[&](const Rigid& cm,double t) {
        const auto& s=cm.s;
        state.wave=patch.sample(s.r,t);
        state.hydro=waterLoads(cm,m,state.wave,inflation,sectors,collar);
        const auto airflow=s.v-spin.cross(s.r)-windAt(s.r,t,wind);
        // Approximate exposed area for windage. Water entry consumes most
        // of the silhouette and loose fabric no longer pulls the capsule.
        const double airArea=4.*std::clamp(1.-state.hydro.volume/18.,0.,1.);
        const auto air=drag(atmosphere(0.),airflow,airArea);
        const auto arm=Z*(data::stations[CM]+.5-m.centre.z);
        state.total.force=state.hydro.force+air+external.force;
        state.total.moment=state.hydro.moment+arm.cross(cm.att.q.back(air))+external.moment;
        state.peakG=std::max(state.peakG,state.total.force.length()/(m.kg*g0));
        return State{s.v,attraction(s.r,j2)+state.total.force/m.kg};
    };
    // Resolve the pressure peak as the shield enters. Once motion has
    // settled, keep at least one midpoint solve per 20 Hz simulation tick.
    const auto steps=(age<.75?40:age<3.?6:age<10.?2:1)*std::clamp(refinement,1u,8u);
    const double h=duration/steps;
    for(unsigned i=0;i<steps;++i) {
        const auto time=world+i*h;
        const auto ds=sample(b,time);
        const Rigid mid{b.s+ds*(.5*h),rotate(b.att,m.inertia,state.total.moment,.5*h)};
        const auto stage=sample(mid,time+.5*h);
        b.s=b.s+stage*h;
        b.att=rotate(b.att,m.inertia,state.total.moment,h);
    }
    sample(b,world+duration);
    state.tilt=scalar::acos(std::clamp(b.att.q.apply(Z).dot(state.wave.up),-1.,1.));
    return state;
}
} // namespace sitara
