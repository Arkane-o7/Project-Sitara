#include "sitara/scalar.hpp"
#include "sitara/rig.hpp"
#include "sitara/entry.hpp"
#ifdef SITARA_CLUSTER_TRIAL
#include "cluster.hpp"
#endif

namespace sitara {
namespace {
Vec3 relativeWind(State s,double world,const DescentAir& env) {
    return s.v-spin.cross(s.r)-windAt(s.r,world,env.wind);
}
Air layer(State s,const DescentAir& env) {
    return atmosphere(s.r.length()-data::radius,env.density);
}
State stationKeeping(State state,double interval) {
    const auto up=Quaternion::about(Z,spin.z*interval).apply(state.r.unit());
    const auto r=up*data::radius;
    return {r,spin.cross(r)};
}
}

Suspension Rig::forces(const Rigid& cm,Mass m,const ChuteNodes& points,double time,const DescentAir& env) const {
    Suspension result;
    const auto relative=relativeWind(cm.s,time,env);
    const auto local=layer(cm.s,env);
    const auto body=entryLoad(local,relative,cm.att.q,env.dragScale);
    // Low-speed separated flow. No commanded lift or artificial levelling.
    result.force=body.incident*body.drag;
    result.torque=entryTorque(body,cm.att,m.inertia,spin);
    std::array<unsigned,4> count{};
    std::array<Vec3,4> cluster{};
    for (unsigned i=0;i<fabric.size();++i) if (fabric[i].linked()) {
        const auto g=canopyGroup(i);
        ++count[g];
        cluster[g]=cluster[g]+fabric[i].spread;
    }
    // A point canopy has a moving centre of pressure. Air speed at the
    // capsule cannot stand in for air speed at an extracting bag.
    for (unsigned i=0;i<points.size();++i) if (active(i) && !landed[i]) {
        const auto& p=points[i];
        const auto air=layer(p,env);
        const auto v=relativeWind(p,time,env);
        auto force=Vec3{};
        if (i==coverNode) force=drag(air,v,data::cover_cda);
        else {
            const auto& c=fabric[i];
            const auto g=canopyGroup(i);
            const double fill=c.linked()?openingAt(i,time):c.fill;
            const double d=data::chute_size[g];
            const double effective=pi*.25*d*d*data::chute_cd[g]*fill;
            force=drag(air,v,std::max(.018,effective));
            if (count[g]>=2 && c.linked() && fill>0.) {
                // Illustrative side lift to resolve the cluster. Spread
                // about the live group centroid, even for two of three.
                const auto outward=c.spread-cluster[g]/count[g];
                const auto flow=v.unit();
                const auto lift=(outward-flow*outward.dot(flow)).unit();
                const double radius=d*data::chord_ratio[g]*std::sqrt(fill)/(2.*scalar::sin(pi/count[g]));
                const double sine=std::min(.48,1.05*radius/data::tether[g]);
                force=force+lift*(force.length()*sine/std::sqrt(1.-sine*sine));
#ifdef SITARA_CLUSTER_TRIAL
                if (g==Mains) {
                    const auto d=cluster::geometry(*this,cm,points,i,time);
                    force=cluster::clusterLoad(force,d.axis,d.turn,v,air.rho,fill);
                }
#endif
            }
        }
        result.accel[i]=attraction(p.r,env.j2)+force/weight(i);
    }
    for (unsigned i=0;i<fabric.size();++i) if (fabric[i].linked() && !landed[i]) {
        const auto g=canopyGroup(i);
        const auto anchor=root(i,cm,points);
        const auto separation=points[i].r-anchor.r;
        const auto line=separation.unit();
        const double extensionRate=(points[i].v-anchor.v).dot(line);
        const double tension=rigLine(data::tether[g],separation.length(),extensionRate,g);
        result.loads[i]=tension;
        if (tension<=0.) continue;
        const auto pull=line*tension;
        result.accel[i]=result.accel[i]-pull/weight(i);
        const int end=parent(i);
        if (end>=0) {
            result.accel[end]=result.accel[end]+pull/weight(end);
        } else {
            result.force=result.force+pull;
            result.torque=result.torque+cm.att.q.back((anchor.r-cm.s.r).cross(pull));
        }
    }
#ifdef SITARA_CLUSTER_TRIAL
    cluster::respond(*this,cm,points,time,env,result);
#endif
    return result;
}

void Rig::measure(const Rigid& cm,Mass m,Tick tick,const DescentAir& env) {
    const auto load=forces(cm,m,nodes,seconds(tick),env);
    force=load.force;
    moment=load.torque;
    peakG=std::max(peakG,force.length()/(g0*m.kg));
    double total=0.;
    for (unsigned i=0;i<fabric.size();++i) {
        auto& c=fabric[i];
        c.extension=c.linked()?(nodes[i].r-anchor(i,cm).r).length():0.;
        c.tension=load.loads[i];
        c.peak=std::max(c.peak,c.tension);
        if (parent(i)==-1) total+=c.tension;
    }
    peakTension=std::max(peakTension,total);
}

void Rig::advance(Rigid& cm,Mass m,Tick tick,const DescentAir& env,unsigned refinement) {
    integrate(cm,m,tick,env,refinement,true);
}

void Rig::integrate(Rigid& cm,Mass m,Tick tick,const DescentAir& env,unsigned refinement,bool carry) {
    // Use a common midpoint for all constraints and the resulting payload
    // moment. Release/failure commands always occur on the 20 Hz clock.
    // Resolve the short spring impulse as the line first comes taut.
    // Once fabric is inflating the same loads vary much more slowly.
    const bool snatch=std::any_of(fabric.begin(),fabric.end(),[tick](const Canopy& c) {
        return c.linked() && (c.stretch<0 || tick-c.stretch<ticks(.25));
    });
    const unsigned count=(snatch?40:10)*refinement;
    const double h=dt/count;
    for (unsigned j=0;j<count;++j) {
        const double time=seconds(tick)+j*h;
        const auto a=forces(cm,m,nodes,time,env);
        const auto stage=[&](State s,Vec3 acceleration) {return State{s.v,acceleration};};
        const auto first=stage(cm.s,attraction(cm.s.r,env.j2)+a.force/m.kg);
        const auto mid=carry?Rigid{cm.s+first*(.5*h),rotate(cm.att,m.inertia,a.torque,.5*h)}:cm;
        auto temp=nodes;
        for (unsigned i=0;i<nodes.size();++i) if (active(i) && !landed[i])
            temp[i]=nodes[i]+stage(nodes[i],a.accel[i])*(.5*h);
        const auto b=forces(mid,m,temp,time+.5*h,env);
        if (carry) {
            cm.s=cm.s+stage(mid.s,attraction(mid.s.r,env.j2)+b.force/m.kg)*h;
            cm.att=rotate(cm.att,m.inertia,b.torque,h);
            peakG=std::max(peakG,b.force.length()/(g0*m.kg));
        }
        double tetherN=0.;
        for (unsigned i=0;i<nodes.size();++i) if (active(i)) {
            if (i!=coverNode) {
                fabric[i].peak=std::max(fabric[i].peak,b.loads[i]);
                if (parent(i)==-1) tetherN+=b.loads[i];
                if (!carry) fabric[i].tension=b.loads[i];
            }
            if (landed[i]) nodes[i]=stationKeeping(nodes[i],h);
            else {
                nodes[i]=nodes[i]+stage(temp[i],b.accel[i])*h;
                if (carry && nodes[i].r.length()<=data::radius) {
                    landed[i]=true;
                    nodes[i]=stationKeeping(nodes[i],0.);
                }
            }
        }
        peakTension=std::max(peakTension,tetherN);
    }
}
} // namespace sitara
