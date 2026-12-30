#pragma once

#include "mechanics.hpp"
#include "escape.hpp"
#include "habitat.hpp"
#include "pointing.hpp"
#include "entry.hpp"
#include "tick.hpp"
#include "arrival.hpp"
#include "sea.hpp"
#include "recovery.hpp"
#include "well.hpp"
#include "egress.hpp"
#include "yard.hpp"
#include "weather.hpp"
#include <cstdint>
#include <vector>

namespace sitara {

enum class Phase { Pad, Count, Ascent, Transfer, Circularize, Qualify, Orbit, Failed, Scrub, Deboost, Return, Approach, Entry,
                   Cover, Drogue, Extraction, Descent, Afloat, Secured, Deck, Recovered, Escape, Reorient };
const char* name(Phase p);

struct Event {
    Tick tick;
    const char* key;
    unsigned parts;
    Phase before, after;
    double value;
};
struct Settings {
    double j2{data::j2}, atmosphere{data::density_scale}, wind{data::wind};
    double dragScale{data::drag_scale}, thrustScale{1}, pitchBias{data::pitch_trim};
    double upperInitial{data::upper_angles[0]}, upperMiddle{data::upper_angles[1]}, upperFinal{data::upper_angles[2]};
    double earlyCutoff{-1};
    unsigned refinement{1};
    bool tidal{}; // Optional first-order environmental torque in the orbital exercise.
};
struct Engine {
    Stores outflow{};  // kg/s
    double thrust{};
    unsigned firing{};
    double totalFlow() const;
};
struct Readings {
    Elements orbit;
    Mass mass;
    Air air;
    Engine engine;
    Vec3 wind, relative;
    double height{}, pressure{}, mach{}, proper{}, radial{}, elevation{};
};
struct Track {
    Rigid body{};
    double mass{}, area{}, dragIntegral{};
    Tick released{-1}, landed{-1};
};
struct AttitudeControl {
    Pointing mode{Pointing::Drift};
    Quaternion hold;
    Vec3 stick{};
    Vec3 requestedRate() const;
    JetPulse pulse;
    double spent{};
    Tick selected{-1}, locked{-1}, stable{}, exposure{}, observed{-1};
    Sight fix;
    bool attending(Tick now) const;
};
// Evaluate a finite retrograde manoeuvre without moving the live vehicle.
// This is an estimated profile referenced to its calculation tick.
// Limits for the rehearsal exercise, not qualified vehicle capabilities.
enum class BurnGate { Invalid, Burning, Return, Power, Envelope, Reserve, Point, Settle, Ready };
const char* name(BurnGate);
enum class BurnAxis { Tangent, Normal };
// Compare orbit poles at the same time, including the drift of the
// unpowered pole. All angles are radians.
struct PlaneChange { double coast{},tilt{}; };
struct ManoeuvrePlan {
    static constexpr int limit=120;
    static constexpr double lowest=250000., highest=600000.;
    State cutoff{};
    Elements orbit{},coast{};
    PlaneChange plane;
    double mainKg{},dv{},returnKg{},reserveKg{};
    BurnGate gate{BurnGate::Invalid};
    bool ready() const { return gate==BurnGate::Ready; }
};
struct Manoeuvre {
    Tick start{-1},stop{-1};
    int duration{}; // signed whole seconds
    BurnAxis axis{};
    State coast{};
    PlaneChange plane{},actualPlane{};
    void advanceCoast(State powered,double j2);
    double mainKg{},jetKg{},dv{};
    Elements expected{},achieved{};
    const char* reason{"burning"};
    bool running() const {return start>=0 && stop<0;}
    Tick cutoff() const {return start+ticks(std::abs(duration));}
};
struct ReturnPlan {
    Arrival arrival;
    Tick at{-1};
    double burn{},mainKg{},dv{},flight{},gamma{},lat{},lon{},speed{},split{};
    ReturnTrack track;
    bool valid{};
};
struct ReturnWindow {
    ReturnPlan plan;
    Tick calculated{-1};
    double when{},range{},sun{}; // world seconds, spherical miss in m, geometric solar elevation
    Tick consent{-1},notice{-1},missed{-1},fired{-1},cancelled{-1};
    bool early{};
    double targetLat{},targetLon{},radius{};
    bool valid() const {return calculated>=0 && plan.valid && plan.arrival.valid();}
    Tick prepare() const {return valid()?plan.at-ticks(data::return_prepare):-1;}
    bool pending() const {return valid() && missed<0 && fired<0 && cancelled<0;}
};
struct ReturnState {
    ReturnPlan plan;
    Tick reviewed{-1},armed{-1},start{-1},stop{-1},split{-1},entry{-1};
    double mainKg{},dv{},crewKg{};
    Vec3 impulseError{}; // Accumulated body-axis velocity increment minus retrograde, m/s
};
struct EntryState {
    ThermalShield shield;
    EntryLoad loads;
    double maxFlux{},maxSkin{},maxG{},maxQ{},bank{};
    Tick loss{-1},clear{-1},lostTicks{},peakHeat{-1},peakLoad{-1};
    bool blackout{};
};
struct Splash {
    SeaPatch patch;
    Footpoint site;
    HullContact hit;
    Rigid at;
    Immersion now;
    Fills fill{};
    Tick origin{-1},touch{-1},upright{-1},steady{},unsteady{};
    std::array<Tick,2> started{{-1,-1}},full{{-1,-1}};
    double when{},level{},peakG{},largestTilt{};
    unsigned jammed{};
    bool solved{};
    double approachLoad{};
    bool active() const {return touch>=0 && site.chart.kind==SurfaceKind::Ocean;}
    bool finished(unsigned i) const {return full[i]>=0;}
};
// Steer relative to the launch plane or the instantaneous orbital tangent.
// Targets in radians. Roll is a requested body rate.
struct AscentControl {
    unsigned mode{};
    bool manualStages{}, manualCut{};
    Vec3 stick{};
    double pitch{},yaw{}; // Trim in assisted, absolute local target in direct.
    static constexpr int span=201, full=(span*span*span-1)/2;
    static Vec3 axes(int code);
    void integrate();
    double elevation(double guide) const { return mode==2?pitch:guide+pitch; }
};
enum class StageAction { None, Boosters, Core, Upper };
// Signed speed error for the transfer energy. A negative time denotes
// a passed target or one unreachable with current thrust and fuel.
struct UpperGuide { double deltaV{}, cutIn{-1}, fuelIn{}; };
// Seconds to the next apogee and its burn cue during transfer. Delta-v
// denotes an impulsive estimate there, then local tangential speed error
// while firing. These guides never move the vehicle or replace a tick.
struct InsertionGuide {
    double apoIn{}, igniteIn{}, deltaV{};
    bool ascending{};
};
// Integral of service thrust per unit mass. The three signed components
// use the moving radial, transverse and orbit-normal basis at each substep.
struct ServiceDelivery {
    double total{}, radial{}, transverse{}, normal{};
};
struct Flight {
    Settings options;
    Habitat habitat;
    AttitudeControl steering;
    AscentControl pilot;
    Manoeuvre manoeuvre;
    ReturnState home;
    ReturnWindow schedule;
    EntryState entry;
    Rig rig;
    Splash sea;
    Recovery rescue;
    Well well;
    Egress egress;
    CabinMotion mobility;
    Escape escape;
    Yard yard;
    Squall squall;
    std::uint32_t seed{data::seed};
    Tick tick{}, remaining{ticks(data::countdown)}, launched{-1}, cutoff{-1}, quiet{-1};
    Phase phase{Phase::Pad};
    bool held{}, boarded{}, checked{}, poll{}, solidOff{}, coreOn{}, coreOff{};
    double arm{}, umbilical{}, plug{}; // Normalised travel, 0 coupled to 1 parked.
    double maxQ{}, maxG{}, sweep{}, minApsis{}, maxApsis{};
    Tick peakTick{}, upperStart{-1}, serviceStart{-1};
    double transferEnergy{};
    ServiceDelivery serviceDv;
    bool upperTargetPassed{}, manualBurn{}, insertionJets{};
    const char* cause{"none"};
    Rigid primary{};
    unsigned attached{allParts};
    Stores stores{inventory()};
    std::array<Track,Count> detached{};
    std::vector<Event> events;
    explicit Flight(Settings settings={});
    double world() const { return seconds(tick); }
    double met() const { return launched<0 ? -seconds(remaining) : seconds(tick-launched); }
    bool grounded() const { return launched<0; }
    bool terminal() const { return phase==Phase::Scrub || phase==Phase::Failed || phase==Phase::Recovered; }
    void mark(const char* key,unsigned mask=0,double value=0);
    void transition(Phase phase,const char* key,unsigned mask=0,double value=0);
    bool beginWorks();
    bool directWorks(unsigned command);
    bool board();
    bool ready();
    bool start();
    bool hold(bool on);
    bool escapeDrill(bool on);
    bool canEscape() const;
    bool canStartSquall() const {
        return (phase==Phase::Pad || phase==Phase::Count) && !yard.live() && !squall.started()
            && !escape.drill && umbilical==0;
    }
    bool startEscape();
    bool separating() const {return phase==Phase::Escape || phase==Phase::Reorient;}
    bool restrained(unsigned part) const {return escape.active() && part<=SM;}
    bool scrub();
    void step();
    void switchDevice(Device circuit,bool on);
    bool point(Pointing mode);
    bool trim(int axis);
    bool suspended() const { return phase==Phase::Cover || phase==Phase::Drogue ||
                                   phase==Phase::Extraction || phase==Phase::Descent; }
    bool returning() const { return suspended() || phase==Phase::Deboost || phase==Phase::Return ||
                                     phase==Phase::Approach || phase==Phase::Entry; }
    bool recoveryAvailable() const {
        return phase==Phase::Orbit || returning() || separating() || phase==Phase::Afloat ||
               phase==Phase::Secured || phase==Phase::Deck;
    }
    bool radioLive() const { return habitat.radioLive() && !entry.blackout; }
    bool canBank() const { return phase==Phase::Entry && steering.mode==Pointing::Shield &&
        habitat.powered && stores[CM]>0 && primary.s.r.length()>data::radius+35000.; }
    bool canDeploy(int stage) const;
    bool deployBackup(int stage);
    bool canopyFault(int fault);
    bool placeShip(bool alternate);
    bool delayBoat(double seconds);
    Tick dispatchAt() const;
    bool dispatchable() const;
    bool boatReady() const;
    bool orderBoat(BoatOrder mode);
    bool steerBoat(double bearing);
    bool throttleBoat(double speed);
    bool sendSwimmer();
    bool beginTow();
    bool weakenTow(double fraction);
    bool canTow() const;
    bool mayWell(unsigned action) const;
    bool wellCommand(unsigned action);
    bool mayExit(unsigned action) const;
    bool exitCommand(unsigned action);
    bool releaseSeat(unsigned seat);
    Air deckAir() const;
    bool setAids(unsigned mask);
    bool faultAids(unsigned mask);
    bool setSwell(double value);
    bool faultFloats(unsigned mask);
    bool inflateBank(unsigned bank,bool manual=true);
    bool canInflate(unsigned bank) const;
    double approachHeight() const;
    // Hypothetical state at a future ignition. Reads current stores and settings.
    ReturnPlan predictReturn(State state,Tick ignition) const;
    bool chooseWindow(bool early);
    bool canApprove() const;
    bool approveWindow();
    bool clearWindow();
    bool canCommit() const;
    bool canSeparate() const;
    ManoeuvrePlan previewManoeuvre(int duration,BurnAxis axis=BurnAxis::Tangent) const;
    bool fireManoeuvre(int duration,BurnAxis axis=BurnAxis::Tangent);
    bool cutManoeuvre(const char* reason);
    bool armReturn();
    bool cancelReturn();
    bool commitReturn();
    bool separateService();
    Attitude commandFrame() const;
    Misalignment aimError() const;
    Sight windowView() const;
    Mass bodyMass() const;
    DescentAir descentAir() const {return {options.j2,options.atmosphere,options.wind,options.dragScale};}
    Readings read() const;
    double jetFlow(unsigned part) const;
    MotorSample jettison() const;
    static Vec3 orbitalTangent(State s) { return s.r.cross(s.v).cross(s.r).unit(); }
    Vec3 launchTangent(double t,Vec3 up) const;
    Vec3 guidance(double t) const;
    double pitch(double t) const;
    bool steerable() const { return phase==Phase::Count || (phase==Phase::Ascent && cutoff<0) || inserting(); }
    Misalignment insertionError() const;
    void takeover(unsigned mode);
    StageAction readyStage() const;
    bool stage();
    bool upperFiring() const { return phase==Phase::Ascent && upperStart>=0 && cutoff<0; }
    UpperGuide upperGuide(const Readings& r) const;
    bool orderUpper(unsigned order);
    bool inserting() const { return phase==Phase::Transfer || phase==Phase::Circularize; }
    InsertionGuide insertion(const Elements& e, double kg) const;
    bool orderBurn(unsigned order);
private:
    void finishUpper();
    void igniteService(double dv);
    void finishInsertion(const Elements& e);
    Vec3 guidance(double t,State s) const;
    Engine engine(double met,double pressure) const;
    void restrain();
    void advanceHabitat();
    void stepExit();
    ReturnPlan previewReturn() const;
    ReturnPlan nextIgnition() const;
    void reviewIgnition();
    bool mayStart(const ReturnPlan& plan) const;
    bool checkDeboost();
    void updateWindow();
    bool verifyWindow(const ReturnPlan& refreshed) const;
    void evaluateReturn(const Readings& sample);
    void evaluateEntry(const Readings& sample);
    void acquireWater();
    void stationShip(const ReturnPlan& plan);
    void updateAids();
    void updateBoat();
    void watchBoat();
    void swim();
    SurfaceForce towLoad(double h);
    void finishTow();
    void advanceWell(double h);
    void checkWell();
    void requestAids(unsigned mask);
    bool touchSurface(const Rigid& prior);
    void floatStep(double h);
    void deployCover();
    void deployPilots();
    void evaluateRig();
    void steerInsertion();
    void beginControl();
    void endControl();
    void coast(const char* reason);
    void reportWarnings(unsigned before);
    void advanceFree(double t,double step);
    void escapeStep();
    void keepLower(double time);
    double wakeExposure() const;
    void checkEscape();
    void advanceTracks();
    void release(unsigned parts,const char* reason);
    void evaluate(const Vec3& prior);
    void fail(const char* reason);
};
bool inBand(const Elements& e);
double areaFor(unsigned mask,double mach);
} // namespace sitara
