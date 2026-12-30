#include "sitara/section.h"
#include "sitara/math.hpp"
#include <vector>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cmath>

using namespace sitara;
#define CHECK(c) do { if (!(c)) { std::fprintf(stderr,"Section failure at line %d, %s\n",__LINE__,#c);std::exit(1); } } while(0)

struct Shape {
    std::vector<float> v;
    std::vector<uint32_t> t;
    void ring(double radius, double z, int count) {
        for (int i=0;i<count;i++) {
            const double a=tau*i/count;
            v.insert(v.end(),{float(radius*std::cos(a)),float(radius*std::sin(a)),float(z),0,0,1});
        }
    }
    void tube(int n) {
        ring(2,-1,n); ring(2,1,n); ring(1,1,n); ring(1,-1,n);
        for (int k=0;k<4;k++) for (int i=0;i<n;i++) {
            uint32_t a=k*n+i, b=k*n+(i+1)%n,c=((k+1)%4)*n+(i+1)%n,d=((k+1)%4)*n+i;
            t.insert(t.end(),{a,b,c,a,c,d});
        }
    }
    void box(double dx=0, double dy=0,double angle=0) {
        uint32_t start=static_cast<uint32_t>(v.size()/6);
        for (float z:{-1.f,1.f}) for (auto q:{-X-Y,X-Y,X+Y,Y-X}) {
            v.insert(v.end(),{float(q.x*std::cos(angle)-q.y*std::sin(angle)+dx),
                 float(q.x*std::sin(angle)+q.y*std::cos(angle)+dy),z,0,1,0});
        }
        for (int i:{0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7})
            t.push_back(start+i);
    }
    si_slice* make() const {
        auto* m=si_slice_new(v.size()/6,t.size());
        CHECK(m);
        std::copy(v.begin(),v.end(),si_slice_input(m));
        std::copy(t.begin(),t.end(),si_slice_indices(m));
        CHECK(si_slice_prepare(m));
        return m;
    }
};

