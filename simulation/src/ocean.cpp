#include "sitara/ocean.h"
#include "sitara/sea.hpp"
#include <array>
#include <new>

namespace {
using namespace sitara;
Vec3 vectorAt(const double* d){return {d[0],d[1],d[2]};}
Basis frame(Vec3 up) {
    const Vec3 east=std::abs(up.z)>.999999999?Y:Z.cross(up).unit();
    return {east,up.cross(east),up};
}
double smooth(double t) {
    const double a=std::clamp(t,0.,1.);
    return a*a*(3.-2.*a);
}
constexpr double widths[]={48.,11.,2.3};
} // namespace

struct si_ocean {
    std::array<double,SI_SURF_INPUT> input{},last{};
    uint32_t revision=0;
    std::array<double,42> params{};
    std::array<float,SI_SURF_LIMIT*SI_SURF_STRIDE> vertices;
    std::array<uint32_t,SI_SURF_LIMIT*6> indices;
    int points=0,count=0;
    bool low=false;
    void grid(bool reduced) {
        if(points && low==reduced)return;
        low=reduced;
        const int rows=low?56:92, rays=low?84:156;
        points=1;
        count=0;
        vertices[0]=vertices[1]=0;
        auto face=[&](uint32_t a,uint32_t b,uint32_t c) {
            indices[count++]=a;
            indices[count++]=b;
            indices[count++]=c;
        };
        for(int row=1;row<=rows;row++) {
            const int start=points;
            // Dense at the subject. Cross the visible near horizon and
            // meet the global surface well beyond individual swell detail.
            const double distance=.70*std::expm1(10.82*row/rows);
            for(int j=0;j<rays;j++) {
                const double a=tau*j/rays;
                auto* d=vertices.data()+points*SI_SURF_STRIDE;
                d[0]=float(distance*std::cos(a));
                d[1]=float(distance*std::sin(a));
                const int next=start+(j+1)%rays;
                if(row==1)face(0,points,next);
                else {
                    face(points-rays,points,next);
                    face(next,next-rays,points-rays);
                }
                ++points;
            }
        }
    }
    void store(int i,Vec3 v) {
        params[i]=v.x;params[i+1]=v.y;params[i+2]=v.z;
    }
};

