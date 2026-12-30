#include "sitara/section.h"
#include "sitara/math.hpp"

#include <algorithm>
#include <cmath>
#include <limits>
#include <vector>

namespace {
using namespace sitara;
constexpr double eps=1e-9;
struct Vertex { Vec3 p, normal; };
struct Point { double x,y; };
struct Edge {
    Point lo, hi;
    int winding;
    double at(double y) const {
        return lo.x+(hi.x-lo.x)*std::clamp((y-lo.y)/(hi.y-lo.y),0.,1.);
    }
};
struct Span { double bottom,top; int winding; };

Vertex intersect(Vertex a,Vertex b,double da,double db) {
    const double t=da/(da-db);
    Vec3 normal=(a.normal*(1-t)+b.normal*t).unit();
    if (normal.dot(normal)<.5) normal=a.normal;
    return {a.p+(b.p-a.p)*t,normal};
}
}

struct si_slice {
    std::vector<float> src, output;
    std::vector<uint32_t> indices, elements;
    std::vector<double> distance,levels,breaks;
    std::vector<Edge> edges;
    std::vector<const Edge*> active;
    std::vector<Span> spans;
    uint32_t body{};
    bool prepared{}, sheet{};
    double area{};
    Vec3 n,u,v,origin,center,extent;

    Vertex vertex(uint32_t k) const {
        const auto* p=src.data()+6*k;
        return {{p[0],p[1],p[2]},{p[3],p[4],p[5]}};
    }
    void emit(Vertex a) {
        for (auto q:{a.p,a.normal}) {
            output.push_back(float(q.x));
            output.push_back(float(q.y));
            output.push_back(float(q.z));
        }
    }
    void addEdge(Vec3 a,Vec3 b) {
        Point l{u.dot(a),v.dot(a)},h{u.dot(b),v.dot(b)};
        if (std::abs(l.y-h.y)<eps) return;
        int winding=1;
        if (l.y>h.y) {std::swap(l,h); winding=-1;}
        edges.push_back({l,h,winding});
        levels.push_back(l.y);
        levels.push_back(h.y);
    }
    void clip(const uint32_t* f) {
        Vertex polygon[4];
        int count=0;
        Vec3 enter{},leave{};
        for (int k=0;k<3;++k) {
            const uint32_t a=f[k],b=f[(k+1)%3];
            const double da=distance[a],db=distance[b];
            if (da<0) polygon[count++]=vertex(a);
            if ((da<0)==(db<0)) continue;
            Vertex cut=intersect(vertex(a),vertex(b),da,db);
            polygon[count++]=cut;
            (da<0 ? leave : enter)=cut.p;
        }
        for (int k=1;k+1<count;k++) {
            Vec3 face=(polygon[k].p-polygon[0].p).cross(polygon[k+1].p-polygon[0].p);
            if (face.dot(face)<1e-30) continue;
            emit(polygon[0]); emit(polygon[k]); emit(polygon[k+1]);
        }
        if (!sheet) addEdge(enter,leave);
    }
    void trapezoid(const Span& a,const Span& b,double y0,double y1) {
        const auto ll=origin+u*a.bottom+v*y0,lr=origin+u*b.bottom+v*y0;
        const auto ul=origin+u*a.top+v*y1,ur=origin+u*b.top+v*y1;
        if (b.bottom-a.bottom>eps) {
            emit({ll,n}); emit({lr,n}); emit({ur,n});
            area+=(b.bottom-a.bottom)*(y1-y0)*.5;
        }
        if (b.top-a.top>eps) {
            emit({ll,n}); emit({ur,n}); emit({ul,n});
            area+=(b.top-a.top)*(y1-y0)*.5;
        }
    }
    bool fill(double y0,double y1) {
        spans.clear();
        for (const auto* e:active) spans.push_back({e->at(y0),e->at(y1),e->winding});
        std::sort(spans.begin(),spans.end(),[](const Span& a,const Span& b){
            return a.bottom+a.top<b.bottom+b.top;
        });
        int winding=0;
        Span left{};
        for (const auto& s:spans) {
            if (winding==0) left=s;
            winding+=s.winding;
            if (winding==0) trapezoid(left,s,y0,y1);
        }
        return winding==0;
    }
    // Sweep the cut in its own orthonormal frame. Split each horizontal
    // strip at *all* crossings before filling by non-zero winding. The
    // inner wall of a tube cancels its outer wall. Two overlapping solids
    // with the same outward orientation contribute only one exposed face.
    bool cap() {
        std::sort(levels.begin(),levels.end());
        std::sort(edges.begin(),edges.end(),[](const Edge& a,const Edge& b){return a.lo.y<b.lo.y;});
        active.clear();
        auto next=edges.begin();
        for (size_t i=1;i<levels.size();++i) {
            const double y0=levels[i-1],y1=levels[i],mid=(y0+y1)*.5;
            if (y1-y0<eps) continue;
            active.erase(std::remove_if(active.begin(),active.end(),
                [mid](const Edge* e){return e->hi.y<mid;}),active.end());
            while (next!=edges.end() && next->lo.y<=mid) {
                if (next->hi.y>=mid) active.push_back(&*next);
                ++next;
            }
            if (active.empty()) continue;
            breaks.clear();
            spans.clear();
            for (const auto* e:active) {
                Span a{e->at(y0),e->at(y1),e->winding};
                for (const auto& b:spans) {
                    double x0=a.bottom-b.bottom,x1=a.top-b.top;
                    if ((x0>eps && x1<-eps) || (x0<-eps && x1>eps))
                        breaks.push_back(y0+(y1-y0)*x0/(x0-x1));
                }
                spans.push_back(a);
            }
            std::sort(breaks.begin(),breaks.end());
            double y=y0;
            for (double split:breaks) {
                if (split-y<eps) continue;
                if (!fill(y,split)) return false;
                y=split;
            }
            if (y1-y>=eps && !fill(y,y1)) return false;
        }
        return true;
    }
    void appendGenerated(size_t start) {
        const auto base=static_cast<uint32_t>(distance.size());
        for (size_t v=start;v<output.size();v+=6)
            elements.push_back(base+static_cast<uint32_t>(v/6));
    }
    int apply(Vec3 normal,double offset,bool indexed=false) {
        output.clear(); elements.clear(); body=0; area=0;
        if (!prepared || !std::isfinite(offset) || !std::isfinite(normal.length()) ||
            normal.length()<1e-12) return SI_BAD_PLANE;
        n=normal.unit();
        const double d=n.dot(center)-offset;
        const double half=extent.dot({std::abs(n.x),std::abs(n.y),std::abs(n.z)});
        if (d+half<=eps) return SI_UNCHANGED;
        if (d-half>=-eps) return SI_REMOVED;
        u=(std::abs(n.z)>.9?Y:Z).cross(n).unit();
        v=n.cross(u);
        origin=n*offset;
        double low=std::numeric_limits<double>::max(),high=-low;
        for (uint32_t i=0;i<distance.size();++i) {
            const double z=n.dot(vertex(i).p)-offset;
            distance[i]=std::abs(z)<eps ? 0 : z;
            low=std::min(low,z);
            high=std::max(high,z);
        }
        if (high<=eps) return SI_UNCHANGED;
        if (low>=-eps) return SI_REMOVED;
        edges.clear();
        levels.clear();
        if (indexed) elements.reserve(indices.size());
        else output.reserve(indices.size()*6);
        for (size_t k=0;k<indices.size();k+=3) {
            auto* f=&indices[k];
            int kept=(distance[f[0]]<0)+(distance[f[1]]<0)+(distance[f[2]]<0);
            if (kept==3) {
                if (indexed) {
                    elements.push_back(f[0]); elements.push_back(f[1]); elements.push_back(f[2]);
                } else {
                    emit(vertex(f[0])); emit(vertex(f[1])); emit(vertex(f[2]));
                }
            } else if (kept) {
                const size_t start=output.size();
                clip(f);
                if (indexed) appendGenerated(start);
            }
        }
        body=static_cast<uint32_t>(output.size()/6);
        if (!sheet && !cap()) {
            output.resize(6*body); elements.clear(); area=0;
            return SI_OPEN_MESH;
        }
        if (indexed) appendGenerated(6*size_t(body));
        return SI_PARTIAL;
    }
};

