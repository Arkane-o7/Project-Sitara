#pragma once
#include "circuits.hpp"
#include "mechanics.hpp"

namespace sitara {

struct HabitatInput {
    double met;             // start of interval, seconds since release
    Vec3 position;          // inertial metres
    Sun sun;
    Quaternion attitude;    // positive X is the illustrative array hinge
    bool service,deploy,ground;
};

double illumination(Vec3 position,Sun sun); // fraction of solar disk visible
double vapourPressure(double kelvin);        // saturation pressure, Pa
unsigned crewAsleep(double met);             // one bit per crew member

struct Habitat {
    // Usable energy in joules. Battery and regulator remain with their
    // respective modules after disconnection. No transfer at separation.
    double serviceJ{data::service_energy}, cabinJ{data::cabin_energy};
    double generated{}, external{}, used{}, curtailed{}, losses{};
    double aidW{};
    double availableW{}, supplyW{}, demandW{}, drawnW{}, batteryW{};
    double deployed{}, hinge{}, incidence{}, light{1.};
    // kg of gas, water, captured mass and cumulative consumption.
    double o2{}, co2{}, nitrogen{}, vapour{};
    // Signed exchange with the receiving compartment, in kg.
    std::array<double,4> exchanged{}; // O2, CO2, water vapour, inert
    unsigned occupants{7};
    double serviceO2{data::service_oxygen}, cabinO2{data::cabin_oxygen};
    double water{data::water_store};
    double breathed{}, exhaled{}, removed{}, drunk{}, produced{}, condensed{};
    double kelvin{}, heatJ{}, metabolicW{}, rejectedW{};
    unsigned switches{ArrayDevice|OxygenDevice|ScrubDevice|CoolingDevice|RadioDevice|BusDevice};
    unsigned warnings{}, acknowledged{}, asleep{};
    bool powered{true}, depleted{}, onService{true}, usingReserve{}, externalFeed{true};
    Habitat();
    bool enabled(Device d) const { return (switches&d)!=0; }
    bool radioLive() const { return enabled(RadioDevice) && powered; }
    void set(Device d,bool on);
    void setAidLoad(double watts);
    void leaveService();
    void disconnectGround();
    void acknowledge() { acknowledged=warnings; }
    double o2Bottles() const { return serviceO2+cabinO2; }
    double availableO2() const { return cabinO2+(onService?serviceO2:0.); }
    double charge() const { return usingReserve?cabinJ/data::cabin_energy:serviceJ/data::service_energy; }
    double totalPa() const;
    double vent(Air outside,double area,double dt); // kg/s, positive inward
    void disembark(unsigned mask);
    double o2Pa() const;
    double co2Pa() const;
    double humidity() const;
    double energyResidual() const;
    double massResidual() const;
    void advance(const HabitatInput& env,double dt);
private:
    void collect(const HabitatInput& env,double dt);
    void power(bool ground,double dt);
    void metabolic(double dt);
    void regulate(double dt);
    void caution();
};

} // namespace sitara
