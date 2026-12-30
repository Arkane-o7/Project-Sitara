#include "sitara/scalar.hpp"
#include "sitara/mechanics.hpp"

namespace sitara {

Quaternion Basis::rotation() const {
    // Pick the largest diagonal term for well-conditioned rotations near pi.
    const double trace = east.x+north.y+up.z;
    if (trace > 0)
        return Quaternion{1+trace,{north.z-up.y,up.x-east.z,east.y-north.x}}.unit();
    if (east.x >= north.y && east.x >= up.z)
        return Quaternion{north.z-up.y,{1+east.x-north.y-up.z,north.x+east.y,up.x+east.z}}.unit();
    if (north.y >= up.z)
        return Quaternion{up.x-east.z,{north.x+east.y,1-east.x+north.y-up.z,up.y+north.z}}.unit();
    return Quaternion{east.y-north.x,{up.x+east.z,up.y+north.z,1-east.x-north.y+up.z}}.unit();
}

Basis geographic(double latitude,double longitude) {
    const Vec3 east{-scalar::sin(longitude),scalar::cos(longitude),0};
    const Vec3 up = east.cross(Z)*scalar::cos(latitude)+Z*scalar::sin(latitude);
    return {east,up.cross(east),up};
}

Basis launchFrame(double seconds) {
    return geographic(data::latitude,data::longitude + spin.z*seconds);
}

Quaternion installation(const Basis& enu) {
    return (enu.rotation()*Quaternion::about(Z,data::rail_yaw)).unit();
}

Sun solar(double seconds) {
    // P05 and P06. Approximate equatorial coordinates of date in the
    // inertial axes fixed at the scenario's Greenwich meridian.
    constexpr double d0=(data::epoch-946728000.)/86400;
    constexpr double greenwich=(18.697375+24.065709824279*d0)*tau/24;
    const double days=d0+seconds/86400;
    const double anomaly=(357.529+.98560028*days)*rad;
    const double lon=(280.459+.98564736*days + 1.915*scalar::sin(anomaly) +
                      .020*scalar::sin(2*anomaly))*rad;
    const double tilt=(23.439-.00000036*days)*rad;
    const Vec3 equatorial{scalar::cos(lon),scalar::sin(lon)*scalar::cos(tilt),scalar::sin(lon)*scalar::sin(tilt)};
    return {Quaternion::about(Z,-greenwich).apply(equatorial),
            1.00014-.01671*scalar::cos(anomaly)-.00014*scalar::cos(2*anomaly)};
}

Vec3 attraction(Vec3 r,double j2) {
    const auto a = gravity(r,data::mu);
    if (j2 == 0) return a;
    const double inv = 1/r.dot(r);
    const double scale = 1.5*j2*data::radius*data::radius*inv;
    const double f = 5*r.z*r.z*inv;
    return a*(1+scale*(1-f)) + Z*(2*a.z*scale);
}

Attitude rotate(Attitude a,Vec3 inertia,Vec3 torque,double dt) {
    a = rk4(a,0,dt,[=](Attitude b,double) {
        const Vec3 moment = torque-b.rate.cross(product(inertia,b.rate));
        return Attitude{b.q*Quaternion{0,b.rate}*0.5,
                        {moment.x/inertia.x,moment.y/inertia.y,moment.z/inertia.z}};
    });
    a.q = a.q.unit();
    return a;
}

// Analytic integral of windAt at the chosen spherical layer, east and north.
Vec3 cloudDeck(double time,double surface,double height) {
    constexpr double omega=.041;
    const double offset=height*.0004;
    const double a=time*omega+offset;
    const double speed=surface*scalar::exp(-height/11000.);
    return {-speed*(time+.12*(scalar::cos(offset)-scalar::cos(a))/omega),
            speed*.21*(scalar::sin(.31*a)-scalar::sin(.31*offset))/(omega*.31),height};
}

Vec3 windAt(Vec3 point,double time,double surface) {
    const double h = std::max(0.,point.length()-data::radius);
    if (h > 100000 || surface == 0) return {};
    const auto east = Z.cross(point).unit();
    const auto north = point.unit().cross(east);
    const double t = time*0.041+h*0.0004;
    return (east*(-1-0.12*scalar::sin(t)) + north*(0.21*scalar::cos(0.31*t)))
        * (surface*scalar::exp(-h/11000));
}

Vec3 drag(Air air,Vec3 relative,double areaCd) {
    return relative*(-0.5*air.rho*areaCd*relative.length());
}

Mass aggregate(const Stores& stores,unsigned mask) {
    Mass out{};
    for (unsigned i=0;i<Count;i++) if (mask & (1u<<i)) {
        const double m = data::dry[i]+stores[i];
        out.kg += m;
        out.centre = out.centre + station(i)*m;
    }
    if (!mask) return out;
    out.centre = out.centre/out.kg;
    // Uniform cylinders. The symmetric booster pair keeps the products of
    // inertia zero. Never advance a half-staged asymmetric parent with this model.
    for (unsigned i=0;i<Count;i++) if (mask & (1u<<i)) {
        const double m = data::dry[i]+stores[i];
        const Vec3 s = station(i)-out.centre;
        const double r2 = data::radii[i]*data::radii[i];
        const double k = (3*r2+data::lengths[i]*data::lengths[i])/12;
        out.inertia = out.inertia + (Vec3{k,k,r2/2}+
            Vec3{1,1,1}*s.dot(s)-product(s,s))*m;
    }
    return out;
}

// Smooth, finite pulse. The integral is analytic so neither changing step
// size nor replaying a partial burn can create or drop propellant.
double ejectionRate(double age) {
    if (age<=0 || age>=data::ejection_span) return 0;
    const double u=age/data::ejection_span;
    return 6*u*(1-u)*data::ejection_load/data::ejection_span;
}

double ejectionSpent(double age) {
    const double u=std::clamp(age/data::ejection_span,0.,1.);
    return u*u*(3.-2.*u)*data::ejection_load;
}

MotorLoad ejection(unsigned part,double flow) {
    MotorLoad load{};
    if (part>HS2 || flow<=0) return load;
    const double inward=part==HS1?1.:-1.;
    const auto& p=data::ejection_mounts;
    const auto& a=data::ejection_angles;
    const double speed=g0*data::ejection_isp;
    for (int b:{0,3}) {
        const double share=b==0?data::ejection_share:1.-data::ejection_share;
        for (int j=-1;j<=1;j++) {
            const double az=a[0]+j*a[1];
            const Vec3 nozzle{inward*(p[b]+data::ejection_spacing*j),p[b+1],
                              p[b+2]-data::stations[part]};
            const Vec3 axis{inward*scalar::sin(az)*scalar::cos(a[2]),scalar::cos(az)*scalar::cos(a[2]),scalar::sin(a[2])};
            const Vec3 reaction=axis*(-speed*flow*share/3.);
            load.force=load.force+reaction;
            load.torque=load.torque+nozzle.cross(reaction);
        }
    }
    return load;
}

Split separate(const Rigid& body,const Stores& stores,unsigned parent,unsigned release,double kick) {
    Split result{};
    if ((parent & release) != release || !release || parent == release) return result;
    const auto mass = aggregate(stores,parent);
    const auto kept = aggregate(stores,parent & ~release);
    const auto shifted = [&](Vec3 centre) {
        const auto delta = centre-mass.centre;
        const auto& a = body.att;
        return Rigid{{body.s.r + a.q.apply(delta), body.s.v + a.q.apply(a.rate.cross(delta))},a};
    };
    Vec3 recoil{};
    result.pieces[result.count++] = {shifted(kept.centre),parent & ~release};
    for (unsigned i=0;i<Count;i++) if (release & (1u<<i)) {
        auto part = shifted(station(i));
        const auto direction = (station(i)-kept.centre).unit();
        const auto velocity = body.att.q.apply(direction*kick);
        part.s.v = part.s.v + velocity;
        result.pieces[result.count++] = {part,1u<<i};
        recoil = recoil - velocity*((data::dry[i]+stores[i])/mass.kg);
    }
    for (unsigned i=0;i<result.count;i++) {
        auto& v = result.pieces[i].body.s.v;
        v = v+recoil;
    }
    return result;
}

} // namespace sitara
