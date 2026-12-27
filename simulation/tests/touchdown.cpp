#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <string_view>

using namespace sitara;
#define CHECK(x) do { if(!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static Flight approach(Tick start) {
    Flight f;
    CHECK(f.board() && f.ready() && f.start());
    while(f.tick<176438 && !f.terminal()) f.step();
    CHECK(f.armReturn());
    while(f.tick<start && !f.terminal()) f.step();
    CHECK(f.commitReturn());
    while(f.tick<start+ticks(3000) && !f.terminal() && f.approachHeight()>14.) f.step();
    CHECK(f.suspended() && f.rig.openCount()==3);
    CHECK(f.sea.touch<0);
    return f;
}

static void lower(Flight& f) {
    const auto end=f.tick+100;
    while(f.tick<end && f.sea.touch<0 && !f.terminal()) f.step();
    const auto& s=f.sea;
    std::printf("Tick %lld %s touch %.8f s %8.4f %9.4f. Surface %+.3f m. CG %.5f m. Normal %.4f m/s side %.4f m/s tilt %.3f°\n",
        (long long)f.tick,name(f.phase),s.when,s.site.lat/rad,s.site.lon/rad,s.level,
        s.at.s.r.length()-data::radius,s.hit.normalSpeed,s.hit.sideSpeed,s.hit.angle/rad);
    CHECK(s.touch==f.tick && std::abs(s.hit.gap)<1.e-5);
    CHECK(s.when>f.world()-dt && s.when<=f.world());
    CHECK(s.approachLoad>9. && s.approachLoad<11.);
    CHECK(s.hit.normalSpeed>7.5 && s.hit.normalSpeed<10.);
    CHECK(s.hit.angle>20*rad && s.hit.angle<35*rad && s.site.chart.kind!=SurfaceKind::Unknown);
}

int main() {
    auto inland=approach(180000);
    lower(inland);
    CHECK(inland.terminal() && std::string_view(inland.cause)=="land-impact");
    CHECK(inland.sea.site.chart.kind==SurfaceKind::Land && inland.read().height>1.);
    CHECK(inland.sea.level>350. && inland.sea.level<385.);
    CHECK(std::abs(inland.sea.level-inland.sea.site.level)<1.e-6);
    CHECK(inland.read().height-inland.sea.level>1. && inland.read().height-inland.sea.level<2.);
    CHECK(std::abs(seconds(inland.tick-inland.home.start)-inland.home.plan.flight-
                   inland.home.plan.arrival.duration)<8.);
    auto offshore=approach(193041);
    auto fine=offshore;
    fine.options.refinement=2;
    lower(offshore);
    lower(fine);
    const auto& s=offshore.sea;
    CHECK(offshore.phase==Phase::Afloat && s.site.chart.kind==SurfaceKind::Ocean);
    CHECK(std::abs(fine.sea.when-s.when)<.01 && offshore.rig.openCount()==0);
    CHECK((fine.sea.at.s.r-s.at.s.r).length()<3.);
    for(unsigned i=firstMain;i<coverNode;++i)
        CHECK(offshore.rig.fabric[i].released==s.touch && offshore.rig.fabric[i].tension==0.);
    CHECK(offshore.rig.parent(0)==int(coverNode) && offshore.rig.parent(1)==int(coverNode));
    CHECK(offshore.rig.nodes[coverNode].r.length()-data::radius>2000.);
    const double energy=offshore.habitat.cabinJ;
    for(int i=0;i<ticks(45.);++i) {
        offshore.step();
        fine.step();
    }
    std::printf("Tilt %.3f° peak %.3fg, displacement %.0f kg, refinement %.3f° %.3fg\n",
        s.now.tilt/rad,s.peakG,s.now.hydro.volume*data::salt_water,
        fine.sea.now.tilt/rad,fine.sea.peakG);
    CHECK(s.upright>s.touch && s.now.tilt<25*rad && s.fill[0]==1. && s.fill[3]==0.);
    CHECK(s.peakG>2. && s.peakG<10.);
    CHECK(std::abs(s.peakG-fine.sea.peakG)<.2 && std::abs(s.now.tilt-fine.sea.now.tilt)<rad);
    CHECK(offshore.habitat.cabinJ<energy && offshore.phase==Phase::Afloat);
    CHECK(offshore.rig.parent(0)==int(coverNode) && offshore.rig.parent(1)==int(coverNode));
    CHECK(offshore.rig.fabric[0].tension>0. && offshore.rig.fabric[1].tension>0.);
    CHECK(offshore.rig.nodes[coverNode].r.length()-data::radius>1500.);
    for(unsigned i=firstMain;i<coverNode;++i) CHECK(offshore.rig.landed[i]);
}
