#include "sitara/scalar.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
namespace {
Vec3 shar() {
    const auto site=launchFrame(0);
    return (site.up*data::radius+site.east*data::shar_receiver[0]+site.north*data::shar_receiver[1]).unit();
}
Vec3 resistance(State s,double world,const Ballistic& body) {
    const auto air=atmosphere(s.r.length()-data::radius,body.atmosphere);
    const auto rel=s.v-spin.cross(s.r)-windAt(s.r,world,body.wind);
    const double area=body.attached?areaFor(body.attached,air.sound?rel.length()/air.sound:0.):body.fixedArea;
    return drag(air,rel,area*body.dragScale)/body.kg;
}
} // namespace

State coastStep(State s,double world,double dt,double j2,const Ballistic& body) {
    return rk4(s,0,dt,[&](State y,double offset) {
        auto a=attraction(y.r,j2);
        if (body.kg>0) a=a+resistance(y,world+offset,body);
        return State{y.v,a};
    });
}

namespace {
template<class F>
double crossing(double left,double right,F evaluate) {
    const bool sign=evaluate(left)>0;
    for (int i=0;i<32;++i) {
        const double mid=(left+right)*.5;
        if ((evaluate(mid)>0)==sign) left=mid;
        else right=mid;
    }
    return (left+right)*.5;
}
}

// ESA Kourou 93 antenna, DMS in P09. Latitude and longitude mapped to
// the scenario sphere without the ellipsoidal site height.
const std::array<Site,2> sites{{
    {"Sriharikota",shar(),data::shar_receiver[2]},
    {"Kourou",geographic(data::kourou[0],data::kourou[1]).up,0.}
}};

Vec3 fixedAt(Vec3 v,double world) {
    const double a=world*spin.z, c=scalar::cos(a), s=scalar::sin(a);
    return {c*v.x+s*v.y,-s*v.x+c*v.y,v.z};
}

double horizon(unsigned i,Vec3 p,double world) {
    return sites[i].normal.dot(fixedAt(p,world))-(data::radius+sites[i].height);
}

Ballistic Ballistic::from(const Flight& f,unsigned body) {
    const auto& o=f.options;
    if (!body) return {aggregate(f.stores,f.attached).kg,0,f.attached,o.atmosphere,o.wind,o.dragScale};
    const auto& t=f.detached.at(body-1);
    return {t.mass,t.area,0,o.atmosphere,o.wind,o.dragScale};
}

