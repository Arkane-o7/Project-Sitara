#pragma once
// Experiment isolated to the cluster_response executable. Force terms are
// evaluated at the same midpoint state as the capsule and elastic risers.
#include "sitara/rig.hpp"
#include "sitara/scalar.hpp"

namespace sitara::cluster {
struct Rate {
    double value{},rate{};
};
struct Dome {
    Vec3 position{},velocity{},axis{},turn{};
    Rate rim{},depth{},opening{};
    double mass{};

    // Project an oblate canopy onto an outward unit vector. For a neighbour
    // at the same height the inner skirt gives the support point. A staggered
    // opening can put that point above the skirt, on the dome itself.
    Rate support(Vec3 n,Vec3 dn) const {
        const double c=std::clamp(n.dot(axis),-1.,1.);
        const double s=std::sqrt(std::max(0.,1.-c*c));
        const double dc=dn.dot(axis)+n.dot(turn);
        const double ds=s>1.e-7?-c*dc/s:0.;
        const double sn=scalar::sin(1.36),cs=scalar::cos(1.36);
        double width=1.,height=-.56;
        const double a=rim.value*s/sn,b=depth.value*c/(1.-cs);
        if (b>0. && a*cs<b*sn) {
            // At the maximum the angular derivative vanishes. The value
            // derivative therefore only depends on scale and attitude rates.
            const double scale=std::sqrt(a*a+b*b);
            width=a/(scale*sn);
            height=.44-(1.-b/scale)/(1.-cs);
        }
        return {width*rim.value*s+height*depth.value*c,
                width*(rim.rate*s+rim.value*ds)+height*(depth.rate*c+depth.value*dc)};
    }
};

inline Dome geometry(const Rig& rig,const Rigid& body,const ChuteNodes& points,unsigned i,double time) {
    const auto& node=points[i];
    const auto anchor=rig.anchor(i,body); // mains run to the CM
    const auto line=node.r-anchor.r;
    const auto axis=line.unit();
    const auto v=node.v-anchor.v;
    const auto turn=(v-axis*v.dot(axis))/std::max(.01,line.length());
    const double area=rig.openingAt(i,time);
    const double open=std::sqrt(area);
    constexpr double radius=.5*data::chute_size[Mains]*data::chord_ratio[Mains];
    // Differentiate the actual smooth reefing schedule in world seconds.
    constexpr double h=.0001;
    const double rate=(open>0. && area<1.)?
        (rig.openingAt(i,time+h)-rig.openingAt(i,time-h))/(4.*h*open):0.;
    const Rate rim{std::max(.14,open*radius),open*radius>.14?rate*radius:0.};
    const Rate height{.795*rim.value+.98*(1.-open)*(1.-open),
                      .795*rim.rate-1.96*(1.-open)*rate};
    return {node.r,node.v,axis,turn,rim,height,{open,rate},rig.weight(i)};
}

// Positive overlap of the pressure envelopes produces equal and opposite
// forces on the line of centres. During separation no damper pulls them back.
inline Vec3 reaction(const Dome& a,const Dome& b) {
    const auto delta=b.position-a.position;
    const double d=delta.length();
    if (d<1.e-7) return {};
    const auto n=delta/d;
    const auto dv=b.velocity-a.velocity;
    const double speed=dv.dot(n);
    const auto dn=(dv-n*speed)/d;
    const auto x=a.support(n,dn),y=b.support(-n,-dn);
    // The smooth section omits the radial gores, folds and displaced air.
    // These values are experimental. No measured Gaganyaan spring rate.
    constexpr double margin=.035;
    const double clearance=margin*(a.rim.value+b.rim.value);
    const double overlap=x.value+y.value+clearance-d;
    if (overlap<=0.) return {};
    const double closing=x.rate+y.rate+margin*(a.rim.rate+b.rim.rate)-speed;
    const double k=data::line_k[Mains];
    const double reduced=a.mass*b.mass/(a.mass+b.mass);
    // The pressure layer stiffens as the two skins approach. Continue at
    // the final tangent if compressed beyond the layer, to bound stiffness.
    const double q=std::min(1.,overlap/clearance);
    const double tangent=k*(1.+3.*q*q);
    const double spring=k*clearance*q*(1.+q*q)+tangent*std::max(0.,overlap-clearance);
    const double damper=2.*std::sqrt(tangent*reduced)*std::min(1.,4.*q);
    return n*(spring+damper*std::max(0.,closing));
}

// Integral of the oblate section from the skin mesh, without the small vent,
// inflated gore relief or external apparent mass. No air in the vehicle mass.
inline Rate enclosed(const Dome& d) {
    const double c=scalar::cos(1.36);
    constexpr double radius=.5*data::chute_size[Mains]*data::chord_ratio[Mains];
    const double scale=pi*radius*radius*(2.+c)/(3.*(1.+c));
    const double x=d.opening.value;
    return {scale*x*x*d.depth.value,scale*x*(x*d.depth.rate+2.*d.opening.rate*d.depth.value)};
}

// The air already has the local wind velocity when it joins the canopy.
// Its inertia affects the acceleration, while only the dry canopy has weight.
inline Vec3 entrain(Dome& d,const DescentAir& env,double time) {
    const double altitude=d.position.length()-data::radius;
    const auto air=atmosphere(altitude,env.density);
    const auto volume=enclosed(d);
    const double kg=volume.value*air.rho;
    const double upSpeed=d.position.unit().dot(d.velocity);
    // Hydrostatic density gradient in the lower troposphere for this trial.
    const double slope=-(g0/(8314.32/28.9644)-.0065)/air.kelvin;
    const double rate=volume.rate*air.rho+kg*slope*upSpeed;
    const auto relative=d.velocity-spin.cross(d.position)-windAt(d.position,time,env.wind);
    constexpr double dtWind=.01;
    const auto fieldRate=spin.cross(d.velocity)+
        (windAt(d.position+d.velocity*dtWind,time+dtWind,env.wind)-
         windAt(d.position-d.velocity*dtWind,time-dtWind,env.wind))/(2.*dtWind);
    d.mass+=kg;
    return fieldRate*kg-relative*rate;
}

// Nonzero trim in a cluster. Use the axial and normal response to the
// wind at each canopy, blending away from the small-incidence assumption.
inline Vec3 clusterLoad(Vec3 existing,Vec3 axis,Vec3 turn,Vec3 v,double rho,double fill) {
    if (fill<=data::reef_area[Mains] || v.dot(v)<1.e-10) return existing;
    const Vec3 flow=-v.unit();
    const double cosine=std::clamp(flow.dot(axis),-1.,1.);
    const double angle=scalar::acos(cosine);
    if (angle>=.8) return existing;
    // P51 coefficient shape, P52 nonzero cluster trim. The selected trim
    // and response time are sensitivity inputs, not measured Indian values.
    constexpr double trim=.35;
    const double ca=data::chute_cd[Mains]+.1*(trim-angle*angle/trim);
    const double cn=.2*angle*(angle*angle/(trim*trim)-1.);
    const Vec3 transverse=(flow-axis*cosine).unit();
    constexpr double d=data::chute_size[Mains];
    const double qS=.5*rho*v.dot(v)*(.25*pi*d*d*fill);
    constexpr double timeScale=1.2;
    const auto rate=turn-spin.cross(axis);
    // Limit the unsteady transverse term at large rotation rates so the
    // small-angle approximation cannot provide thrust into the wind.
    const double gain=std::min(timeScale,.5*ca/std::max(.01,rate.length()));
    const auto target=(axis*ca+transverse*cn+rate*gain)*qS;
    const double t=std::clamp((.8-angle)/.25,0.,1.);
    const double u=(fill-data::reef_area[Mains])/(1.-data::reef_area[Mains]);
    return existing+(target-existing)*(u*t*t*(3.-2.*t));
}

inline void respond(const Rig& rig,const Rigid& body,const ChuteNodes& points,
                    double time,const DescentAir& env,Suspension& result) {
    std::array<Dome,3> domes{};
    std::array<Vec3,3> forces{};
    for (unsigned i=firstMain;i<coverNode;++i) {
        if (!rig.fabric[i].linked() || rig.landed[i] || rig.openingAt(i,time)<.0001) continue;
        const auto k=i-firstMain;
        auto& d=domes[k];
        d=geometry(rig,body,points,i,time);
        forces[k]=entrain(d,env,time);
        for (unsigned j=0;j<k;++j) if (domes[j].mass>0.) {
            const auto f=reaction(domes[j],d);
            forces[k]=forces[k]+f;
            forces[j]=forces[j]-f;
        }
    }
    for (unsigned k=0;k<3;++k) if (domes[k].mass>0.) {
        auto& a=result.accel[firstMain+k];
        a=(a*rig.weight(firstMain+k)+forces[k])/domes[k].mass;
    }
}
} // namespace sitara::cluster
