#include "sitara/scalar.hpp"
#include "sitara/opportunity.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
namespace {
struct Coast {
    State s;
    Tick at;
};
struct Search {
    const Flight& f;
    TrainingArea area;
    Ballistic body;
    Vec3 goal;
    Tick stride;

    Coast move(Coast c,Tick at) const {
        while(c.at!=at) {
            const auto step=std::clamp(at-c.at,-stride,stride);
            c.s=coastStep(c.s,seconds(c.at),seconds(step),f.options.j2,body);
            c.at+=step;
        }
        return c;
    }

    ReturnWindow refine(Coast c) const {
        ReturnWindow best;
        // Correct the time along this particular pass using the relative
        // angular velocity over a rotating Earth. Resolve to a physical tick.
        for(int i=0;i<7;++i) {
            if(c.at<=f.tick+ticks(data::return_prepare)) break;
            const auto p=f.predictReturn(c.s,c.at);
            const auto& a=p.arrival;
            if(!p.valid || !a.valid()) break;
            const double when=seconds(c.at)+p.flight+a.duration;
            const auto down=geographic(a.site.lat,a.site.lon).up;
            const double range=data::radius*scalar::atan2(down.cross(goal).length(),down.dot(goal));
            if(when>=area.first && when<=area.last && range<=area.radius &&
               (!best.valid() || range<best.range) && a.site.chart.kind==SurfaceKind::Ocean &&
               !a.site.chart.nearShore && p.mainKg+data::return_margin<=f.stores[SM]) {
                const auto sun=fixedAt(solar(when).direction,when);
                best={p,f.tick,when,range,scalar::asin(std::clamp(down.dot(sun),-1.,1.))};
                best.targetLat=area.lat;
                best.targetLon=area.lon;
                best.radius=area.radius;
            }
            const auto orbital=c.s.r.cross(c.s.v)/c.s.r.dot(c.s.r);
            const auto along=(fixedAt(orbital,when)-spin).cross(down);
            if(along.dot(along)<1.e-10) break;
            const double dt=std::clamp((goal-down).dot(along)/along.dot(along),-240.,240.);
            const Tick delta=std::llround(dt*hz);
            if(!delta) break;
            c=move(c,c.at+delta);
        }
        return best;
    }
};

struct Sweep {
    double age{},along{},across{},out{};
    // Project the angular sweep of one complete preview onto a new orbital
    // frame. This broad phase never supplies the displayed arrival.
    Vec3 screen(const Coast& c) const {
        const auto normal=c.s.r.cross(c.s.v).unit(),up=c.s.r.unit();
        const auto r=up*out+normal.cross(up)*along+normal*across;
        return fixedAt(r,seconds(c.at)+age);
    }
};
}

TrainingArea returnArea(const Flight& f,bool soon) {
    const double goal=seconds(f.launched)+data::duration;
    return {data::return_site[0],data::return_site[1],data::return_radius,
            soon?f.world():goal-data::return_interval,
            soon?f.world()+48*3600.:goal+data::return_interval,
            soon?0.:goal};
}

ReturnWindow searchWindow(const Flight& f,TrainingArea area,unsigned refinement) {
    if(f.phase!=Phase::Orbit || f.attached!=module || f.home.armed>=0 || f.launched<0 ||
       f.stores[SM]<=data::return_margin || f.stores[CM]<=0 || refinement<1 || refinement>4 ||
       !std::isfinite(area.lat+area.lon+area.radius+area.first+area.last+area.preferred) ||
       std::abs(area.lat)>tau/4 || std::abs(area.lon)>tau/2 || area.radius<=0. ||
       area.first>=area.last || area.last<=f.world() || area.last-f.world()>7.*86400.) return {};
    const Search search{f,area,Ballistic::from(f),geographic(area.lat,area.lon).up,
                        ticks(10.)/refinement};
    Coast c{f.primary.s,f.tick};
    const auto initial=std::max(f.tick+ticks(data::return_prepare+1.),
                                ticks(std::max(0.,area.first-5000.)));
    c=search.move(c,initial);
    const Tick limit=ticks(area.last);
    Sweep sweep;
    // A first preview can run into high terrain before extraction. Try
    // alternate phases before concluding that this search cannot be formed.
    for(int n=0;n<5 && c.at<limit;++n) {
        const auto p=f.predictReturn(c.s,c.at);
        const auto& a=p.arrival;
        if(p.valid && a.valid()) {
            const double age=p.flight+a.duration;
            const auto goal=geographic(a.site.lat,a.site.lon+spin.z*(seconds(c.at)+age)).up;
            const auto up=c.s.r.unit(),axis=up.cross(c.s.v).unit();
            sweep={age,axis.cross(up).dot(goal),axis.dot(goal),up.dot(goal)};
            break;
        }
        c=search.move(c,c.at+ticks(240.));
    }
    if(!sweep.age) return {};
    c=search.move(c,initial);
    ReturnWindow best;
    auto current=sweep.screen(c).dot(search.goal);
    double prior=-2.;
    for(;c.at<limit;) {
        const auto next=search.move(c,c.at+search.stride);
        const double after=sweep.screen(next).dot(search.goal);
        // Only evaluate complete return physics at local closest approaches.
        if(current>=prior && current>after && current>.97) {
            const auto candidate=search.refine(c);
            if(candidate.valid()) {
                if(area.preferred==0.) return candidate;
                if(!best.valid() || std::abs(candidate.when-area.preferred)<
                                    std::abs(best.when-area.preferred)) best=candidate;
            }
        }
        prior=current;
        current=after;
        c=next;
    }
    return best;
}

