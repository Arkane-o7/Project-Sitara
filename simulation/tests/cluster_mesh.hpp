#pragma once
// Pure geometry operation on the CPU vertex arrays. Does not start a renderer.
#include "sitara/fabric.h"
#include "sitara/flight.hpp"
#include <algorithm>
#include <limits>
#include <memory>
#include <stdexcept>
#include <vector>

namespace survey {
using namespace sitara;
struct Panel {
    Vec3 p[3]{};
    double front{},back{};
};
struct Sheet {
    std::vector<Vec3> points;
    std::vector<Panel> panels;
};
inline Sheet sampleSheet(const Flight& f,unsigned id,bool low) {
    std::unique_ptr<si_fabric,decltype(&si_fabric_free)> out(si_fabric_new(),si_fabric_free);
    if (!out) throw std::bad_alloc();
    auto* d=si_fabric_input(out.get());
    std::fill(d,d+SI_RIG_INPUT,0.);
    auto put=[](double* to,Vec3 v){to[0]=v.x;to[1]=v.y;to[2]=v.z;};
    put(&d[SI_RIG_CM],f.primary.s.r);
    const auto site=launchFrame(f.world()).rotation();
    d[SI_RIG_SITE]=site.w;
    put(&d[SI_RIG_SITE+1],site.u);
    d[SI_RIG_PIXEL]=.001;
    auto* c=&d[SI_RIG_NODES+SI_RIG_NODE*id];
    c[0]=c[1]=1.;
    c[2]=f.rig.fabric[id].fill;
    put(c+3,f.rig.nodes[id].r);
    put(c+6,f.rig.anchor(id,f.primary).r);
    if (si_fabric_render(out.get(),low)!=1) throw std::runtime_error("missing canopy");
    const auto* v=si_fabric_vertices(out.get(),0);
    const auto* idx=si_fabric_triangles(out.get(),0);
    Sheet sheet;
    for (int i=0;i<si_fabric_size(out.get(),0);++i,v+=SI_RIG_STRIDE)
        sheet.points.push_back({v[0],v[1],v[2]});
    for (int i=0;i<si_fabric_indices(out.get(),0);i+=3)
        sheet.panels.push_back({{sheet.points.at(idx[i]),sheet.points.at(idx[i+1]),sheet.points.at(idx[i+2])}});
    if (sheet.panels.empty()) throw std::runtime_error("empty canopy");
    return sheet;
}

// Count strict interior edge crossings only. A grazing or coplanar contact
// cannot be ruled out by a negative test.
inline bool crosses(Vec3 from,Vec3 to,const Panel& t) {
    const auto ab=t.p[1]-t.p[0],ac=t.p[2]-t.p[0],ray=to-from;
    const auto h=ray.cross(ac);
    const double det=ab.dot(h);
    if (std::abs(det)<1.e-12) return false;
    const auto d=from-t.p[0];
    const double u=d.dot(h)/det;
    if (u<=0. || u>=1.) return false;
    const auto k=d.cross(ab);
    const double v=ray.dot(k)/det;
    if (v<=0. || u+v>=1.) return false;
    const double distance=ac.dot(k)/det;
    return distance>0. && distance<1.;
}

inline double front(Sheet& sheet,Vec3 axis) {
    double bound=-std::numeric_limits<double>::infinity();
    for (auto& panel:sheet.panels) {
        const auto a=axis.dot(panel.p[0]),b=axis.dot(panel.p[1]),c=axis.dot(panel.p[2]);
        panel.front=std::max({a,b,c});
        panel.back=std::min({a,b,c});
        bound=std::max(bound,panel.front);
    }
    return bound;
}
struct Reading { double margin; bool crosses; };
inline Reading test(Sheet& left,Sheet& right,Vec3 axis) {
    const auto a=front(left,axis),b=front(right,-axis);
    const auto gap=-a-b;
    if (gap>0.) return {gap,false};
    std::vector<const Panel*> possible;
    for (const auto& x:right.panels) if (x.front>=-a) possible.push_back(&x);
    for (const auto& p:left.panels) if (p.front>=-b) {
        for (const auto* q:possible) {
            if (p.front<-q->front || p.back>-q->back) continue;
            for (int k=0;k<3;++k) {
                if (crosses(p.p[k],p.p[(k+1)%3],*q) ||
                    crosses(q->p[k],q->p[(k+1)%3],p)) return {gap,true};
            }
        }
    }
    return {gap,false};
}
} // namespace survey
