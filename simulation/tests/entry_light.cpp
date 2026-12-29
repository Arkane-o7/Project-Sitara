#include "sitara/entry_light.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

#define CHECK(x) do { if(!(x)){std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while(0)

int main() {
    CHECK(si_entry_light_stride()==SI_ENTRY_VERTEX);
    double reference=0.;
    for(int low:{0,1}) {
        auto* scene=si_entry_light_new(low);
        CHECK(scene);
        auto render=[&](double t,double flux,double kelvin,double speed,double angle) {
            return si_entry_light_draw(scene,t,flux,kelvin,
                speed*std::sin(angle),0.,speed*std::cos(angle),-20.,1.,-6.);
        };
        CHECK(!render(5,0,295,7500,0.));
        CHECK(!render(5,200000,295,0,0.));
        CHECK(!render(5,300000,295,7000,3.14)); // no shield mapping for a tumbling vehicle
        CHECK(!render(5,4701,295,7422,0.));
        CHECK(render(10,40001,340,7452,.19)>0);
        const double early=si_entry_light_gas(scene);
        CHECK(early>0. && si_entry_light_skin(scene)==0.);
        const auto count=render(30,419823,1247,6693,.19);
        CHECK(count>0 && count<=(low?3200:12500));
        CHECK(count==si_entry_light_capacity(scene));
        CHECK(si_entry_light_count(scene)==si_entry_light_index_capacity(scene));
        const auto* data=si_entry_light_vertices(scene);
        const std::vector<float> peak(data,data+SI_ENTRY_VERTEX*count);
        const double hot=si_entry_light_gas(scene);
        if(!low) reference=hot;
        CHECK(reference==hot && hot>early && hot<=1.);
        CHECK(si_entry_light_skin(scene)>0.);
        const auto triangles=si_entry_light_count(scene);
        const auto* indices=si_entry_light_indices(scene);
        CHECK(triangles>0 && triangles<=count*6 && triangles%3==0);
        for(int i=0;i<triangles;++i) CHECK(indices[i]<unsigned(count));
        double front=0.,tail=0.,mass=0.,moment=0.;
        for(int j=0;j<count;++j,data+=SI_ENTRY_VERTEX) {
            for(int i=0;i<SI_ENTRY_VERTEX;++i) CHECK(std::isfinite(data[i]));
            CHECK(std::abs(data[6])<=1.);
            CHECK(data[3]>=0. && data[4]>=0. && data[5]>=0.);
            front=std::min(front,double(data[2]));
            tail=std::max(tail,double(data[2]));
            if(data[2]>6.){moment+=data[0];mass++;}
        }
        CHECK(front<-.16 && front>-.85 && tail>8. && mass>0. && moment/mass>.60);
        CHECK(render(30.05,419823,1247,6693,.19)==count);
        CHECK(!std::equal(peak.begin(),peak.end(),si_entry_light_vertices(scene)));
        CHECK(render(35,244058,1539,4967,.19)==count);
        CHECK(si_entry_light_gas(scene)<hot);
        const double hotSkin=si_entry_light_skin(scene);
        CHECK(render(40,0,1065,286,.01)>0);
        CHECK(si_entry_light_gas(scene)==0. && si_entry_light_skin(scene)<hotSkin);
        CHECK(si_entry_light_count(scene)<triangles);
        CHECK(!render(45,0,757,0,0.));
        CHECK(!render(43,NAN,1000.,7000,.1));
        CHECK(si_entry_light_count(scene)==0);
        CHECK(render(30,419823,1247,6693,.19)==count);
        CHECK(std::equal(peak.begin(),peak.end(),si_entry_light_vertices(scene)));
        std::printf("%s %d vertices, %d triangles, front %.3f m, wake %.3f m\n",
            low?"low":"high",count,triangles/3,front,tail);
        si_entry_light_free(scene);
    }
}
