#include "sitara/sea.hpp"

namespace sitara {

Vec3 floatStation(unsigned i) {
    const unsigned bank=i/3;
    const double a=(i%3+(bank?.5:0.))*tau/3.;
    return (X*std::cos(a)+Y*std::sin(a))*data::float_mount[2*bank]+
            Z*(data::stations[CM]+data::float_mount[2*bank+1]);
}
double floatRadius(unsigned i,double fill) {
    return std::cbrt(.75*data::float_volume[i/3]*std::clamp(fill,0.,1.)/pi);
}

WaterLoads waterLoads(const Rigid& body,const Mass& m,const SeaSample& wave,
                      const Fills& inflation,unsigned rings) {
    WaterLoads result;
    const auto& q=body.att.q;
    const auto gradient=q.back(wave.gradient);
    const auto vertical=q.back(wave.up);
    const auto normal=gradient.unit();
    const auto relative=q.back(body.s.v-spin.cross(body.s.r)-wave.water);
    const auto rate=body.att.rate-q.back(spin);
    const auto rho=data::salt_water;
    const auto depth=[&](Vec3 point) {return -wave.clearance-gradient.dot(point);};
    const auto add=[&](Vec3 point,Vec3 force) {
        result.force=result.force+force;
        result.moment=result.moment+point.cross(force);
    };
    // Pressure on a surface of revolution. Clip each straight generator at
    // the local plane. Two point Gauss integration is exact for the static
    // force and moment along it (linear head times radius times lever).
    rings=std::clamp(rings,8u,192u);
    const double dTheta=tau/rings;
    const auto cs=std::cos(dTheta),sn=std::sin(dTheta);
    Vec3 dir{std::cos(.5*dTheta),std::sin(.5*dTheta),0};
    for(unsigned i=0;i<rings;++i) {
        Vec3 p=Z*data::hull_z[0]-m.centre;
        double d=depth(p);
        for(unsigned j=1;j<data::hull_z.size();++j) {
            const auto next=Z*data::hull_z[j]+dir*data::hull_r[j]-m.centre;
            const auto d1=depth(next);
            if (d>0. || d1>0.) {
                const double dz=data::hull_z[j]-data::hull_z[j-1];
                const double r=data::hull_r[j-1],dr=data::hull_r[j]-r;
                const double length=std::sqrt(dz*dz+dr*dr);
                const auto out=(dir*dz-Z*dr)/length;
                const double start=d>0.?0.:d/(d-d1);
                const double stop=d1>0.?1.:d/(d-d1);
                const double span=.5*(stop-start),middle=start+span;
                const double incidence=std::max(0.,-normal.dot(out));
                const double gain=data::impact_gain*incidence*incidence*incidence*incidence;
                for(double node:{-.5773502691896258,.5773502691896258}) {
                    const double f=middle+span*node;
                    const auto arm=p+(next-p)*f;
                    const double head=d+f*(d1-d);
                    const double area=(r+dr*f)*length*dTheta*span;
                    const double displacement=-area*head;
                    result.volume+=displacement*out.dot(vertical);
                    // One-sided momentum flux against an entering panel plus
                    // a shallow, incidence-sensitive excess pressure. This is
                    // a rigid-body estimate, with no elastic shock prediction.
                    const auto velocity=relative+rate.cross(arm);
                    const double vn=velocity.dot(out);
                    const double speed=std::max(vn,0.);
                    const double wet=std::clamp(head/.01,0.,1.);
                    const double decay=1.+head/data::impact_depth;
                    const double cd=data::hydro_drag+gain/(decay*decay);
                    const auto shear=(velocity-out*vn)*(.018*velocity.length());
                    const auto dynamic=out*(cd*speed*speed)+shear;
                    add(arm,(out*(displacement*g0)-dynamic*(.5*area*wet))*rho);
                }
            }
            d=d1;
            p=next;
        }
        dir={dir.x*cs-dir.y*sn,dir.y*cs+dir.x*sn,0};
    }
    // Three pressurized envelopes per bank. The spherical cap volume
    // gives partial buoyancy and its line of action crosses the centre.
    for(unsigned i=0;i<inflation.size();++i) if(inflation[i]>0.) {
        const double r=floatRadius(i,inflation[i]);
        const auto arm=floatStation(i)-m.centre;
        const double h=std::clamp(r+depth(arm)/gradient.length(),0.,2*r);
        const double volume=pi*h*h*(r-h/3.);
        result.bags+=volume;
        const auto v=relative+rate.cross(arm);
        const double area=.75*volume/r;
        add(arm,(gradient*(g0*volume)-v*(.5*.55*area*v.length()))*rho);
    }
    result.force=q.apply(result.force);
    return result;
}
} // namespace sitara
