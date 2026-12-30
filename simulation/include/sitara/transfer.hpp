#pragma once
#include "egress.hpp"

namespace sitara {
// Display kinematics for a compressed, assisted handover. All coordinates
// are metres in the pressure vessel. The mass model owns the reference
// point, load share, switch times and order. No second animation clock.
struct TransferPose {
    Vec3 hip,knee;
    Quaternion back,thigh,boot;
};

inline double transferEase(double x,double a,double b) {
    const double u=std::clamp((x-a)/(b-a),0.,1.);
    return u*u*(3.-2.*u);
}

// Clearance envelope for an occupied centre couch. Stations along +Y,
// height relative to the hatch centre and joint pitches in degrees. Fit
// to the two exported suit tiers, reclined visor and inclined fascia. The
// worker lifts the knees first and dips the shoulders under the coaming.
// These are postures at measured distances, independent of clock or rate.
inline void clearCrewmate(double lift,Vec3& hip,double& back,double& thigh,double& boot) {
    struct Key {double y,z,back,thigh,boot;};
    constexpr Key curve[]={
        {0.,.121,12,-2,16},{.08,.126,14,2,16},{.16,.148,14,4,16},
        {.24,.178,10,8,20},{.32,.199,6,10,24},{.4,.238,-2,10,28},
        {.44,.262,-10,10,32},{.48,.264,-14,4,38},{.52,.269,-18,0,44},
        {.56,.254,-18,-4,40},{.60,.249,-18,-6,38},{.64,.227,-16,-6,36},
        {.76,.197,-16,-10,32},{.84,.17,-18,-12,28},{.88,.159,-18,-14,24},
        {.96,.111,-22,-18,18},{1.,.093,-20,-18,16},{1.08,.083,-18,-18,8},
        {1.16,.076,-16,-18,4},{1.28,.056,-12,-18,-2},{1.36,.056,-12,-16,-4},
        {1.52,.058,-12,-16,-4},{1.6,.031,-12,-12,-2},{1.72,.029,-12,-8,2},
        {1.85,.018,-8,-5,2},{2.15,0,0,0,0}};
    if(hip.y>=curve[std::size(curve)-1].y) return;
    unsigned n=1;
    while(hip.y>curve[n].y)++n;
    const auto a=curve[n-1],b=curve[n];
    const double u=std::clamp((hip.y-a.y)/(b.y-a.y),0.,1.);
    const double f=transferEase(lift,.52,1.);
    const auto adjust=[&](double& v,double from,double to) {
        v=std::lerp(v,std::lerp(from,to,u),f);
    };
    const auto z=data::exit_path[1];
    adjust(hip.z,z+a.z,z+b.z);
    adjust(back,a.back,b.back);
    adjust(thigh,a.thigh,b.thigh);
    adjust(boot,a.boot,b.boot);
}

inline TransferPose handover(const Egress& exit,unsigned index) {
    const auto& path=data::exit_path;
    const Vec3 seat=exit.seat(index);
    const Vec3 p=exit.position(index);
    const double rise=transferEase(p.z,seat.z,path[1]+.32);
    const double lift=p.y>seat.y+.000001?1.:rise;
    const double guide=transferEase(p.y,seat.y,path[0]);
    const double leave=transferEase(p.y,path[0]-.64,path[0]-.09);
    const double sit=transferEase(p.y,path[2],path[2]+.61);
    // The socket changes from the couch seat reference to the centre
    // of the transfer sling as it lifts clear of the head support.
    Vec3 hip=p+Vec3{0.,-.183*(1.-guide),.125*(1.-lift)-.201*lift*(1.-guide)};
    // The back reclines and the legs lengthen. Pivot the shins down only
    // after the heels have passed the sill. Turn up to meet the receiver.
    double spine=27.8*(1.-lift)+4.*lift*(1.-guide)-7.2*guide*(1.-leave)+75.5*sit;
    double lap=-27.*(1.-lift)-7.7*lift*(1.-leave)-6.*sit;
    double shin=22.*(1.-lift)+14.5*lift*(1.-leave)+
        85.*transferEase(p.y,data::exit_cross-.27,data::exit_cross-.01);
    if(index!=1 && exit.crew[1].outside<0 && lift>.52)
        clearCrewmate(lift,hip,spine,lap,shin);
    const auto back=Quaternion::about(X,spine*rad);
    const auto thigh=Quaternion::about(X,lap*rad);
    const auto boot=Quaternion::about(X,shin*rad);
    return {hip,hip+thigh.apply({0.,-.412,0.}),back,thigh,boot};
}

inline TransferPose floatingCrew(const CabinMotion& m) {
    const double u=m.lift()/m.height;
    const auto pitch=[&](double a,double b) {return Quaternion::about(X,std::lerp(a,b,u)*rad);};
    const auto thigh=pitch(-27.,-5.);
    return {m.hip,m.hip+thigh.apply({0.,-.412,0.}),pitch(27.8,15.),thigh,pitch(22.,15.)};
}

// The hand folds at a different height in each suit. Preserve the sleeve
// lengths from transfer_crew.py. Solve the triangle at rail height, then
// open the arms as the hips clear the armrests. The command and the
// physics tick own the motion, including stopping early and replay.
struct RailArm {
    Vec3 shoulder,elbow;
    Quaternion upper,lower;
};

inline RailArm railArm(const CabinMotion& m,double side) {
    const auto index=m.seat-1;
    const bool high=side==(index==0?-1.:1.);
    const Vec3 a{side*.201,.409,.034}, b{side*.221,.150,.051};
    const double open=transferEase(m.lift(),high?.150:.185,m.height);
    if(open==0.) return {a,b,{},{}};
    constexpr double wristY[]={.196,.208,.201};
    const Vec3 palm{side*.032,wristY[index]+(high?.038:-.046),high?.197:.192};
    const auto back=Quaternion::about(X,15.*rad);
    const auto slip=transferEase(m.speed,.015,.107);
    const auto lift=high?.0365:.038;
    // Each outer grip sits 60 mm outboard of its hip stop.
    // Allow for the palm-to-wrist offset when planting each hand. Ease
    // out before the gap so a moving arm never snaps to the next bar.
    const auto wrist=std::remainder(m.hip.x+side*.208,.68);
    const auto reach=(std::clamp(wrist,-.190,.190)-wrist)*
                     (1.-transferEase(std::abs(wrist),.272,.329))*(1.-slip);
    const auto end=back.back({side*.163+reach-.016*m.direction.x*slip,
                             .345-.030,38.687-m.grip().z-lift-.025*slip});
    const auto r=end-a;
    const auto axis=r.unit();
    const auto pole=back.back({side*.44,-1.,0.});
    const auto out=(pole-axis*axis.dot(pole)).unit();
    const double upper2=(b-a).dot(b-a), lower2=(palm-b).dot(palm-b);
    const double span=(r.dot(r)+upper2-lower2)/(2.*r.length());
    const auto bend=a+axis*span+out*std::sqrt(std::max(0.,upper2-span*span));
    const auto turn=[&](Vec3 from,Vec3 to) {
        const auto v=from.unit(), w=to.unit();
        const auto q=Quaternion{1.+v.dot(w),v.cross(w)}.unit();
        return (Quaternion{}*(1.-open)+q*open).unit();
    };
    const auto upper=turn(b-a,bend-a);
    return {a,a+upper.apply(b-a),upper,turn(palm-b,end-bend)};
}

// Local to the torso. The collar and upper arms remain on the suit.
// The egress clock drives the gesture, including pause and replay. All
// angles are illustrative and have no effect on forces or seat status.
struct ReceivingPose {
    Quaternion head,left,right;
};

inline ReceivingPose receiveCrew(const HandOver& crew,unsigned index,Tick tick) {
    if(crew.outside<0)return {};
    const double t=std::clamp(seconds(tick-crew.outside)/data::exit_time[6],0.,1.);
    const double sit=transferEase(t,.08,.42);
    const double look=transferEase(t,.24,.52);
    const double rest=transferEase(t,.64,.97);
    // Look down as the chair tilts, then towards the receiving party.
    constexpr double glance[]={19.,-18.,-7.};
    constexpr double finalYaw[]={17.,-12.,-5.};
    constexpr double finalPitch[]={-3.,5.,-4.};
    const double yaw=glance[index]*look+(finalYaw[index]-glance[index])*rest;
    const double nod=6.*(sit-look)+finalPitch[index]*rest;
    const auto head=Quaternion::about(Y,rad*yaw)*Quaternion::about(X,rad*nod);
    // Separate the gloves first. Drop the elbows' load only after the
    // chair is clear. Stagger the two wrists and the final resting angles.
    const auto arm=[&](double side,bool high) {
        const double delay=high?.07:0.;
        const double open=transferEase(t,.24+delay,.58+delay);
        const double settle=transferEase(t,.46+delay,.91+delay);
        // Joint limits fitted to both lap meshes, in degrees. Each arm
        // has its own rest angle because the crossed grip is asymmetric.
        struct Rest { double spread,drop; };
        constexpr Rest left[]={{22.,15.1},{19.,40.1},{20.,36.3}};
        constexpr Rest right[]={{25.,33.7},{16.,19.8},{21.,16.5}};
        const Rest fit=side>0?left[index]:right[index];
        return Quaternion::about(X,rad*fit.drop*settle)
              *Quaternion::about(Y,rad*side*fit.spread*open);
    };
    return {head,arm(1.,index!=0),arm(-1.,index==0)};
}

struct ChairPose {
    Vec3 base;
    Quaternion hinge;
};

inline ChairPose chair(const Egress& exit,unsigned index,Tick tick) {
    const auto& c=exit.crew[index];
    const auto span=ticks(data::exit_time[6]);
    const auto roll=c.start<0?span:std::max<Tick>(0,span-(tick-c.start));
    const auto base=c.outside<0?Egress::carriage(index,roll):exit.position(index);
    // Flatten the back during the approach. It raises with the occupant
    // only when the hips are over the pad and the feet are clear.
    const double tilt=75.5*rad*transferEase(base.y,data::exit_path[2],data::exit_path[2]+.61);
    return {base,Quaternion::about(X,tilt)};
}
} // namespace sitara
