#include "sitara/scalar.hpp"
#include "session.hpp"
#include "career.hpp"
#include "prep_scene.hpp"
#include "return_desk.hpp"
#include "yard_scene.hpp"
#include "yard_hoist.hpp"
#include "yard_panel.hpp"
#include "yard_views.hpp"
#include "sitara/audio.h"
#include "sitara/forecast.hpp"
#include "sitara/lunar.hpp"
#include "sitara/wings.hpp"
#include "sitara/transfer.hpp"
#include <charconv>
#include <optional>
#include <stdexcept>

using namespace sitara;
namespace {
// All quoted values are fixed identifiers from the compiled data pack.
// Locale-independent finite values only. Tick fields travel as decimal text.
struct Json {
    std::string out;
    Json() { out.reserve(4096); }
    void value(const char* s) { out+='"';out+=s;out+='"'; }
    void value(bool v) { out+=v?"true":"false"; }
    template<typename N> void value(N n) {
        if constexpr (std::is_floating_point_v<N>) {
            if (!std::isfinite(n)) throw std::domain_error("Non-finite state");
            // JSON readers disagree on -0. Canonicalize only at the wire.
            if (n==0) n=0;
        }
        char buf[64];
        auto c=std::to_chars(buf,buf+sizeof buf,n);
        if (c.ec!=std::errc{}) throw std::range_error("Numeric output");
        out.append(buf,c.ptr);
    }
    void value(Vec3 v) {
        out+='[';value(v.x);out+=',';value(v.y);out+=',';value(v.z);out+=']';
    }
    void value(Quaternion q) {
        out+='[';value(q.w);out+=',';value(q.u.x);out+=',';value(q.u.y);out+=',';value(q.u.z);out+=']';
    }
    void key(const char* name) {
        if (out.back()!='{') out+=',';
        value(name);
        out+=':';
    }
    template<class T> void put(const char* k,T val) { key(k);value(val); }
    void optional(const char* k,bool valid,double val) {
        key(k);
        if (valid) value(val); else out+="null";
    }
    void tick(const char* k,Tick n) {
        key(k);
        if (n<0) out+="null";
        else { out+='"';value(n);out+='"'; }
    }
    void body(const Rigid& b) {
        put("r",b.s.r); put("v",b.s.v); put("q",b.att.q); put("omega",b.att.rate);
    }
};

// Short fixed names also travel in the desktop library's display field.
// Keep the actual session phase unchanged for all users of SI_CHECKPOINTS.
constexpr const char* workName[]{
    "", "second booster", "liquid core", "cryogenic stage", "orbital module", "escape system",
    "bay doors", "pedestal lift", "backing out", "track change", "haul to pad", "anchoring",
    "withdrawal", "service lines", "core loading", "chilldown", "upper loading", "load checks",
    "ready to board"
};
static_assert(std::size(workName)==static_cast<unsigned>(Job::Complete)+1);

const char* beforeWork(const Boundary& edge) {
    if (edge.delegated) {
        if (edge.work==Job::Second) return "assembly";
        if (edge.work==Job::Doors) return "rollout";
        if (edge.work==Job::Connect) return "loading";
    }
    return workName[static_cast<unsigned>(edge.work)];
}

void writeTracking(Json& j,const Dynamics& d,Tick now,bool subscribed,bool canBias) {
    auto& s=j.out;
    const auto& receiver=d.track();
    const auto& p=receiver.last;
    const auto fix=[&](const GroundFix& w) {
        j.put("latitude",w.latitude);j.put("longitude",w.longitude);j.put("altitude",w.altitude);
    };
    unsigned mask=0;
    for (unsigned i=0;i<d.channels.size();++i) if (d.channels[i].last.tick>=0) mask|=1u<<i;
    j.key("tracking");s+='{';
    j.put("body",d.body);j.put("mask",mask);j.put("contact",receiver.contact);
    j.put("link",receiver.loss);j.put("fresh",receiver.fresh(now));
    j.put("limit",d.limit);j.put("speedLimit",d.speedLimit);j.put("canFlag",d.canFlag(now));
    j.put("canBias",canBias);
    j.key("flag");
    if (d.flag.at<0) s+="null";
    else {
        const auto& a=d.flag;
        s+='{';j.tick("at",a.at);j.tick("tick",a.source);j.tick("ack",a.ack);
        j.put("body",a.body);j.put("distance",a.distance);j.put("deltaV",a.deltaV);s+='}';
    }
    j.key("sample");
    if (p.tick<0) s+="null";
    else {
        const auto orbit=elements(p.state,data::mu,data::radius);
        s+='{';j.tick("tick",p.tick);j.tick("received",p.received);j.put("met",p.met);
        fix(p.ground);j.put("speed",p.state.v.length());j.put("powered",p.powered);
        j.put("perigee",orbit.periapsis);j.optional("apogee",orbit.bound,orbit.apoapsis);
        j.optional("period",orbit.bound,orbit.period);j.put("intersects",orbit.intersects);
        j.optional("inclination",orbit.planeDefined,orbit.inclination/rad);
        j.key("offset");
        const auto& a=p.offset;
        if (!a.compared) s+="null";
        else {
            s+='{';j.put("radial",a.radial);j.put("transverse",a.transverse);
            j.put("normal",a.normal);j.put("distance",a.distance);j.put("deltaV",a.deltaV);
            j.put("altitude",a.altitude);j.put("speed",a.speed);s+='}';
        }
        s+='}';
    }
    GroundFix end{};
    const std::string_view forecast=subscribed?d.project(now,end):"inactive";
    j.put("forecast",forecast.data());
    j.key("projection");
    if (forecast!="coast") s+="null";
    else { s+='{';j.tick("tick",p.tick+d.lookAhead);fix(end);s+='}'; }
    j.key("plot");s+='[';
    if (subscribed) for (const auto& point:d.plot) {
        if (now-point.tick>d.span+Network::cadence) continue;
        if (s.back()!='[') s+=',';
        s+='[';j.value(point.tick);
        const auto column=[&](double x) { s+=',';j.value(std::llround(x)); };
        column(point.ground.latitude*1.e6);column(point.ground.longitude*1.e6);
        column(point.ground.altitude*100.);column(point.state.v.length()*1000.);
        const auto& a=point.offset;
        if (a.compared) {
            column(a.radial*100.);column(a.transverse*100.);column(a.normal*100.);
            column(a.deltaV*1000.);
        }
        s+=']';
    }
    s+=']';s+='}';
}

void writeDesk(Json& j,const Desk& desk,const char* key="returnDesk") {
    auto& out=j.out;
    j.key(key);
    if(!desk.title) {out+="null";return;}
    out+='{';j.put("title",desk.title);j.put("note",desk.note);j.put("caution",desk.caution);
    j.key("meters");out+='[';
    for(unsigned i=0;i<desk.readings;++i) {
        if(i) out+=',';
        const auto& m=desk.meters[i];
        out+='{';j.put("label",m.label);j.optional("value",m.valid,m.value);
        j.put("unit",m.unit);j.put("decimals",m.decimals);out+='}';
    }
    out+=']';
    j.key("options");out+='[';
    for(unsigned i=0;i<desk.count;++i) {
        if(i) out+=',';
        const auto& opt=desk.options[i];
        out+='{';j.put("label",opt.label);j.put("action",opt.action);j.put("value",opt.value);
        j.put("enabled",opt.enabled);j.put("confirm",opt.confirm);j.put("min",opt.minimum);
        j.put("max",opt.maximum);j.put("step",opt.increment);out+='}';
    }
    out+="]}";
}

void pathSample(Json& j,double offset,Vec3 p,Vec3 foot) {
    if (j.out.back()!='[') j.out+=',';
    j.value(offset);
    for (double n:{p.x,p.y,p.z,foot.x,foot.y,foot.z}) { j.out+=',';j.value(n); }
}

std::optional<double> measuredBank(const Flight& f,Vec3 relative) {
    if(f.phase!=Phase::Entry) return {};
    const auto axis=-relative.unit();
    const auto horizontal=f.primary.s.r.unit().cross(relative.unit());
    const auto right=f.primary.att.q.apply(X);
    if(horizontal.length()<=1.e-5 || std::abs(right.dot(axis))>=.99999) return {};
    return scalar::atan2(right.dot(axis.cross(horizontal)),right.dot(horizontal));
}

void writeMiss(Json& j,const ReturnWindow& w,const Footpoint& p,bool visible=true) {
    j.key("miss");
    if(visible && w.valid() && w.fired>=0) {
        const auto goal=geographic(w.targetLat,w.targetLon).up;
        j.value(seaRange(geographic(p.lat,p.lon).up,goal));
    } else j.out+="null";
}

void writeLanding(Json& j,const ReturnWindow& w,const Arrival& a) {
    if(!a.valid()) {j.out+="null";return;}
    j.out+='{';
    j.put("latitude",a.site.lat/rad);j.put("longitude",a.site.lon/rad);
    j.put("seconds",a.duration);j.put("down",a.down);
    j.put("surface",a.site.chart.kind==SurfaceKind::Ocean?"ocean":"land");
    j.put("nearShore",a.site.chart.nearShore);
    writeMiss(j,w,a.site);
    j.out+='}';
}

void writePlane(Json& j,const PlaneChange& plane,double inclination,const Manoeuvre* burn=nullptr) {
    j.key("plane");j.out+='{';
    j.put("coast",plane.coast);j.put("inclination",inclination);j.put("tilt",plane.tilt);
    if (burn) {
        if (burn->running()) j.put("currentTilt",burn->actualPlane.tilt);
        j.optional("actualCoast",!burn->running(),burn->actualPlane.coast);
        j.optional("actualInclination",!burn->running(),burn->achieved.inclination);
        j.optional("actualTilt",!burn->running(),burn->actualPlane.tilt);
    }
    j.out+='}';
}

void writeManoeuvre(Json& j,const Flight& f,int duration,BurnAxis axis) {
    const auto p=f.previewManoeuvre(duration,axis);
    auto& s=j.out;
    s.reserve(38000);
    s+='{';
    j.tick("tick",f.tick); j.put("events",f.events.size()); j.put("model",data::checksum);
    j.put("gate",name(p.gate)); j.put("seconds",duration); j.put("limit",p.limit);
    j.put("floor",p.lowest); j.put("ceiling",p.highest);
    j.put("mainKg",p.mainKg); j.put("dv",p.dv);
    j.put("returnKg",p.returnKg); j.put("reserveKg",p.reserveKg);
    j.put("r",p.cutoff.r); j.put("v",p.cutoff.v);
    j.put("perigee",p.orbit.periapsis); j.put("apogee",p.orbit.apoapsis);
    if (axis==BurnAxis::Normal) writePlane(j,p.plane,p.orbit.inclination);
    j.put("coastPerigee",p.coast.periapsis); j.put("coastApogee",p.coast.apoapsis);
    auto body=Ballistic::from(f);
    body.kg-=p.mainKg;
    const double offset=std::abs(duration);
    const auto plan=forecast(p.cutoff,f.world()+offset,f.options.j2,body);
    j.key("path");s+='[';
    for (const auto& v:plan.path) pathSample(j,offset+v.offset,v.s.r,v.ground);
    s+="]}";
}

// In the map reply only, attach the selected return to the active
// vehicle. Never reuse a cancelled or missed window as today's plan.
void writeReturnPath(Json& j,const Flight& f) {
    const bool fired=f.home.start>=0;
    const bool armed=f.phase==Phase::Orbit && f.home.armed>=0;
    if (!fired && !armed && !f.schedule.pending()) return;
    const auto& p=fired || armed ? f.home.plan : f.schedule.plan;
    if (!p.valid || !p.arrival.valid() || p.track.samples.empty()) return;
    j.key("returnPath"); j.out+='{';
    j.put("source",fired?"burn":armed?"aim":"window");
    j.tick("at",p.at);
    j.put("split",p.split);
    j.key("path"); j.out+='[';
    for (const auto& v:p.track.samples)
        pathSample(j,v.offset,v.position,fixedAt(v.position,seconds(p.at)+v.offset).unit()*data::radius);
    j.out+="]}";
}

void writePlan(Json& j,const ReturnPlan& plan) {
    auto& s=j.out;
    j.key("plan");
    if (!plan.valid) s+="null";
    else {
        s+='{';
        j.tick("at",plan.at);j.put("burn",plan.burn);j.put("mainKg",plan.mainKg);
        j.put("dv",plan.dv);j.put("flight",plan.flight);j.put("gammaDeg",plan.gamma/rad);
        j.put("latitude",plan.lat/rad);j.put("longitude",plan.lon/rad);j.put("speed",plan.speed);
        const auto& a=plan.arrival;
        j.key("nominalLanding");
        if(!a.valid()) s+="null";
        else {
            s+='{';
            j.put("latitude",a.site.lat/rad);j.put("longitude",a.site.lon/rad);
            j.put("surface",a.site.chart.kind==SurfaceKind::Ocean?"ocean":"land");
            j.put("nearShore",a.site.chart.nearShore);j.put("level",a.site.level);
            j.put("afterBurn",plan.flight+a.duration);j.put("toCover",a.cover);
            j.put("down",a.down);
            s+='}';
        }
        s+='}';
    }
}

void writeWell(Json& j,const Flight& f) {
    const auto& w=f.well;
    auto& out=j.out;
    j.key("well");out+='{';
    unsigned mask=0;
    for(unsigned i=1;i<=6;++i) if(f.mayWell(i)) mask|=1u<<(i-1);
    j.put("allowed",mask);j.put("moving",w.moving);
    j.tick("start",w.start);j.tick("clear",w.clear);j.tick("begin",w.begin);j.tick("ease",w.brake);
    j.tick("entered",w.entered);j.tick("ready",w.ready);j.tick("secured",w.latch);
    j.tick("closing",w.closing);j.tick("closed",w.closed);j.tick("drain",w.drain);
    j.tick("bearing",w.resting);j.tick("dry",w.dry);
    j.put("length",data::well_scale[0]);j.put("width",data::well_scale[1]);j.put("height",data::well_scale[2]);
    j.put("fixture",data::well_lane[0]);j.put("gate",w.gateFraction);j.put("depth",w.depth);
    j.put("pumped",w.pumped);j.put("available",w.volume);j.put("support",w.support);
    j.put("peak",w.peak);
    j.optional("tightest",w.tightest<100.,w.tightest);
    j.key("local");
    if(w.active()) j.value(w.local); else out+="null";
    j.key("velocity");
    if(w.active()) j.value(w.velocity); else out+="null";
    j.key("lines");out+='[';
    for(unsigned i=0;i<w.lines.size();++i) {
        const auto& l=w.lines[i];
        if(l.length==0.) continue;
        if(out.back()!='[') out+=',';
        out+='{';
        j.put("index",i);j.put("eye",l.eye);j.put("bridle",l.bridle);
        j.put("force",l.force);j.put("reaction",l.reaction);j.put("length",l.length);
        j.put("rest",l.rest);j.put("speed",l.speed);j.put("tension",l.tension);
        j.put("capacity",data::well_limit[i?1:0]);
        out+='}';
    }
    out+="]}";
}

void writeExit(Json& j,const Flight& f) {
    auto& out=j.out;
    j.key("egress");
    if(f.well.dry<0) {out+="null";return;}
    const auto& e=f.egress;
    const auto& h=f.habitat;
    out+='{';
    unsigned mask=0;
    for(unsigned i=1;i<=5;++i) if(f.mayExit(i)) mask|=1u<<(i-1);
    const auto& p=data::exit_port;
    const auto air=f.deckAir();
    const double dp=h.totalPa()-air.pressure;
    j.put("allowed",mask);j.put("active",e.active);j.put("received",e.received);
    j.put("difference",dp);j.put("outsidePa",air.pressure);j.put("limitPa",data::exit_limit);
    j.put("force",dp*(p[0]+p[1])*.5*p[2]);j.put("flow",e.flow);
    j.put("balanceSeconds",seconds(e.steady));j.put("requiredSeconds",data::exit_time[0]);
    j.tick("valve",e.valve);j.tick("balanced",e.balanced);j.tick("opening",e.opening);j.tick("open",e.open);
    j.put("travel",e.travel);j.put("unitKg",data::exit_mass[0]+data::exit_mass[1]);
    j.put("port",Vec3{0.,data::exit_path[0],data::exit_path[1]});
    j.key("exchangeKg");out+='[';
    for(double kg:h.exchanged) {if(out.back()!='[') out+=',';j.value(kg);}
    out+=']';
    j.key("crew");out+='[';
    for(unsigned i=0;i<3;++i) {
        if(i) out+=',';
        const auto& c=e.crew[i];
        out+='{';
        j.put("seat",i+1);j.put("position",e.position(i));j.put("onCapsule",c.weight);
        j.tick("start",c.start);j.tick("released",c.released);j.tick("outside",c.outside);j.tick("aboard",c.aboard);
        j.put("activity",c.aboard>=0?"aboard":c.outside>=0?"receiving":c.start<0?
              (c.released<0?"seated":"ready"):c.released<0?"unfastening":c.weight<1.?"crossing":"assisted");
        out+='}';
    }
    out+="]}";
}

// The resting, floating and extraction poses share the same joint chain.
// A free occupant replaces just their own seated mesh.
template<class Emit>
void seatedCrew(const Egress& exit,Tick tick,Emit emit,const CabinMotion* mover=nullptr) {
    for(unsigned i=0;i<exit.crew.size();++i) {
        if(mover && mover->seat!=i+1) continue;
        const auto person=mover?floatingCrew(*mover):handover(exit,i);
        const auto part=[&](const char* key,Vec3 p,Quaternion q) {
            crewPart(emit,i,key,p,q);
        };
        part("Suit",person.hip,person.back);
        pairedLegs(part,person.hip,person.thigh,person.boot);
        const auto settle=receiveCrew(exit.crew[i],i,tick);
        const auto joint=[&](const char* key,Vec3 pivot,Quaternion local) {
            part(key,person.hip+person.back.apply(pivot),person.back*local);
        };
        joint("Head",{0.,.659,.029},settle.head);
        if(mover) {
            const auto left=railArm(*mover,1.);
            const auto right=railArm(*mover,-1.);
            joint("ForeL",left.elbow,left.lower);
            joint("ForeR",right.elbow,right.lower);
            joint("UpperL",left.shoulder,left.upper);
            joint("UpperR",right.shoulder,right.upper);
            continue;
        }
        joint("ForeL",{.221,.15,.051},settle.left);
        joint("ForeR",{-.221,.15,.051},settle.right);
        joint("UpperL",{.201,.409,.034},{});
        joint("UpperR",{-.201,.409,.034},{});
    }
}

void writePose(Json& j,const char* id,Vec3 p,Quaternion q) {
    if(j.out.back()!='[')j.out+=',';
    j.out+='{';j.put("id",id);j.put("r",p);j.put("q",q);j.out+='}';
}

// Positions for the renderers, in the same ECI metres and Hamilton
// rotations as the capsule. A force sample spans an integration interval.
// Re-evaluate its visible endpoints at the frame time without touching it.
void writeSurfaceView(Json& j,const Flight& f) {
    auto& out=j.out;
    j.key("view");
    if(f.sea.touch<0) {out+="null";return;}
    const auto& b=f.rescue.boat;
    const auto& t=f.rescue.tow;
    const auto& w=f.well;
    const auto now=f.world();
    const auto rotation=Quaternion::about(Z,spin.z*now);
    const auto& body=f.primary;
    const auto mass=f.bodyMass();
    const auto direction=[](Vec3 up,Vec3 ahead) {
        auto side=ahead.cross(up);
        if(side.dot(side)<1.e-14)side=seaAxes(up).east;
        side=side.unit();
        return Basis{side,up.cross(side),up}.rotation();
    };
    out+='{';
    j.key("poses");out+='[';
    const auto pose=[&](const char* id,Vec3 p,Quaternion q) { writePose(j,id,p,q); };
    Vec3 boat{},eye{};
    if(b.out()) {
        const auto attitude=rotation*direction(b.normal,b.heading)*Quaternion::about(X,b.trim);
        // Retain the exact load eye while the hull follows the slope.
        eye=rotation.apply(b.up*(data::radius+b.eyeHeight()));
        boat=eye-attitude.apply(Z*.48);
        pose("REC.Boat",boat,attitude);
        if(t.inWater()==0.)pose("REC.Diver",boat,attitude);
        else {
            const auto surface=rotation.apply(t.swimmer*data::radius);
            const auto wave=f.sea.patch.sample(surface,now);
            const auto normal=wave.gradient.unit();
            // Estimated gestures use event ages, never mutable renderer history.
            // Rise after contact. Pivot in place before resuming the return stroke.
            const auto ease=[&](Tick event,double delay,double span) {
                if(event<0) return 0.;
                const double u=std::clamp((seconds(f.tick-event)-delay)/span,0.,1.);
                return u*u*(3.-2.*u);
            };
            const double tread=ease(t.met,0.,1.35)*(1.-ease(t.secured,.75,1.35));
            auto forward=direction(normal,body.s.r-surface);
            if(t.secured>=0) {
                const auto home=direction(normal,boat-surface);
                const double turn=ease(t.secured,0.,2.1);
                if(turn==1.)forward=home;
                else {
                    // The boat is behind the swimmer. Measure the residual
                    // from aft so wave motion through 180° cannot swap sides.
                    const auto bow=forward.back(home.apply(Y));
                    const double yaw=pi+scalar::atan2(bow.x,-bow.y);
                    forward=forward*Quaternion::about(Z,yaw*turn);
                }
            }
            const double stroke=scalar::sin(t.travel*5.1);
            const double pitch=(-.86+.062*stroke)*(1.-tread)-.16*tread;
            const auto q=forward*Quaternion::about(X,pitch)*
                         Quaternion::about(Y,stroke*.145*(1.-tread));
            const auto mask=q.apply({0.,.197,.208});
            const auto height=surface.unit()*wave.level+normal*(.16+.017*stroke-mask.dot(normal));
            pose("REC.Swimmer",surface+height,q);
        }
    }
    // The route origin describes the centre of the stern at water level.
    // The fixed recovery heading is south. Thus starboard is west and
    // the winch solver's negative north coordinates are positive ahead.
    const auto upright=w.active()?w.gate:f.rescue.ship.at(f.tick);
    const bool assigned=upright.dot(upright)>.5;
    const auto axes=seaAxes(assigned?upright:Z);
    const auto stern=rotation.apply(upright*data::radius);
    const auto ship=assigned?rotation*Basis{-axes.east,-axes.north,upright}.rotation():Quaternion{};
    const auto aboard=[&](Vec3 here){return stern+ship.apply(here);};
    const auto port=[&](Vec3 local){return body.s.r+body.att.q.apply(local-mass.centre);};
    const auto& exit=f.egress;
    const auto& path=data::exit_path;
    const auto head=port({0.,0.,path[1]});
    if(assigned) {
        pose("REC.Ship",stern,ship);
        pose("REC.Gate",aboard({0.,0.,-data::well_depth}),
             ship*Quaternion::about(X,(1.-w.gateFraction)*90.*rad));
        const double shoe=data::well_fixture[0]-data::well_depth-w.support/data::well_spring[0];
        pose("REC.Bed",aboard({0.,data::well_lane[0],shoe}),ship);
        if(w.drain>=0 && w.depth<.28) {
            const auto up=ship.apply(Z);
            const auto landing=direction(up,body.att.q.apply(Y));
            // Even across the well the steps must clear the wall buffers.
            const double distance=.65*transferEase(w.depth,.008,.28);
            const auto deck=head-up*(up.dot(head-stern)+data::well_depth);
            const auto root=deck+landing.apply(Y*distance);
            pose("REC.Landing",root,landing);
            constexpr const char* chairs[][2]={{"REC.Chair1","REC.Back1"},
                {"REC.Chair2","REC.Back2"},{"REC.Chair3","REC.Back3"}};
            for(unsigned i=0;i<exit.crew.size();++i) {
                const auto rig=chair(exit,i,f.tick);
                const auto at=root+landing.apply({rig.base.x,rig.base.y,2.027});
                pose(chairs[i][0],at,landing);
                pose(chairs[i][1],at,landing*rig.hinge);
            }
        }
        if(w.dry>=0) {
            seatedCrew(exit,f.tick,[&](const char* key,Vec3 p,Quaternion q) {
                pose(key,port(p),body.att.q*q);
            });
        }
    }
    out+=']';
    j.put("collarZ",data::stations[CM]+data::buoy_ring[2]-mass.centre.z);
    j.key("lines");out+='[';
    const auto span=[&](Vec3 anchor,double rest) {
        const auto link=cable(body,mass,anchor,spin.cross(anchor),0.);
        if(out.back()!='[')out+=',';
        out+='{';
        j.put("eye",anchor);j.put("bridle",link.bridle);j.put("rest",rest);
        out+='}';
    };
    if(b.out() && t.deployed()) span(eye,data::tow_length);
    for(unsigned i=0;i<w.lines.size();++i)
        if(w.lines[i].length>0.) span(w.fairlead(i,now),w.lines[i].rest);
    out+=']';
    j.key("shot");
    if(w.active()) {
        out+='{';
        if(w.dry>=0) {
            // The last approach is in ship axes. Relocate the camera to
            // the actual side opening once the footing is dry. Yaw on
            // the water can put it on either side of the recovery vessel.
            const bool done=exit.received==7;
            j.put("subject","egress");
            j.put("centre",head+body.att.q.apply(done?Vec3{0.,3.96,.18}:Vec3{0.,2.28,.065}));
            j.put("direction",body.att.q.apply((done?Vec3{-.743,-.606,.31}:Vec3{-.904,.228,.445}).unit()));
            j.put("width",done?4.58:5.47);
        }
        else if(w.closing>=0 && w.drain<0) {
            // Cut to a reverse angle down the well during closure. The
            // door is only visible from here after the boat has cleared.
            j.put("subject","gate");
            j.put("centre",aboard({0.,.08,1.13}));
            j.put("direction",ship.apply(Vec3{.211,.977,.104}.unit()));
            j.put("width",15.17);
        } else {
            const double a=std::clamp((w.local.y+2.)/33.,0.,1.);
            const double sea=a*a*(3.-2.*a);
            j.put("subject","well");
            j.put("centre",body.s.r+ship.apply({-.04,sea*3.78,.49+1.02*sea}));
            j.put("direction",ship.apply(Vec3{-.427+.314*sea,-.904-.083*sea,.184-.097*sea}.unit()));
            j.put("width",10.28+sea*11.5);
        }
        out+='}';
    }
    else if(!b.out())out+="null";
    else {
        // Follow the boat. Widen to include the CM only after the local
        // observer acquires it. No pointing from hidden search coordinates.
        const Vec3 radial=rotation.apply(b.up);
        const auto heading=rotation.apply(b.heading);
        const auto delta=body.s.r-boat;
        const double range=delta.length();
        const auto u=std::clamp((43.-range)/16.,0.,1.);
        const double together=b.sight(f.tick)?u*u*(3.-2.*u):0.;
        const auto cross=delta.cross(radial).unit();
        const auto behind=heading.cross(radial)*.68-heading*.74;
        // Keep the capsule screen right even as the helmsman swings
        // round to make the tow. Never change shoulders on a heading sign.
        const auto horizontal=(behind*(1.-together)+cross*together).unit();
        const auto view=(horizontal+radial*(.27+.14*together)).unit();
        out+='{';
        j.put("subject","boat");
        j.put("centre",boat+radial*.64+delta*(.49*together));
        j.put("direction",view);
        j.put("width",11.3+together*1.46*std::max(0.,range-2.));
        out+='}';
    }
    out+='}';
}

// North-up range plot (USGS Bulletin 1532, p. 184). The only positions
// are the ship's own, the response boat's, the received location and any
// separately retained assignment. No flight-body position enters this view.
void writeSearchPlot(Json& j,const Recovery& r,Tick now,Vec3 origin) {
    const auto axes=seaAxes(origin);
    const auto best=r.latest(now);
    const auto& b=r.boat;
    const auto& period=data::aid_period;
    const bool held=(best.source==Source::Radio && now-best.received>=ticks(period[1])) ||
                    (best.source==Source::Flash && now-best.received>=ticks(period[2])) ||
                    (best.source==Source::Direct && !b.visible);
    auto& out=j.out;
    out+='{';
    j.put("held",held);
    double extent=0.;
    const auto point=[&](const char* key,bool known,Vec3 location,double radius=0.) {
        j.key(key);
        if (!known) {out+="null";return;}
        const auto offset=towards(origin,location)*seaRange(origin,location);
        const double east=offset.dot(axes.east),north=offset.dot(axes.north);
        extent=std::max(extent,std::max(std::abs(east),std::abs(north))+radius);
        out+='{';j.put("east",east);j.put("north",north);out+='}';
    };
    point("fix",best.valid(),best.up,best.valid()?best.uncertainty(now):0.);
    point("boat",b.out(),b.up);
    j.optional("boatToFix",b.out()&&best.valid(),b.out()&&best.valid()?seaRange(b.up,best.up):0.);
    point("target",b.order==BoatOrder::Fix && b.assigned.valid(),b.assigned.up);
    // Four intervals per side. Reframe in 1, 2, 5 steps to keep the
    // instrument steady while a new observation reduces the search area.
    double step=1.;
    for(double unit=1.;4.*step<extent;unit*=10.) {
        step=4.*unit>=extent?unit:8.*unit>=extent?2.*unit:5.*unit;
    }
    j.put("step",step);
    out+='}';
}

void writeRecovery(Json& j,const Flight& f) {
    const auto& r=f.rescue;
    const auto& vessel=r.ship;
    const auto now=f.tick;
    const auto here=vessel.at(now);
    auto& out=j.out;
    j.key("recovery");out+='{';
    j.put("training",r.training);
    j.tick("forecastAt",r.predicted);
    j.tick("enabled",r.enabled);j.tick("first",r.first);j.tick("overdue",r.overdue);
    j.tick("sent",r.lastSent);j.put("requested",r.requested);j.put("fault",r.fault);
    j.put("operating",f.habitat.powered?r.working():0u);j.put("flash",r.flash);
    j.put("draw",f.habitat.powered?f.habitat.aidW:0.);
    const auto location=[&](Vec3 up) {
        j.put("latitude",scalar::asin(std::clamp(up.z,-1.,1.))/rad);
        j.put("longitude",scalar::atan2(up.y,up.x)/rad);
    };
    j.put("available",f.recoveryAvailable());
    j.key("plot");
    if(f.sea.touch<0) out+="null";
    else writeSearchPlot(j,r,now,here);
    // A virtual wave gauge at the first tow alignment point, outside the
    // flooded deck. Use Earth-fixed station geometry and the same rotating
    // surface as the hull calculation. No sample before splashdown.
    j.key("approach");
    if(f.sea.touch<0) out+="null";
    else {
        const auto point=displace(here,seaAxes(here).north*data::tow_approach[0]);
        const auto position=Quaternion::about(Z,spin.z*f.world()).apply(point)*data::radius;
        const auto surface=f.sea.patch.sample(position,f.world());
        out+='{';location(point);
        j.tick("tick",now);
        j.put("level",surface.level);
        j.put("vertical",surface.water.dot(surface.up));
        out+='}';
    }
    j.key("ship");out+='{';
    location(here);j.put("up",here);j.put("goal",vessel.destination);
    j.tick("start",vessel.start);j.tick("stop",vessel.stop);
    j.put("speed",vessel.speed(now));j.put("length",vessel.length);
    j.put("assigned",r.assigned);
    out+='}';
    const auto fix=[&](const char* key,const Observation& x) {
        j.key(key);
        if(!x.valid() || (x.source!=Source::Estimate && x.received>now)) {out+="null";return;}
        out+='{';
        location(x.up);
        j.put("source",x.source==Source::Estimate?"prediction":x.source==Source::Radio?"radio":
            x.source==Source::Flash?"flash":"direct");
        j.tick("epoch",x.measured);
        j.tick("received",x.source==Source::Estimate?r.predicted:x.received);
        j.put("uncertainty",x.uncertainty(now));
        j.put("range",seaRange(here,x.up));
        const auto frame=seaAxes(here);
        const double angle=scalar::atan2(frame.east.dot(x.up),frame.north.dot(x.up))/rad;
        j.put("bearing",compass(angle));
        out+='}';
    };
    fix("estimate",r.estimate);
    fix("radio",r.radio);
    fix("optical",r.optical);
    fix("best",r.latest(now));
    const auto& b=r.boat;
    j.key("boat");out+='{';
    const auto& t=r.tow;
    j.put("order",name(b.order));j.put("dispatch",f.dispatchable());
    j.put("kg",b.kg);
    j.tick("available",f.dispatchAt());j.put("delay",seconds(b.delay));
    j.tick("started",b.started);j.tick("seen",b.seen);j.tick("lost",b.lost);
    j.tick("alongside",b.alongside);j.put("steady",seconds(b.steady));
    j.put("ready",f.boatReady());j.put("visible",b.visible);
    j.put("avoiding",b.avoiding);j.put("leg",b.leg);
    j.put("berth",r.berth(now));j.put("limit",b.limit);j.put("maximum",data::boat_speeds[t.deployed()?2:0]);
    j.put("course",compass(b.course/rad));
    fix("local",b.local);fix("assigned",b.assigned);
    j.optional("range",b.sight(now),b.range(now));
    j.optional("relative",b.sight(now),(b.velocity-b.drift).length());
    j.key("motion");
    if(!b.out()) out+="null";
    else {
        out+='{';
        location(b.up);j.put("up",b.up);j.put("heading",b.heading);j.put("normal",b.normal);
        j.put("velocity",b.velocity);j.put("speed",b.velocity.length());j.put("level",b.level);
        j.put("surge",b.surge);j.put("trimDeg",b.trim/rad);j.put("heave",b.heave);
        j.put("travel",b.travel);j.put("work",b.work);
        j.put("thrust",b.thrust);j.put("drag",b.drag);j.put("turnRate",b.turn/rad);
        const auto axes=seaAxes(b.up);
        const double angle=scalar::atan2(b.heading.dot(axes.east),b.heading.dot(axes.north))/rad;
        j.put("bearing",compass(angle));
        j.put("fromShip",seaRange(b.up,here));
        j.key("goal");
        if(b.order==BoatOrder::Helm || b.goal.length()<.99) out+="null";
        else j.value(b.goal);
        out+='}';
    }
    out+='}';
    j.key("tow");out+='{';
    j.put("canSend",f.boatReady() && !t.active());
    j.put("canTow",f.canTow());
    j.tick("start",t.start);j.tick("met",t.met);j.tick("secured",t.secured);
    j.tick("aboard",t.aboard);j.tick("underway",t.underway);j.tick("hauling",t.hauling);
    j.tick("transferred",t.transferred);j.tick("aligned",t.aligned);j.tick("arrived",t.arrived);j.tick("parted",t.parted);
    j.put("fill",t.fill);j.put("volume",f.sea.now.hydro.collar);
    j.put("work",seconds(t.work));j.put("duration",data::buoy_time[0]);
    j.put("inWater",t.inWater());j.put("travel",t.travel);
    j.key("swimmer");
    if(t.inWater()>0.) j.value(t.swimmer);
    else out+="null";
    j.put("capacity",t.capacity);j.put("peak",t.peak);j.put("tilt",t.heel/rad);
    j.key("line");
    const auto& l=t.line;
    if(l.rest==0.) out+="null";
    else {
        out+='{';
        j.put("eye",l.eye);j.put("atBuoy",l.bridle);
        j.put("force",l.force);j.put("reaction",l.reaction);
        j.put("length",l.length);j.put("rest",l.rest);j.put("speed",l.speed);
        j.put("tension",l.tension);
        out+='}';
    }
    out+='}';
    writeWell(j,f);
    writeExit(j,f);
    writeSurfaceView(j,f);
    out+='}';
}

void writeSea(Json& j,const Flight& f,bool pilot) {
    auto& out=j.out;
    const auto& s=f.sea;
    j.key("terrain");
    const bool reading=(f.suspended() || f.phase==Phase::Entry || s.touch>=0) &&
                       f.primary.s.r.length()<data::radius+8000.;
    const auto site=reading?footpoint(f.primary.s.r,s.touch==f.tick && !s.solved?s.when:f.world()):Footpoint{};
    if(site.chart.kind==SurfaceKind::Unknown) out+="null";
    else {
        out+='{';
        j.put("surface",site.chart.kind==SurfaceKind::Land?"land":"ocean");
        j.put("level",site.level);j.put("height",f.primary.s.r.length()-data::radius-site.level);
        j.put("nearShore",site.chart.nearShore);
        out+='}';
    }
    j.key("sea");out+='{';
    j.tick("patch",s.origin);j.put("swell",s.patch.swell);j.put("jammed",s.jammed);
    j.tick("touch",s.touch);j.tick("upright",s.upright);
    j.put("afloat",(f.phase==Phase::Afloat || f.phase==Phase::Secured) && f.well.resting<0);j.put("solved",s.solved);
    j.put("impactLimit",data::impact_limit);
    j.put("canPrimary",f.canInflate(0));j.put("canSecondary",f.canInflate(1));
    j.tick("primary",s.started[0]);j.tick("secondary",s.started[1]);
    j.tick("primaryEnd",s.full[0]);j.tick("secondaryEnd",s.full[1]);
    j.key("strike");
    if(s.touch<0) out+="null";
    else {
        out+='{';
        j.put("world",s.when);j.body(s.at);
        j.put("latitude",s.site.lat/rad);j.put("longitude",s.site.lon/rad);
        // Frozen at contact. Drifting with the waves changes the current
        // position and never rewrites the pilot's score or guides the search.
        writeMiss(j,f.schedule,s.site,pilot || f.phase==Phase::Recovered);
        const auto kind=s.site.chart.kind;
        j.put("surface",kind==SurfaceKind::Ocean?"ocean":kind==SurfaceKind::Land?"land":"unknown");
        j.put("nearShore",s.site.chart.nearShore);j.put("level",s.level);
        j.put("local",s.hit.local);j.put("gap",s.hit.gap);j.put("relative",s.hit.velocity);
        j.put("normal",s.hit.normalSpeed);j.put("side",s.hit.sideSpeed);
        j.put("inclination",s.hit.angle/rad);j.put("approachLoad",s.approachLoad);
        out+='}';
    }
    j.key("water");
    if(s.origin<0 || site.chart.kind==SurfaceKind::Land || (s.touch>=0 && !s.active())) out+="null";
    else {
        const auto w=s.active()?s.now.wave:s.patch.sample(f.primary.s.r,f.world());
        out+='{';j.put("level",w.level);j.put("clearance",w.clearance);
        j.put("gradient",w.gradient);j.put("velocity",w.water);
        j.put("origin",s.patch.axes.up);j.put("phase",s.patch.phase);
        if(s.active() && !s.solved) {
            j.key("peakG");out+="null";
            j.key("force");out+="null";
        } else if(s.solved) {
            j.put("elapsed",f.world()-s.when);
            j.put("tiltDeg",s.now.tilt/rad);j.put("maxTilt",s.largestTilt/rad);
            j.put("peakG",s.peakG);j.put("volume",s.now.hydro.volume);j.put("bagVolume",s.now.hydro.bags);
            j.put("force",s.now.total.force);j.put("moment",s.now.total.moment);
            const auto here=fixedAt(f.primary.s.r,f.world());
            const auto start=fixedAt(s.at.s.r,s.when);
            j.put("drift",(here.unit()-start.unit()).length()*data::radius);
            j.key("floats");out+='[';
            for(unsigned i=0;i<s.fill.size();++i) {
                if(i) out+=',';
                out+='{';
                j.put("index",i);j.put("fill",s.fill[i]);j.put("stuck",bool(s.jammed&(1u<<i)));
                j.put("centre",floatStation(i)-f.bodyMass().centre);
                j.put("radius",floatRadius(i,s.fill[i]));
                out+='}';
            }
            out+=']';
        }
        out+='}';
    }
    out+='}';
}
}

