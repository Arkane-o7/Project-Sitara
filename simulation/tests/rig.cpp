#include "sitara/rig.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
int main() {
    const auto initial=aggregate(inventory(),bit(CM));
    Rig rig;
    CHECK(rig.retained(initial).kg==5000. && rig.fabric.size()==10);
    CHECK(rig.areaCd(0)==0.);
    const auto frame=launchFrame(40);
    Rigid body;
    body.s.r=frame.up*(data::radius+7000.);
    body.s.v=spin.cross(body.s.r)-frame.up*148.;
    body.att={frame.rotation(),{.04,-.02,.01}};
    const auto before=body;
    double m=initial.kg;
    Vec3 angular=body.att.q.apply(product(initial.inertia,body.att.rate));
    auto fire=[&](int id) {
        rig.deploy(id,0,body,initial,Vec3{});
        const auto retained=rig.retained(initial);
        double total=retained.kg;
        auto offset=(body.s.r-before.s.r)*total;
        auto impulse=(body.s.v-before.s.v)*total;
        auto spinOut=body.att.q.apply(product(retained.inertia,body.att.rate))
            +(body.s.r-before.s.r).cross(impulse);
        for (unsigned i=0;i<rig.nodes.size();++i) if (rig.active(i)) {
            const auto state=rig.nodes[i];
            const auto dm=rig.weight(i);
            total+=dm;
            offset=offset+(state.r-before.s.r)*dm;
            impulse=impulse+(state.v-before.s.v)*dm;
            spinOut=spinOut+(state.r-before.s.r).cross((state.v-before.s.v)*dm);
        }
        CHECK(std::abs(total-m)<1e-9 && offset.length()/m<1.e-8);
        CHECK(impulse.length()/m<1e-10 && (spinOut-angular).length()/angular.length()<1.e-8);
    };
    for (int i:{0,1,10,2,3,4,5,6,7,8,9}) fire(i);
    CHECK(rig.active(10) && rig.retained(initial).inertia.x>0.);
    CHECK(rig.fabric[7].phase==Opening::Stretch && rig.areaCd(7)==0.);
    CHECK(rig.retained(initial).kg==4702.);
    auto& test=rig.fabric[2];
    CHECK(test.stretch<0 && test.fill==0.);
    rig.nodes[2].r=rig.anchor(2,body).r+frame.up*(data::tether[1]+.01);
    rig.inflate(body,1);
    CHECK(test.phase==Opening::Inflating && test.stretch==1);
    rig.inflate(body,1+ticks(1.));
    CHECK(test.phase==Opening::Reefed && test.fill==data::reef_area[1]);
    rig.inflate(body,1+ticks(3.));
    CHECK(test.phase==Opening::Expanding && test.cut==1+ticks(3.));
    rig.inflate(body,1+ticks(5.));
    CHECK(test.phase==Opening::Full && test.fill==1.);
    const auto still=body.s;
    rig.deploy(7,3,body,initial,Z);
    CHECK((body.s.v-still.v).length()==0. && rig.fabric[7].fired==0);
    CHECK(rigLine(20,19,50,2)==0. && rigLine(20,20.2,-200,2)==0.);
    CHECK(rigLine(20,20.2,1,2)>rigLine(20,20.2,0,2));
    std::printf("Ten canopies and cover released without mass or momentum loss. Payload %.1f kg\n",
        rig.retained(initial).kg);
}