Prediction forecast(State initial,double world,double j2,Ballistic body,bool restrained,bool landmarks) {
    Prediction result{};
    result.orbit=elements(initial,data::mu,data::radius);
    const auto& el=result.orbit;
    const double span=el.bound?std::min(7200.,el.period):7200.;
    auto& path=result.path;
    path.reserve(193);
    const auto push=[&](State s,double t) {
        path.push_back({t,s,fixedAt(s.r,world+t).unit()*data::radius});
    };
    push(initial,0);
    if (restrained) return result;
    if (initial.r.length()<=data::radius && initial.r.dot(initial.v)<=0) {
        result.impact=true;
        return result;
    }
    std::array<double,sites.size()> since{};
    std::array<bool,sites.size()> up{};
    for (unsigned i=0;i<sites.size();++i) up[i]=horizon(i,initial.r,world)>0;
    // Keep a fixed display grid and substep the force integration. Use
    // denser early output for the short arcs just after tower clearance.
    const double grid=span/192.;
    State s=initial;
    double t=0.;
    for (int k=1;k<=192 && !result.impact;++k) {
        const double end=k==192?span:k*grid;
        const bool early=el.intersects && t<120.;
        while (t<end) {
            // The time of a radial turning point on a nearly circular
            // coast is sensitive to small velocity errors. Keep the same
            // display grid and refine only the requested navigation arc.
            double step=grid/(early?32:landmarks?10:6);
            if (body.kg>0 && s.r.length()<data::radius+105000.) {
                // Resolve fast changes in density and limit fractional drag
                // deceleration per stage as an unpowered body falls.
                const double speed=(s.v-spin.cross(s.r)).length();
                const double dragRate=resistance(s,world+t,body).length()/std::max(1.,speed);
                step=std::min({step,1.,.2/std::max(.01,dragRate),1200./std::max(1.,speed)});
            }
            const double next=end-t<=step+1.e-9?end:t+step;
            double h=next-t;
            const auto at=[&](double d) { return coastStep(s,world+t,d,j2,body); };
            State b=at(h);
            const auto height=[&](double d) {return at(d).r.length()-data::radius;};
            // An entire grazing dip can occur inside a single time step.
            double stop=h;
            if (s.r.dot(s.v)<0 && b.r.dot(b.v)>0) {
                stop=crossing(0,h,[&](double d) { auto p=at(d); return p.r.dot(p.v); });
            }
            if ((stop==h?b.r.length()-data::radius:height(stop))<=0) {
                h=crossing(0,stop,height);
                b=at(h);
                result.impact=true;
            }
            // Inspect every integration substep, including a short one at
            // surface contact. The displayed polyline is much coarser.
            if (landmarks) {
                const auto mark=[&](double left,double right,auto value,const char* upName,const char* downName) {
                    // Exclude the starting epoch. Near a circular or
                    // equatorial orbit ignore numerical chatter about zero.
                    if (!((left<0 && right>=0) || (left>0 && right<=0))) return;
                    if (std::abs(right-left)<h*1.e-6) return;
                    const double offset=crossing(0,h,[&](double d){return value(at(d));});
                    result.marks.push_back({left<0?upName:downName,t+offset,at(offset).r});
                };
                const auto radial=[](State p){return p.r.dot(p.v)/p.r.length();};
                mark(s.r.z,b.r.z,[](State p){return p.r.z;},"north","south");
                mark(radial(s),radial(b),radial,"low","high");
            }
            const auto fixed=fixedAt(b.r,world+t+h);
            const auto now=fixedAt(s.v-spin.cross(s.r),world+t);
            const auto then=fixedAt(b.v-spin.cross(b.r),world+t+h);
            for (unsigned i=0;i<sites.size();++i) {
                const auto& site=sites[i];
                const auto margin=[&](double d){return horizon(i,at(d).r,world+t+d);};
                const auto scan=[&](double lo,double hi,bool visible) {
                    if (visible==up[i]) return;
                    const double edge=t+crossing(lo,hi,margin);
                    if (visible) since[i]=edge;
                    else if (edge>since[i]) result.windows.push_back({i,since[i],edge});
                    up[i]=visible;
                };
                const bool visible=site.normal.dot(fixed)>data::radius+site.height;
                const double v=site.normal.dot(now),w=site.normal.dot(then);
                // Bracket a short pass even when both endpoints are below
                // the horizon, or an occultation between visible endpoints.
                if (visible==up[i] && ((!visible && v>0 && w<0)||(visible && v<0 && w>0))) {
                    const double mid=crossing(0,h,[&](double d) {
                        const auto p=at(d);
                        return site.normal.dot(fixedAt(p.v-spin.cross(p.r),world+t+d));
                    });
                    scan(0,mid,margin(mid)>0);
                    scan(mid,h,visible);
                } else scan(0,h,visible);
            }
            s=b;
            t=result.impact?t+h:next;
            if (t==end || result.impact || (early && t-path.back().offset>=grid*.124)) push(s,t);
            if (result.impact) break;
        }
    }
    for (unsigned i=0;i<sites.size();++i)
        if (up[i] && since[i]<t) result.windows.push_back({i,since[i],t});
    std::sort(result.windows.begin(),result.windows.end(),[](const auto& a,const auto& b){
        return a.begin==b.begin?a.station<b.station:a.begin<b.begin;
    });
    std::stable_sort(result.marks.begin(),result.marks.end(),[](const auto& a,const auto& b) {
        return a.offset<b.offset;
    });
    return result;
}
} // namespace sitara