std::string si_session::read(std::uint32_t section,std::uint32_t first) const {
    const auto& f=state.flight;
    if (section==SI_SAVE) return save();
    Json j;
    auto& s=j.out;
    if (section==SI_CAREER) {
        const auto a=assess(*this,first);
        if (!a.total) return {};
        s+='{';
        j.put("course",first);
        j.put("done",a.done);
        j.put("total",a.total);
        j.tick("at",a.at);
        j.put("holdTicks",a.holdTicks);
        j.put("status",a.status);
        j.put("reason",a.reason);
        s+='}';
        return s;
    }
    if (section==SI_COUCHES) {
        s+='[';
        seatedCrew(Egress{},0,[&](const char* id,Vec3 p,Quaternion q) { writePose(j,id,p,q); });
        s+=']';
        return s;
    }
    if (section==SI_CHECKPOINTS) {
        if(playback || (!edgeCount && !continueHere)) return "[]";
        s+='[';
        const auto point=[&](Tick when,Phase phase,const char* before,std::size_t count,
                             Job job,bool checked,bool held) {
            if(s.back()!= '[') s+=',';
            s+='{';
            j.put("run",run);
            j.put("branch",branch);
            j.tick("tick",when);
            j.put("phase",name(phase));
            if(job!=Job::Off) {
                std::string work=workName[static_cast<unsigned>(job)];
                work[0]=static_cast<char>(work[0]-'a'+'A');
                if (held) work+=" held";
                else if (checked) work+=" checked";
                j.put("work",work.c_str());
            }
            j.key("before");
            if(before) j.value(before); else s+="null";
            j.put("record",save(when,count).c_str());
            s+='}';
        };
        for(unsigned i=0;i<edgeCount;++i) {
            const auto& e=edges[i];
            point(e.tick,e.phase,e.work==Job::Off?name(e.next):beforeWork(e),
                  e.count,e.work,e.checked,false);
        }
        if(continueHere) {
            const auto& y=f.yard;
            const auto job=f.phase==Phase::Pad && !f.boarded?y.job:Job::Off;
            point(f.tick,f.phase,nullptr,log.size(),job,y.approved() && !y.running,y.stopped);
        }
        s+=']';
        return s;
    }
    if (section==SI_EVENTS || section==SI_COMMANDS) {
        s+='[';
        const auto n=section==SI_EVENTS ? f.events.size() : log.size();
        for (std::size_t i=first;i<n;i++) {
            if (i!=first) s+=',';
            s+='{';
            if (section==SI_EVENTS) {
                const auto& e=f.events[i];
                j.put("index",i);
                j.tick("tick",e.tick);
                j.put("kind",e.key);
                j.put("parts",e.parts);
                j.put("before",name(e.before));
                j.put("after",name(e.after));
                j.put("value",e.value);
            } else {
                const auto& c=log[i];
                j.put("seq",c.sequence);
                j.tick("issued",c.issued);
                j.tick("tick",c.at);
                j.put("actor",c.actor);
                j.put("target",c.target);
                j.put("action",c.action);
                j.put("value",c.value);
            }
            s+='}';
        }
        s+=']';
        return s;
    }
    if (section==SI_LANDING) {
        if(first || f.phase!=Phase::Entry) return {};
        const auto bank=measuredBank(f,f.read().relative);
        if(!bank) return {};
        const auto hold=predictTouchdown(f,f.entry.bank);
        s+='{';
        j.tick("tick",f.tick);j.put("events",f.events.size());j.put("model",data::checksum);
        j.put("run",run);j.put("branch",branch);
        j.put("bankDeg",*bank/rad);j.put("goalDeg",f.entry.bank/rad);
        j.key("hold");writeLanding(j,f.schedule,hold);
        j.key("level");
        if(!f.canBank()) s+="null";
        else writeLanding(j,f.schedule,f.entry.bank==0.?hold:predictTouchdown(f,0.));
        s+='}';
        return s;
    }
    const bool normal=section==SI_PREVIEW_NORMAL || section==SI_PREVIEW_ANTINORMAL;
    if (normal || section==SI_PREVIEW_PROGRADE || section==SI_PREVIEW_RETROGRADE) {
        if (f.phase!=Phase::Orbit || f.attached!=module || !first || first>ManoeuvrePlan::limit) return {};
        const int sign=(section==SI_PREVIEW_PROGRADE || section==SI_PREVIEW_NORMAL)?1:-1;
        writeManoeuvre(j,f,sign*static_cast<int>(first),normal?BurnAxis::Normal:BurnAxis::Tangent);
        return s;
    }
    if (section==SI_FORECAST) {
        if (first>Count) return {};
        const auto* track=first?&f.detached[first-1]:nullptr;
        if (track && track->released<0) return {};
        const bool ended=track && track->landed>=0;
        const bool fixed=f.grounded() || (track && f.restrained(first-1));
        const auto current=track?track->body.s:f.primary.s;
        const bool landmarks=!first && f.phase==Phase::Orbit && !f.manoeuvre.running();
        const auto plan=forecast(current,f.world(),f.options.j2,Ballistic::from(f,first),fixed||ended,landmarks);
        const auto& e=plan.orbit;
        s.reserve(81000);
        s+='{';
        j.tick("tick",f.tick);
        j.put("events",f.events.size()); j.put("model",data::checksum);
        j.put("target",track?partName[first-1]:"stack");
        j.put("status",ended?"landed":fixed?"restrained":plan.impact?"surface":
              e.bound && e.period<=7200.?"period":"limit");
        j.put("epoch",data::epoch+f.world());
        j.put("j2",f.options.j2);
        j.put("rotation",spin.z*f.world());
        j.put("speed",current.v.length()); j.put("altitude",current.r.length()-data::radius);
        j.optional("period",e.bound,e.period);
        j.optional("inclination",e.planeDefined,e.inclination);
        j.optional("perigee",e.planeDefined,e.periapsis);
        j.optional("apogee",e.bound,e.apoapsis);
        j.key("periDirection");
        if (e.planeDefined && e.eccentricity>1.e-8)
            j.value((current.v.cross(current.r.cross(current.v))/data::mu-current.r.unit()).unit());
        else s+="null";
        j.key("sites");s+='[';
        for (unsigned i=0;i<sites.size();++i) {
            if (i) s+=',';
            s+='{';
            j.put("name",sites[i].name); j.put("normal",sites[i].normal);
            j.put("height",sites[i].height);
            j.put("visible",!ended && horizon(i,current.r,f.world())>0);
            s+='}';
        }
        s+=']';
        j.key("windows");s+='[';
        for (const auto& pass:plan.windows) {
            if (s.back()!='[') s+=',';
            s+='['; j.value(pass.station); s+=','; j.value(pass.begin); s+=','; j.value(pass.end); s+=']';
        }
        s+=']';
        if (landmarks) {
            j.key("marks");s+='[';
            for (const auto& m:plan.marks) {
                if (s.back()!='[') s+=',';
                s+='{';
                j.put("kind",m.kind); j.put("offset",m.offset); j.put("r",m.position);
                s+='}';
            }
            s+=']';
        }
        if (!first) writeReturnPath(j,f);
        j.key("history");s+='[';
        for (const auto& v:state.traces[first]) if (v.tick<f.tick && f.tick-v.tick<=ticks(6000))
            pathSample(j,seconds(v.tick-f.tick),v.position,fixedAt(v.position,seconds(v.tick)).unit()*data::radius);
        s+=']';
        j.key("path");s+='[';
        if (!ended) for (const auto& v:plan.path) pathSample(j,v.offset,v.s.r,v.ground);
        s+="]}";
        return s;
    }
    if (section!=SI_SNAPSHOT) return {};
    const auto reading=f.read();
    const auto& r=reading;
    const auto& orbit=r.orbit;
    const auto& m=r.mass;
    const auto site=launchFrame(f.world());
    const auto& b=f.primary;
    s+='{';
    j.put("schema",static_cast<unsigned>(SI_ABI));
    j.put("scenario",data::scenario);
    j.put("revision",data::revision);
    j.put("model",data::checksum);
    j.put("seed",f.seed);
    j.put("run",run); j.put("branch",branch);
    j.tick("tick",f.tick);
    j.tick("releaseTick",f.launched);
    j.put("sequence",log.empty()?0:log.back().sequence);
    j.put("events",f.events.size()); j.put("pending",state.pending.size());
    j.put("phase",name(f.phase)); j.put("cause",f.cause);
    j.put("epoch",data::epoch); j.put("world",f.world());
    j.put("met",f.met()); j.put("countdown",seconds(f.remaining));
    j.put("paused",state.paused); j.put("hold",f.held);
    j.put("rate",state.effective()); j.put("requested",state.requested); j.put("limit",state.limit());
    if (f.phase==Phase::Orbit) {
        j.put("canCoast",state.coastEnd<0 && state.canCoast());
        j.put("canUnbuckle",state.canUnbuckle());
        if (state.coastEnd>=0) j.tick("coastEnd",state.coastEnd);
    }
    j.put("boarded",f.boarded); j.put("checked",f.checked);
    j.put("polled",f.poll); j.put("arm",f.arm);
    j.put("umbilical",f.umbilical); j.put("plug",f.plug);
    j.put("role",state.role); j.put("crew",state.crew);
    j.put("authority",f.pilot.mode);
    if (f.steerable()) {
        const auto& p=f.pilot;
        const double guide=f.inserting()?0.:f.pitch(std::max(0.,f.met()));
        const auto stage=f.readyStage();
        j.key("pilot");s+='{';
        j.put("guide",guide/rad);j.put("pitch",p.elevation(guide)/rad);
        j.put("yaw",p.yaw/rad);j.put("stick",p.stick);
        const auto up=f.primary.s.r.unit();
        const auto along=f.inserting()?Flight::orbitalTangent(b.s):f.launchTangent(std::max(0.,f.met()),up);
        const auto nose=f.primary.att.q.apply(Z);
        const auto angle=scalar::atan2(nose.dot(up),nose.dot(along))/rad;
        j.put("actualPitch",angle);
        j.put("actualYaw",scalar::asin(std::clamp(nose.dot(along.cross(up)),-1.,1.))/rad);
        j.put("manualStages",p.manualStages);j.put("staged",f.upperStart>=0);
        j.put("ready",stage==StageAction::Boosters?"boosters":stage==StageAction::Core?"core":
              stage==StageAction::Upper?"upper":"none");
        s+='}';
    }
    if (f.upperFiring()) {
        const auto guide=f.upperGuide(r);
        j.key("upper");s+='{';
        j.put("manual",f.pilot.manualCut);
        j.put("deltaV",guide.deltaV);
        j.optional("cutIn",guide.cutIn>=0.,guide.cutIn);
        j.put("fuelIn",guide.fuelIn);
        j.put("canCut",f.tick>f.upperStart);
        s+='}';
    }
    if (f.serviceStart>=0) {
        const auto& dv=f.serviceDv;
        j.key("serviceDv");s+='{';
        j.put("total",dv.total);j.put("radial",dv.radial);
        j.put("transverse",dv.transverse);j.put("normal",dv.normal);
        s+='}';
    }
    if (f.inserting()) {
        const bool coast=f.phase==Phase::Transfer;
        const auto guide=f.insertion(orbit,r.mass.kg);
        j.key("insertion");s+='{';
        j.put("manual",f.manualBurn);
        j.put("jetControl",f.insertionJets);
        const auto along=Flight::orbitalTangent(b.s);
        j.put("along",b.att.q.apply(Z).dot(along));
        j.optional("apoIn",coast,guide.apoIn);
        j.optional("igniteIn",coast,guide.igniteIn);
        j.put("ascending",guide.ascending);
        j.put("deltaV",guide.deltaV);
        j.put("elapsed",coast?0.:seconds(f.tick-f.serviceStart));
        s+='}';
    }
    if(f.escape.drill || f.escape.active() || f.canEscape()) {
        const auto& e=f.escape;
        j.key("escape");s+='{';
        j.put("exercise",e.drill);
        j.put("canRevisit",escapeCommand()!=log.size());
        j.put("available",f.canEscape() && !state.paused && state.access.ready());
        j.tick("fired",e.fired);
        j.tick("liftoff",e.departed);
        j.optional("supportSeconds",e.departed>=0,e.deckTime);
        j.tick("serviceClear",e.moduleFree);
        j.tick("shroudClear",e.clear);
        const double stroke=e.grids(f.tick);
        j.put("grids",stroke);
        j.put("gridArea",gridArea(stroke));
        j.key("panels");s+='[';
        if (stroke>0.) {
            for(const auto& part:gridPoses(stroke)) {
                if(s.back()!='[')s+=',';
                s+='{';j.put("offset",part.offset);j.put("rotation",part.rotation);s+='}';
            }
        }
        s+=']';
        j.optional("peakAltitude",e.active(),e.peakHeight);
        j.optional("peakLoad",e.departed>=0,e.peakLoad);
        j.optional("wingMargin",e.wingMargin<1.,e.wingMargin);
        j.optional("crewMargin",e.crewMargin<1.,e.crewMargin);
        j.optional("splitPressure",e.active() && f.detached[ES].released>=0,e.separationQ);
        j.optional("opening",f.phase==Phase::Reorient,e.opening);
        j.optional("shieldAngle",f.phase==Phase::Reorient,e.alpha/rad);
        const auto age=f.phase==Phase::Escape?f.met():-1.;
        const auto ratio=r.air.pressure/101325.;
        const auto motor=[&](const char* key,EscapeMotor type,double delay) {
            j.put(key,pulse(type,age-delay,ratio).force*f.options.thrustScale);
        };
        motor("lowN",EscapeMotor::Low,0.);
        motor("highEachN",EscapeMotor::High,0.);
        motor("pitchN",EscapeMotor::Pitch,data::pitch_times_es[0]);
        // Keep the plume in the atmosphere where it was emitted. Matching
        // the acoustic clock avoids separate seek, pause or recycle logic.
        // Tick, source cm, mass g/s, free flag, two body axes x 1e4,
        // then wind at emission in cm/s. All vectors are launch ENU.
        j.key("trail");s+='[';
        const auto emission=[&](const AcousticSample& a) {
            if(s.back()!='[')s+=',';
            j.value(a.age);
            auto vec=[&](Vec3 v) {
                for(double d:{v.x,v.y,v.z}) {s+=',';j.value(std::llround(d));}
            };
            vec(a.source*100.);
            s+=',';j.value(std::llround(a.flow*1000.));
            s+=',';j.value(int(a.free));
            vec(a.side*10000.);vec(a.forward*10000.);vec(a.wind*100.);
        };
        if(e.active() && f.met()<42.) {
            for(const auto& a:state.soundPath)emission(a);
            if(state.soundPath.empty() || state.soundPath.back().age!=f.tick-f.launched)
                emission(AcousticSample::from(f,r));
        }
        s+=']';
        s+='}';
    }
    const auto& h=f.habitat;
    j.key("habitat");s+='{';
    j.put("occupants",f.boarded?h.occupants:0);
    j.put("external",h.externalFeed); j.put("service",h.onService);
    j.put("switches",h.switches); j.put("powered",h.powered); j.put("radio",f.radioLive()); j.put("radioPower",h.radioLive());
    j.put("alarms",h.warnings); j.put("ack",h.acknowledged); j.put("asleep",h.asleep);
    j.put("reserve",h.usingReserve); j.put("charge",h.charge());
    j.put("serviceJ",h.serviceJ); j.put("cabinJ",h.cabinJ);
    j.put("serviceCapacityJ",data::service_energy); j.put("cabinCapacityJ",data::cabin_energy);
    j.put("supplyW",h.supplyW); j.put("demandW",h.demandW);
    j.put("drawnW",h.drawnW); j.put("batteryW",h.batteryW);
    j.put("deployed",h.deployed); j.put("hinge",h.hinge);
    // An empty list means all twelve layers are in their authored pose.
    j.key("wings");s+='[';
    if (h.deployed>0 || h.hinge!=0) {
        for (const auto& part:panels(h.deployed,h.hinge)) {
            if (s.back()!= '[')s+=',';
            s+='{';j.put("offset",part.offset);j.put("rotation",part.rotation);s+='}';
        }
    }
    s+=']';
    j.put("illumination",h.light); j.put("incidence",h.incidence);
    j.put("kelvin",h.kelvin); j.put("airPa",h.totalPa());
    j.put("o2Pa",h.o2Pa()); j.put("co2Pa",h.co2Pa()); j.put("humidity",h.humidity());
    j.put("oxygenKg",h.availableO2()); j.put("waterKg",h.water);
    j.put("serviceO2Kg",h.serviceO2); j.put("cabinO2Kg",h.cabinO2);
    j.put("breathedKg",h.breathed); j.put("drinkKg",h.drunk);
    j.put("condensedKg",h.condensed); j.put("removedKg",h.removed);
    j.put("scrubKg",data::co2_capacity-h.removed); j.put("exhaledKg",h.exhaled);
    j.put("metabolicW",h.metabolicW); j.put("rejectedW",h.rejectedW);
    j.put("energyResidualJ",h.energyResidual()); j.put("massResidualKg",h.massResidual());
    s+='}';
    const auto& access=state.access;
    const auto& ops=state.control;
    const auto& net=ops.network;
    j.key("network");s+='{';
    j.put("active",net.active);j.put("stage",name(net.stage));
    j.put("route",net.route);j.put("via",net.via);j.put("station",net.station);
    j.tick("planned",net.planned);j.put("missed",net.missed);
    j.put("passes",net.passes);j.put("completed",net.completed);j.put("interruptions",net.interruptions);
    j.tick("acquired",net.acquired);j.tick("lost",net.lost);
    j.tick("queued",net.queued);j.tick("sent",net.sent);j.tick("asked",net.asked);j.tick("due",net.due);
    j.put("fresh",net.fresh(f.tick));
    j.key("stations");s+='[';
    if (net.active) for (unsigned i=0;i<sites.size();++i) {
        if (i) s+=',';
        const auto& a=net.stations[i];
        s+='{';j.put("name",sites[i].name);j.put("visible",a.visible());
        j.tick("edge",a.edge);
        const double bearing=scalar::atan2(a.east,a.north)/rad;
        j.put("azimuth",compass(bearing));
        j.put("range",a.range);j.put("elevation",scalar::atan2(a.up,std::sqrt(std::max(0.,a.range*a.range-a.up*a.up)))/rad);
        j.put("lightSeconds",a.range/Network::propagation);j.put("delay",seconds(Network::delay(a.range)));s+='}';
    }
    s+=']';
    auto packet=[&](const char* field,const RadioPacket& p){
        j.key(field);
        if (p.tick<0) {s+="null";return;}
        s+='{';j.tick("tick",p.tick);j.tick("received",p.received);j.put("station",p.station);
        j.put("airPa",p.air);j.put("co2Pa",p.co2);j.put("charge",p.charge);
        j.put("kelvin",p.temperature);j.put("drawnW",p.load);j.put("alarms",p.warnings);s+='}';
    };
    packet("latest",net.latest);
    packet("stored",net.stored);
    packet("report",net.report);
    s+='}';
    j.key("range");s+='{';
    j.put("round",ops.round); j.put("manual",ops.manual);
    j.put("veto",bool(ops.objections&Control::vehicle));
    j.put("crewVeto",bool(ops.objections&Control::crew));
    j.put("weatherVeto",bool(ops.objections&Control::weather));
    j.put("canReviewWeather",ops.canReview(f.tick,Control::weather));
    j.put("canSquall",f.canStartSquall() && !(ops.objections&Control::weather) && !state.paused);
    j.put("canReviewCrew",ops.canReview(f.tick,Control::crew));
    j.tick("crewRequest",ops.requestAt);
    // Only the pilot sees a reply before its sampled transmission arrives.
    j.put("needsReply",state.role==SI_PILOT && ops.needsReply());
    j.put("active",ops.active); j.put("resolved",ops.resolved);
    j.put("approved",ops.approved);j.put("answered",ops.answered);
    j.put("cleared",ops.cleared(f.tick));j.put("canReview",ops.canReview(f.tick,Control::vehicle));
    j.tick("started",ops.started);j.tick("heldSince",ops.heldSince);
    j.put("contact",ops.contact);j.put("fresh",ops.fresh(f.tick));
    const auto lens=GroundCamera::observe(f,site,r.engine.firing);
    j.key("optical");s+='{';
    j.put("pier",lens.pier);j.put("width",lens.width);
    j.put("state",lens.state);j.put("visible",lens.visible);
    s+='}';
    j.put("windLimit",Control::windLimit);
    writeTracking(j,ops.dynamics,f.tick,state.role==SI_DYNAMICS,
                  !state.paused && !f.yard.live() && f.phase==Phase::Pad && f.options.pitchBias==data::pitch_trim);
    j.key("packet");
    if (ops.latest.tick<0) s+="null";
    else {
        const auto& p=ops.latest;
        s+='{';
        j.tick("tick",p.tick);j.tick("received",p.received);
        j.put("met",p.met); j.put("altitude",p.altitude); j.put("velocity",p.velocity);
        j.put("dynamic",p.dynamic); j.put("mass",p.mass); j.put("thrust",p.thrust);
        j.put("wind",p.wind); j.put("flow",p.flow);
        const auto& w=p.weather;
        j.put("eastWind",w.east); j.put("northWind",w.north);
        j.put("wind2km",w.wind2km); j.put("wind6km",w.wind6km); j.put("shear",w.shear);
        j.put("overcast",w.overcast); j.put("flashes",w.flashes); j.tick("lastFlash",w.lastFlash);
        j.optional("cellRange",w.range>=0,w.range); j.put("holdSeconds",seconds(w.clearance));
        j.put("arm",p.crewArm); j.put("service",p.serviceArm);
        j.put("firing",p.firing); j.put("belts",p.belts); j.put("checks",p.checks);
        j.put("sealed",p.sealed); j.put("checked",p.checked);
        j.tick("reply",p.reply);
        j.put("airPa",p.life.air); j.put("co2Pa",p.life.co2); j.put("o2Pa",p.oxygen);
        j.put("charge",p.life.charge); j.put("kelvin",p.life.temperature);
        j.put("drawnW",p.life.load); j.put("alarms",p.life.warnings);
        j.put("occupants",p.occupants); j.put("switches",p.switches);
        j.put("reserve",p.reserve); j.put("powered",p.powered);
        s+='}';
    }
    j.key("plot");s+='[';
    // Bounded history only for subscribed workstations. Absent samples stay
    // absent. The client splits paths at gaps longer than the channel period.
    const bool subscribed=state.role==SI_DIRECTOR || state.role==SI_ENGINEER ||
        state.role==SI_CREW_SYSTEMS || state.role==SI_WEATHER;
    if (subscribed) for (const auto& p:ops.plot) {
        if (f.tick-p.tick>Control::span+Control::cadence) continue;
        if (s.back()!='[') s+=',';
        s+='[';
        j.value(p.tick);
        for (double v:{p.altitude*100.,p.velocity*1000.,p.dynamic,p.mass,p.thrust,
                       p.wind*1000.,p.flow*1000.}) {
            s+=',';j.value(std::llround(v));
        }
        if (state.role==SI_WEATHER) for (double v:{p.weather.east,p.weather.north,p.weather.wind2km,
                    p.weather.wind6km,p.weather.shear,p.weather.overcast}) {
            s+=',';j.value(std::llround(v*1000.));
        }
        if (state.role==SI_CREW_SYSTEMS) for (double v:{p.life.air,p.life.co2*100.,
                    p.oxygen,p.life.charge*1e5,p.life.load*10.,p.life.temperature*100.}) {
            s+=',';j.value(std::llround(v));
        }
        s+=']';
    }
    s+=']';
    j.key("notices");s+='[';
    if (subscribed || state.role==SI_DYNAMICS) {
        int lines=0;
        for (auto it=f.events.rbegin();it!=f.events.rend() && lines<6;++it) {
            const std::string_view key=it->key;
            if (key=="role-changed" || key=="paused" || key=="resumed" || key=="rate-requested") continue;
            const bool local=key=="count-start" || key=="count-scrubbed" || key=="hold" || key=="resume" ||
                             key.starts_with("poll-") || key.starts_with("station-") || key.starts_with("vehicle-") ||
                             key=="crew-no-go" || key=="crew-reviewed" || key=="weather-no-go" ||
                             key=="weather-reviewed" || key=="squall-start" || key=="track-selected" ||
                             key=="path-flagged" || key=="path-readback";
            // A local station action is known on issue. A flight event is
            // only visible when the next sampled packet has arrived.
            if (!local && it->tick>ops.latest.tick) continue;
            if (lines++) s+=',';
            s+='{';j.tick("tick",it->tick);j.put("kind",it->key);j.put("value",it->value);s+='}';
        }
    }
    s+=']';s+='}';
    if(f.mobility) {
        const auto& m=f.mobility;
        const auto pose=floatingCrew(m);
        const auto pupil=Quaternion::about(X,27.8*rad).back({0.,.571,.344});
        j.key("mobility");s+='{';
        j.put("activity",m.activity()); j.put("unitKg",m.unitKg);
        j.put("seat",m.seat); j.put("nextCrew",m.nextCrew);
        j.put("goal",m.goal==CabinMotion::Seat?"seat":m.goal==CabinMotion::Port?"left":
                     m.goal==CabinMotion::Starboard?"right":"manual");
        j.put("lift",m.lift()); j.put("hip",m.hip); j.put("eye",m.hip+pose.back.apply(pupil));
        j.put("speed",m.speed); j.put("velocity",m.direction*m.speed);
        j.put("overhead",m.hip.z==m.grip().z); j.put("aligned",m.hip.x==m.grip().x);
        // Ask disposable copies of the contact state. Keyboard, touch
        // and controller clients can all use the same reachable actions.
        j.key("available");s+='[';
        if(!state.paused && state.role==SI_PILOT && !f.terminal()) {
            for(unsigned key=1;key<=9;++key) {
                auto trial=m;
                if(!trial.order(key)) continue;
                if(s.back()!='[')s+=',';
                j.value(key);
            }
        }
        s+=']';
        j.key("poses");s+='[';
        seatedCrew(f.egress,f.tick,[&](const char* id,Vec3 p,Quaternion q) {writePose(j,id,p,q);},&m);
        s+="]}";
    }
    j.key("access"); s+='{';
    j.put("feet",access.feet); j.put("heading",access.heading);
    j.put("direction",access.direction); j.put("gate",access.gate());
    const bool dry=f.well.dry>=0;
    j.put("zone",f.mobility?"cabin":dry&&!f.boarded?"well":f.boarded?"seated":access.zone());
    j.put("door",access.door); j.put("sealed",access.sealed());
    j.put("inner",access.cover(false)); j.put("outer",dry?Vec3{}:access.cover(true));
    j.put("travel",dry?f.egress.travel:static_cast<double>(access.hatch)/(2*Access::stroke));
    j.put("restraints",access.restraints); j.put("assist",access.assist);
    j.put("manual",access.manual);
    if(state.preparation.complete) j.put("suited",true);
    s+='}';
    if (state.preparation.active) {
        const auto& prep=state.preparation;
        j.key("prep"); s+='{';
        j.tick("began",prep.began);
        j.put("ready",prep.ready()); j.put("delegate",prep.delegate);
        j.put("startPa",SuitCheck::startPa); j.put("goalPa",SuitCheck::goalPa);
        j.put("windowSeconds",seconds(SuitCheck::window));
        const auto& trip=prep.trip;
        j.key("rig"); s+='[';
        const auto place=[&](const char* key,Vec3 p,Quaternion q) {
            if(s.back()!='[') s+=',';
            s+='{'; j.put("id",key); j.put("r",p); j.put("q",q); s+='}';
        };
        if (trip.stage==CrewTrip::Stage::Room) suitRoom(prep,f.tick,place);
        else crewTransport(prep,f.tick,place);
        s+=']';
        if (trip.stage!=CrewTrip::Stage::Room) {
            const auto pose=CrewTrip::pose(trip.distance);
            const auto walk=trip.walker();
            j.key("trip"); s+='{';
            j.put("stage",trip.name()); j.put("hold",trip.hold);
            j.put("brake",trip.brakeApplied);
            j.put("rear",pose.rear); j.put("heading",pose.heading);
            j.put("steer",scalar::atan(pose.curvature*CrewTrip::wheelbase));
            j.put("curvature",pose.curvature);
            j.put("speed",trip.speed); j.put("distance",trip.distance);
            j.put("length",CrewTrip::length());
            j.put("door",double(trip.door)/CrewTrip::doorTime);
            j.key("wheels"); s+='[';
            for (const auto wheel:trip.wheels) {
                if (s.back()!='[') s+=',';
                j.value(wheel);
            }
            s+=']';
            j.put("feet",walk.feet); j.put("look",walk.look); j.put("progress",walk.fraction);
            s+='}';
        }
        j.key("crew"); s+='[';
        for (unsigned i=0;i<prep.suits.size();++i) {
            const auto& suit=prep.suits[i];
            if (i) s+=',';
            s+='{';
            j.put("step",suit.name()); j.put("outcome",suit.result());
            j.put("ringFault",suit.leak);
            j.put("visor",shieldAngle(suit));
            j.put("next",suit.next()); j.put("trials",suit.trials);
            j.put("assisted",state.manualSuit()!=i+1);
            j.put("pressurePa",suit.pressure);
            j.put("elapsedSeconds",seconds(suit.elapsed));
            const bool charging=suit.step==SuitCheck::Step::Charging;
            const bool measuring=charging && suit.timing>=0;
            const Tick age=measuring?f.tick-suit.timing:suit.measured;
            j.optional("fillSeconds",age>=0,seconds(age));
            double progress=suit.duration ? double(suit.elapsed)/suit.duration : 0.;
            if (charging) progress=suit.pressure/SuitCheck::goalPa;
            if (suit.step==SuitCheck::Step::Relief) progress=1.-suit.pressure/SuitCheck::goalPa;
            if (suit.step==SuitCheck::Step::Portable) progress=1.;
            j.put("fraction",progress);
            s+='}';
        }
        s+=']'; s+='}';
    }
    if (state.field.at) {
        const auto& walk=state.field;
        const unsigned n=walk.nearest();
        const auto& mark=Field::marks[n-1];
        const double gap=walk.distance(mark.stand);
        j.key("field");s+='{';
        j.put("at",walk.at);j.put("station",n);j.put("name",mark.name);
        j.put("feet",walk.feet);j.put("heading",walk.heading);
        j.put("target",mark.target);j.put("stand",mark.stand);
        j.put("gap",gap);j.put("plan",walk.distance(mark.target));
        j.put("logged",walk.logged);
        j.optional("recorded",(walk.logged&(1u<<(n-1)))!=0,walk.readings[n-1]);
        j.key("areas"); s+='[';
        for (const auto& patch:Field::ground) if(patch.first==walk.first()) {
            if(s.back()!= '[') s+=',';
            s+='[';j.value(patch.x0);s+=',';j.value(patch.y0);s+=',';
            j.value(patch.x1);s+=',';j.value(patch.y1);s+=']';
        }
        s+=']';
        j.key("stops");s+='[';
        for (unsigned i=0;i<Field::count;++i) {
            const auto& stop=Field::marks[i];
            if (i) s+=',';
            s+='{';j.put("name",stop.name);j.put("stand",stop.stand);j.put("target",stop.target);s+='}';
        }
        s+=']';
        j.put("canLog",!state.paused && walk.heading<0 && gap<=Field::reach &&
                        !(walk.logged&(1u<<(n-1))));
        s+='}';
    }
    j.optional("cutoff",f.options.earlyCutoff>=0,f.options.earlyCutoff);
    j.put("frame","ECI-epoch"); j.put("radius",data::radius);
    j.put("rotation",spin.z*f.world()); j.put("site",site.rotation());
    j.put("railYaw",data::rail_yaw);
    if (f.yard.job!=Job::Off) {
        const auto& y=f.yard;
        const YardScene scene(y);
        const auto& pose=scene.deck;
        j.key("yard"); s+='{';
        j.put("live",y.live()); j.put("segment",y.segment()); j.put("step",y.index());
        if (y.live()) {
            writeDesk(j,groundPanel(state),"panel");
            j.put("basis",y.segment()==1?"Illustrative rig":y.segment()==2?
                "Estimated route":"Estimated flows");
            j.key("views");s+='[';
            for (const auto& v:groundViews(y)) {
                if (s.back()!='[')s+=',';
                s+='{';j.put("label",v.label);j.put("eye",v.eye);j.put("aim",v.aim);
                j.put("vertical",v.vertical);s+='}';
            }
            s+=']';
        }
        j.put("title",y.title()); j.put("detail",y.detail());
        j.put("running",y.running); j.put("automatic",y.automatic); j.put("stopped",y.stopped);
        j.put("inspected",y.inspected); j.put("approved",y.approved()); j.put("released",y.released);
        j.tick("began",y.began); j.tick("finished",y.finished);
        j.put("worked",seconds(y.worked)); j.optional("duration",y.span()!=0,seconds(y.span()));
        const auto progress=y.job==Job::CoreFill?f.stores[LC]/inventory()[LC]:
            y.job==Job::Cryo?f.stores[CY]/inventory()[CY]:y.live()?y.fraction():1.;
        j.put("fraction",progress);
        j.put("payload",y.payload()); j.put("delta",y.suspended());
        j.put("hookKg",y.onHook()); j.put("lowering",y.lowering());
        j.put("braking",y.speed*y.speed/(2.*data::rail_accel));
        j.put("gate",y.gate()); j.put("jack",y.jack()); j.put("liftRate",y.liftRate());
        j.put("adjustable",y.adjustable()); j.put("feed",y.feed());
        j.put("offset",pose.enu+Z*y.jack()); j.put("yaw",pose.yaw);
        j.put("speed",y.speed); j.put("acceleration",y.acceleration);
        j.put("distance",y.travel); j.put("turnback",rail::reverse); j.put("length",rail::distance);
        j.put("direction",y.hauling()?(y.job==Job::Inbound?1:-1):0);
        j.put("ram",y.ram()); j.put("retreat",y.retreat);j.put("park",data::carrier_clear[1]);
        j.key("trucks");s+='[';
        {
            for (unsigned i=0;i<4;++i) {
                const auto& t=scene.trucks[i];
                if (i)s+=',';
                s+='{';
                j.put("pivot",t.pivot);j.put("swivel",t.swivel);
                j.put("roll",t.roll);j.put("grade",t.grade);
                s+='}';
            }
        }
        s+=']';
        // Keep off-site snapshots compact once the launch area recedes.
        if (y.live() || (b.s.r-site.up*(data::radius+data::deck)).length()<40000.) {
            j.key("poses");s+='[';
            scene.place(y,[&](const char* key,Vec3 offset,Quaternion rotation) {
                if(s.back()!='[')s+=',';
                s+='{';j.put("id",key);j.put("offset",offset);j.put("rotation",rotation);s+='}';
            });
            s+=']';
            if (y.job==Job::Liquid || y.job==Job::Upper) {
                j.key("platforms");s+='[';
                YardHoist::access(y,[&](const char* key,Quaternion turn) {
                    if(s.back()!='[')s+=',';
                    s+='{';j.put("id",key);j.put("rotation",turn);s+='}';
                });
                s+=']';
            }
            if (y.segment()==1) {
                j.key("hoist");s+='[';
                YardHoist::place(y,[&](const char* key,Vec3 offset,Quaternion turn,double stretch) {
                    if(s.back()!='[')s+=',';
                    s+='{';j.put("id",key);j.put("offset",offset);j.put("rotation",turn);
                    j.put("stretch",stretch);s+='}';
                });
                s+=']';
            }
        }
        // Mass loss is cumulative. A new discharge begins with its first
        // evaporating tick even if the tank has run dry several times.
        j.put("ventAge",y.live()?state.vapour.age():0.);
        const auto history=y.live()?state.vapour.length():0u;
        if (history) {
            j.key("ventTrail");s+='[';
            for (unsigned i=0;i<history;++i) {
                if (i) s+=',';
                j.value(state.vapour.recent[i]);
            }
            s+=']';
        }
        j.put("vented",y.vented); j.put("delivered",y.delivered);
        j.put("flow",y.flow); j.put("loss",y.loss);
        s+='}';
    }
    j.put("origin",site.up*(data::radius+data::deck));
    const auto sun=solar(f.world());
    j.put("sun",sun.direction); j.put("sunAU",sun.distanceAU);
    const auto moon=lunar(f.world());
    j.put("moon",moon.centre); j.put("moonLit",moon.illuminated);
    const double cosine=b.s.r.unit().dot(sun.direction);
    j.put("sunlit",cosine>=0 || b.s.r.cross(sun.direction).length()>data::radius);
    j.put("cloudDeck",cloudDeck(f.world(),f.options.wind));
    j.put("cirrusDeck",cloudDeck(f.world(),f.options.wind,cirrusHeight));
    const auto& c=f.steering;
    const bool orbital=f.phase==Phase::Orbit;
    const bool tracking=(orbital || f.returning()) && c.mode!=Pointing::Drift;
    const auto error=f.aimError();
    j.key("steering");s+='{';
    j.put("active",orbital);j.put("tidal",f.options.tidal);j.put("mode",name(c.mode));
    j.tick("selected",c.selected);j.tick("lockTick",c.locked);j.put("locked",tracking && c.locked>=0);
    j.optional("errorDeg",tracking,error.angle.length()/rad);
    j.optional("errorRate",tracking,error.rate.length()/rad);
    if (orbital) j.put("stick",c.stick);
    j.put("correction",error.angle/rad);
    j.put("target",tracking?f.commandFrame().q:b.att.q);
    j.put("torque",c.pulse.torque);j.put("jets",c.pulse.count);
    j.put("flow",c.pulse.kg/dt);j.put("spentKg",c.spent);
    j.put("observationHold",data::observation_hold);j.put("angleLimit",data::observation_angle/rad);
    j.put("rateLimit",data::observation_rate/rad);j.put("sunLimit",data::observation_sun/rad);
    j.put("exposure",seconds(c.exposure));j.tick("observed",c.observed);
    auto view=[&](const char* key,bool valid,const Sight& a){
        j.key(key);
        if (!valid) {s+="null";return;}
        s+='{';j.put("hit",a.hit);j.put("angleDeg",a.angle/rad);j.put("rate",a.rate/rad);
        j.optional("distance",a.hit,a.distance);j.optional("latitude",a.hit,a.lat/rad);
        j.optional("longitude",a.hit,a.lon/rad);j.optional("sunDeg",a.hit,a.elevation/rad);
        j.put("steady",a.steady);j.put("daylight",a.daylight);s+='}';
    };
    view("sight",orbital,orbital?window(b.s,b.att,sun.direction,f.world()):Sight{});
    view("fix",c.observed>=0,c.fix);
    s+='}';
    const auto& burn=f.manoeuvre;
    if (burn.start>=0) {
        j.key("manoeuvre");s+='{';
        j.tick("start",burn.start); j.tick("stop",burn.stop);
        j.put("seconds",burn.duration); j.put("running",burn.running());
        j.put("reason",burn.reason); j.put("mainKg",burn.mainKg); j.put("jetKg",burn.jetKg);
        j.put("dv",burn.dv); j.put("perigee",burn.expected.periapsis); j.put("apogee",burn.expected.apoapsis);
        if (burn.axis==BurnAxis::Normal) writePlane(j,burn.plane,burn.expected.inclination,&burn);
        j.optional("actualPerigee",!burn.running(),burn.achieved.periapsis);
        j.optional("actualApogee",!burn.running(),burn.achieved.apoapsis);
        s+='}';
    }
    const auto& ret=f.home;
    j.key("home");s+='{';
    j.put("active",f.returning());j.put("armed",orbital && ret.armed>=0);
    j.put("canCommit",f.canCommit());j.put("canSeparate",f.canSeparate());
    j.tick("prepared",ret.armed);j.tick("start",ret.start);j.tick("stop",ret.stop);
    j.tick("split",ret.split);j.tick("entry",ret.entry);
    j.put("mainKg",ret.mainKg);j.put("dv",ret.dv);j.put("crewKg",ret.crewKg);
    j.put("impulseError",ret.impulseError);
    j.put("target",data::return_floor);j.put("margin",data::return_margin);
    j.put("automatic",data::service_drop);j.put("earliest",data::service_early);
    j.put("interface",data::entry_level);
    j.tick("reviewed",ret.reviewed);
    writePlan(j,ret.plan);
    const auto& w=f.schedule;
    j.put("canPlan",orbital && !burn.running() && ret.armed<0 && !w.pending() && f.habitat.powered);
    j.put("canApprove",f.canApprove());
    j.key("window");
    if(!w.valid()) s+="null";
    else {
        s+='{';
        j.put("early",w.early);j.put("pending",w.pending());
        j.tick("calculated",w.calculated);j.tick("prepare",w.prepare());j.tick("notice",w.notice);
        j.tick("consent",w.consent);j.tick("missed",w.missed);j.tick("fired",w.fired);
        j.tick("cancelled",w.cancelled);
        j.put("when",w.when);j.put("range",w.range);j.put("sunDeg",w.sun/rad);
        j.put("targetLat",w.targetLat/rad);j.put("targetLon",w.targetLon/rad);
        j.put("radius",w.radius);j.put("maxChange",data::return_drift);
        writePlan(j,w.plan);
        s+='}';
    }
    s+='}';
    const auto& entry=f.entry;
    const auto& load=entry.loads;
    j.key("entry");s+='{';
    j.put("active",f.phase==Phase::Entry);j.put("canBank",f.canBank());
    const auto bank=measuredBank(f,r.relative);
    j.optional("bankDeg",bank.has_value(),bank.value_or(0.)/rad);
    j.put("bankDemandDeg",entry.bank/rad);j.put("incidenceDeg",load.alpha/rad);
    j.put("trimDeg",load.trim/rad);j.put("force",load.force);
    j.put("drag",load.drag);j.put("lift",load.lift);j.put("cd",load.cd);
    j.put("heatWm2",load.heat);j.put("energyJm2",entry.shield.load);
    j.put("limitJm2",data::heat_limit);j.put("capacity",entry.shield.fraction);
    j.put("remaining",entry.shield.left());j.put("skinK",entry.shield.skin);
    j.put("maxWm2",entry.maxFlux);j.put("maxK",entry.maxSkin);
    j.put("maxG",entry.maxG);j.put("maxPa",entry.maxQ);
    j.tick("peakHeat",entry.peakHeat);j.tick("peakG",entry.peakLoad);
    j.put("blackout",entry.blackout);j.put("lostSeconds",seconds(entry.lostTicks));
    j.tick("loss",entry.loss);j.tick("clear",entry.clear);
    s+='}';
    const auto& rig=f.rig;
    j.key("rig");s+='{';
    j.put("active",f.suspended());j.put("fault",rig.fault);
    j.put("canCover",f.canDeploy(1));j.put("canExtract",f.canDeploy(2));
    j.tick("start",rig.start);j.tick("coverReleased",rig.cover);j.tick("drogues",rig.drogues);
    j.tick("pilots",rig.pilots);j.tick("mains",rig.mains);j.tick("descent",rig.settled);
    j.tick("manualCover",rig.manualCover);j.tick("manualPilots",rig.manualPilots);
    j.put("open",rig.openCount());j.put("force",rig.force);j.put("moment",rig.moment);
    j.put("maxG",rig.peakG);j.put("peakTension",rig.peakTension);
    j.key("cover");
    if (rig.cover<0) s+="null";
    else {
        s+='{';j.put("mass",data::cover_kg);j.put("r",rig.nodes[coverNode].r);
        j.put("v",rig.nodes[coverNode].v);j.put("landed",rig.landed[coverNode]);s+='}';
    }
    j.key("canopies");s+='[';
    if (rig.start>=0) for (unsigned i=0;i<rig.fabric.size();++i) {
        if (i) s+=',';
        s+='{';
        const auto& fabric=rig.fabric[i];
        const auto group=canopyGroup(i);
        j.put("index",i);j.put("group",group);j.put("stage",name(fabric.phase));
        j.tick("fired",fabric.fired);j.tick("stretch",fabric.stretch);j.tick("cut",fabric.cut);
        j.tick("full",fabric.full);j.tick("released",fabric.released);
        j.put("diameter",data::chute_size[group]);j.put("length",data::tether[group]);
        j.put("parent",rig.parent(i));j.put("mass",rig.weight(i));
        j.put("fill",fabric.fill);j.put("areaCd",rig.areaCd(i));
        j.put("extension",fabric.linked()?fabric.extension:0.);
        j.put("tension",fabric.tension);j.put("peak",fabric.peak);j.put("landed",rig.landed[i]);
        if (rig.active(i)) {
            j.put("r",rig.nodes[i].r);j.put("v",rig.nodes[i].v);
            if (fabric.linked()) j.put("anchor",rig.anchor(i,b).r);
        }
        s+='}';
    }
    s+="]}";
    writeSea(j,f,state.role==SI_PILOT);
    writeRecovery(j,f);
    writeDesk(j,ReturnDesk(state,r));
    // Keep local weather at the launch site after the vehicle moves away.
    j.put("padWind",site.local(padWind(f,site)));
    j.key("storm");
    if (!f.squall.started()) s+="null";
    else {
        s+='{';
        j.tick("onset",f.squall.onset);
        const auto optic=Quaternion::about(Z,data::rail_yaw).apply(GroundCamera::pier);
        j.put("extinction",f.squall.extinction(f.tick));
        j.put("lensExtinction",f.squall.pathAverage(f.tick,optic));
        j.put("east",f.squall.east(f.tick)); j.put("north",f.squall.offset);
        j.put("distance",f.squall.distance(f.tick)); j.put("overcast",f.squall.overcast(f.tick));
        s+='}';
    }
    j.put("padSound",atmosphere(data::deck+8.,f.options.atmosphere).sound);
    // A short-lived local mechanism cue. Looking back through the real
    // event stream also reconstructs the last contact after loading a save.
    double contact=-1;
    unsigned cue=SI_CUE_NONE;
    for (auto it=f.events.rbegin();it!=f.events.rend() && f.tick-it->tick<ticks(1.5);++it) {
        const std::string_view e=it->key;
        if (e=="belt-secured" || e=="belt-released") cue=SI_CUE_BELT;
        else if (e=="hatch-sealed" || e=="inner-latched" || e=="outer-clear" || e=="hatch-open") cue=SI_CUE_HATCH;
        else if (e=="cabin-ready" || e=="hold" || e=="resume" || e=="escape-ignition") cue=SI_CUE_RELAY;
        else if (e=="solid-cutoff" || e=="core-cutoff" || e=="upper-cutoff" ||
                 e=="early-cutoff" || e=="service-cutoff" || e=="shield-free") cue=SI_CUE_STAGE;
        else continue;
        contact=seconds(it->tick);
        break;
    }
    j.put("soundCue",cue); j.put("soundTime",contact);
    j.put("pitchFaultDeg",(f.options.pitchBias-data::pitch_trim)/rad);
    j.optional("cutoffAt",f.options.earlyCutoff>=0,f.options.earlyCutoff);
    j.put("windSetting",f.options.wind);
    j.put("airSetting",f.options.atmosphere);
    // Compact, bounded knots: ticks from release, centimetres ENU, newtons,
    // grams/second. Include the exact present endpoint between 4 Hz samples.
    j.key("soundPath"); s+='[';
    auto acoustic=[&](const AcousticSample& sample) {
        if (s.back()!='[') s+=',';
        j.value(sample.age);
        for (double v:{sample.source.x*100,sample.source.y*100,sample.source.z*100,
                       sample.thrust,sample.flow*1000}) {
            s+=',';j.value(std::llround(v));
        }
    };
    for (const auto& sample:state.soundPath) acoustic(sample);
    if (!f.grounded() && (f.tick-f.launched)%5!=0 && r.air.rho>0 && r.air.sound>0 &&
        (state.soundPath.empty() || state.soundPath.back().age!=f.tick-f.launched))
        acoustic(AcousticSample::from(f,r));
    s+=']';
    j.put("wind",r.wind); j.put("rho",r.air.rho); j.put("pressure",r.air.pressure);
    j.optional("temperature",r.air.kelvin>0,r.air.kelvin);
    j.optional("sound",r.air.sound>0,r.air.sound);
    j.put("attached",f.attached);
    j.body(b);
    j.put("com",m.centre); j.put("inertia",m.inertia);
    j.put("mass",m.kg); j.put("relative",r.relative);
    j.put("thrust",r.engine.thrust); j.put("firing",r.engine.firing);
    j.put("altitude",r.height); j.put("speed",b.s.v.length());
    j.put("vertical",r.radial); j.put("elevation",r.elevation);
    j.put("proper",r.proper); j.put("dynamic",r.pressure);
    j.optional("mach",r.air.sound>0,r.mach); j.put("peakQ",f.maxQ); j.put("peakG",f.maxG);
    j.tick("peakTick",f.maxQ>0 ? f.peakTick:-1);
    j.put("energy",orbit.energy); j.put("eccentricity",orbit.eccentricity);
    j.put("inBand",inBand(orbit)); j.put("bound",orbit.bound);
    j.put("intersects",orbit.intersects);
    j.put("perigee",orbit.periapsis); j.optional("apogee",orbit.bound,orbit.apoapsis);
    j.optional("period",orbit.bound,orbit.period);
    j.optional("inclination",orbit.planeDefined,orbit.inclination);
    j.put("turns",f.sweep/tau); j.tick("quietTick",f.quiet);
    j.optional("coastMin",f.quiet>=0,f.minApsis); j.optional("coastMax",f.quiet>=0,f.maxApsis);
    j.key("parts");s+='[';
    for (unsigned i=0;i<Count;i++) {
        if (i) s+=',';
        s+='{';
        const bool attached=f.attached&(1u<<i);
        const auto& tr=f.detached[i];
        j.put("id",partName[i]);
        j.put("attached",attached);
        if(f.restrained(i)) j.put("restrained",true);
        j.put("station",station(i));
        // Charge on the hook belongs to the incoming stage. The flight
        // inventory and primary centre change only on seating the load.
        const bool suspended=!attached && f.yard.segment()==1 && (f.yard.payload()&(1u<<i));
        const double stored=suspended?Yard::incoming()[i]:f.stores[i];
        if (suspended) j.put("suspended",true);
        j.put("mass",i==CM && rig.start>=0?m.kg:data::dry[i]+stored);
        j.put("propellant",stored); j.put("initial",inventory()[i]);
        const double jet=f.jetFlow(i);
        const auto cjm=i==ES?f.jettison():MotorSample{};
        j.put("flow",r.engine.outflow[i]+jet+cjm.flow);
        if(i==ES) j.put("jettisonN",cjm.force);
        j.put("jetFlow",jet);
        j.put("noseFlow",jet*data::ejection_share/3);
        j.put("baseFlow",jet*(1.-data::ejection_share)/3);
        j.tick("released",tr.released); j.tick("landed",tr.landed);
        if (!attached && f.yard.live()) j.put("pending",true);
        else if (!attached) j.body(tr.body);
        s+='}';
    }
    s+="]}";
    return s;
}
