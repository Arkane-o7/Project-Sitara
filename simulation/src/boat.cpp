#include "sitara/scalar.hpp"
#include "sitara/recovery.hpp"

namespace sitara {
const char* name(BoatOrder mode) {
    switch(mode) {
        case BoatOrder::Berth: return "standby";
        case BoatOrder::Track: return "follow";
        case BoatOrder::Fix: return "fixed";
        case BoatOrder::Hold: return "hold";
        case BoatOrder::Recall: return "recall";
        case BoatOrder::Helm: return "manual";
        case BoatOrder::Search: return "search";
        case BoatOrder::Tow: return "tow";
    }
    return "unknown";
}

bool Boat::sight(Tick now) const {
    return local.valid() && now-local.measured<=ticks(data::boat_stable[2]);
}
Vec3 Boat::project(Tick now) const {
    if(!local.valid()) return {};
    return displace(local.up,drift*std::clamp(seconds(now-local.measured),0.,data::boat_stable[2]));
}
double Boat::range(Tick now) const {
    return sight(now)?seaRange(up,project(now)):-1.;
}

bool Boat::lineOfSight(Vec3 target,const SeaPatch& patch,double now,bool day) const {
    const auto& eye=data::boat_eye;
    const auto earth=Quaternion::about(Z,spin.z*now);
    const auto at=earth.apply(up);
    const double distance=seaRange(at,target.unit());
    const double range=eye[day?0:1]/(1.+.24*std::max(0.,patch.swell-1.));
    if(distance>range) return false;
    // The lookout sits just aft of the running datum. Keep the
    // measured water elevation separate from hull lift and trim.
    const double offset=data::boat_scale[2]*scalar::cos(trim)-.26*scalar::sin(trim);
    const auto a=at*(data::radius+level+heave+offset);
    const auto mark=target+target.unit()*eye[2];
    if(patch.sample(mark,now).clearance<=0.) return false;
    const auto ray=mark-a;
    const auto count=static_cast<int>(std::ceil(distance/2.5));
    for(int i=1;i<count;++i)
        if(patch.sample(a+ray*(double(i)/count),now).clearance<=0.) return false;
    return true;
}

void Boat::watch(Vec3 location,Tick now,bool inView,unsigned seed) {
    visible=inView;
    if(!visible) return;
    if(seen<0) seen=now;
    const auto axes=seaAxes(location);
    const double a=(seed%65213)*tau/65213.+seconds(now)*.34;
    const auto error=(axes.east*scalar::cos(a)+axes.north*scalar::sin(a))*data::boat_eye[3];
    const Vec3 observed=displace(location,error);
    if(sight(now) && now>local.measured) {
        const double span=seconds(now-local.measured);
        // Filter differences of sightings. Never copy CM velocity into
        // the helmsman's estimate, including after visual reacquisition.
        const auto v=(observed-local.up)*(data::radius/span);
        drift=drift+(v-drift)*(1.-scalar::exp(-span/1.8));
        drift=drift-observed*drift.dot(observed);
        drift=drift*(data::boat_motion[1]/std::max(data::boat_motion[1],drift.length()));
    } else drift={};
    local={observed,now,now,data::boat_eye[3],Source::Direct};
}

void Boat::propel(const SeaPatch& patch,double now,Vec3 command,Vec3 load,double step) {
    const auto earth=Quaternion::about(Z,spin.z*now);
    const auto sea=patch.sample(earth.apply(up*data::radius),now);
    auto tangent=[&](Vec3 v) {return v-up*up.dot(v);};
    const auto water=tangent(earth.back(sea.water));
    const auto current=tangent(patch.axes.east*patch.current.x+patch.axes.north*patch.current.y);
    const auto wanted=tangent(command)-current;
    // The hull sees oscillatory flow. Steering compensates mean set only.
    // Bounded yaw provides the orientation for anisotropic resistance.
    const auto relative=velocity-water;
    const double v=relative.length();
    const auto goalHeading=wanted.length()>.25?wanted.unit():heading;
    double angle=scalar::atan2(up.dot(heading.cross(goalHeading)),heading.dot(goalHeading));
    const double bound=std::min(data::boat_turn,2.1/std::max(1.,v));
    const double targetRate=std::clamp(1.6*angle,-bound,bound);
    turn+=std::clamp(targetRate-turn,-.48*step,.48*step);
    heading=Quaternion::about(up,turn*step).apply(heading);
    const auto side=up.cross(heading);
    const auto quadratic=[](double x) {return x*std::abs(x);};
    drag=heading*(-data::boat_drag[0]*quadratic(relative.dot(heading)))+
         side*(-data::boat_drag[1]*quadratic(relative.dot(side)));
    // Limited vectoring at low speed. At cruising speed, slow down for
    // turns. Apply the reaction of the tow independently of the drive.
    const double cap=data::boat_force;
    const double ordered=std::clamp(wanted.dot(heading),-1.6,limit);
    const double push=(ordered-velocity.dot(heading)+current.dot(heading))*kg/1.25+
                      data::boat_drag[0]*quadratic(ordered)-load.dot(heading);
    const double lateral=(tangent(command)-velocity).dot(side)*kg/1.15-load.dot(side);
    const double sideCap=cap*std::clamp(.65-v*.045,.2,.65);
    thrust=heading*std::clamp(push,-.58*cap,cap)+side*std::clamp(lateral,-sideCap,sideCap);
    thrust=thrust*(cap/std::max(cap,thrust.length()));
    const auto delta=(thrust+drag+tangent(load))*(step/kg);
    const auto mid=velocity+delta*.5;
    travel+=mid.length()*step;
    work+=std::max(0.,thrust.dot(mid-water))*step;
    up=displace(up,mid*step);
    velocity=tangent(velocity+delta);
    heading=tangent(heading).unit();
    surface(patch,now+step);
}

void Boat::surface(const SeaPatch& patch,double now) {
    const auto earth=Quaternion::about(Z,spin.z*now);
    const auto wave=patch.sample(earth.apply(up*data::radius),now);
    level=wave.level;
    normal=earth.back(wave.gradient).unit();
    // P49 figs. 4–5. Quasi-steady trim and rise of a dissimilar planing
    // hull. Scale by through-water surge, never speed over ground.
    surge=heading.dot(velocity-earth.back(wave.water));
    const auto length=data::boat_scale[0];
    const auto& grid=data::ride_froude;
    const double fr=std::clamp(surge/std::sqrt(length*g0),0.,grid.back());
    unsigned i=1;
    while(fr>grid[i])++i;
    const double t=(fr-grid[i-1])/(grid[i]-grid[i-1]);
    const auto sample=[&](const auto& a){return a[i-1]+t*(a[i]-a[i-1]);};
    trim=sample(data::ride_trim);
    heave=length*sample(data::ride_lift);
}

} // namespace sitara
