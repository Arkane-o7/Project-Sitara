#include "sitara/scalar.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
namespace {
// A deterministic, bounded displacement in a local tangent plane. We model
// error in the delivered report, not the receiver's navigation solution.
Observation observe(Vec3 pos,Source kind,double radius,Tick t,unsigned seed) {
    const auto axes=seaAxes(pos);
    const double a=tau*(double(seed%65521)/65521.)+seconds(t)*.13+(kind==Source::Flash?1.7:0.);
    const auto error=(axes.east*scalar::cos(a)+axes.north*scalar::sin(a))*(radius*(.65+.28*scalar::sin(2.3*a)));
    return {displace(pos,error),t,t,radius,kind};
}

bool visible(double height,double distance,double receiver,double limit) {
    if(height<=0. || distance>limit) return false;
    const auto arc=[](double h) {return data::radius*scalar::acos(data::radius/(data::radius+h));};
    return distance<=arc(height)+arc(receiver);
}
} // namespace

double Observation::uncertainty(Tick now) const {
    return radius+data::fix_growth*seconds(std::max<Tick>(0,now-measured));
}
Observation Recovery::latest(Tick now) const {
    if(boat.sight(now)) return boat.local;
    auto best=estimate;
    for(const auto& fix:{radio,optical}) {
        if(!fix.valid() || fix.received>now) continue;
        if(!best.valid() || fix.uncertainty(now)<best.uncertainty(now)) best=fix;
    }
    return best;
}

void Flight::requestAids(unsigned mask) {
    auto& r=rescue;
    const auto before=r.working();
    r.requested=mask;
    if(r.enabled<0 || (!before && r.working())) r.enabled=tick;
    if(!(r.working()&2)) r.flash=false;
    habitat.setAidLoad((r.working()&1?data::aid_load[0]:0.)+(r.working()&2?data::aid_load[1]:0.));
}

bool Flight::setAids(unsigned mask) {
    if(phase!=Phase::Afloat || mask>3 || (rescue.enabled>=0 && mask==rescue.requested)) return false;
    requestAids(mask);
    mark("locator-switch",bit(CM),mask);
    return true;
}
bool Flight::faultAids(unsigned mask) {
    if(!mask || mask>3 || rescue.fault || (phase!=Phase::Orbit && !returning() && phase!=Phase::Afloat))
        return false;
    rescue.fault=mask;
    if(rescue.enabled>=0) requestAids(rescue.requested);
    mark("locator-damage",bit(CM),mask);
    return true;
}

void Flight::updateAids() {
    auto& r=rescue;
    const auto& timing=data::aid_period;
    if(r.enabled<0 && tick-sea.touch>=ticks(timing[0])) {
        requestAids(3);
        mark("locator-auto",bit(CM),r.working());
    }
    // Once transmitted, an update no longer depends on capsule power.
    if(r.pending.valid() && tick>=r.pending.received) {
        if(!r.radio.valid()) mark("locator-heard",0,r.pending.radius);
        r.radio=r.pending;
        r.pending={};
    }
    const unsigned on=habitat.powered?r.working():0;
    const Tick age=tick-r.enabled;
    const auto pulse=age%ticks(timing[2]);
    r.flash=(on&2) && pulse<ticks(timing[3]);
    const bool transmit=(on&1) && age%ticks(timing[1])==0;
    if(transmit || (r.flash && pulse==0)) {
        const auto up=fixedAt(primary.s.r,world()).unit();
        const auto emitter=primary.s.r+primary.att.q.apply(Z)*data::aid_heights[1];
        const double height=emitter.length()-data::radius-sea.now.wave.level;
        const double distance=seaRange(r.ship.at(tick),up);
        if(transmit) {
            r.lastSent=tick;
            if(well.entered<0 && visible(height,distance,data::aid_heights[0],data::aid_ranges[0])) {
                r.pending=observe(up,Source::Radio,data::fix_error,tick,seed);
                r.pending.received+=ticks(timing[4]);
            }
        }
        if(well.entered<0 && r.flash && pulse==0 && visible(height,distance,data::aid_heights[0],data::aid_ranges[1])) {
            const double error=std::max(data::fix_error,distance*data::optical_error);
            if(!r.optical.valid()) mark("flash-sighted",0,error);
            r.optical=observe(up,Source::Flash,error,tick,seed);
        }
    }
    if(r.first>=0) return;
    if(r.radio.valid() || r.optical.valid() || r.boat.sight(tick)) {
        r.first=tick;
        mark(r.overdue<0?"rescue-contact":"late-contact",0,r.latest(tick).uncertainty(tick));
        return;
    }
    if(tick-sea.touch>=ticks(data::contact_grace[0]) && r.overdue<0) {
        r.overdue=tick;
        mark("contact-overdue");
    }
    if(tick-sea.touch>=ticks(data::contact_grace[1])) fail("contact-missed");
}

} // namespace sitara
