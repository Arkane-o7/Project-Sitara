#pragma once

// Different libm roundings can accumulate over five million control ticks.
// Keep these double operations on one code path for recorded flight state.
// The names below do not replace the platform library in the host process.
namespace sitara::scalar {
extern "C" {
double si_num_sin(double);
double si_num_cos(double);
double si_num_asin(double);
double si_num_acos(double);
double si_num_atan(double);
double si_num_atan2(double,double);
double si_num_exp(double);
double si_num_expm1(double);
double si_num_log(double);
double si_num_pow(double,double);
double si_num_cbrt(double);
double si_num_hypot(double,double);
}
inline double sin(double x) { return si_num_sin(x); }
inline double cos(double x) { return si_num_cos(x); }
inline double asin(double x) { return si_num_asin(x); }
inline double acos(double x) { return si_num_acos(x); }
inline double atan(double x) { return si_num_atan(x); }
inline double atan2(double x,double y) { return si_num_atan2(x,y); }
inline double exp(double x) { return si_num_exp(x); }
inline double expm1(double x) { return si_num_expm1(x); }
inline double log(double x) { return si_num_log(x); }
inline double pow(double x,double y) { return si_num_pow(x,y); }
inline double cbrt(double x) { return si_num_cbrt(x); }
inline double hypot(double x,double y) { return si_num_hypot(x,y); }
} // namespace sitara::scalar