Vec3 at(const float* v){return {v[0],v[1],v[2]};}
void cut(si_slice* m,Vec3 normal,double d,double area,double hole=0) {
    const Vec3 u=normal.unit();
    CHECK(si_slice_apply(m,u.x,u.y,u.z,d)==SI_PARTIAL);
    const auto* out=si_slice_output(m);
    const auto body=si_slice_body(m), n=si_slice_count(m);
    CHECK(body>0 && body%3==0 && n>=body && n%3==0);
    double total=0;
    for (uint32_t k=0;k<n;k++) {
        const auto* p=out+6*k;
        const double distance=at(p).dot(u)-d;
        CHECK(distance<1e-5);
        if (k<body) continue;
        CHECK(std::abs(distance)<1e-5 && (at(p+3)-u).length()<1e-5);
        if (k%3==0) {
            Vec3 a=at(p),b=at(p+6),c=at(p+12);
            const auto signedArea=(b-a).cross(c-a).dot(u)*.5;
            CHECK(signedArea>=-1e-7);
            total+=signedArea;
            if (hole>0) {
                auto point=(a+b+c)/3.;
                CHECK(std::hypot(point.x,point.y)>=hole);
            }
        }
    }
    CHECK(std::abs(total-area)<.0001);
    CHECK(std::abs(si_slice_area(m)-area)<.0001);
}
void indexed(const Shape& source) {
    auto* m=source.make();
    const auto nv=source.v.size()/6;
    size_t shared=0,generated=0;
    for (Vec3 normal:{Z,Y,X,-X,(Z+X*.2).unit()}) for (double d:{-.36,0.,.24}) {
        CHECK(si_slice_apply(m,normal.x,normal.y,normal.z,d)==SI_PARTIAL);
        CHECK(si_slice_element_count(m)==0);
        const auto count=si_slice_count(m),body=si_slice_body(m);
        const auto area=si_slice_area(m);
        const auto* p=si_slice_output(m);
        std::vector<float> original(p,p+6*count);
        CHECK(si_slice_indexed(m,normal.x,normal.y,normal.z,d)==SI_PARTIAL);
        CHECK(count==si_slice_element_count(m));
        CHECK(si_slice_count(m)-si_slice_body(m)==count-body);
        CHECK(si_slice_area(m)==area);
        const auto* ids=si_slice_elements(m);
        size_t next=nv;
        for (uint32_t j=0;j<count;j++) {
            const auto k=ids[j];
            if (k<nv) {CHECK(j<body); ++shared;}
            else {CHECK(k==next); ++next; ++generated;}
            const auto* v=k<nv?source.v.data()+6*k:si_slice_output(m)+6*(k-nv);
            CHECK(std::equal(v,v+6,original.data()+6*j));
        }
        CHECK(next-nv==si_slice_count(m));
    }
    CHECK(shared && generated);
    CHECK(si_slice_indexed(m,1,0,0,5)==SI_UNCHANGED && !si_slice_element_count(m));
    CHECK(si_slice_indexed(m,0,0,0,0)==SI_BAD_PLANE && !si_slice_element_count(m));
    si_slice_free(m);
}
int main(){
    Shape tube; tube.tube(96); indexed(tube);
    auto* m=tube.make();
    CHECK(si_slice_apply(m,0,0,0,0)==SI_BAD_PLANE);
    CHECK(si_slice_apply(m,0,0,1,-2)==SI_REMOVED);
    CHECK(si_slice_apply(m,0,0,1,2)==SI_UNCHANGED);
    const double annulus=3*48*std::sin(tau/96);
    cut(m,Z,0,annulus,.9993);
    cut(m,-Z,0,annulus,.9993);
    cut(m,X,0,4);
    cut(m,-Y,0,4);
    cut(m,Z+X*.25,0,annulus*std::sqrt(1.0625),.9993);
    si_slice_free(m);
    Shape box; box.box(); indexed(box);
    m=box.make();
    cut(m,X+Y+Z,0,3*std::sqrt(3.));
    cut(m,X-Y,0,4*std::sqrt(2.));
    cut(m,X,.999,4);
    CHECK(si_slice_apply(m,1,0,0,-1)==SI_REMOVED);
    CHECK(si_slice_apply(m,1,0,0,1)==SI_UNCHANGED);
    si_slice_free(m);
    box.box(1,.5);
    m=box.make();
    cut(m,Z,0,6.5);
    si_slice_free(m);
    Shape crossed; crossed.box(); crossed.box(0,0,pi/4);
    m=crossed.make();
    cut(m,Z,0,4+4*std::pow(std::sqrt(2.)-1.,2));
    si_slice_free(m);
    Shape islands; islands.box(-2); islands.box(2);
    m=islands.make();
    cut(m,Z,.35,8);
    cut(m,X,0,0);
    si_slice_free(m);
    Shape sheet;
    sheet.v={-1,-1,-1,0,1,0, 1,1,-1,0,1,0, -1,1,1,0,1,0};
    sheet.t={0,1,2};
    m=sheet.make();
    CHECK(si_slice_apply(m,0,0,1,0)==SI_OPEN_MESH);
    si_slice_sheet(m,1);
    cut(m,Z,0,0);
    CHECK(si_slice_apply(m,0,0,1,NAN)==SI_BAD_PLANE);
    CHECK(si_slice_body(m)==0 && si_slice_count(m)==0);
    si_slice_input(m)[1]=NAN;
    CHECK(!si_slice_prepare(m));
    si_slice_free(m);
    CHECK(!si_slice_new(0,0));
    m=si_slice_new(3,3);
    si_slice_indices(m)[1]=3;
    CHECK(!si_slice_prepare(m));
    si_slice_free(m);
    std::puts("Section holes, winding, two islands, tangencies, angled cuts and intersecting volumes passed.");
}