si_slice* si_slice_new(uint32_t nv,uint32_t ni) {
    if (nv<3 || ni<3 || ni%3 || nv>4'000'000 || ni>12'000'000) return nullptr;
    auto* m=new si_slice;
    m->src.resize(6*nv);
    m->distance.resize(nv);
    m->indices.resize(ni);
    return m;
}
void si_slice_free(si_slice* m) {delete m;}
float* si_slice_input(si_slice* m) {return m ? m->src.data() : nullptr;}
uint32_t* si_slice_indices(si_slice* m) {return m ? m->indices.data() : nullptr;}
int si_slice_prepare(si_slice* m) {
    if (!m) return 0;
    m->prepared=false;
    for (float x:m->src) if (!std::isfinite(x)) return 0;
    for (auto i:m->indices) if (i>=m->distance.size()) return 0;
    Vec3 lo=m->vertex(0).p, hi=lo;
    for (uint32_t k=1;k<m->distance.size();++k) {
        const auto p=m->vertex(k).p;
        lo={std::min(lo.x,p.x),std::min(lo.y,p.y),std::min(lo.z,p.z)};
        hi={std::max(hi.x,p.x),std::max(hi.y,p.y),std::max(hi.z,p.z)};
    }
    m->center=(hi+lo)*.5;
    m->extent=(hi-lo)*.5;
    m->prepared=true;
    return 1;
}
void si_slice_sheet(si_slice* m,int enabled) {if (m) m->sheet=enabled!=0;}
int si_slice_apply(si_slice* m,double x,double y,double z,double offset) {
    return m ? m->apply({x,y,z},offset) : SI_BAD_PLANE;
}
int si_slice_indexed(si_slice* m,double x,double y,double z,double offset) {
    return m ? m->apply({x,y,z},offset,true) : SI_BAD_PLANE;
}
const uint32_t* si_slice_elements(const si_slice* m) {return m ? m->elements.data() : nullptr;}
uint32_t si_slice_element_count(const si_slice* m) {return m ? uint32_t(m->elements.size()) : 0;}
const float* si_slice_output(const si_slice* m) {return m ? m->output.data() : nullptr;}
uint32_t si_slice_body(const si_slice* m) {return m ? m->body : 0;}
uint32_t si_slice_count(const si_slice* m) {return m ? uint32_t(m->output.size()/6) : 0;}
double si_slice_area(const si_slice* m) {return m ? m->area : 0;}
