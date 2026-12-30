#include "sitara/flight.hpp"

namespace sitara {
namespace {
constexpr double suited=data::exit_mass[0]+data::exit_mass[1];
constexpr auto span=data::exit_time;
double eased(Tick elapsed,double duration) {
    const double t=std::clamp(seconds(elapsed)/duration,0.,1.);
    return t*t*(3.-2.*t);
}
Vec3 between(Vec3 a,Vec3 b,double t) {
    return a+(b-a)*t;
}
// Parallel-axis correction to the diagonal inertia about the current centre.
Vec3 pointInertia(Vec3 r,double kg) {
    const double x=r.x*r.x,y=r.y*r.y,z=r.z*r.z;
    return Vec3{y+z,x+z,x+y}*kg;
}
}

Vec3 Egress::seat(unsigned index) {
    const auto& a=data::exit_couch;
    return {(double(index)-1.)*a[0],a[1],a[2]};
}

// A chair travels empty from its bay and returns loaded. On the common
// track it has to clear the work party before translating sideways. Stop
// before each change of axis. A centre chair can go straight through.
Vec3 Egress::carriage(unsigned index,Tick roll) {
    const auto& p=data::exit_path;
    const Vec3 platform{0.,p[2],p[1]};
    const Vec3 bay{seat(index).x*1.6,p[3],p[1]};
    if(index==1) return between(platform,bay,eased(roll,span[6]));
    const Vec3 turn{0.,data::exit_cross,p[1]};
    const Vec3 aligned{bay.x,turn.y,p[1]};
    const auto first=ticks(span[6]*.34),second=ticks(span[6]*.72);
    if(roll<first) return between(platform,turn,eased(roll,seconds(first)));
    if(roll<second) return between(turn,aligned,eased(roll-first,seconds(second-first)));
    return between(aligned,bay,eased(roll-second,seconds(ticks(span[6])-second)));
}

Vec3 Egress::position(unsigned index) const {
    return crew[index].start<0?seat(index):crew[index].position;
}

Mass Egress::redistribute(Mass full,double airChange) const {
    // The three suited design masses already belong to CM dry mass.
    // Replace each original point with the share still on the capsule.
    // Gas gain or loss is treated as centred in the small cabin.
    Mass m=full;
    m.kg+=airChange;
    Vec3 first{};
    for(unsigned i=0;i<crew.size();++i) {
        const auto& c=crew[i];
        if(c.start<0) continue;
        const auto before=seat(i)-full.centre;
        const auto now=c.position-full.centre;
        const double carried=suited*c.weight;
        m.kg+=carried-suited;
        first=first+now*carried-before*suited;
        m.inertia=m.inertia+pointInertia(now,carried)-pointInertia(before,suited);
    }
    const auto shift=first/m.kg;
    m.centre=m.centre+shift;
    m.inertia=m.inertia-pointInertia(shift,m.kg);
    return m;
}

Vec3 CabinMotion::origin() const {
    return Egress::seat(seat-1)+Vec3{0.,-.183,.125};
}

Vec3 CabinMotion::grip() const {
    return {(double(seat)-2.)*width,.030,origin().z+height};
}

double CabinMotion::lift() const {
    return std::clamp(hip.z-origin().z,0.,height);
}

const char* CabinMotion::activity() const {
    return !moving()?"grip":braking?"catch":pulse?"push":"drift";
}

void CabinMotion::release(unsigned n) {
    seat=n;
    hip=origin();
}

bool CabinMotion::push(Vec3 to) {
    const auto displacement=to-hip;
    if(displacement.length()<1.e-8) return false;
    target=to;
    direction=displacement.unit();
    pulse=ticks(.4);
    return true;
}

void CabinMotion::recall(unsigned next) {
    nextCrew=next;
    goal=Seat;
    if(moving() && !braking) intercept=braking=true;
}

bool CabinMotion::order(unsigned key) {
    const bool top=hip.z==grip().z;
    if(key==6 && goal!=Seat) {
        recall();
        return true;
    }
    if(nextCrew) return false;
    if(key==5 && (goal!=Manual || (moving() && !braking))) {
        goal=Manual;
        if(moving() && !braking) intercept=braking=true;
        return true;
    }
    if(moving() || goal!=Manual) return false;
    switch(key) {
    case 1: return push(grip());
    case 2: return (!top || hip.x==grip().x) && push(origin());
    case 3: return top && push({-width,hip.y,hip.z});
    case 4: return top && push({width,hip.y,hip.z});
    case 7: return hip.z==origin().z;
    case 8: case 9:
        if(top && hip.x==(key==8?-width:width)) return false;
        goal=key==8?Port:Starboard;
        return true;
    default: return false;
    }
}

void CabinMotion::guide() {
    if(goal==Manual) return;
    const auto centre=grip();
    if(goal==Seat) {
        push(hip.z==centre.z && hip.x!=centre.x?centre:origin());
    } else if(hip.z!=centre.z) {
        push(centre);
    } else if(!push({goal==Port?-width:width,hip.y,hip.z})) {
        goal=Manual;
    }
}

// Equal and opposite internal impulses. A coasting occupant needs a real
// stopping distance, including when the player catches the reachable rim.
// Decelerate into the end grips. Clip the integration time on the final
// step, never the live speed on crossing a graphical boundary.
bool CabinMotion::step(double kg) {
    if(!moving()) guide();
    if(!moving()) return false;
    const double inverse=1./unitKg+1./(kg-unitKg);
    const double remaining=(target-hip).length();
    const double stop=speed*speed/(2.*gripN*inverse);
    if(intercept) {
        if(stop<remaining) target=hip+direction*stop;
        intercept=false;
    }
    if(speed>0. && remaining<=stop+speed*dt) braking=true;
    if(braking) {
        pulse=0;
        const double distance=(target-hip).length();
        if(speed==0. || 2.*distance<=dt*speed+1.e-12) {
            hip=target;
            speed=0.;
            braking=false;
            return true;
        }
        const double next=speed-.5*speed*speed*dt/distance;
        hip=hip+direction*(.5*dt*(speed+next));
        speed=next;
    } else {
        double next=speed;
        if(pulse) {
            // Short pushes (e.g. just after a catch) must leave room to
            // brake at the same grip limit at the end of this tick.
            const double a=gripN*inverse;
            const double half=.5*a*dt;
            const double cap=std::sqrt(half*half+a*(2.*remaining-speed*dt))-half;
            next=std::min(speed+pushN*inverse*dt,cap);
            --pulse;
        }
        hip=hip+direction*(.5*dt*(speed+next));
        speed=next;
    }
    return false;
}

Mass CabinMotion::redistribute(Mass full) const {
    const Vec3 before=Egress::seat(seat-1)-full.centre;
    const Vec3 offset=hip-origin();
    const Vec3 shift=offset*(unitKg/full.kg);
    full.centre=full.centre+shift;
    full.inertia=full.inertia+(pointInertia(before+offset,unitKg)-pointInertia(before,unitKg))
                 -pointInertia(shift,full.kg);
    return full;
}

Air Flight::deckAir() const {
    return atmosphere(primary.s.r.length()-data::radius,options.atmosphere);
}

bool Flight::mayExit(unsigned action) const {
    if(phase!=Phase::Deck || well.dry<0 || well.depth>1.e-5 || well.support<=0.) return false;
    const auto& e=egress;
    if(action==1) return e.valve<0 && deckAir().pressure>0.;
    if(action==2) return e.opening<0 && e.balanced>=0 &&
                        std::abs(habitat.totalPa()-deckAir().pressure)<=data::exit_limit;
    return action>=3 && action<=5 && e.open>=0 && !e.active && (habitat.occupants&(1u<<(action-3)));
}

bool Flight::releaseSeat(unsigned seat) {
    if(seat<1 || seat>3 || phase!=Phase::Deck || egress.open<0 ||
       (egress.active && egress.active!=seat)) return false;
    const auto flag=1u<<(seat-1);
    auto& c=egress.crew[seat-1];
    if(!(habitat.occupants&flag) || c.released>=0) return false;
    egress.unbelted|=flag;
    c.released=tick;
    mark("belt-released",bit(CM),seat);
    return true;
}

bool Flight::exitCommand(unsigned action) {
    if(!mayExit(action)) return false;
    auto& e=egress;
    if(action==1) {
        e.valve=tick;
        mark("valve-open",bit(CM),habitat.totalPa()-deckAir().pressure);
    } else if(action==2) {
        e.opening=tick;
        mark("hatch-opening",bit(CM));
    } else {
        e.active=action-2;
        auto& c=e.crew[e.active-1];
        c.start=tick;
        c.position=Egress::seat(e.active-1);
        mark("assist-start",bit(CM),e.active);
    }
    return true;
}

void Flight::stepExit() {
    auto& e=egress;
    if(e.valve<0) return;
    const auto air=deckAir();
    if(e.moving()) {
        e.travel=std::min(1.,seconds(tick-e.opening)/span[1]);
        if(e.travel>=1.) {
            e.open=tick;
            mark("hatch-open",bit(CM));
        }
    }
    const auto& areas=data::exit_area;
    const double uncovered=std::clamp((e.travel-.25)/.75,0.,1.);
    const auto prior=habitat.warnings;
    e.flow=habitat.vent(air,std::lerp(areas[0],areas[1],uncovered*uncovered*(3.-2.*uncovered)),dt);
    if(e.opening<0) {
        const double dp=habitat.totalPa()-air.pressure;
        e.steady=std::abs(dp)<=data::exit_limit?e.steady+1:0;
        if(e.steady>=ticks(span[0]) && e.balanced<0) {
            e.balanced=tick;
            mark("pressure-equal",bit(CM),dp);
        }
        if(!e.steady && e.balanced>=0) {
            e.balanced=-1;
            mark("pressure-offset",bit(CM),dp);
        }
    }
    if(!e.active) {
        reportWarnings(prior);
        return;
    }
    const unsigned i=e.active-1;
    auto& c=e.crew[i];
    if(c.released<0 && tick-c.start>=ticks(span[2])) releaseSeat(e.active);
    if(c.released>=0) {
        const auto before=bodyMass();
        const auto origin=Egress::seat(i);
        const auto& p=data::exit_path;
        // Move above the couch backs before reaching the shared centreline.
        const Vec3 lift{origin.x,origin.y,p[1]+.32};
        const Vec3 port{0,p[0],p[1]};
        const Vec3 platform{0,p[2],p[1]};
        const auto age=tick-std::max(c.start,c.released);
        const auto through=age-ticks(span[3]+span[4]);
        const auto clear=through-ticks(span[5]);
        if(age<ticks(span[3])) {
            c.position=between(origin,lift,eased(age,span[3]));
        } else if(through<0) {
            // The outboard crew must clear the adjacent couch and
            // line up with the port before translating toward it.
            const auto approach=age-ticks(span[3]);
            const auto lateral=ticks(span[4]*data::exit_align);
            const Vec3 centre{0.,lift.y,lift.z};
            if(i==1) c.position=between(lift,port,eased(approach,span[4]));
            else if(approach<lateral) c.position=between(lift,centre,eased(approach,seconds(lateral)));
            else c.position=between(centre,port,eased(approach-lateral,span[4]-seconds(lateral)));
        } else if(clear<0) {
            const double t=eased(through,span[5]);
            c.position=between(port,platform,t);
            c.weight=1.-t;
        } else {
            c.weight=0.;
            c.position=Egress::carriage(i,clear);
            if(c.outside<0) {
                c.outside=tick;
                habitat.disembark(1u<<i);
                boarded=habitat.occupants!=0;
                mark("crew-clear",bit(CM),e.active);
            }
            if(clear>=ticks(span[6])) {
                c.aboard=tick;
                e.received|=1u<<i;
                mark("crew-received",bit(CM),e.active);
                e.active=0;
                if(e.received==7) transition(Phase::Recovered,"crew-recovered",bit(CM),3);
            }
        }
        // Shift the body reference to the updated centre without translating
        // the shell or changing the velocity of a fixed hull attachment.
        const auto change=bodyMass().centre-before.centre;
        primary.s.r=primary.s.r+primary.att.q.apply(change);
        primary.s.v=primary.s.v+primary.att.q.apply(primary.att.rate.cross(change));
        well.measure(primary.s,world(),0.);
    }
    reportWarnings(prior);
}

} // namespace sitara