ReturnWindow recommend(const Flight& f,bool soon) {
    auto selected=searchWindow(f,returnArea(f,soon));
    selected.early=soon;
    return selected;
}

ReturnPlan Flight::nextIgnition() const {
    if(!schedule.pending() || tick>=schedule.plan.at) return previewReturn();
    const Search search{*this,{},Ballistic::from(*this),{},ticks(5.)};
    const auto at=search.move({primary.s,tick},schedule.plan.at);
    return predictReturn(at.s,at.at);
}
void Flight::reviewIgnition() {
    home.plan=nextIgnition();
    home.reviewed=tick;
}

bool Flight::chooseWindow(bool early) {
    if(phase!=Phase::Orbit || home.armed>=0 || manoeuvre.running() || schedule.pending() || !habitat.powered) return false;
    const auto pick=recommend(*this,early);
    if(!pick.valid() || pick.prepare()<=tick) return false;
    schedule=pick;
    mark(early?"window-early":"window-nominal",module,seconds(pick.plan.at-tick));
    return true;
}

bool Flight::canApprove() const {
    return phase==Phase::Orbit && schedule.pending() && tick<schedule.prepare() &&
           schedule.consent<0 && !habitat.warnings && mayStart(schedule.plan);
}
bool Flight::approveWindow() {
    if(!canApprove()) return false;
    schedule.consent=tick;
    mark("window-approved",module,seconds(schedule.plan.at-tick));
    stationShip(schedule.plan);
    return true;
}
bool Flight::clearWindow() {
    if(!schedule.pending() || phase!=Phase::Orbit) return false;
    if(home.armed>=0) return cancelReturn();
    schedule.cancelled=tick;
    rescue.withdraw();
    mark("window-cancelled",module);
    return true;
}
bool Flight::verifyWindow(const ReturnPlan& updated) const {
    if(!updated.arrival.valid() || habitat.warnings || !habitat.powered) return false;
    const auto& here=updated.arrival.site;
    const auto& there=schedule.plan.arrival.site;
    if(here.chart.kind!=SurfaceKind::Ocean || here.chart.nearShore) return false;
    const auto a=geographic(here.lat,here.lon).up,b=geographic(there.lat,there.lon).up;
    const auto target=geographic(schedule.targetLat,schedule.targetLon).up;
    const auto angle=scalar::atan2(a.cross(target).length(),a.dot(target));
    return data::radius*angle<=schedule.radius && data::radius*(a-b).length()<=data::return_drift;
}

void Flight::updateWindow() {
    auto& w=schedule;
    if(w.notice<0 && tick>=w.prepare()-ticks(30.)) {
        w.notice=tick;
        mark("window-approach",module,seconds(w.plan.at-tick));
    }
    if(tick!=w.prepare() && tick!=w.plan.at) return;
    const bool prep=tick==w.prepare();
    if(w.consent>=0 && !habitat.warnings && (prep?armReturn():commitReturn())) return;
    w.missed=tick;
    rescue.withdraw();
    const auto reason=w.consent<0?"window-expired":
        !habitat.powered || habitat.warnings?"window-systems":
        prep?"window-unavailable":steering.locked<0?"window-unlocked":"window-recheck";
    mark(reason,module,seconds(w.plan.at-tick));
    if(home.armed>=0) cancelReturn();
}
} // namespace sitara
