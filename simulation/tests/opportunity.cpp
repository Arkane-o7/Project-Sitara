#include "sitara/opportunity.hpp"
#include "sitara/forecast.hpp"
#include "../src/session.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static void inspect(const Flight& f,const ReturnWindow& w) {
    const auto& p=w.plan;
    const auto& a=p.arrival;
    CHECK(w.valid() && w.calculated==f.tick && p.at>f.tick);
    CHECK(a.site.chart.kind==SurfaceKind::Ocean && !a.site.chart.nearShore);
    CHECK(p.gamma<0 && p.mainKg+data::return_margin<f.stores[SM]);
    std::printf("Ignition %lld at %.4f h, estimated splash %.4f h %.5f %.5f, distance %.0f m. "
                "Sun %+.2f deg. Burn %.2f s, to splash %.2f min, from cutoff %.2f min.\n",
                (long long)p.at,seconds(p.at-f.launched)/3600.,(w.when-f.world()+f.met())/3600.,
                a.site.lat/rad,a.site.lon/rad,w.range,w.sun/rad,p.burn,
                (p.flight+a.duration)/60.,(p.flight+a.duration-p.burn)/60.);
}

int main() {
    Flight f;
    CHECK(!recommend(f,false).valid());
    CHECK(f.board() && f.ready() && f.start());
    while(f.phase!=Phase::Orbit && !f.terminal() && f.tick<180000) f.step();
    CHECK(f.phase==Phase::Orbit && f.tick==176437);
    const auto snapshot=f;
    const auto target=returnArea(f,false);
    const auto selected=recommend(f,false);
    inspect(f,selected);
    CHECK(selected.range<target.radius);
    CHECK(std::abs(selected.when-seconds(f.launched)-data::duration)<7200);
    const auto fine=searchWindow(f,target,2);
    inspect(f,fine);
    CHECK(std::abs(seconds(selected.plan.at-fine.plan.at))<.2);
    CHECK(std::abs(selected.range-fine.range)<1000.);
    const auto next=recommend(f,true);
    inspect(f,next);
    CHECK(next.when<selected.when && next.when>f.world());
    CHECK(f.tick==snapshot.tick && f.events.size()==snapshot.events.size() &&
          f.home.armed<0 && f.stores==snapshot.stores && (f.primary.s.r-snapshot.primary.s.r).length()==0);
    const auto ocean=TrainingArea{5.02*rad,56.37*rad,20000.,11000.,14000.};
    auto shortPass=searchWindow(f,ocean);
    inspect(f,shortPass);
    CHECK(shortPass.range<3000. && std::abs(shortPass.plan.at-193041)<ticks(5.));
    // The negative cases must not synthesize a successful opportunity.
    auto inland=TrainingArea{18.176*rad,16.986*rad,80000.,11000.,12000.};
    CHECK(!searchWindow(f,inland).valid());
    inland.lat=std::nan("");
    CHECK(!searchWindow(f,inland).valid());
    auto dead=f;
    dead.stores[SM]=1;
    CHECK(!recommend(dead,false).valid());
    Live live;
    auto& coast=live.flight;
    coast=f;
    live.requested=10000.;
    coast.schedule=shortPass;
    CHECK(!coast.armReturn());
    CHECK(coast.approveWindow() && !coast.approveWindow());
    const auto prep=shortPass.prepare();
    const auto runTo=[&](Tick until,double cap) {
        while(coast.tick<until && !coast.terminal()) coast.step();
        CHECK(coast.tick==until && live.effective()==cap);
    };
    runTo(prep-ticks(90.),100.);
    runTo(prep-ticks(30.),1.);
    runTo(prep-ticks(25.),5.);
    runTo(prep-ticks(3.),1.);
    runTo(prep-1,1.);
    CHECK(coast.schedule.notice>0 && coast.home.armed<0);
    auto veto=coast;
    CHECK(veto.clearWindow() && !veto.schedule.pending() && !veto.clearWindow());
    veto.step();
    CHECK(veto.home.armed<0 && veto.phase==Phase::Orbit);
    auto expired=coast;
    expired.schedule.consent=-1;
    expired.step();
    CHECK(expired.home.armed<0 && expired.schedule.missed==prep);
    auto noPower=coast;
    noPower.switchDevice(BusDevice,false);
    noPower.step();
    CHECK(!noPower.schedule.pending() && noPower.home.armed<0);
    coast.step();
    CHECK(coast.home.armed==prep && coast.steering.mode==Pointing::Retro);
    CHECK(coast.home.plan.at==shortPass.plan.at && coast.home.plan.arrival.valid());
    CHECK(coast.home.plan.arrival.site.chart.kind==SurfaceKind::Ocean);
    auto abort=coast;
    CHECK(abort.cancelReturn() && !abort.schedule.pending() && abort.home.armed<0);
    runTo(prep+ticks(3.)+1,10.);
    runTo(shortPass.plan.at-ticks(10.)-1,10.);
    runTo(shortPass.plan.at-ticks(10.),1.);
    runTo(shortPass.plan.at-1,1.);
    CHECK(coast.steering.locked>=0 && !coast.canCommit());
    CHECK(coast.home.plan.at==shortPass.plan.at);
    auto tooFar=coast;
    tooFar.schedule.plan.arrival.site.lon+=.02;
    tooFar.step();
    CHECK(tooFar.phase==Phase::Orbit && tooFar.home.armed<0 && tooFar.schedule.missed==tooFar.tick);
    auto dark=coast;
    dark.switchDevice(BusDevice,false);
    dark.step();
    CHECK(dark.phase==Phase::Orbit && dark.home.armed<0 && !dark.schedule.pending());
    coast.step();
    CHECK(live.effective()==1.);
    CHECK(coast.home.start==shortPass.plan.at && coast.phase==Phase::Deboost);
    CHECK(coast.schedule.fired==coast.tick && !coast.schedule.pending());
    while(!coast.terminal() && coast.sea.touch<0 && coast.tick<shortPass.plan.at+ticks(3000.)) coast.step();
    CHECK(coast.phase==Phase::Afloat && coast.sea.touch==coast.tick);
    const auto pos=coast.sea.site, aim=shortPass.plan.arrival.site;
    const double delta=data::radius*(geographic(pos.lat,pos.lon).up-geographic(aim.lat,aim.lon).up).length();
    std::printf("Early flight at %lld tick. Forecast vs live %.1f m and %+.3f s. %.2f min since cutoff.\n",
                (long long)coast.tick,delta,coast.sea.when-shortPass.when,(coast.sea.when-seconds(coast.home.stop))/60.);
    CHECK(delta<3000. && std::abs(coast.sea.when-shortPass.when)<8.);
    CHECK(f.armReturn());
    CHECK(!recommend(f,false).valid());
}
