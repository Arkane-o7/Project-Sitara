#include "sitara/scalar.hpp"
#include "sitara/habitat.hpp"
#include "sitara/wings.hpp"
#include <bit>

namespace sitara {
namespace {
constexpr double gas=8.31446261815324; // J/(mol K)
constexpr double oxygen=.031998, carbon=.0440095, waterMolar=.01801528, inert=.0280134; // kg/mol
constexpr double day=86400.;
constexpr double rest=8*3600.;
constexpr double target=(data::temperature_band[0]+data::temperature_band[1])*.5;
constexpr double latent=2.44e6; // approximate J/kg of water near room temperature
constexpr double massAt(double pressure,double molarMass,double kelvin) {
    return pressure*data::cabin_volume*molarMass/(gas*kelvin);
}
constexpr double partial(double mass,double molarMass,double kelvin) {
    return mass*gas*kelvin/(data::cabin_volume*molarMass);
}
constexpr double perCrew(double total,double sleepingRate,int asleep,int aboard) {
    return sleepingRate*asleep+(total-sleepingRate*rest)/(day-rest)*(aboard-asleep);
}
double antoine(double T,double A,double B,double C) {
    return 1.e5*scalar::pow(10.,A-B/(T+C));
}
}

double illumination(Vec3 position,Sun sun) {
    // Geocentric Sun direction shared with the sky. Approximate the limb
    // across the small apparent disk by a tangent line, retaining penumbra.
    if (position.dot(sun.direction)>=0.) return 1.;
    const double distance=position.length();
    const double offset=position.cross(sun.direction).length();
    const double radius=scalar::asin(695700000./(149597870700.*sun.distanceAU));
    if (offset>=data::radius+radius*distance) return 1.;
    if (offset<=data::radius-radius*distance) return 0.;
    const double beta=scalar::asin(std::min(1.,offset/distance));
    const double alpha=scalar::asin(std::min(1.,data::radius/distance));
    const double f=std::clamp((beta-alpha)/radius,-1.,1.);
    return (scalar::acos(-f)+f*std::sqrt(1-f*f))/pi;
}

double vapourPressure(double kelvin) {
    // P16, pressure in bar. Bridge the one-degree gaps continuously and
    // clamp at the edge of the warm-water model for extreme fault cases.
    const double T=std::clamp(kelvin,273.,363.);
    const auto cold=[](double t){return antoine(t,5.40221,1838.675,-31.737);};
    const auto warm=[](double t){return antoine(t,5.20389,1733.926,-39.485);};
    const auto hot=[](double t){return antoine(t,5.0768,1659.793,-45.854);};
    if (T<=303) return cold(T);
    if (T<304) return cold(303)*(304-T)+warm(304)*(T-303);
    if (T<=333) return warm(T);
    if (T<334) return warm(333)*(334-T)+hot(334)*(T-333);
    return hot(T);
}

unsigned crewAsleep(double met) {
    const auto t=std::fmod(met,day);
    unsigned mask=0;
    for (unsigned i=0;i<3;++i)
        if (t>=data::sleep_start[i] && t<data::sleep_start[i]+rest) mask|=1u<<i;
    return mask;
}

Habitat::Habitat() : kelvin(target) {
    o2=massAt(data::o2_target,oxygen,kelvin);
    co2=massAt(data::co2_initial,carbon,kelvin);
    vapour=massAt(.5*vapourPressure(kelvin),waterMolar,kelvin);
    nitrogen=massAt(data::pressure_initial-totalPa(),inert,kelvin);
    power(true,0);
}

double Habitat::o2Pa() const { return partial(o2,oxygen,kelvin); }
double Habitat::co2Pa() const { return partial(co2,carbon,kelvin); }
double Habitat::totalPa() const {
    return o2Pa()+co2Pa()+partial(nitrogen,inert,kelvin)+partial(vapour,waterMolar,kelvin);
}
double Habitat::humidity() const { return partial(vapour,waterMolar,kelvin)/vapourPressure(kelvin); }

double Habitat::energyResidual() const {
    return data::service_energy+data::cabin_energy+generated+external-used-curtailed-losses-serviceJ-cabinJ;
}
double Habitat::massResidual() const {
    const double startO2=massAt(data::o2_target,oxygen,target);
    const double startCO2=massAt(data::co2_initial,carbon,target);
    const double initialVapour=massAt(.5*vapourPressure(target),waterMolar,target);
    const auto startN=massAt(data::pressure_initial-data::o2_target-data::co2_initial-
                             .5*vapourPressure(target),inert,target);
    return std::abs(o2Bottles()+o2+breathed-startO2-data::service_oxygen-data::cabin_oxygen-exchanged[0])+
           std::abs(co2+removed-exhaled-startCO2-exchanged[1])+std::abs(water+drunk-data::water_store)+
           std::abs(vapour+condensed-produced-initialVapour-exchanged[2])+
           std::abs(nitrogen-startN-exchanged[3]);
}
double Habitat::vent(Air outside,double area,double interval) {
    if(interval<=0. || area<=0. || outside.pressure<=0. || outside.kelvin<=0.) return 0.;
    const double delta=outside.pressure-totalPa();
    if(delta==0.) return 0.;
    // Upstream masses in a cabin-sized volume give density and composition.
    // Use the same ideal gas law on both sides of the opening.
    std::array<double,4> source{o2,co2,vapour,nitrogen};
    if(delta>0.) {
        const auto& mix=data::exit_air;
        const double wet=std::min(outside.pressure,mix[2]*vapourPressure(outside.kelvin));
        const double dry=outside.pressure-wet;
        source={massAt(dry*mix[0],oxygen,outside.kelvin),massAt(dry*mix[1],carbon,outside.kelvin),
                massAt(wet,waterMolar,outside.kelvin),massAt(dry*(1.-mix[0]-mix[1]),inert,outside.kelvin)};
    }
    const double mass=source[0]+source[1]+source[2]+source[3];
    const double rate=area*std::sqrt(2.*mass/data::cabin_volume*std::abs(delta));
    // Stop at equality even if the fully open port could move more air in
    // one tick. Cabin temperature is fixed over this short gas substep.
    const double pressure=partial(source[0],oxygen,kelvin)+partial(source[1],carbon,kelvin)+
                          partial(source[2],waterMolar,kelvin)+partial(source[3],inert,kelvin);
    const double scale=std::copysign(std::min(rate*interval/mass,std::abs(delta)/pressure),delta);
    std::array<double*,4> cabin{&o2,&co2,&vapour,&nitrogen};
    for(unsigned i=0;i<cabin.size();++i) {
        const double change=source[i]*scale;
        *cabin[i]+=change;
        exchanged[i]+=change;
    }
    caution();
    return mass*scale/interval;
}

void Habitat::disembark(unsigned mask) {
    occupants&=~mask;
    asleep&=occupants;
    metabolic(0.);
    caution();
}

void Habitat::set(Device d,bool on) {
    if (on) switches|=d;
    else switches&=~unsigned(d);
    const bool reserve=!onService || enabled(ReserveDevice);
    if (usingReserve!=reserve) depleted=false;
    usingReserve=reserve;
    supplyW=enabled(ArrayDevice)?availableW:0.;
    power(externalFeed,0);
    caution();
}

void Habitat::disconnectGround() {
    // The preceding interval has already used the available external
    // supply. Re-evaluate the open contacts without billing another tick.
    power(false,0.);
    caution();
}

void Habitat::leaveService() {
    externalFeed=onService=false;
    availableW=0;
    set(ArrayDevice,false);
    set(ReserveDevice,true);
}

void Habitat::setAidLoad(double watts) {
    aidW=watts;
    power(externalFeed,0);
    caution();
}

void Habitat::collect(const HabitatInput& env,double dt) {
    light=illumination(env.position,env.sun);
    availableW=supplyW=incidence=0;
    if (!env.service || !env.deploy) return;
    const auto local=env.attitude.back(env.sun.direction);
    // The output contactor isolates the PV string. Deployment and tracking
    // motors are loads on the vehicle bus, independent of this contactor.
    if (powered) {
        deployed+=dt/data::panel_time;
        if (deployed>1.-1.e-11) deployed=1.;
        const double error=std::remainder(scalar::atan2(local.z,local.y)-hinge,tau);
        const double bound=data::panel_slew*dt;
        hinge=std::remainder(hinge+std::clamp(error,-bound,bound),tau);
    }
    incidence=std::clamp(local.y*scalar::cos(hinge)+local.z*scalar::sin(hinge),0.,1.);
    // Project the unfolding collecting area onto the mean tracking
    // plane. This estimates mutual shadowing while the leaves unfold.
    const double projected=deployed==1.?1.:scalar::sin(opening(deployed));
    availableW=data::solar_flux*data::panel_area*data::panel_efficiency*projected*
        light*incidence/(env.sun.distanceAU*env.sun.distanceAU);
    if (enabled(ArrayDevice)) supplyW=availableW;
}

void Habitat::power(bool ground,double dt) {
    externalFeed=ground;
    const auto& watts=data::loads;
    const double request=aidW+watts[0]+enabled(OxygenDevice)*watts[1]+enabled(ScrubDevice)*watts[2]+
        enabled(CoolingDevice)*watts[3]+enabled(RadioDevice)*watts[4]+enabled(ScienceDevice)*watts[5];
    const double chargeEfficiency=data::conversion[0], drawEfficiency=data::conversion[1];
    auto& energy=usingReserve?cabinJ:serviceJ;
    const double capacity=usingReserve?data::cabin_energy:data::service_energy;
    if (ground || energy>=capacity*.05) depleted=false;
    demandW=enabled(BusDevice)?request:0.;
    const double want=depleted?0.:demandW;
    const double source=ground?want:supplyW;
    if (dt==0.) {
        if (energy<=0 && source<want) depleted=true;
        powered=enabled(BusDevice) && !depleted;
        drawnW=powered?want:0.;
        const double surplus=source-drawnW;
        batteryW=surplus<0?surplus/drawEfficiency:(capacity>energy?surplus*chargeEfficiency:0.);
        return;
    }
    if (ground) external+=source*dt;
    else generated+=source*dt;
    drawnW=std::min(want,source+energy*drawEfficiency/dt);
    if (drawnW<want) depleted=true;
    powered=enabled(BusDevice) && !depleted;
    used+=drawnW*dt;
    const double net=(source-drawnW)*dt;
    if (net>0) {
        const double sent=std::min(net,(capacity-energy)/chargeEfficiency);
        const double stored=sent*chargeEfficiency;
        curtailed+=net-sent;
        losses+=sent-stored;
        batteryW=stored/dt;
        energy=std::min(capacity,energy+stored);
    } else {
        const double taken=std::min(energy,-net/drawEfficiency);
        losses+=taken*(1-drawEfficiency);
        batteryW=-taken/dt;
        energy-=taken;
    }
}

void Habitat::metabolic(double dt) {
    const int n=std::popcount(asleep), count=std::popcount(occupants);
    const auto rate=[&](double total,unsigned i) {
        return perCrew(total,data::sleep_gas[i]/60000.,n,count);
    };
    const double uptake=rate(data::o2_day,0)*dt;
    const double actual=std::min(o2,uptake);
    const double active=uptake>0 ? actual/uptake : 1.;
    const double carbonOut=rate(data::co2_day,1)*active*dt;
    const double moisture=rate(data::vapour_day,2)*active*dt;
    const double drinking=std::min(water,count*data::drink_day/day*dt);
    o2-=actual;
    breathed+=actual;
    co2+=carbonOut;
    exhaled+=carbonOut;
    vapour+=moisture;
    produced+=moisture;
    water-=drinking;
    drunk+=drinking;
    metabolicW=perCrew(data::heat_day,data::sleep_heat/3600.,n,count)*active;
    heatJ+=metabolicW*dt;
}

void Habitat::regulate(double dt) {
    if (powered && enabled(OxygenDevice)) {
        const double need=massAt(std::max(0.,data::o2_target-o2Pa()),oxygen,kelvin);
        const double room=massAt(std::max(0.,data::pressure_initial+500-totalPa()),oxygen,kelvin);
        const double dose=std::min({need*(-scalar::expm1(-dt/30.)),room,data::o2_supply*dt});
        const double service=onService?std::min(serviceO2,dose):0.;
        const double cabin=std::min(cabinO2,dose-service);
        serviceO2-=service;
        cabinO2-=cabin;
        o2+=service+cabin;
    }
    if (powered && enabled(ScrubDevice)) {
        const double amount=std::min(co2*(-scalar::expm1(-dt/data::scrub_tau)),data::co2_capacity-removed);
        co2-=amount;
        removed+=amount;
    }
    const double saturation=massAt(vapourPressure(kelvin),waterMolar,kelvin);
    const bool cooling=powered && enabled(CoolingDevice);
    const double drying=cooling?std::min(data::vapour_sink*dt,
        std::max(0.,vapour-.46*saturation)*(-scalar::expm1(-dt/90.))):0.;
    const double liquid=std::max(drying,vapour-saturation);
    vapour-=liquid;
    condensed+=liquid;
    rejectedW=cooling?std::clamp(660.+220.*(kelvin-target),0.,data::cooling_max):0.;
}

void Habitat::caution() {
    unsigned active=0;
    const auto& alarm=data::warning_gas;
    if (!powered) active|=BusOff;
    if (charge()<.2) active|=BatteryLow;
    if (o2Pa()<alarm[0]) active|=LowOxygen;
    if (co2Pa()>alarm[1]) active|=HighCO2;
    if (totalPa()<alarm[2] || totalPa()>alarm[3]) active|=Pressure;
    if (kelvin<data::temperature_band[0] || kelvin>data::temperature_band[1]) active|=Temperature;
    if (humidity()<data::humidity_band[0] || humidity()>data::humidity_band[1]) active|=Humidity;
    const int count=std::popcount(occupants);
    if (availableO2()<count*data::o2_day*.25) active|=OxygenReserve;
    if (water<count*data::drink_day*.25) active|=WaterReserve;
    if (data::co2_capacity-removed<count*data::co2_day*.25) active|=SorbentLow;
    warnings=active;
    acknowledged&=active;
}

void Habitat::advance(const HabitatInput& env,double dt) {
    if (dt<=0) return;
    onService=env.service;
    const bool reserve=!env.service || enabled(ReserveDevice);
    if (reserve!=usingReserve) depleted=false;
    usingReserve=reserve;
    asleep=env.ground || !env.service?0:(crewAsleep(env.met)&occupants);
    collect(env,dt);
    power(env.ground,dt);
    if (!env.ground) {
        const double before=vapour;
        metabolic(dt);
        regulate(dt);
        // Effective electronics dissipation into the compartment, residual
        // solar heat and latent storage are distinct from battery losses.
        const double net=metabolicW+drawnW*.28+80.*light-rejectedW;
        kelvin+=(net*dt-latent*(vapour-before))/data::cabin_thermal;
    }
    caution();
}

} // namespace sitara
