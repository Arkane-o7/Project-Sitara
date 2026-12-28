#include "field.hpp"
#include "sitara/scalar.hpp"
#include "sitara/api.h"

namespace sitara {
bool Field::floor(bool first,double x,double y) {
    for (const Patch& area:ground) {
        if (area.first==first && area.x0<=x && x<=area.x1 && area.y0<=y && y<=area.y1)
            return true;
    }
    return false;
}

int Field::visit(Flight& f,unsigned stop) {
    if (stop>count) return SI_INVALID;
    if (!at && !stop) return SI_INTERLOCK;
    at=stop;
    heading=-1;
    if (at) feet=marks[at-1].stand;
    f.mark(at?"survey-arrival":"survey-desk",0,stop);
    return SI_OK;
}

int Field::move(double angle) {
    if (angle!=-1 && (angle<0 || angle>=360)) return SI_INVALID;
    heading=angle;
    return SI_OK;
}

double Field::distance(Vec3 p) const {
    return scalar::hypot(p.x-feet.x,p.y-feet.y);
}

unsigned Field::nearest() const {
    if (!at) return 0;
    unsigned best=first()?4:1;
    double gap=distance(marks[best-1].stand);
    for (unsigned i=best+1;i<=(first()?6u:3u);++i) {
        const double d=distance(marks[i-1].stand);
        if (d<gap) {best=i;gap=d;}
    }
    return best;
}

int Field::measure(Flight& f) {
    const unsigned i=nearest();
    if (!i || heading>=0 || distance(marks[i-1].stand)>reach) return SI_INTERLOCK;
    const unsigned mask=1u<<(i-1);
    if (logged&mask) return SI_INTERLOCK;
    logged|=mask;
    readings[i-1]=distance(marks[i-1].target);
    f.mark("survey-station",0,i);
    f.mark("horizontal-range-m",0,readings[i-1]);
    return SI_OK;
}

void Field::step() {
    if (!at || heading<0) return;
    const double a=heading*rad;
    const double dx=scalar::sin(a)*(speed*dt/4),dy=scalar::cos(a)*(speed*dt/4);
    for (int k=0;k<4;++k) {
        if (floor(first(),feet.x+dx,feet.y)) feet.x+=dx;
        if (floor(first(),feet.x,feet.y+dy)) feet.y+=dy;
    }
    feet.z=first()?.015:feet.y< -9.82?-.01:0.;
}
}
