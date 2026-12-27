#include "sitara/scalar.hpp"
#include "access.hpp"
#include "sitara/api.h"

namespace sitara {
namespace {
double smooth(double u) {
    const double t=std::clamp(u,0.,1.);
    return t*t*(3.-2.*t);
}
}

Vec3 Access::cover(bool outer) const {
    // The first quarter unseats a cover before any transverse travel.
    // Inverse movement seats the panel only after the bore is covered.
    const double t=static_cast<double>(hatch-(outer?0:stroke))/stroke;
    return {(outer?1.12:.86)*smooth((t-.25)/.75),(outer?.115:.186)*smooth(t*4.),0};
}

int Access::operateDoor(Flight& f) {
    if (door || direction || f.checked || f.phase!=Phase::Pad || (!f.boarded && !atHatch()))
        return SI_INTERLOCK;
    heading=-1;
    door=hatch ? -1 : 1;
    f.mark(door==1?"hatch-opening":"hatch-closing",bit(ES)|bit(CM));
    return SI_OK;
}

int Access::fasten(Flight& f,unsigned seat) {
    if (!f.boarded || f.checked || f.phase!=Phase::Pad) return SI_INTERLOCK;
    const unsigned flag=1u<<(seat-1);
    assist&=~flag;
    restraints^=flag;
    f.mark((restraints&flag)?"belt-secured":"belt-released",bit(CM),seat);
    return SI_OK;
}

double Access::gate() const {
    if (!direction) return 1;
    return smooth(1.-static_cast<double>(std::min(elapsed,cycle-elapsed))/doors);
}

bool Access::inside() const {
    return feet.y>=12.01 && std::abs(feet.x)<=.49;
}
bool Access::atHatch() const {
    return upstairs && feet.y<3.96 && std::abs(feet.x)<=.27;
}
const char* Access::zone() const {
    if (inside()) return "lift";
    if (atHatch()) return "hatch";
    if (upstairs) return feet.y>8 ? "landing":"arm";
    if (feet.y>8) return "threshold";
    if (feet.y< -9.75) return "apron";
    return "mount";
}

bool Access::floor(double x,double y,bool upper) {
    // Eroded floor polygons include body radius, handrails, the vehicle
    // equipment envelope and a buffer for small fittings on either side.
    const double a=std::abs(x);
    if (y>13.015) return false;
    if (y>=10.09) return a<=.49;
    if (upper) {
        if (y<2.97) return false;
        if (y<3.96) return a<=.27;
        return a<=(y<8.3?.455:.72);
    }
    if (a>9.12 || y< -15.63) return false;
    if (y>9.06) return a<=.72;
    if (y>7.68 && a>.72 && a<1.57) return false;
    if (y< -12.68) return a<=6.28;
    if (y< -9.05) return a<=.74;
    return a>=6.8 || std::abs(y)>=3.35;
}

int Access::move(double angle) {
    if (angle!=-1 && (angle<0 || angle>=360)) return SI_INVALID;
    if ((direction || !sealed()) && angle!=-1) return SI_INTERLOCK;
    heading=angle;
    return SI_OK;
}

int Access::use(Flight& f,unsigned seat) {
    if (direction || door) return SI_INTERLOCK;
    if (inside()) {
        heading=-1;
        direction=upstairs?-1:1;
        elapsed=0;
        f.mark("lift-start",0,direction);
        return SI_OK;
    }
    if (atHatch()) {
        heading=-1;
        manual=hatch==2*stroke;
        if (manual) {
            assist=seats^(1u<<(seat-1));
            buckleTimer=0;
        } else {
            restraints=seats;
            f.mark("ingress-assisted",bit(CM));
        }
        return f.board()?SI_OK:SI_INTERLOCK;
    }
    return SI_INTERLOCK;
}

void Access::step(Flight& f) {
    if (door) {
        hatch+=door;
        if (hatch==stroke) f.mark(door>0?"outer-clear":"inner-latched",door>0?bit(ES):bit(CM));
        if (!hatch || hatch==2*stroke) {
            door=0;
            f.mark(hatch?"hatch-open":"hatch-sealed",bit(ES)|bit(CM));
        }
    }
    if (f.boarded) {
        // Unselected seats follow a simple deterministic buckle routine.
        // A manual change removes that seat from the queue.
        if (assist && ++buckleTimer==ticks(2)) {
            buckleTimer=0;
            unsigned seat=1;
            while (!(assist & (1u<<(seat-1)))) ++seat;
            fasten(f,seat);
        }
        return;
    }
    if (direction) {
        ++elapsed;
        const auto blend=smooth(static_cast<double>(elapsed-doors)/travel);
        feet.z=rise*(upstairs?1.-blend:blend);
        if (elapsed==cycle) {
            upstairs=!upstairs;
            elapsed=0;
            direction=0;
            f.mark("lift-arrived",0,feet.z);
        }
        return;
    }
    if (heading<0) return;
    // Axis projection gives wall sliding. Bound each substep to 17.5 mm,
    // well inside the narrowest barrier, irrespective of the render rate.
    const double a=heading*rad;
    const double dx=scalar::sin(a)*(1.4*dt/4),dy=scalar::cos(a)*(1.4*dt/4);
    for (int j=0;j<4;j++) {
        if (floor(feet.x+dx,feet.y,upstairs)) feet.x+=dx;
        if (floor(feet.x,feet.y+dy,upstairs)) feet.y+=dy;
    }
}
}
