#pragma once

#include <stddef.h>
#include <stdint.h>

#if defined(__EMSCRIPTEN__)
# define SI_EXPORT __attribute__((used,visibility("default")))
#elif defined(_WIN32) && defined(SITARA_EXPORT)
# define SI_EXPORT __declspec(dllexport)
#else
# define SI_EXPORT
#endif

#ifdef __cplusplus
extern "C" {
#endif

typedef struct si_session si_session;
enum { SI_ABI=1, SI_CAP_TRAJECTORY=1, SI_CAP_REPLAY=2, SI_STOP_EVENT=1, SI_STOP_RATE=2 };
enum si_section { SI_SNAPSHOT=1, SI_EVENTS, SI_SAVE, SI_COMMANDS, SI_FORECAST };
enum si_actor { SI_PILOT=1, SI_DIRECTOR, SI_ENGINEER, SI_OBSERVER, SI_INSTRUCTOR, SI_COMMS, SI_RECOVERY };
enum si_target { SI_CAPSULE=1, SI_UPPER, SI_RANGE, SI_CLOCK, SI_SERVICE, SI_VESSEL };
enum si_action {
    SI_BOARD=1, SI_READY, SI_COUNT, SI_HOLD, SI_RELEASE, SI_SCRUB,
    SI_PAUSE, SI_RESUME, SI_RATE, SI_CUTOFF, SI_ROLE, SI_AUTHORITY, SI_CREW,
    SI_WALK, SI_USE, SI_HATCH, SI_RESTRAIN, SI_POLL, SI_VEHICLE_REPORT,
    SI_PITCH_FAULT, // Instructor only, preflight test bias added to trim in degrees
    SI_CIRCUIT, // Signed single Device bit. Positive closes, negative opens.
    SI_ACKNOWLEDGE,
    SI_CALL, // Ground requests one cabin status. 0 automatic, 1 SHAR, 2 Kourou.
    SI_READBACK, // Crew records a status report at this tick.
    SI_CANCEL_CALL, // Withdraw a queued request before transmission.
    SI_POINTING, // 0 drift, 1 inertial hold, 2 track, 3 sun, 4 right window, 5 retrograde.
    SI_TRIM, // Signed axis 1..3. Increment the hold target by five degrees.
    SI_TIDAL, // Instructor experiment, enable or disable Earth gravity-gradient torque.
    SI_RETURN, // Crew 0 cancel, 1 arm, 2 commit the planned deboost, 3 separate service.
    SI_SHIELD, // Instructor CM fault before atmospheric entry. Fraction of original budget retained.
    SI_BANK, // Pilot requests signed entry bank in degrees, -90 to 90.
    SI_CANOPY_FAULT, // 1..7 jam mask, 8 inhibit auto start, -1..-3 delay a main cutter.
    SI_BACKUP, // Crew deploy the cover (1) or request extraction (2) in the descent window.
    SI_SWELL, // Instructor scales the three wave amplitudes between 0 and 3.
    SI_FLOAT_FAULT, // Instructor valve mask. Bits 0..2 primary and 3..5 secondary.
    SI_INFLATE, // Pilot commands the primary (1) or secondary (2) bank after splashdown.
    SI_WINDOW, // Crew 0 cancel, 1 plan nominal, 2 plan earlier, 3 approve timed return.
    SI_AIDS, // Crew location aid switches. Bit 0 position, bit 1 light. Zero turns both off.
    SI_AID_FAULT, // Instructor open-circuit damage to one or both location aids.
    SI_STATION, // Instructor, before countdown. 0 nominal sea area, 1 short exercise.
    SI_RECOVER, // Desk 1 follow, 2 fix, 3 hold, 4 recall, 5 buoy, 6 tow.
    SI_DELAY, // Instructor at vessel. Delay responders by additional whole seconds.
    SI_HELM, // Manual true heading in degrees, clockwise from north.
    SI_BOAT_SPEED, // Response boat speed setting in m/s.
    SI_TOW_FAULT, // Instructor fraction of release-link load remaining, before tow.
    SI_WELL, // 1 transfer, 2 haul, 3 ease, 4 latch, 5 seal stern, 6 drain.
    SI_EXIT // Manual equalization (1), open pressure hatch (2), assist left to right (3..5).
};
enum si_result {
    SI_OK=0, SI_INVALID, SI_PAST, SI_SEQUENCE, SI_FULL, SI_INTERLOCK, SI_FORBIDDEN,
    SI_DAMAGED, SI_INCOMPATIBLE, SI_INTERNAL
};

SI_EXPORT const char* si_scenario(void);
SI_EXPORT const char* si_checksum(void);
SI_EXPORT uint32_t si_revision(void);
SI_EXPORT const char* si_message(int result);
SI_EXPORT si_session* si_open(uint32_t abi,const char* scenario,uint32_t revision,
    const char* checksum,uint32_t seed,uint32_t run,uint32_t capabilities);
SI_EXPORT void si_close(si_session* s);
SI_EXPORT uint32_t si_event_count(const si_session* s);
SI_EXPORT int64_t si_tick(const si_session* s);
SI_EXPORT int si_send(si_session* s,int64_t tick,uint32_t sequence,uint32_t actor,
    uint32_t target,uint32_t action,double value);
// Negative on error. The limit is an absolute 20 Hz tick.
SI_EXPORT int64_t si_advance(si_session* s,int64_t limit,uint32_t stop);
// UTF-8, required bytes including NUL. Zero on error. Short buffers are untouched.
// SI_SAVE is a versioned portable replay stream. Other sections are JSON.
// SI_FORECAST first = 0 for the active stack, released part index + 1 otherwise.
// Output path/history samples are flat [offset seconds, ECI m xyz, ECEF ground m xyz].
SI_EXPORT size_t si_read(const si_session* s,uint32_t section,uint32_t first,
    char* destination,size_t capacity);
// Length excludes the trailing NUL. Failed loads leave the current session intact.
SI_EXPORT int si_restore(si_session* s,const char* source,size_t bytes);
// Replay cursors own the commands and checkpoints for the recorded interval.
// Move only through si_seek. Read and close like other sessions, or use
// si_branch to resume a new flight without modifying the original recording.
SI_EXPORT si_session* si_replay_open(const si_session* source,int64_t tick);
SI_EXPORT int si_seek(si_session* cursor,int64_t tick);
SI_EXPORT si_session* si_branch(const si_session* s,int64_t tick,uint32_t branch);

#ifdef __cplusplus
}
#endif