extern "C" {
si_ocean* si_ocean_new(){return new(std::nothrow) si_ocean;}
void si_ocean_free(si_ocean* s){delete s;}
double* si_ocean_input(si_ocean* s){return s?s->input.data():nullptr;}
const float* si_ocean_vertices(const si_ocean* s){return s?s->vertices.data():nullptr;}
uint32_t si_ocean_revision(const si_ocean* s){return s?s->revision:0;}
int si_ocean_count(const si_ocean* s){return s?s->count:0;}
const uint32_t* si_ocean_triangles(const si_ocean* s){return s?s->indices.data():nullptr;}
const double* si_ocean_parameters(const si_ocean* s){return s?s->params.data():nullptr;}

int si_ocean_render(si_ocean* scene,int low) {
    if(!scene)return -1;
    for(double v:scene->input)if(!std::isfinite(v)||std::abs(v)>1.e10)return -1;
    const auto* d=scene->input.data();
    const Vec3 core=vectorAt(d+SI_SURF_R);
    const Vec3 boat=vectorAt(d+SI_SURF_BOAT);
    const bool active=boat.length()>1.;
    const Vec3 shift=active && d[SI_SURF_FOLLOW]>0. ? (boat-core)*smooth(((boat-core).length()-40.)/60.) : Vec3{};
    const Vec3 cm=core+shift;
    const double time=d[SI_SURF_WORLD];
    const Quaternion site{d[SI_SURF_SITE],vectorAt(d+SI_SURF_SITE+1)};
    const Vec3 origin=vectorAt(d+SI_SURF_ORIGIN);
    if(std::abs(site.norm2()-1.)>.001 || std::abs(origin.length()-1.)>.001 ||
       cm.length()<1. || d[SI_SURF_SCALE]<0 || d[SI_SURF_SCALE]>3.) return -1;
    const Quaternion earth=Quaternion::about(Z,spin.z*time);
    const Vec3 centre=earth.back(cm);
    const auto axes=frame(centre.unit());
    const double altitude=centre.length()-data::radius;
    SeaPatch ocean;
    ocean.axes=frame(origin);
    ocean.phase=d[SI_SURF_PHASE];
    ocean.swell=d[SI_SURF_SCALE];
    auto sheltered=ocean;
    sheltered.gate=vectorAt(d+SI_SURF_GATE);
    sheltered.drawdown=data::well_depth-d[SI_SURF_DEPTH];
    const bool inside=sheltered.gate.dot(sheltered.gate)>.5;
    const auto gate=inside?frame(sheltered.gate):axes;
    const auto launch=[&](Vec3 v){return site.back(earth.apply(v));};
    const auto tangent=[&](Vec3 v){return axes.local(earth.back(v));};
    scene->store(0,launch(axes.east));
    scene->store(3,launch(axes.north));
    scene->store(6,launch(axes.up));
    scene->store(9,tangent(site.apply(vectorAt(d+SI_SURF_EYE))-shift));
    scene->store(12,tangent(vectorAt(d+SI_SURF_SUN)));
    const auto wind=tangent(vectorAt(d+SI_SURF_WIND));
    const double speed=std::hypot(wind.x,wind.y);
    const Vec3 offset=ocean.axes.local(centre.unit()*data::radius);
    // Three detail bands advect at independent gravity-wave phase speeds.
    // Only the texture phase wraps. The primary waves never restart.
    for(int i=0;i<3;i++) {
        const double angle=data::wave_heading[i];
        const double extent=widths[i];
        const double travel=std::sqrt(g0*extent/(12*tau))*time;
        scene->params[15+2*i]=std::remainder((offset.x-travel*std::cos(angle))/extent,1.);
        scene->params[16+2*i]=std::remainder((offset.y-travel*std::sin(angle))/extent,1.);
    }
    scene->store(21,{std::clamp(.42+.135*speed,.44,1.9),d[SI_SURF_AGE],d[SI_SURF_HIT]});
    scene->store(24,site.back(shift));
    scene->store(27,tangent(-shift));
    const auto rel=tangent(boat-cm);
    const auto fwd=tangent(vectorAt(d+SI_SURF_FORWARD));
    const auto boatSpeed=d[SI_SURF_SPEED];
    // Rabaud and Moisy, P48 eq. 3. Optical wake envelope only.
    const auto k=std::max(1.5,tau*boatSpeed*boatSpeed/(g0*data::boat_scale[0]));
    scene->store(30,active?Vec3{rel.x,rel.y,boatSpeed}:Vec3{0.,0.,-1.});
    scene->store(33,active?Vec3{fwd.x,fwd.y,std::sqrt(k-1.)/(2.*k-1.)}:Vec3{0.,1.,0.});
    // Clip the dry basin per pixel. The radial grid can otherwise bridge
    // across the wall and show patches of open ocean over a dry deck.
    const auto sill=inside?axes.local(sheltered.gate*data::radius-centre):Vec3{};
    scene->store(36,{sill.x,sill.y,inside?d[SI_SURF_DEPTH]:-1.});
    scene->store(39,{.5*data::well_scale[1],data::well_scale[0],data::well_scale[2]});
    // The wave mesh is independent of the eye, weather lighting and
    // foam. Compare the full positional inputs, including well drawdown,
    // so reloading another flight at the same time cannot reuse its mesh.
    if(scene->revision && scene->low==(low!=0) &&
       std::equal(d,d+SI_SURF_EYE,scene->last.begin()) &&
       std::equal(d+SI_SURF_WORLD,d+SI_SURF_AGE,scene->last.begin()+SI_SURF_WORLD) &&
       std::equal(d+SI_SURF_BOAT,d+SI_SURF_INPUT,scene->last.begin()+SI_SURF_BOAT))
        return scene->points;
    scene->last=scene->input;
    if(++scene->revision==0) ++scene->revision;
    scene->grid(low!=0);
    auto* v=scene->vertices.data();
    for(int j=0;j<scene->points;j++,v+=SI_SURF_STRIDE) {
        const double x=v[0],y=v[1],r2=x*x+y*y;
        const double radius=data::radius;
        const double drop=r2/(radius+std::sqrt(radius*radius-r2));
        const double height=-altitude-drop;
        v[2]=float(height);v[3]=float(x/radius);v[4]=float(y/radius);v[5]=1.f;
        if(r2>420.*420.)continue;
        // SeaPatch projects the actual vehicle position onto the original
        // Earth-fixed tangent plane. Use the same evaluation shell here.
        // Projecting to mean sea level first shifts the phase at altitude.
        const Vec3 fixed=centre+axes.global({x,y,-drop});
        const bool inWell=inside && std::abs(gate.east.dot(fixed))<.5*data::well_scale[1] &&
            gate.north.dot(fixed)>-data::well_scale[0];
        const auto wave=(inWell?sheltered:ocean).sample(earth.apply(fixed),time);
        const auto normal=tangent(wave.gradient);
        const double keep=1.-smooth((std::sqrt(r2)-78.)/342.);
        v[2]=float(height+wave.level*keep);
        v[3]+=float((normal.x-x/radius)*keep);
        v[4]+=float((normal.y-y/radius)*keep);
        if(inWell) v[5]=float(smooth((gate.north.dot(fixed)+data::well_sea[1])/
                                     (data::well_sea[0]+data::well_sea[1])));
    }
    return scene->points;
}
}
