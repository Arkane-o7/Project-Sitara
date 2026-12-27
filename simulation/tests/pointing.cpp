#include "sitara/pointing.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    // Start on the equator at X, travelling east. Body +X points out the
    // right port and +Z points towards the nose in both renderers.
    const double r=data::radius+400000.,w=std::sqrt(data::mu/(r*r*r)),h=.05;
    const auto orbit=[&](double t) {
        auto q=Quaternion::about(Z,w*t);
        return State{q.apply(X*r),q.apply(Y*(r*w))};
    };
    const auto equator=orbit(0.);
    const Vec3 j{24912.,24912.,15877.};
    const auto align=aim(Pointing::Window,equator,X,{});
    CHECK((align.q.apply(X)+X).length()<1.e-12);
    CHECK((align.q.apply(Z)-Y).length()<1.e-12);
    CHECK((align.q.apply(align.rate)-Z*w).length()<1.e-12);
    const auto retro=aim(Pointing::Retro,equator,X,{});
    CHECK((retro.q.apply(Z)+Y).length()<1.e-12);
    CHECK((retro.q.apply(X)-Z).length()<1.e-12);
    for (auto sun:{X,-Z,Z,(X+Y+Z).unit()}) {
        auto track=aim(Pointing::Sun,equator,sun,{});
        CHECK((track.q.apply(Y)-sun).length()<1.e-12);
        CHECK(std::abs(track.q.norm2()-1)<1.e-12);
    }
    // For a diagonal tensor and a 45-degree principal-plane tilt, only
    // the y torque survives. Reversing the radial direction is immaterial.
    const auto r45=(X+Z)*(r/std::sqrt(2.));
    const auto tide=gradient(r45,j);
    CHECK(std::abs(tide.y-1.5*w*w*(j.x-j.z))<1.e-13);
    CHECK((tide-gradient(-r45,j)).length()<1.e-13);
    CHECK(gradient(equator.r,j).length()==0.);
    CHECK(gradient(r45,{952,952,952}).length()<1.e-13);
    auto p=window(equator,align,X,0.);
    CHECK(p.hit && p.daylight && p.steady);
    CHECK(std::abs(p.distance-400000.)<1.e-6 && std::abs(p.elevation-pi/2)<1.e-9);
    CHECK(std::abs(p.lat)+std::abs(p.lon)<1.e-9);
    auto night=window(equator,align,-X,tau*.875/spin.z);
    CHECK(night.hit && !night.daylight && std::abs(night.lon-pi/4)<1.e-9);
    CHECK(!window(equator,{},X,0.).hit);
    CHECK(!window(equator,{Quaternion::about(Z,pi/2),{}},X,0.).hit);

    const auto nominal=aim(Pointing::Track,equator,X,{});
    const auto halfTurn=difference(nominal,retro);
    CHECK(std::abs(halfTurn.angle.length()-pi)<1.e-12);
    CHECK((difference(nominal,{retro.q*(-1),retro.rate}).angle-halfTurn.angle).length()<1.e-10);
    const auto stopped=jetCommand({},j,100.,h);
    CHECK(!stopped.count && !stopped.kg && !stopped.torque.length());
    const auto pulse=jetCommand({{1,0,-1},{}},j,100.,h);
    CHECK(pulse.count==4 && pulse.torque.x==200. && pulse.torque.z==-310.);
    CHECK(std::abs(pulse.kg-4*100*h/(g0*285))<1.e-12);
    const auto dry=jetCommand({{1,0,-1},{}},j,pulse.kg*.25,h);
    CHECK(dry.count==4 && std::abs(dry.kg-pulse.kg*.25)<1.e-12);
    CHECK((dry.torque-pulse.torque*.25).length()<1.e-9);
    CHECK(!jetCommand({{1,0,-1},{}},j,0.,h).count);

    // Closed-loop full inversion, window turn and array alignment. Repeat
    // each under two independent substeps. Do not move the target by hand.
    for(auto mode:{Pointing::Retro,Pointing::Window,Pointing::Sun}){
        double reference=0.;
        for(int parts:{1,2}) {
            auto a=nominal;
            double initial=1138.,fuel=initial,maxW=0.,worst=0.,lock=-1,atLock=initial;
            int ticks=0;
            while(ticks<6000){
                const double t=ticks*h;
                auto e=difference(a,aim(mode,orbit(t),(X+Y+Z).unit(),{}));
                if(e.angle.length()<.5*rad && e.rate.length()<.08*rad && lock<0){lock=t;atLock=fuel;}
                if(t>=180)worst=std::max(worst,e.angle.length()/rad);
                const auto jet=jetCommand(e,j,fuel,h);
                fuel-=jet.kg;
                for(int sub=0;sub<parts;++sub){
                    const auto mid=orbit(t+h*(sub+.5)/parts);
                    a=rotate(a,j,jet.torque+gradient(a.q.back(mid.r),j),h/parts);
                }
                maxW=std::max(maxW,a.rate.length()/rad);
                CHECK(std::abs(a.q.norm2()-1)<1.e-11);
                ++ticks;
            }
            std::printf("mode %d refine %d lock %.2fs peak %.4f deg/s late error %.4f deg used %.6f kg (hold %.6f kg)\n",
                int(mode),parts,lock,maxW,worst,initial-fuel,atLock-fuel);
            CHECK(lock>0 && lock<155 && worst<.5 && maxW<1.65);
            CHECK(initial-fuel>.1 && initial-fuel<3);
            CHECK(atLock-fuel<.22);
            if(parts==1)reference=fuel;
            else CHECK(std::abs(reference-fuel)<.03);
        }
    }
}
