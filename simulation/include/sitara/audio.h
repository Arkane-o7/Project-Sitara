#pragma once
#include "api.h"
#include "vent.h"

#ifdef __cplusplus
extern "C" {
#endif

// Game-thread listener input. Positions and camera right are launch-frame
// ENU in metres. MET is -1 before release. Cabin 0 exterior, 1 open, 2 sealed.
// A knot is age in ticks, effective nozzle xyz in cm, thrust in N and g/s.
enum {
    SI_E_TIME=0, SI_E_RATE, SI_E_MET, SI_E_SEED, SI_E_AIR, SI_E_WIND,
    SI_E_EYE, SI_E_RIGHT=9, SI_E_CABIN=12, SI_E_THRUST, SI_E_Q,
    SI_E_SWITCH, SI_E_CUE, SI_E_RESTRAINED, SI_E_PATH, SI_E_KNOTS=83, SI_E_STRIDE=6,
    SI_EAR_INPUT=SI_E_PATH+SI_E_KNOTS*SI_E_STRIDE
};
enum { SI_CUE_NONE, SI_CUE_BELT, SI_CUE_HATCH, SI_CUE_RELAY, SI_CUE_STAGE };
// Speaker-independent controls. DELAY: time from release until the ignition
// wave reaches this listener (-1 if no arrival). EMIT: retarded launch time.
// A moving source can have two visible emission times near a Mach cone.
enum {
    SI_S_TIME=0, SI_S_RATE, SI_S_MET, SI_S_SEED, SI_S_CABIN,
    SI_S_STRUCTURE, SI_S_BUFFET, SI_S_SWITCH, SI_S_CUE,
    SI_S_BREEZE, SI_S_VENT, SI_S_VENT_PAN, SI_S_VENT_DELAY,
    SI_S_BLAST, SI_S_DELAY, SI_S_PAN, SI_S_BRIGHT,
    SI_S_JET, SI_S_EMIT, SI_S_RANGE, SI_S_JET_PAN, SI_S_JET_HIGH,
    SI_S_SECOND, SI_S_SECOND_EMIT, SI_S_SECOND_RANGE, SI_S_SECOND_PAN, SI_S_SECOND_HIGH,
    SI_S_RESTRAINED, SI_S_ROOM, SI_S_STATIONS, SI_S_STRIDE=5,
    SI_MIX_SIZE=SI_S_STATIONS+3*SI_S_STRIDE
};
// Outside the fitting room these fields are the onboard receiver's last
// event, start time and carrier acquisition lead (seconds, zero if absent).
enum { SI_S_LINK=SI_S_STATIONS, SI_S_LINK_TIME, SI_S_LINK_LEAD };
// Exterior only, never a room or radio source. SI_S_FLOW is the local
// pressure envelope and SI_S_FLOW_HIGH the broadband colour (both 0..1).
enum { SI_S_FLOW=SI_S_STATIONS+3, SI_S_FLOW_HIGH };
// Independent near-field receiver in the fictional fitting room. The three
// inputs contain head xyz (m), gauge Pa, air mode (0 idle/1 fill/2 relief),
// portable fan fraction, loose ring and faceplate transmission. Output
// per station is airflow, fan, breathing gain, stereo bearing and lag (s).
enum {
    SI_R_TIME, SI_R_RATE, SI_R_SEED, SI_R_EYE, SI_R_RIGHT=6, SI_R_STATIONS=9,
    SI_R_STRIDE=8, SI_ROOM_INPUT=SI_R_STATIONS+3*SI_R_STRIDE
};
SI_EXPORT int si_listen_room(const double* room,double* output);
SI_EXPORT double si_wave_time(double dx,double dy,double dz,double speed,
                              double east,double north,double up);
SI_EXPORT int si_listen(const double* input,int knots,double* output);
// Upper-stage vent history in seconds. Negative is dry, zero is a
// preloaded vehicle, positive limits how far back a listener can hear.
SI_EXPORT int si_listen_from(const double* input,int knots,double* output,double vent_age);
// Optional history for prior discharges separated by dry intervals.
// The history buffer contains SI_VENT_WORDS unsigned words in doubles.
SI_EXPORT int si_listen_history(const double* input,int knots,double* output,double vent_age,
                                const double* history);
// After si_listen_history, opt into a virtual microphone travelling
// beside the capsule. Speed relative to the air in m/s, separation in m.
SI_EXPORT int si_listen_motion(const double* input,double* output,double speed,double distance);
// Scratch space in the standalone web listener. Native callers supply arrays.
SI_EXPORT double* si_ear_buffer(void);
SI_EXPORT double* si_ear_pose(void);
SI_EXPORT double* si_ear_vent(void);

// No allocation or game calls from the audio thread after construction.
// One synth per listener, delivered in bounded interleaved stereo blocks.
typedef struct si_synth si_synth;
enum { SI_BUS_MASTER, SI_BUS_AIR, SI_BUS_STRUCTURE, SI_BUS_CREW, SI_BUS_RADIO, SI_BUS_INTERFACE,
       SI_BUS_AMBIENCE, SI_BUS_SCORE, SI_BUS_QUIET, SI_BUS_MONO, SI_LEVELS };
enum { SI_AUDIO_BLOCK=1024 };
SI_EXPORT int si_synth_fields(void);
SI_EXPORT si_synth* si_synth_new(void);
SI_EXPORT void si_synth_free(si_synth* s);
// seek clears all clocks and previous tails. Pose and levels are copied.
SI_EXPORT int si_synth_pose(si_synth* s,const double* pose,const double* levels,int seek);
SI_EXPORT int si_synth_render(si_synth* s,int frames,int sample_rate);
SI_EXPORT const float* si_synth_output(const si_synth* s);
// Writable scratch space for the Web Audio adapter. Follow poses with levels.
SI_EXPORT double* si_synth_buffer(si_synth* s);

#ifdef __cplusplus
}
#endif
