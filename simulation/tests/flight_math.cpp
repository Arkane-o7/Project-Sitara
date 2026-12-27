#include "sitara/scalar.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>

namespace f = sitara::scalar;

static void near(double got,double reference) {
    // On platforms sharing this implementation a separate set of
    // independently rounded values below also catches build errors.
    if (got==reference || (std::isfinite(got) && std::isfinite(reference) &&
        std::abs(got-reference)<=4*std::numeric_limits<double>::epsilon()*std::abs(reference))) return;
    std::fprintf(stderr,"Flight math disagrees, %.17g vs %.17g\n",got,reference);
    std::exit(1);
}

int main() {
    near(f::exp(1),2.718281828459045);
    near(f::expm1(-1e-10),-9.999999999500000e-11);
    near(f::atan2(1,-1),2.356194490192345);
    near(f::sin(1),.8414709848078965);
    near(f::cos(1),.5403023058681398);
    near(f::log(2),.6931471805599453);
    near(f::atan(1),.7853981633974483);
    near(f::acos(-.5),2.0943951023931955);
    near(f::asin(-.5),-.5235987755982989);
    near(f::pow(1.5,3),3.375);
    near(f::cbrt(-125),-5);
    near(f::hypot(12,5),13);
    if (!std::signbit(f::sin(-0.)) || !std::isnan(f::acos(1.1))) return 1;
    for(int i=-2048;i<=2048;++i) {
        const double x=i/2048.,a=x*272132.85;
        near(f::cos(a),std::cos(a));
        near(f::sin(a),std::sin(a));
        near(f::atan2(x,.25-x*x),std::atan2(x,.25-x*x));
        near(f::asin(x),std::asin(x));
        near(f::acos(x),std::acos(x));
        near(f::pow(2+x,5.25*x),std::pow(2+x,5.25*x));
        near(f::exp(x*240),std::exp(x*240));
        near(f::expm1(x/400),std::expm1(x/400));
        near(f::log(2+x),std::log(2+x));
        near(f::cbrt(x),std::cbrt(x));
        near(f::hypot(x,x*x),std::hypot(x,x*x));
    }
}
