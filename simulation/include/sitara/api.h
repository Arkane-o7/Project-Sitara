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
typedef struct si_loader si_loader;
enum si_start {
    SI_START_ORBIT=1, SI_START_ENTRY, SI_START_WATER, SI_START_STERN,
    SI_START_DROP, SI_START_PRACTICE, SI_START_REPORT, SI_START_ESCAPE,
    SI_START_ASSEMBLY, SI_START_ROLLOUT, SI_START_LOADING,
    SI_START_INSERTION, SI_START_CUTOFF, SI_START_LAST=SI_START_CUTOFF
};
enum { SI_ABI=1, SI_CAP_TRAJECTORY=1, SI_CAP_REPLAY=2, SI_STOP_EVENT=1, SI_STOP_RATE=2 };
enum si_section { SI_SNAPSHOT=1, SI_EVENTS, SI_SAVE, SI_COMMANDS, SI_FORECAST, SI_CHECKPOINTS,
    // Attachment transforms for the installed crew in vehicle metres. Static,
    // independent of occupancy, vehicle motion and playback position.
    SI_COUCHES,
    // Read-only orbit change from the current tick. First is the whole
    // duration in seconds. Path samples start at the predicted cutoff.
    SI_PREVIEW_PROGRADE, SI_PREVIEW_RETROGRADE,
    // Predicted contact during controlled entry. First must be zero.
    SI_LANDING,
    // Signed orbit-pole thrust using the same duration and path convention.
    SI_PREVIEW_NORMAL, SI_PREVIEW_ANTINORMAL,
    // Assessment of the live flight. First selects a course. No playback awards.
    SI_CAREER };
