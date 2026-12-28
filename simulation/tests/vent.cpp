#include "../src/vent.hpp"
#include <array>
#include <cstdio>
#include <cstdlib>
#include <limits>

#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    using namespace sitara;
    VentTrace trace;
    std::array<double,SI_VENT_WORDS> encoded{};
    CHECK(trace.age()<0. && !trace.length());
    const auto wet=[](int tick) {
        if (tick<1 || tick>3600) return false;
        if (tick<=1100) return true;
        if (tick<=2100) return tick%2==0;
        return tick%71>9;
    };
    Tick current=0;
    unsigned checked=0;
    for (int tick=1;tick<4700;++tick) {
        trace.sample(wet(tick));
        current=wet(tick)?current+1:0;
        CHECK(trace.age()==(current?seconds(current):-1.));
        const auto n=trace.length();
        CHECK(n<=SI_VENT_WORDS);
        if (tick<=1100 || tick>=4624) CHECK(!n);
        for (unsigned j=0;j<encoded.size();++j)
            encoded[j]=j<n?trace.recent[j]:0.;
        const VentWindow window{trace.age(),encoded.data()};
        CHECK(window.valid() && !window.emitted(-.001));
        for (int i=0;i<32*SI_VENT_WORDS;++i) {
            CHECK(window.emitted((i+.5)*dt)==wet(tick-i));
            CHECK(window.emitted(seconds(i))==wet(tick-i));
            checked+=2;
        }
        if (tick>1100) CHECK(!window.emitted(seconds(32*SI_VENT_WORDS)));
    }
    CHECK(!trace.length());
    const VentWindow empty{-1.,encoded.data()};
    for (const auto age:{-1.,0.,51.2,1.e20,std::numeric_limits<double>::quiet_NaN()})
        CHECK(!empty.emitted(age));
    CHECK((VentWindow{0.,nullptr}.emitted(99.)));
    std::printf("%u dry, uninterrupted, pulsed and expired vent samples passed.\n",checked);
}
