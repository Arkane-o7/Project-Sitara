#include "sitara/scalar.hpp"
#include "sitara/sea.hpp"

namespace sitara {

void SeaPatch::setOrigin(Vec3 position,double world) {
    const auto p=position.unit();
    const auto longitude=std::remainder(scalar::atan2(p.y,p.x)-spin.z*world,tau);
    axes=geographic(scalar::asin(std::clamp(p.z,-1.,1.)),longitude);
}

SeaSample SeaPatch::sample(Vec3 position,double world) const {
    const auto earth=Quaternion::about(Z,spin.z*world);
    const Vec3 fixed=earth.back(position),up=fixed.unit();
    const Vec3 local=axes.local(fixed-axes.up*data::radius);
    auto velocity=current;
    Vec3 slope{};
    double height=0.;
    for(unsigned i=0;i<data::wave_period.size();++i) {
        const double omega=tau/data::wave_period[i], k=omega*omega/g0;
        const auto d=data::wave_heading[i];
        const Vec3 axis{scalar::cos(d),scalar::sin(d),0};
        const double a=k*axis.dot(local)-omega*world+phase*(i+1)+i*2.4;
        const double h=data::wave_amplitude[i]*swell;
        const double crest=h*scalar::cos(a),change=h*scalar::sin(a);
        height+=crest;
        slope=slope-axis*(k*change);
        velocity=velocity+(axis*crest+Z*change)*omega;
    }
    // The horizontal sample coordinates use the tangent plane. Transport
    // the velocity and pressure gradient onto the local spherical frame.
    auto tangent=[&](Vec3 v) {
        const auto f=axes.east*v.x+axes.north*v.y;
        return f-up*f.dot(up);
    };
    auto flow=tangent(velocity)+up*velocity.z;
    auto normal=up-tangent(slope);
    if(gate.dot(gate)>.5) {
        const auto north=gate.cross(Z.cross(gate).unit());
        const double y=north.dot(fixed);
        const double span=data::well_sea[0]+data::well_sea[1];
        const double t=std::clamp((y+data::well_sea[1])/span,0.,1.);
        const double exposed=t*t*(3.-2.*t);
        const double derivative=6.*t*(1.-t)/span;
        // At the fixture the water moves only with drawdown. Preserve
        // the spatial derivative while attenuating the incoming waves.
        normal=up+(normal-up)*exposed-(north-up*up.dot(north))*((height+drawdown)*derivative);
        height=height*exposed-drawdown*(1.-exposed);
        flow=flow*exposed-up*(drainRate*(1.-exposed));
    }
    return {earth.apply(up),earth.apply(normal),earth.apply(flow),height,
            position.length()-data::radius-height};
}

HullContact hullContact(const Rigid& b,const Mass& m,const SeaSample& sea) {
    const auto normal=sea.gradient.unit();
    const auto local=b.att.q.back(sea.gradient);
    const auto dir=-Vec3{local.x,local.y,0}.unit();
    HullContact c;
    c.gap=1.e10;
    for(unsigned i=0;i<data::hull_z.size();++i) {
        const Vec3 p=dir*data::hull_r[i]+Z*data::hull_z[i]-m.centre;
        const double gap=sea.clearance+local.dot(p);
        if(gap<c.gap) {c.gap=gap;c.local=p;}
    }
    const auto relative=b.s.v-spin.cross(b.s.r)-sea.water;
    const auto angular=b.att.rate-b.att.q.back(spin);
    c.velocity=relative+b.att.q.apply(angular.cross(c.local));
    c.normalSpeed=-c.velocity.dot(normal);
    c.sideSpeed=(c.velocity+normal*c.normalSpeed).length();
    c.angle=scalar::acos(std::clamp(b.att.q.apply(Z).dot(normal),-1.,1.));
    return c;
}

} // namespace sitara
