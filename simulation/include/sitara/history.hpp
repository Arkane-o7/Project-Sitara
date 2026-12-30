#pragma once

#include "mechanics.hpp"
#include <deque>
#include <string>
#include <string_view>
#include <vector>

namespace sitara::history {
// An isolated pilot channel for uncrewed flight exercises. The rehearsal,
// workshop and fleet retain their own clocks when switching applications.
class Trial {
public:
    std::string request(std::string_view line);
private:
    enum Phase { Ready, Boost, Escape, Free, Drogue, Main, Torn, Landed, Impact };
    struct Piece {
        const char* kind;
        State s;
        Quaternion q;
        double mass,section,centre,released;
    };
    struct Reading {
        double height,vertical,speed,mach,pressure,range;
    };
    struct Mark {
        const char* event;
        int tick;
        Reading at;
        bool inWindow;
    };
    Phase phase{Ready};
    int year{},tick{},escapeTick{-1},freeTick{-1},dragTick{-1},mainTick{-1},trim{};
    double eastWind{},epoch{},deck{},mass{},pitch{},pitchRate{},target{},fuel{};
    double thrust{},flow{},load{},maxLoad{},maxQ{},peak{},opened{},size{};
    bool abortOK{},releaseOK{},mainOK{},inWater{},nearShore{};
    double level{},early{};
    State body{};
    std::vector<Piece> debris;
    std::vector<Mark> log;
    std::deque<std::array<long long,6>> audio;
    bool pad() const {return year==2018;}
    bool done() const {return phase==Landed||phase==Impact;}
    double time() const {return tick*.05-early;}
    double world() const {return epoch+time();}
    double centre() const;
    Basis site(double t) const;
    Quaternion attitude() const;
    Reading read() const;
    bool cue() const;
    void configure(int date,int wind);
    void record(const char* name,bool inWindow=true);
    void separate(const char* name,double retained,double pieceCentre,double area,double relative);
    void advance();
    std::string response(std::string_view error={}) const;
};
} // namespace sitara::history
