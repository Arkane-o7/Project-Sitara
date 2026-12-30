#include "sitara/scalar.hpp"
#include "sitara/pointing.hpp"

namespace sitara {
const char* name(Pointing mode) {
    switch (mode) {
    case Pointing::Drift:return "drift";
    case Pointing::Hold:return "hold";
    case Pointing::Track:return "track";
    case Pointing::Sun:return "sun";
    case Pointing::Window:return "window";
    case Pointing::Retro:return "retro";
    case Pointing::Shield:return "shield";
    case Pointing::Normal:return "normal";
    case Pointing::Antinormal:return "antinormal";
    }
    return "unknown";
}

Attitude aim(Pointing mode,State s,Vec3 sun,Quaternion hold) {
    if (mode==Pointing::Hold || mode==Pointing::Drift) return {hold,{}};
    const auto up=s.r.unit(),h=s.r.cross(s.v),normal=h.unit();
    if (mode==Pointing::Sun) {
        // Body +Y is the panel normal before hinge rotation. Keep the
        // hinge as close as possible to the orbit pole without facing the Sun.
        auto z=normal.cross(sun);
        if (z.length()<1.e-6) z=up.cross(sun);
        z=z.unit();
        return {Basis{sun.cross(z),sun,z}.rotation(),{}};
    }
    if (mode==Pointing::Normal || mode==Pointing::Antinormal) {
        // Turn a quarter-turn from Track, retaining radial +Y. The
        // velocity target follows the instantaneous orbital pole.
        const auto z=mode==Pointing::Normal?normal:-normal;
        const auto q=Basis{up.cross(z),up,z}.rotation();
        return {q,q.back(h/s.r.dot(s.r))};
    }
    const auto z=mode==Pointing::Retro?up.cross(normal):normal.cross(up);
    const auto x=mode==Pointing::Window?-up:normal;
    const auto q=Basis{x,z.cross(x),z}.rotation();
    return {q,q.back(h/s.r.dot(s.r))};
}

Vec3 gradient(Vec3 radialBody,Vec3 inertia) {
    // Earth term of the first-order gravity-gradient couple (P22, eq. 1).
    const double r2=radialBody.dot(radialBody);
    if (r2<1) return {};
    return radialBody.cross(product(inertia,radialBody))*(3*data::mu/(r2*r2*std::sqrt(r2)));
}

Misalignment difference(Attitude actual,Attitude wanted) {
    auto e=actual.q.inverse()*wanted.q;
    // q and -q represent the same orientation, including a half turn.
    // Resolve the tie deterministically when the scalar part is zero.
    if (e.w<0 || (e.w==0 && (e.u.x<0 || (e.u.x==0 && (e.u.y<0 || (e.u.y==0 && e.u.z<0))))))
        e=e*(-1);
    const auto angle=2*scalar::atan2(e.u.length(),e.w);
    return {e.u.unit()*angle,e.apply(wanted.rate)-actual.rate};
}

JetPulse jetCommand(Misalignment e,Vec3 j,double available,double interval,
                    bool crew,bool burning,Vec3 pilotRate) {
    if (available<=0 || interval<=0) return {};
    // Illustrative pulse allocation. Two opposed jets form each body
    // couple. The equal linear forces cancel. There is no main-engine thrust.
    const auto& a=crew?data::cm_arm:data::rcs_arm;
    const auto maximum=Vec3{a[0],a[1],a[2]}*(2.*data::rcs_force);
    const Vec3 acceleration{maximum.x/j.x,maximum.y/j.y,maximum.z/j.z};
    // While the service engines fire, a small persistent attitude error
    // integrates to a lateral impulse. Narrow the coast deadband for the
    // powered arc, preserving the same discrete jet impulse and limits.
    const double deadband=burning?data::powered_band:.18*rad;
    const auto approach=[deadband](double delta,double accel) {
        // A full tick of a jet pair cannot be made arbitrarily small.
        // Brake to a corridor around the target, then coast through it.
        // Rate errors large enough to brake still close the loop inside.
        const double turn=std::max(0.,std::abs(delta)-deadband);
        const double braking=std::sqrt(2.*.65*accel*turn);
        return std::copysign(std::min(.32*turn,braking),delta);
    };
    const Vec3 v{approach(e.angle.x,acceleration.x),
                 approach(e.angle.y,acceleration.y),
                 approach(e.angle.z,acceleration.z)};
    // A slewing target already contributes its rate to e.rate. Saturate
    // feedforward and error correction together, without clamping the
    // physical body rate or changing automatic tracking of moving targets.
    const auto command=v+pilotRate;
    const auto reference=command.length()>data::slew_rate?command.unit()*data::slew_rate:command;
    const auto needed=(reference-pilotRate)+e.rate;
    const auto fire=[interval,deadband](double rate,double accel,double angle,double closing) {
        const double bit=accel*interval;
        // Let a single-bit correction carry the axis back across the
        // allowed interval instead of immediately firing its opposite.
        if (std::abs(closing)<bit && (std::abs(angle)<deadband ||
                (std::abs(angle)<deadband*(.32/.18) && angle*closing<0))) return 0.;
        return std::abs(rate)>.62*bit?std::copysign(1.,rate):0.;
    };
    const Vec3 sign{fire(needed.x,acceleration.x,e.angle.x,e.rate.x),
                    fire(needed.y,acceleration.y,e.angle.y,e.rate.y),
                    fire(needed.z,acceleration.z,e.angle.z,e.rate.z)};
    const unsigned jets=2*static_cast<unsigned>(sign.dot(sign));
    if (!jets) return {};
    const double kg=jets*data::rcs_force*interval/(data::rcs_isp*g0);
    const double spent=std::min(available,kg);
    return {product(maximum,sign)*(spent/kg),jets,spent};
}

Sight window(State s,Attitude a,Vec3 sun,double world) {
    Sight point;
    const auto ray=a.q.apply(X);
    const auto nadir=-s.r.unit();
    point.angle=scalar::atan2(nadir.cross(ray).length(),nadir.dot(ray));
    point.rate=(a.rate-a.q.back(s.r.cross(s.v)/s.r.dot(s.r))).length();
    const double b=ray.dot(s.r);
    const double disc=b*b-(s.r.dot(s.r)-data::radius*data::radius);
    if (b>=0 || disc<0) return point;
    point.distance=-b-std::sqrt(disc);
    if (point.distance<0) return point;
    const auto ground=(s.r+ray*point.distance).unit();
    point.hit=true;
    point.lat=scalar::asin(std::clamp(ground.z,-1.,1.));
    point.lon=std::remainder(scalar::atan2(ground.y,ground.x)-spin.z*world,tau);
    point.elevation=scalar::asin(std::clamp(ground.dot(sun),-1.,1.));
    point.steady=point.angle<=data::observation_angle && point.rate<=data::observation_rate;
    point.daylight=point.elevation>=data::observation_sun;
    return point;
}
} // namespace sitara
