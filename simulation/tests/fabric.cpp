#include "sitara/fabric.h"
#include <algorithm>
#include <vector>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

// A survey stand, at planet scale, separate from the live drop test.
int main() {
    auto* f=si_fabric_new();
    CHECK(f);
    auto* s=si_fabric_input(f);
    s[SI_RIG_CM+2]=6371000.;
    s[SI_RIG_SITE]=1;
    s[SI_RIG_EYE+1]=-75.;
    s[SI_RIG_PIXEL]=.0008;
    auto sample=[&](int low=0) {
        CHECK(si_fabric_render(f,low)>=0);
        std::vector<float> cloth;
        for (int k=0;k<=1;k++) {
            const int n=si_fabric_size(f,k), count=si_fabric_indices(f,k);
            CHECK(n>=0 && n<=SI_RIG_LIMIT && count%3==0 && count<=6*n);
            const auto* idx=si_fabric_triangles(f,k);
            for(int l=0;l<count;l++) CHECK(idx[l]<unsigned(n));
            const float* v=si_fabric_vertices(f,k);
            if(n && !k) cloth.assign(v,v+n*SI_RIG_STRIDE);
            for(int j=0;j<n;++j,v+=SI_RIG_STRIDE) {
                for(int a=0;a<SI_RIG_STRIDE;++a) CHECK(std::isfinite(v[a]));
                CHECK(std::abs(v[3]*v[3]+v[4]*v[4]+v[5]*v[5]-1)<.002);
                CHECK(v[9]>0 && v[9]<=1);
            }
        }
        return cloth;
    };
    CHECK(sample().empty());
    // A time-parametric spray envelope must survive a replay camera cut.
    auto* splay=s+SI_RIG_SPRAY;
    splay[2]=6371000.;
    splay[3]=1.;
    splay[7]=1.4;
    CHECK(sample().empty() && !si_fabric_size(f,1));
    splay[7]=9.5;
    splay[8]=255410.25;
    auto sheet=[&](int low=0) {
        CHECK(sample(low).empty() && si_fabric_size(f,1)>100);
        const auto* v=si_fabric_vertices(f,1);
        return std::vector<float>(v,v+si_fabric_size(f,1)*SI_RIG_STRIDE);
    };
    const auto fast=sheet();
    CHECK(sheet(1).size()*2<fast.size());
    splay[8]+=.05;
    CHECK(fast!=sheet());
    splay[8]=255410.25;
    CHECK(fast==sheet());
    double port=0.,starboard=0.,peak=0.;
    for(unsigned k=0;k<fast.size();k+=SI_RIG_STRIDE) {
        port=std::min(port,double(fast[k]));starboard=std::max(starboard,double(fast[k]));
        peak=std::max(peak,double(fast[k+2]));
    }
    CHECK(port<-1.4 && starboard>1.4 && peak>.4 && peak<1.25);
    std::fill(splay,s+SI_RIG_INPUT,0.);
    auto deploy=[&](int i,double d) {
        double* node=s+SI_RIG_NODES+i*SI_RIG_NODE;
        node[0]=1; node[1]=1; node[2]=1;
        node[5]=6371000.+1.55+d;
        node[8]=6371001.55;
        return node;
    };
    // The mounted cap sits on top of the retained collar. With no change
    // to the axis or the site, its free shape must have the same extent.
    auto* cap=deploy(10,0.);
    cap[1]=2;cap[3]=1;cap[4]=cap[5]=cap[6]=cap[7]=cap[8]=0;cap[9]=37.954;
    const auto mounted=sample();
    CHECK(!mounted.empty());
    auto inspectCap=[&](const std::vector<float>& shell) {
        double skirt=0.,bottom=100.,top=0.;
        for(size_t i=0;i<shell.size();i+=SI_RIG_STRIDE) {
            const double z=37.954+shell[i+2];
            bottom=std::min(bottom,z);
            top=std::max(top,z);
            skirt=std::max(skirt,std::hypot(double(shell[i]),double(shell[i+1])));
        }
        CHECK(bottom>39.00 && bottom<39.03);
        CHECK(top>39.700 && top<39.720);
        CHECK(skirt>1.24 && skirt<1.29);
        CHECK(si_fabric_cover_start(f)==0);
        CHECK(si_fabric_cover_count(f)==si_fabric_indices(f,0));
        const auto* index=si_fabric_triangles(f,0);
        const int count=si_fabric_indices(f,0);
        for(int j=0;j<count;j+=3) {
            const float *a=&shell[index[j]*SI_RIG_STRIDE],*b=&shell[index[j+1]*SI_RIG_STRIDE],
                        *c=&shell[index[j+2]*SI_RIG_STRIDE];
            double sense=0.;
            for(int k=0;k<3;++k) {
                const int u=(k+1)%3,v=(k+2)%3;
                const double cross=(b[u]-a[u])*(c[v]-a[v])-(c[u]-a[u])*(b[v]-a[v]);
                sense+=cross*(a[3+k]+b[3+k]+c[3+k]);
            }
            CHECK(sense>0.);
        }
    };
    inspectCap(mounted);
    const auto compact=sample(1);
    CHECK(compact.size()<mounted.size());
    inspectCap(compact);
    CHECK(sample()==mounted);
    cap[1]=0;cap[3]=0;cap[5]=6371001.55;
    const auto freed=sample();
    CHECK(freed.size()==mounted.size());
    for(size_t i=0;i<freed.size();i++)CHECK(std::abs(freed[i]-mounted[i])<.00001);
    const int capIndices=si_fabric_cover_count(f);
    auto* main=deploy(7,35.);
    CHECK(!sample().empty());
    CHECK(si_fabric_cover_count(f)==capIndices);
    CHECK(si_fabric_cover_start(f)>0 && si_fabric_cover_start(f)+capIndices==si_fabric_indices(f,0));
    cap[0]=0;
    auto width=[](const std::vector<float>& pts) {
        float a=0,b=0;
        for(size_t i=0;i<pts.size();i+=SI_RIG_STRIDE) {
            a=std::min(a,pts[i]);b=std::max(b,pts[i]);
        }
        return b-a;
    };
    const auto high=sample();
    CHECK(si_fabric_cover_count(f)==0 && si_fabric_cover_start(f)==0);
    CHECK(si_fabric_size(f,1)>200);
    CHECK(std::abs(width(high)-25*.69)<.2);
    const auto low=sample(1);
    CHECK(low.size()*2<high.size());
    CHECK(std::abs(width(high)-width(low))<.2);
    CHECK(sample()==high);
    main[2]=.25;
    CHECK(std::abs(width(sample())-width(high)*.5)<.12);
    main[2]=0;
    CHECK(width(sample())<1.0);
    main[1]=0; main[2]=1;
    CHECK(!sample().empty());
    const float* ends=si_fabric_vertices(f,1);
    CHECK(ends[2]>1.55 && ends[2]<1.65);
    for(int j=0;j<si_fabric_size(f,1);j++,ends+=SI_RIG_STRIDE) CHECK(ends[2]>1.55);
    main[0]=0;
    CHECK(sample().empty() && si_fabric_size(f,1)==0);
    // CMUS secondary sphere in a frame turned 90 degrees about Z. The
    // independent volume measurement is 400 L per bag (G10). Stowed bags
    // have zero radius and must leave neither geometry nor tie-downs.
    auto* bag=s+SI_RIG_FLOATS+3*SI_RIG_FLOAT;
    bag[0]=1.46; bag[2]=1.42;
    s[SI_RIG_BODY]=s[SI_RIG_BODY+3]=std::sqrt(.5);
    CHECK(sample().empty());
    for(double fill:{1.,.125}) {
        bag[3]=std::cbrt(.4*fill*.75/3.141592653589793);
        for(int lod:{0,1}) {
            auto pts=sample(lod);
            CHECK(si_fabric_floats(f)==1 && !pts.empty() && si_fabric_size(f,1)>36);
            CHECK(std::abs(width(pts)-2.*bag[3])<.012);
            int tape[3]{};
            for(size_t j=0;j<pts.size();j+=SI_RIG_STRIDE) {
                const double r=std::hypot(pts[j],pts[j+1]-1.46,pts[j+2]-1.42);
                CHECK(r<=bag[3]+1e-5 && r>bag[3]-.005);
                // Branching reinforcement must live on the lit fabric,
                // irrespective of the chosen eye or current fill.
                if(pts[j+7]>.35f) {
                    const double outward=(pts[j+1]-1.46)/r;
                    ++tape[outward>.6?0:outward<-.3?2:1];
                    CHECK(pts[j]*pts[j+3]+(pts[j+1]-1.46)*pts[j+4]+
                          (pts[j+2]-1.42)*pts[j+5]>.98*r);
                }
            }
            for(int n:tape) CHECK(n>=6);
            s[SI_RIG_EYE+1]=75.;
            CHECK(sample(lod)==pts);
            s[SI_RIG_EYE+1]=-75.;
        }
    }
    bag[3]=0;
    CHECK(sample().empty() && si_fabric_floats(f)==0 && si_fabric_size(f,1)==0);
    s[SI_RIG_COLLAR]=1;
    s[SI_RIG_COLLAR+1]=-.442;
    const auto ring=sample();
    CHECK(std::abs(width(ring)-4.26)<.012);
    CHECK(std::abs(width(sample(1))-4.26)<.012);
    s[SI_RIG_COLLAR]=.25;
    CHECK(std::abs(width(sample())-4.07)<.012);
    s[SI_RIG_COLLAR]=0.;
    auto* link=s+SI_RIG_LINES;
    link[0]=8.;link[2]=6371000.5;
    link[3]=1.94;link[5]=6370999.558;
    link[6]=16.;
    CHECK(sample().empty() && si_fabric_size(f,1)>24);
    const auto* strands=si_fabric_vertices(f,1);
    double slackLength=0.;
    for(int i=0;i<si_fabric_size(f,1);i+=4) {
        const auto* v=strands+i*SI_RIG_STRIDE;
        const auto middle=[&](int dim,int a,int b) {
            return .5*(v[a*SI_RIG_STRIDE+dim]+v[b*SI_RIG_STRIDE+dim]);
        };
        auto delta=[&](int dim){return middle(dim,0,3)-middle(dim,1,2);};
        slackLength+=std::hypot(delta(0),delta(1),delta(2));
    }
    CHECK(std::abs(slackLength-16.)<.03);
    link[6]=0.;
    CHECK(sample().empty() && !si_fabric_size(f,1));
    s[SI_RIG_COLLAR]=1.;
    for(int i=0;i<6;i++){
        auto* b=s+SI_RIG_FLOATS+i*SI_RIG_FLOAT;
        b[0]=.67; b[2]=1.96; b[3]=.556;
    }
    for (int k=0;k<11;k++) deploy(k,15.);
    CHECK(!sample().empty());
    CHECK(!sample(1).empty() && si_fabric_floats(f)==6);
    s[SI_RIG_EYE]=std::numeric_limits<double>::infinity();
    CHECK(si_fabric_render(f,0)<0 && si_fabric_size(f,0)==0);
    si_fabric_free(f);
}