enum si_course {
    SI_COURSE_COUNT=1, SI_COURSE_CABIN, SI_COURSE_ESCAPE, SI_COURSE_INSERTION,
    SI_COURSE_REHEARSAL, SI_COURSE_LAST=SI_COURSE_REHEARSAL
};
enum si_actor { SI_PILOT=1, SI_DIRECTOR, SI_ENGINEER, SI_OBSERVER, SI_INSTRUCTOR, SI_COMMS, SI_RECOVERY, SI_CREW_SYSTEMS, SI_WEATHER, SI_DYNAMICS };
enum si_target { SI_CAPSULE=1, SI_UPPER, SI_RANGE, SI_CLOCK, SI_SERVICE, SI_VESSEL };
enum si_action {
    SI_BOARD=1, SI_READY, SI_COUNT, SI_HOLD, SI_RELEASE, SI_SCRUB,
    SI_PAUSE, SI_RESUME, SI_RATE, SI_CUTOFF, SI_ROLE,
    SI_AUTHORITY, // Ascent or insertion pointing. 0 guidance, 1 assisted trim, 2 direct pitch and yaw.
    SI_CREW,
    SI_WALK, SI_USE, SI_HATCH, SI_RESTRAIN, SI_POLL, SI_VEHICLE_REPORT,
    SI_PITCH_FAULT, // Instructor only, preflight test bias added to trim in degrees
    SI_CIRCUIT, // Signed single Device bit. Positive closes, negative opens.
    SI_ACKNOWLEDGE,
    SI_CALL, // Ground requests one cabin status. 0 automatic, 1 SHAR, 2 Kourou.
    SI_READBACK, // Crew records a status report at this tick.
    SI_CANCEL_CALL, // Withdraw a queued request before transmission.
    // 0 drift, 1 inertial hold, 2 track, 3 sun, 4 right window, 5 retrograde.
    // 6 is reserved. 7 normal and 8 antinormal track the orbital pole.
    SI_POINTING,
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
    SI_EXIT, // Manual equalization (1), open pressure hatch (2), assist left to right (3..5).
    SI_ESCAPE, // Instructor range 0 reset, 1 exercise wind. Pilot at capsule or director at range 2 escape.
    // Readiness. 0 enter at tick zero, 1 inspect, 2 proceed, 3 hold/resume,
    // 4 delegate phase, 5 take over, 6/7/8 set manual feed to 25/50/100%.
    SI_WORKS,
    SI_FIELD, // Engineer observation. 0 desk, 1..3 Second Pad, 4..6 First Pad. SI_USE logs range.
    SI_CREW_REPORT, // Crew systems. 0 inhibit and request a cabin check, 1 review received reply.
    SI_CHECK_CABIN, // Pilot confirms current restraints, covers and cabin status from the capsule.
    SI_WEATHER_REPORT, // Weather. 0 inhibit, 1 review latest received profile.
    SI_SQUALL, // Instructor at range. 0 start one convective crossing before disconnect.
    SI_TRACK, // Dynamics at range. 0 primary, 1..7 received detached tracks.
    SI_FLAG_PATH, // Dynamics 0 report deviation, Director 1 acknowledge.
    // Crew ground exercise at SI_SERVICE. 0 start, 1 don, 2 seat rings,
    // 3 leak check, 4 fan, 5 travel / exit / enter deck, 6 delegate,
    // 7 take back, 8 vent, 9 skip, 10 ask to stop, 11 continue.
    SI_PREPARE,
    SI_SUIT_FAULT, // Instructor, 1..3 loose ring before a check.
    // Signed percent on each axis [-100,100]. Forward pitch + 201 * right yaw
    // + 40401 * positive roll. One command updates all three. Zero releases.
    // Local launch plane during ascent, instantaneous orbital tangent after module release.
    SI_STICK,
    SI_STAGE, // 0 automatic, 1 manual, 2 execute the currently ready transition.
    SI_INSERTION, // Pilot to service module. 0 guided, 1 manual, 2 ignite, 3 cut.
    // Pilot to service module, orbit in Hold. Same packing as SI_STICK.
    // Requests a body rate. Centring retains the commanded direction.
    SI_SLEW,
    // Pilot at SI_SERVICE, after orbit qualification only. Whole seconds
    // along (+) or against (-) the local horizontal. Zero cuts thrust.
    SI_MANOEUVRE,
    // Pilot at SI_UPPER while firing. 0 guidance, 1 take cutoff, 2 stop now.
    SI_UPPER_BURN,
    // Same pilot and service bank. Signed seconds toward (+) or away from
    // (-) the orbital pole. Both service burn commands accept zero to stop.
    SI_PLANE_BURN,
    // Pilot at SI_CLOCK, qualified orbit only. Absolute future world tick
    // to return to 1x. Zero cancels. No impulse or state jump.
    SI_COAST_TO,
    // Pilot at SI_CAPSULE in qualified orbit. 0 unbuckle, 1 push to own
    // overhead grip, 2 to couch, 3/4 across (-/+ X), 5 catch, 6 return
    // and secure, 7 fasten, 8/9 assisted travel to -/+ X side.
    SI_MOBILITY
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
// Read SI_CHECKPOINTS immediately after successful live si_send or si_advance.
// An array of at most four pre-transition records followed by an optional
// continuation. Each record is independently loadable with si_prepare_record.
// Immediate starts of ground work retain the pre-order command prefix.
// Optional work is its display label while phase remains pad.
// It is a read-only view, not a second input stream. Never poll during replay.
// SI_FORECAST first = 0 for the active stack, released part index + 1 otherwise.
// Output path/history samples are flat [offset seconds, ECI m xyz, ECEF ground m xyz].
SI_EXPORT size_t si_read(const si_session* s,uint32_t section,uint32_t first,
    char* destination,size_t capacity);
// Length excludes the trailing NUL. Failed loads leave the current session intact.
SI_EXPORT int si_restore(si_session* s,const char* source,size_t bytes);
// Rebuild from ordinary commands in a separate session. Each loader has
// one owner. All calls on an individual loader must be serialized. Work is
// bounded in 20 Hz ticks. Take returns a new live session only after all
// commands up to the target tick have succeeded. Close even after take.
// Static text and the intended time in ticks since liftoff. All three
// readiness starts have the same unopened countdown. A practice
// station is a distinct early-return exercise, never a nominal start.
typedef struct si_start_info {
    const char *name,*prior,*condition,*next;
    int64_t mission_ticks;
    uint32_t role,practice;
} si_start_info;
SI_EXPORT int si_describe_start(uint32_t source,si_start_info* out);
SI_EXPORT int si_prepare_start(uint32_t source,si_loader** out);
SI_EXPORT int si_prepare_record(const char* bytes,size_t size,si_loader** out);
SI_EXPORT int64_t si_load_target(const si_loader* job);
SI_EXPORT int64_t si_load_tick(const si_loader* job);
SI_EXPORT int si_load_work(si_loader* job,int64_t ticks);
SI_EXPORT si_session* si_load_take(si_loader* job);
SI_EXPORT void si_load_close(si_loader* job);
// Replay cursors own the commands and checkpoints for the recorded interval.
// Move only through si_seek. Read and close like other sessions, or use
// si_branch to resume a new flight without modifying the original recording.
SI_EXPORT si_session* si_replay_open(const si_session* source,int64_t tick);
SI_EXPORT int si_seek(si_session* cursor,int64_t tick);
SI_EXPORT si_session* si_branch(const si_session* s,int64_t tick,uint32_t branch);
// Reopen a failed flight immediately before a player's escape command.
// Earlier decisions on its tick survive. If the count was running, log a
// hold in the new branch. Returns an independent handle or null.
SI_EXPORT si_session* si_revisit_escape(const si_session* s,uint32_t branch);

#ifdef __cplusplus
}
#endif
