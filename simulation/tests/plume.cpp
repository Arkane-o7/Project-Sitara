#include "sitara/plume.h"
#include <algorithm>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <limits>
#include <vector>
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    auto* f=si_plume_new();
    CHECK(f!=nullptr);
    CHECK(!si_plume_sun(nullptr,6378136.6,44000.,-.145,1.));
    auto* beam=si_plume_sun(f,6378136.6,44000.,-.145,1.);
    CHECK(beam && beam[0]==0. && beam[1]==0. && beam[2]==0.);
    beam=si_plume_sun(f,6378136.6,70000.,-.128,1.);
    CHECK(beam[0]<1. && beam[0]>beam[1] && beam[1]>beam[2] && beam[2]>0.);
    beam=si_plume_sun(f,6378136.6,400000.,.6,1.);
    CHECK(beam[0]==1. && beam[1]==1. && beam[2]==1.);
    CHECK(SI_FX_RCS_TORQUE==SI_FX_VENT_AGE+1+SI_VENT_WORDS);
    CHECK(si_plume_input_size()==SI_FX_RCS_TORQUE+53);
    auto* s=si_plume_input(f);
    s[0]=1;s[5]=1;s[11]=-1;
    s[7]=90; s[8]=-5;
    s[12]=-5;s[13]=.7;
    s[15]=-.95;s[16]=92;s[17]=26;
    auto pair=[&](int idx,double x,double y,double z) {
        for (int k=0;k<2;k++) {
            s[idx+3*k]=k?x:-x;s[idx+3*k+1]=90+y;s[idx+3*k+2]=z-5;
        }
    };
    pair(18,3.92,-10.12,1.48);pair(24,3.92,9.405,1.48);
    pair(30,9.86,0,-5.13);pair(36,3.92,0,0);
    auto sample=[&](double world,double age,unsigned fire,int low=0,double atm=101100.) {
        const int n=si_plume_render(f,world,age,atm,271226,fire,low);
        CHECK(n>=0 && n<=SI_FX_LIMIT);
        int total=0;
        for (int i=0;i<SI_CHANNELS;++i) total+=si_plume_count(f,i);
        CHECK(total==n);
        const float* p=si_plume_vertices(f);
        for(int v=0;v<n*4;++v,p+=SI_FX_STRIDE){
            for (int j=0;j<SI_FX_STRIDE;++j) CHECK(std::isfinite(p[j]));
            CHECK(p[3]>=0 && p[3]<=1 && p[4]>=0 && p[4]<=1);
            CHECK(p[8]>0 && p[8]<=1);
        }
        return std::vector<float>(si_plume_vertices(f),p);
    };
    auto count=[&](int type){return si_plume_count(f,type);};
    CHECK(si_twilight(-.15)>0. && si_twilight(-.15)<si_twilight(-.115));
    CHECK(si_twilight(-.5)==0. && si_twilight(.03)==0.);
    const auto before=sample(50,-1,0);
    CHECK(count(SI_MIST)>0 && int(before.size())==count(SI_MIST)*4*SI_FX_STRIDE);
    s[SI_FX_VENT_AGE]=-1;
    CHECK(sample(50,-1,0).empty() && si_plume_changed(f));
    s[SI_FX_VENT_AGE]=.5;
    const auto onset=sample(50,-1,0);
    CHECK(!onset.empty() && onset.size()<before.size());
    // Residual cloud emitted 1.6 to 3.2 seconds ago, with no new flow.
    s[SI_FX_VENT_TRAIL+1]=4294967295.;
    s[SI_FX_VENT_AGE]=-1;
    const auto tail=sample(50,-1,0);
    CHECK(!tail.empty() && tail.size()<before.size());
    s[SI_FX_VENT_AGE]=.5;
    CHECK(sample(50,-1,0).size()==tail.size()+onset.size());
    s[SI_FX_VENT_TRAIL+1]=.5;
    CHECK(si_plume_render(f,50,-1,101100,271226,0,0)==-1);
    s[SI_FX_VENT_TRAIL+1]=0;
    CHECK(sample(50,-1,0)==onset);
    s[SI_FX_VENT_AGE]=0;
    CHECK(before==sample(50,-1,0));
    CHECK(si_plume_lamp(f)==0 && before!=sample(52,-1,0));
    CHECK(before==sample(50,-1,0) && si_plume_changed(f));
    CHECK(before==sample(50,-1,0) && !si_plume_changed(f));
    s[0]=-1; // swivel even while the clock is stopped
    CHECK(before!=sample(50,-1,0) && si_plume_changed(f));
    s[0]=1;
    CHECK(before==sample(50,-1,0) && si_plume_changed(f));
    s[66]=s[67]=1800;
    sample(60,0,3);
    CHECK(count(SI_BURN)>0 && count(SI_WATER)==0 && si_plume_lamp(f)>0);
    sample(60.6,.6,3);
    CHECK(count(SI_STEAM)>0 && count(SI_WATER)==0);
    const auto lit=sample(61.4,1.4,3);
    CHECK(count(SI_WATER)>0 && count(SI_BURN)>0 && count(SI_STEAM)>0);
    CHECK(lit.size()>sample(61.4,1.4,3,1).size());
    CHECK(sample(61.4,1.4,3)==lit);
    // Same age as a launch, but the primary body left the carrier on
    // the deck. The core remains cold. Never fire the water banks.
    s[SI_FX_RESTRAINED]=1;
    s[66]=s[67]=0;
    for (const auto t:{1.4,7.,13.}) {
        sample(60+t,t,t<7?64:0);
        CHECK(count(SI_WATER)==0 && count(SI_STEAM)==0 && count(SI_MIST)>0);
        CHECK(count(SI_BURN)==0 && count(SI_EJECTION)==0 && si_plume_lamp(f)==0.);
    }
    // A held carrier cannot light its booster engines. The thirteen moving
    // escape outlets still emit individually, even after the shroud departs.
    for(int i=0;i<13;i++){
        auto* jet=s+SI_FX_ESCAPE+7*i;
        jet[0]=i;jet[1]=60.;jet[2]=70.;jet[3]=1.;jet[6]=i==12?7300.:210000.;
        const auto stream=sample(61.,1.,64);
        CHECK(count(SI_BURN)>0 && count(SI_HALO)>0 && !count(SI_EJECTION));
        const auto glow=si_plume_spill(f)+4*(i==12?2:i%4);
        CHECK(glow[0]>i && glow[1]==60. && glow[2]==70. && glow[3]>0.);
        CHECK(stream.size()>sample(61.,1.,64,1).size());
        CHECK(stream==sample(61.,1.,64));
        jet[3]=-1.;
        CHECK(stream!=sample(61.,1.,64) && glow[0]<i);
        jet[6]=0;
        sample(61.,1.,64);
        CHECK(!count(SI_BURN) && !count(SI_HALO) && glow[3]==0.);
    }
    // The same rotatable exit is present in ordinary high-altitude jettison.
    s[SI_FX_RESTRAINED]=0;
    s[SI_FX_ESCAPE+8*7+6]=215000.;
    sample(266.,206.,4,0,0.);
    CHECK(count(SI_BURN)>0 && !count(SI_EXHAUST));
    s[SI_FX_ESCAPE+8*7+6]=0.;
    s[SI_FX_RESTRAINED]=1;
    s[SI_FX_SAMPLES]=3;
    for(int i=0;i<3;++i) {
        auto* path=s+SI_FX_PATH+i*SI_FX_STEP;
        path[0]=5*i;path[3]=4000.+800.*i;path[4]=i==1?700000.:0.;
        path[6]=path[10]=10000.;path[12]=-500.;
    }
    const auto trail=sample(62.,2.,0);
    CHECK(count(SI_EXHAUST)>0 && !count(SI_BURN));
    s[SI_FX_PATH+SI_FX_STEP+12]=400.;
    CHECK(trail!=sample(62.,2.,0));
    s[SI_FX_PATH+SI_FX_STEP+12]=-500.;
    CHECK(trail==sample(62.,2.,0));
    s[SI_FX_PATH+SI_FX_STEP+6]=8000.;
    s[SI_FX_PATH+SI_FX_STEP+8]=6000.;
    CHECK(trail!=sample(62.,2.,0));
    sample(85.,25.,0);
    CHECK(!count(SI_EXHAUST));
    s[SI_FX_SAMPLES]=84;
    CHECK(si_plume_render(f,62.,2.,101100.,1,0,0)<0);
    s[SI_FX_SAMPLES]=0;
    s[SI_FX_RESTRAINED]=0;
    s[66]=s[67]=1800;
    CHECK(sample(61.4,1.4,3)==lit);
    s[12]=4;
    CHECK(sample(61.4,1.4,3)!=lit);
    s[12]=-5;
    CHECK(sample(61.4,1.4,3)==lit);
    int peak=0,small=0;
    for(int i=0;i<=900;i++) {
        const double t=i*.05;
        const double h=std::min(2500.,2.25*t*t);
        s[38]=s[41]=h-5;
        for(int low=0;low<=1;low++) {
            const int n=int(sample(60+t,t,3,low).size()/4/SI_FX_STRIDE);
            if(low)small=std::max(n,small); else peak=std::max(n,peak);
            if (t>8) CHECK(count(SI_WATER)==0 && count(SI_MIST)==0);
            if (t>38) CHECK(count(SI_STEAM)==0);
        }
    }
    CHECK(peak>small && small<500);
    s[66]=s[67]=0;
    CHECK(sample(700,640,0,0,0).empty() && si_plume_lamp(f)==0);
    for(int i=0;i<12;i++) {
        auto* jet=s+SI_FX_EJECT+7*i;
        jet[0]=i*1.7;jet[1]=32;jet[2]=.5;jet[4]=-1;jet[6]=40;
    }
    const auto litParts=sample(197,137,0,0,2.);
    CHECK(count(SI_EJECTION)>12*20 && !count(SI_BURN));
    CHECK(litParts.size()>sample(197,137,0,1,2.).size());
    CHECK(litParts==sample(197,137,0,0,2.));
    s[SI_FX_EJECT+1]+=2;
    CHECK(litParts!=sample(197,137,0,0,2.));
    for(int i=0;i<12;i++)s[SI_FX_EJECT+7*i+6]=0;
    CHECK(sample(197,137,0,0,2.).empty());
    // Free expansion from one CE20. Check the aperture and dilution in
    // broadside, then change the camera without advancing the flight.
    for(int low:{0,1}){
        auto* outlet=s+SI_FX_NOZZLE+12;
        outlet[0]=.21;outlet[1]=33.;outlet[2]=9.;
        s[SI_FX_FLOW+3]=49.107;
        s[SI_FX_PAD+2]=12800000.;
        const auto view=sample(915.45,855.45,8,low,0);
        CHECK(!view.empty() && !count(SI_EXHAUST) && !count(SI_HALO));
        CHECK(count(SI_BURN)*4*SI_FX_STRIDE==int(view.size()) && !si_plume_lamp(f));
        CHECK(sample(915.45,855.45,8,low,0)==view && !si_plume_changed(f));
        int lips=0;
        double nearPeak=0,farPeak=0,extent=0;
        for(size_t k=0;k<view.size();k+=4*SI_FX_STRIDE){
            const auto* v=view.data()+k;
            const auto* q=v+2*SI_FX_STRIDE;
            const double d=outlet[2]-.5*(v[2]+q[2]);
            const double radius=.5*std::abs(v[0]-q[0]);
            CHECK(std::abs(.5*(v[0]+q[0])-outlet[0])<1.e-5);
            CHECK(std::abs(.5*(v[1]+q[1])-outlet[1])<1.e-5);
            CHECK(d>0. && d<14.);
            if(d<.19){
                CHECK(radius>=.689 && radius<.790);
                nearPeak=std::max(nearPeak,double(v[8]));
                ++lips;
            }
            if(d>7.)farPeak=std::max(farPeak,double(v[8]));
            extent=std::max(extent,d);
        }
        CHECK(lips>=1 && nearPeak>.025 && nearPeak<.45);
        CHECK(farPeak>0. && farPeak<nearPeak*.18 && extent>9.);
        CHECK(count(SI_BURN)<=(low?22:36));
        s[SI_FX_WIND]=45.;
        s[SI_FX_PAD+2]=-400000.;
        CHECK(sample(915.45,855.45,8,low,0)==view);
        s[SI_FX_WIND]=-5.;
        s[SI_FX_UP+1]=1.;s[SI_FX_UP+2]=0.;
        const auto axial=sample(915.45,855.45,8,low,0);
        CHECK(axial!=view && !axial.empty());
        double transmission=1.;
        for(size_t k=0;k<axial.size();k+=4*SI_FX_STRIDE){
            const auto* v=axial.data()+k;
            const auto* q=v+2*SI_FX_STRIDE;
            CHECK(std::abs(std::abs(q[0]-v[0])-std::abs(q[1]-v[1]))<1.e-5);
            transmission*=1.-v[8];
        }
        CHECK(transmission>.25 && transmission<.95);
        s[SI_FX_UP+1]=0.;s[SI_FX_UP+2]=1.;
        CHECK(sample(915.45,855.45,8,low,0)==view);
        s[SI_FX_FLOW+3]=12.;
        const auto reduced=sample(915.45,855.45,8,low,0);
        CHECK(!reduced.empty() && reduced[8]<view[8]);
        CHECK(sample(915.45,855.45,0,low,0).empty());
        s[SI_FX_FLOW+3]=0.;
        CHECK(sample(915.45,855.45,8,low,0).empty());
        s[SI_FX_PAD+2]=-5.;
    }
    s[70]=.68;
    sample(1300,1240,16,0,0);
    CHECK(count(SI_BURN)>4 && !count(SI_EXHAUST));
    // Keep the camera and engine sockets fixed in view space. The old
    // local deck must not clip a vehicle on the far side of the planet.
    for (int i=0;i<5;++i) s[SI_FX_NOZZLE+15+3*i]=i-.5;
    for(int low:{0,1}){
        s[SI_FX_PAD+2]=-400000;
        const auto overhead=sample(62000*.05,3040,16,low,0);
        // Broadside view. Near the exit plane the luminous core must fit
        // inside the .171 m bell plus 24 mm for immediate expansion.
        int lips=0;
        for(size_t k=0;k<overhead.size();k+=4*SI_FX_STRIDE){
            const auto* v=overhead.data()+k;
            const double d=-.5*(v[2]+v[2+2*SI_FX_STRIDE]);
            if(d>.05)continue;
            ++lips;
            CHECK(std::abs(v[0]-v[SI_FX_STRIDE])<=.390);
        }
        CHECK(lips>=5);
        // Two soft layers per sample, with extra sampling on High.
        const int cards=5*2*(low?10:15);
        CHECK(count(SI_BURN)==cards && !count(SI_EXHAUST));
        s[SI_FX_PAD+2]=12800000;
        CHECK(sample(62000*.05,3040,16,low,0)==overhead);
        CHECK(count(SI_BURN)==cards && si_plume_lamp(f)==0.);
        CHECK(sample(62000*.05,3040,0,low,0).empty());
        s[SI_FX_FLOW+4]=0;
        CHECK(sample(62000*.05,3040,16,low,0).empty());
        s[SI_FX_FLOW+4]=.68;
    }
    // Spread the four test banks out along X, locally facing +X. Each has
    // tangential +/-Y and axial +/-Z tips. Isolate the two systems in the
    // output by position even when their cards interleave in depth order.
    for(int i=0;i<16;++i) {
        auto* tip=s+SI_FX_RCS_EXIT+i*3;
        tip[0]=10.+5.*(i/4);
        tip[1]=i%4==0?.238:i%4==1?-.238:0.;
        tip[2]=i%4==2?.238:i%4==3?-.238:0.;
    }
    for(int low:{0,1}){
        const auto mains=sample(3100,3040,16,low,0.);
        for(int x:{-1,0,1})for(int y:{-1,0,1})for(int z:{-1,0,1}){
            const int jets=2*(x*x+y*y+z*z);
            const double flow=100.*jets/(285.*9.80665);
            s[SI_FX_RCS_TORQUE]=200*x;
            s[SI_FX_RCS_TORQUE+1]=200*y;
            s[SI_FX_RCS_TORQUE+2]=310*z;
            s[SI_FX_RCS_COUNT]=jets;
            s[SI_FX_RCS_FLOW]=flow;
            s[SI_FX_FLOW+4]=flow;
            const auto pulse=sample(3100,3040,0,low,0.);
            CHECK(count(SI_RCS)==10*jets && !count(SI_BURN));
            CHECK(pulse==sample(3100,3040,0,low,0.) && !si_plume_changed(f));
            // Each layer must leave the selected tip, never its opposite.
            int layers[4][4]{};
            for(size_t k=0;k<pulse.size();k+=4*SI_FX_STRIDE){
                const auto* v=pulse.data()+k;
                const auto centre=[&](int i){return .5*(v[i]+v[i+2*SI_FX_STRIDE]);};
                const int bank=int((centre(0)-10.)/5.+.5);
                CHECK(bank>=0 && bank<4 && centre(0)>10.+bank*5.);
                const int bell=std::abs(centre(1))>.2?(centre(1)>0?0:1):(centre(2)>0?2:3);
                ++layers[bank][bell];
            }
            for(int bank=0;bank<4;++bank){
                const int vertical=(bank%2?y:x)*(bank>=2?-1:1);
                CHECK(layers[bank][2]==10*(vertical<0));
                CHECK(layers[bank][3]==10*(vertical>0));
                CHECK(layers[bank][0]==10*(bank%2==0 && z<0));
                CHECK(layers[bank][1]==10*(bank%2==0 && z>0));
            }
            s[SI_FX_FLOW+4]+=.68;
            const auto both=sample(3100,3040,16,low,0.);
            std::vector<float> mainOnly,jetsOnly;
            for(size_t k=0;k<both.size();k+=4*SI_FX_STRIDE){
                auto& out=both[k]<7?mainOnly:jetsOnly;
                out.insert(out.end(),both.data()+k,both.data()+k+4*SI_FX_STRIDE);
            }
            CHECK(mainOnly==mains && jetsOnly==pulse);
        }
        std::fill(s+SI_FX_RCS_TORQUE,s+SI_FX_RCS_EXIT,0.);
        s[SI_FX_FLOW+4]=.68;
        CHECK(sample(3100,3040,0,low,0.).empty());
    }
    CHECK(si_plume_render(f,0,0,std::numeric_limits<double>::quiet_NaN(),0,0,0)<0);
    si_plume_free(f);
    std::printf("Launch cues, held vent, repeat, pressure, flow, inactive coast. Peak quads high %d low %d.\n",peak,small);
}
