"""Make an offline browser rehearsal from prepared web data. Keep earlier builds intact."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

from package_game import engine_root
from quiet import defer_heavy_job
from serve_web import checked_files, digest_stream, verify_site
from web_inputs import FILES, DATA, validate, write_index
from storage import ROOT, GB, TARGET, check_space, footprint

OUTPUT = ROOT / "artifacts/package"
MAC = """#!/bin/sh
set -eu
cd "$(dirname "$0")"
exec python3 serve_web.py "$@"
"""
WINDOWS = """@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
    python serve_web.py %*
) else (
    py -3 serve_web.py %*
)
if errorlevel 1 pause
"""
GUIDES = {
    "Start here.txt": """SITARA  /  A fictional Gaganyaan rehearsal and rocket workshop

Extract the whole ZIP. Keep site and build-info.json beside the launcher.
Use Python 3.9+ and WebGL 2. Tested offline in Chrome.

Mac       Double-click Start Sitara.command
Windows   Run Start Sitara.cmd
Linux     Run python3 serve_web.py from this folder

Play at http://127.0.0.1:4179/flight.html. Ctrl+C stops the server.
Try Start Sitara Low or add --low. First flight teaches the controls.
Build rocket > My rockets has Chandra for the Moon, Lohit for Mars and Vihari for EVA.
Choose Sagar 01 for an uncrewed return or Indu 01 for a lunar landing.
Choose History for the pad test and TV-D1. Enter acts. N flies to a cue.

Fly a launch

Fly HLVM3 with F from T−5. C starts the optional Career.
After liftoff fly with W/S for pitch, A/D for direction and Q/E for roll.
Let go for assistance. R cycles Direct, Autopilot and Assisted.
Use V for manual staging and Enter when a stage is ready. V hands it back.
Press 4 for the map, 6 for fuel and 8 for navigation. Space pauses the clock.
C changes the view. Shift+X cycles crew views. X takes you to your seat.

Time your own cutoff

From the title press P, 0, Enter. Keep the stick centred at first.
Press 4 for the map. When Speed error reaches zero, press Enter to cut.
Press 3 to coast. After a miss, try Rewind cutoff, Branch, Fly from here.

Tilt your orbit, take a break or come home

Press P, 1, Enter, then V, Q. A/D sets direction. Press Enter to align,
again at lock to fire and once more to cut early. To coast use 4, J
in orbit. A/D selects a point. Enter starts or stops the coast.

In First orbit choose Unbuckle with B. W pushes off. At the rail use A
to cross to 03, F to catch and Z to look out. B returns and secures you.
To plan a return from First orbit, press 1 for real time, then N.
Select Plan day three and press 4. Compare Route with Landing.
N returns to the orders. Cancel to compare the earlier pass.

Try a landing

From the title press P, 2, Enter, then X for the cockpit.
Tap LEFT three times for 45 degrees. Watch the amber arrow catch up.
Press 2 to speed up. Press 1 near the water for real time.
Read Miss at splashdown. Try Rewind entry, Branch, then Fly from here.
Bank again and press R at Entry blackout. Compare the two landing errors.
Choose N for recovery tasks. The positions and targets are simulated.

Keep a moment

F2 pauses the flight for a photo. Drag to reframe and use + or - to zoom.
Save photo downloads a clean PNG. Esc returns to the same flight.
F3 records while you fly. Press it again to finish before leaving the page.
Check the saved clip. Slow systems can skip video frames. Try Low if needed.
U hides or restores the instruments. F5 saves your flight. F8 opens replay.
Keep the same browser profile and local server address for your saves.

Flight manual.txt covers piloting, crew, ground roles and portable saves.
Advanced shots.txt covers optional camera editing and offline rendering.
See site for credits and estimates. Keep this development build local.
""",
    "Flight manual.txt": """SITARA  /  Flight manual

First flight

Choose First flight to learn the controls. Space starts the paused countdown.
Look for the highlighted controls as you climb. Use ? to pause and learn.
Quick launch starts at the same point without the tutorial.

Historical flights

Open History on the title screen for two uncrewed escape tests.
You can fly either right away. Complete 2018 then 2023 for both flight notes.
Enter launches or performs the next action. N flies to the next cue.
In the TV-D1 climb W and S trim pitch. G resets trim. V changes view.
Space pauses. F2 freezes the view for a photo. F3 starts or stops recording.
Compare your results with the original test in the report. Window timing,
wind and failure thresholds are simulated training choices.

Build rocket

Open the workshop at http://127.0.0.1:4179/hangar.html or use Build rocket.
Select a mission. Tap the rocket or select a part from the list. Change fuel,
engines or booster pairs. Drag stages to reorder them or use the arrows.
The first stage is at the bottom. Thrust divided by weight must exceed 1.
Use Launch, then W/S to tip the nose, A/D for heading and Q/E for roll.
G toggles guidance. Enter stages. Space pauses and 4 shows the orbit.
Use [ and ] to adjust the liquid throttle. Solids run until empty.
V switches camera here. F2 opens photo mode and F3 records. Finish
recording before leaving. My rockets saves named designs and resumes
earlier flights in this browser. Flight log lets you retry or redesign.
These are uncrewed fictional variants. Use Sagar for capsule recovery.

Start the core in flight

Choose My rockets and Aarambh 01 for a start at T+111 s. Tap Stage 1
or the boosters. Compare starts flies your design on guidance without
advancing the fleet clock. Drag the time slider to compare height, speed
and load. Select a row to apply its start. Set a timer accepts 1 to 135 s.

No start shows a launch with the core left off. Choosing this row sets
Pilot starts. Launch and select 100x. The clock pauses at 111 s. Set
liquid power above zero and press I to ignite. Use Space to resume.
You can fire earlier with I, even with a timer. Try another flight and
keep the core off. In Flight log, open Review ascent to compare how high
you climbed and when the boosters separated.

Try the same launch again

In a solo Flight log, choose Rewind ascent. Drag the slider, use the
arrow keys for 0.05 s steps or jump to a separation. Missed ignition?
Jump to Pilot cue and choose Fly from here. Press I, then Space.
Before inputs lets you change a command at that exact moment.
Escape returns to Flight log. F2 saves a clean image. F3 records
playback. My rockets, Flight history keeps both attempts. Review loss
opens a failed flight. Review ends at 30 minutes or the first
post-ascent operation if earlier. Fleet time stays separate.

Fly by hand

Choose Aaroh 01 and Fly by hand. Steering and staging are yours. The
clock starts paused. C advances to a turn, empty stage or orbit. Tap
R to set one suggested pitch, or use W/S to aim for it yourself. Watch
the nose catch up with your order. Enter drops the empty boosters.
Continue aiming, then use Enter again at tank depletion. X cuts liquid
power. Cut when the green low point clears 150 km. Use Space to run
in real time. G toggles steering and Manual stage toggles staging.
The white wings mark the nose and the orange diamond marks your aim.
The green ring shows surface motion below 100 km, orbital motion above.
A dash in the heading field means the rocket is almost vertical.

Reach orbit, cut power and use P for a burn. Raise lifts the other side
of your path and Round lifts the low point. X stops a running burn.
Fleet in the hangar lets launches share a clock. L switches spacecraft.

To meet in orbit, select Meet a spacecraft and launch to orbit twice.
Use Build second rocket after the first flight. Choose target, then Meet.
Inspect the time, spacing, fuel and path before choosing Start transfer.
N runs to each manoeuvre. X cancels it. Use 5 for the other perspective.

Dock two flights puts a docking satellite on each of two separate rockets.
Follow the same launches and transfer. At arrival use Enter to align.
Press Enter once more for release. N advances to the next hold or
distance. Enter guides the last 15 m. H holds position and V twice
shows the port. Try F2 at 3 m. After capture, share power and undock.

Dock satellites fits two spacecraft to your current rocket. You can also
open My rockets and choose Saathi 01. Launch and choose 100x. At orbit,
use Deploy twins. Watch both wings unfold. Select 20x to approach the
15 m hold. Dock or Enter guides you to the other port. For manual flight,
tap W/S to close or back off, A/D for sideways and Q/E for up and down.
H holds. A precision tap adds about 9 mm/s. A fast collision damages the
port. After capture, send power either way. Undock to fly again.
Saathi is a fictional exercise inspired by ISRO's SpaDeX.

Spacewalk

Try My rockets, Vihari 01, Launch, then 100x until you reach orbit.
Choose Spacewalk. Once the hatch opens, W pushes off and H brakes.
Enter guides you. Press it again to connect, then to return and board.
V twice gives a helmet view of the panel. Reel in can bring you back
even when the gas tank is empty. Boarding early misses the objective.

Orbit the Moon

Use Chandra 01 or choose Orbit the Moon on a suitable rocket. An evening
launch meets the lunar crossing during this exercise. In Fleet the shared
clock still governs later launches. Switch to solo for a fresh launch window.

After Earth orbit, N or Fly to Moon opens the planner. Aim for a 200 km
pass at first. Try a small forward speed correction and watch the pass
height change. Restore zero to try the original flight. Watch burn follows
the actual engine. X cancels it. Depart advances to the same cutoff.

Space pauses. Use Halfway, Approach and Closest pass to advance the flight.
V cycles the cameras. Try a clean photo on Approach. Choose Brake at the
pass and compare the suggested burn with a weaker one. Flyby means you
will leave the Moon. Too much braking can send you into the ground.
This uncrewed experiment uses a fictional restartable upper stage.

Recover capsule

Build rocket > My rockets > Sagar 01. Launch and choose 100x. In orbit
choose Return or press N. The map flies the whole descent on a copy of
your ship. Change the delay to move the landing point. Aim for water.
Use Burn to cutoff, then Separate. N advances through entry and heating.
Try A and D for 15 degree bank steps. G levels the capsule. More bank
gives less upward lift. The flight can break up above 12 g.

Auto chutes opens two drogues near 7 km and three mains near 2.5 km.
Choose Manual to open each group yourself with Enter. Let the drogues
slow you below 65 m/s before pulling the mains. Early opening can tear
the lines. N stops at 150 m for final descent. Space runs the clock.
Watch the shield meet the waves and the floats turn the capsule upright.
A successful recovery needs five steady seconds. Open Flight log for
Retry from orbit in solo mode. Sagar is a fictional modular vehicle.
It does not replace the crewed rehearsal or model the recovery ship.

Land on the Moon

Indu 01 in My rockets carries a fictional robotic lander. Launch and
choose 100x. In Earth orbit use Fly to Moon, Depart and Closest pass.
Choose Brake and Brake now. Select Land to see a touchdown prediction.
Change the 22 to 45 km low point to find a gentler slope. Release lander
separates the two covers and the carrier. Space lets you see the legs unfold.
N advances through engine cutoff, braking, approach, 150 m and touchdown.

At 150 m use Steer. Tap W/S to move forward or back, A/D to move sideways
and Q/E to rise or sink. H or Hover cancels drift. Space runs the clock.
G resumes guided descent. Direct flight uses W/S and A/D for tilt,
[ and ] for thrust. X cuts power. Momentum remains after each command.
Descend at up to 2 m/s, drift at most 0.5 m/s, tilt at most 7 degrees.
Avoid slopes over 12 degrees. Small rocks are visual details.
Retry final approach in Flight log starts another solo attempt.
V changes view, F2 takes photos and F3 records. Space is silent.
Flight contact uses the mean radius. The surface shows mapped elevation.

Lunar data and imagery are credited to NASA JPL SSD Horizons, NASA
Scientific Visualization Studio / Ernie Wright, NASA GSFC / Arizona
State University LROC and NASA GSFC LOLA. Only local educational use.
No endorsement by NASA or ISRO.

Orbit Mars

Build rocket, My rockets, Lohit 01. Launch, then choose 100x. The rocket
slows to 1x in parking orbit. Choose Fly to Mars and set the number of
days and pass height. Open Fine adjustments and add 100 mm/s forward
to see what can go wrong. Clear it with the 268 days preset.

Depart stops at probe release. Press Space to see the fairing open.
Watch burn follows the same departure and lets you cut the engine with X.
To rescue a bad pass choose Halfway, Correct, 500 km and Correct now.
Side pass changes your angle of arrival. Watch burn and X let you stop
the two jets and see where the partial burn will take you.
Approach pauses one hour before the pass. Press V to see Mars or press it
again to look along the wing. Choose Braking point, Brake and Brake now.
Try a smaller burn for a flyby. Going below 125 km loses the probe.
Use Flight log to retry. My rockets keeps your earlier flight records.

Lohit is a fictional solo exercise. Your fleet keeps its own clock.
Controls act on board. Signal shows the one-way light time to Earth.
Mars data courtesy NASA/JPL-Caltech, USGS Astrogeology Science Center,
NASA Viking, NASA Planetary Data System,
the MGS MOLA team, JPL Solar System Dynamics and NASA NAIF.

Astronaut career

Press C at the title. Start Launch watch. Use Enter three times, H to hold
the count and H again after three seconds. In the cockpit exercise, walk
to the hatch with W. Press O to open, F to board, B to buckle and O to
close, then confirm. For escape use N and confirm the order. For insertion
command ignition and cutoff. Fly the full rehearsal via the day-three window.
This is fictional training. Open Career again on the same browser and
port to resume the current exercise. Free flight stays available throughout.

Launch and steering

Choose Fly HLVM3 or press F for the last five seconds before liftoff.
Once clear, use W/S for pitch, A/D to turn and Q/E to roll. Release the
controls to return to guidance. R switches to Direct, then Autopilot,
then Assisted. Direct holds your aim. Tap the arrows to fly on touch.
Press V for manual staging. Press Enter when a release or upper ignition
is ready. Press V again for automatic staging. Open the map with 4.
Space pauses. F5 saves. F8 opens a replay. C changes camera, X goes
to a seat and U hides or shows the instruments. To start from the pad
choose Begin mission. For the shortest route back use the flight menu.

With the crew aboard, Shift+X cycles the cabin wide shot, the three
seat portraits and the two profiles. X returns to the instruments.
Changing the lens does not move your pilot or take over the flight.

In a seat, 8 changes the instrument page. Select GUIDE while steering
or BURN for engine timing. The diamond is your command. The wings show
where the nose is pointing. Shift+Q changes seats while Q steers.
Choose MAN SEP to release the stages yourself. Once the upper stage
lights, try MAN CUT. Stop at zero speed error with CUT. In Transfer,
choose MAN BURN. IGNITE at zero seconds, then CUT at zero speed error.

Outside, use 5 for flight readings, 6 for propellant, 7 for your orbit
and 8 for Nav. Compare the nose and velocity markers while you turn.
Want to look inside? Pause, press I then 3 and move the slider. At
Practice cutoff, select Cryogenic stage, Isolate, CE20 engine, then
Filter. Press I or Escape to return from the slider. Resume with Space.
Try Direct with a vertical climb. If you miss orbit, try Rewind ascent,
then Branch and Fly from here to steer downrange.

Burn practice and orbit

Choose Practice cutoff with P, 0, Enter. You control the final seconds
of the C32-G burn. Steering away from the intended direction changes
the amount of useful thrust. Keep the stick centred for the first try.
Open the map with 4. Watch Speed error and the highest point of the
forecast. At zero speed error press Enter to cut the engine. Guidance
can handle the next burn. Use 3 to see if your orbit holds. A second
try with an early cut shows why a few seconds count. After a miss,
use Rewind cutoff, Branch, then Fly from here in Chase or the cockpit.
In a full launch use V after upper ignition to take or hand back cutoff.

For a shorter flight select Choose phase, Practice insertion, Start here.
The title shortcuts are P, 9, Enter. The service engines are under
manual control. Open the map with 4 and press 3 for fast time. The
clock slows near both cues. Press Enter at zero to ignite and press
it again when speed error reaches zero. Both ends of your orbit must
stay between 380 and 420 km for one full turn. If you miss, try Rewind
burn and branch from there. During Transfer in any launch, press V to
take over the burn or hand it to guidance.

R lets you steer the service module independently of ignition and cutoff.
Use W and S for pitch, A and D for yaw, Q and E for roll. Watch Forward
rise toward 100% as the nose aligns with the orbit. Press 7 to check the
orbit or X to enter the seat. Press 8 twice for guidance in the pilot seat.
The attitude jets spend service propellant. Assisted returns to level.
Direct keeps your local angles until you correct them. Press R again in
Direct for automatic pointing. After a miss check the burn direction and
timing, then try Rewind burn and branch from there.

Want to start in space? Choose First orbit with P, 1, Enter. Press
R to steer with the jets. Turn with W/S, A/D and Q/E. Let go and
watch the module brake, then hold the new attitude. R releases hold.
Press V to change orbit. Compare the amber coast and dashed violet
prediction. A/D chooses Prograde or Retrograde. W/S adjusts the
duration. Try 60 seconds. Press Enter to align if needed. Speed up
the turn with 2, return to normal with 1. When the button reads Ignite,
press Enter. Press 4 to watch from outside. Let the burn finish or
press Enter to cut early. Compare Plan and Flown on the map. Press N
to plan a return. Fuel limits and vehicle performance are estimates
for this fictional rehearsal.

Move through the cabin

In First orbit, choose Drift and let the module settle. Clear warnings
and any pending coast or burn. Press B to release your restraint at 1x.
Tap W to push off. Wait for the speed to fall to zero at the rail or
press F to Catch early. A heads toward seat 03 and D toward seat 01.
W lines up over your seat. Press S to descend and B to fasten.

H assists a crossing. B away from your seat returns and secures you.
Q switches crew once you are strapped in. X switches between your eyes
and a wide view. Reduced motion starts wide. Press Z at the rail for a
window view, then F2 for a still. Try a daylight view about 55 simulated
minutes after First orbit. Let time run before releasing the restraint.
Use R to steer the module again after you buckle up.

Coast to a point

In First orbit press 1 for live time. Press 4, J. Use A/D to choose the
northbound or southbound equator crossing, a low point or a high point.
These are forecasts under gravity and drag. High and low points along
that path can differ from the instantaneous ellipse on the main map.

Choose 4 min early with W to leave time for pointing or At point with S.
Press Enter to coast. Enter again stops early. You can also select 1x
from another camera. A crew alert or new flight input can interrupt you.
Clock changes preserve the flight and never ignite an engine.

For a practice run choose Equator down, stop four minutes early and
press V, Q. Select Normal and press Enter to align. Use 2 to accelerate
the turn. Return to 1 at lock. Check the inclination before you ignite.

Tilt your orbit

Press Q in Orbit burn or select Tilt. A/D chooses Normal or Anti-normal.
A normal burn points the service engines' thrust along the orbital pole.
It raises inclination at the northbound equator crossing and lowers it
at the southbound crossing. Look at the table before you fire. A plane
change can turn the flight path without much change in inclination.

The cross-track graph measures the difference from an unpowered coast,
along the pole at ignition. The graph and cutoff table are predictions.
Press Enter to align and again after lock to fire. Watch the measured
tilt grow. Press Enter to cut early. Compare it with the plan, then try
another burn. Each turn and burn uses service propellant. V returns to
the previous view. Q/E outside the panel still control roll in Hold.

Pick a landing area

In orbit press 1 for real time, then N. Choose Plan day three and use
Preview on map or 4 to see the prediction. Pick a mark or move the
slider. The time shown is from the proposed ignition. Cloud and
sunlight still follow the current flight clock. Route fits the track.
Landing shows the estimated coast and the dashed recovery zone.
Press N again to review orders. The preview never approves a burn.

Cancel the window to try Find earlier pass or Aim for manual burn.
Check for predicted land impact and available fuel. When you are
ready, confirm a timed return twice. At ignition the map records
the estimate for a level entry. After landing check the actual
first contact against the prediction with N, 4 and Landing.

Atmospheric entry and recovery

From the title use P, 2, Enter to start at 120 km. Bank left with
Q or A and right with E or D. Each tap changes your request by 15 degrees.
R levels the capsule. Compare the white command marker and the amber
indicator of actual bank. A large bank changes both range and heading.
Changing the angle returns the clock to normal speed. Use 2 to speed up.
Turn on the sound for the rush of air through blackout. Watch the heat
budget and the predicted distance from the target. The final result uses
the first contact with the water. The capsule can continue to drift.

Press X for the cockpit. Under the Entry screen, select LEFT, LEVEL, DATA and RIGHT
to bank left, request level, change readings or bank right. Press 8 to switch
between Entry and Data. Shift+Q changes seats. At blackout compare estimated misses.
HOLD shows where the current request leads. LEVEL shows what happens if you
level now. A dash means no estimate. Use F5 to save before making the choice.
F3 records the working instrument while you steer.

Press F6 for the flight log. From zone centre measures how close you
came to the target. From burn forecast compares the landing with the
level entry predicted at ignition. Arrival vs forecast tells you how
early or late you landed. Your bank changes the outcome. The log keeps
the original forecast for comparison, even after recovery.

Try Rewind entry and choose Branch. Continue with Fly from here.
Change course earlier on this pass. F8 opens replay, where you can select the original branch.
Bank commands stop by 35 km. Use N for the return and recovery controls.
The rehearsal uses estimated control limits and parachute performance.

Photos and video

In flight choose the camera button or press F2 to pause and frame a
picture. Drag to look around. Pinch or press + and - to zoom. Save photo
downloads a clean PNG. Back or Esc returns to your original view.
Record video keeps the new view. F3 starts or finishes a video while
you fly. The video follows the game sound settings and omits controls.
There is no microphone recording. Finish before leaving the page.
The browser starts saving the clip around 96 MiB, on resize or when
you switch away. Slower computers may skip frames. Use Low if needed.
Recording needs browser support. Use Film editor for advanced shots
and offline rendering of a separate rehearsal.

Check for timing warnings when a clip finishes. A browser stall can delay
the first picture or leave a gap. Use a short test recording first.

Crew and ground operations

Choose Begin mission and follow the on-screen instructions. Explore vehicle
opens the engineering lab. Return with the browser's Back button.

To start on the crew arm, open the running launcher's flight.html?arm=1
and choose Begin mission. Use A and D to sidestep, T to turn around and
W to approach the hatch. O opens it. Wait four seconds, then F enters.
When seated, T looks back. Use B to buckle in, O to close and T to
return to the instruments. U toggles the overlay.

Before boarding, choose Suit up or press A for an optional rehearsal.
Press Enter to follow the instructions, Q to change seats or D to delegate.
Try O before testing a seal. A leak needs another fitting and pressure check.
C changes views. Once all three seats are ready, join the van. H asks the
driver to stop or continue. Leave when the side door opens. Follow the
guide up the stairs. H stops or resumes the guide. Drag or use the arrows
to look, and press Home to look ahead again. The flight, suit checks,
shuttle and approach are simulations with estimated details.

Before boarding, press E for the pad survey. Walk with WASD, look with
the arrows and press F to log a distance. C returns to the crew.
Press K for launch control and B to enter the room. Choose a viewpoint,
drag to look or use arrows. Home recentres the shot. U clears the overlay.
P calls a readiness poll. K returns to the pilot. A radio pass can deliver
fresh readings even when the camera cannot resolve the vehicle.

At the desk press D for director, E for Vehicle, C for Crew systems
and W for Weather. N reports NO GO. To answer a crew check, press K
to return to the capsule and Enter when ready, then K and C to review.
Before service disconnect, W then I starts a training storm. Try 3 for
fast time and watch the changing hold estimate. Press R once a fresh
report meets the exercise limits. Use D then P for a new poll and H
to release a held count when all five stations are GO.

For the assembly hall, choose Prepare launch. Check a load, then start
the lift. C changes the view, H holds or resumes and D delegates the work.
Choose the rollout or loading entry to start later in the rehearsal.

For a shorter flight, use Choose phase on the opening screen. Try descent
to see the parachutes or the pad exercise to rehearse an escape.
During flight, Space pauses the clock. N opens the return or recovery
controls when available. Use F8 for replay and F6 for the flight log.

Save a flight

Use the same browser profile and address to keep local checkpoints. Clearing
site data deletes them. Saves from the development preview use a different port.
To keep a copy, press Escape and choose Flight files, then Download current
flight. Open Recordings on Earth to choose a .sitara file. Use the same model
version to resume a flight. Other versions stay available for download.

This rehearsal includes approximations and unfinished features. See the
credits, sources and license notices in site. Keep this build local.
""",
    "Advanced shots.txt": """SITARA  /  Advanced shots

Use Start Sitara for ordinary play, F2 for photos and F3 for live video.

To direct the 37-second India film, use Direct a Film or Direct a Film Low
instead of Start Sitara. From a terminal use python3 serve_web.py --film
or add --low for WebGL 2. Let the pilot prepare the mission and choose
Play reel with Hide editor checked. Tap the picture or press Esc to pause and return.
H hides the controls while editing. To change an angle, open Edit,
Build a reel, select the clip and choose Cue. To save a movie without
a frame archive choose Export reel, WebM only, then Render movie.

Use Scenes to visit India on the first and long passes. Pick Virtual
orbital camera and Surface coordinates. Change the lens, choose a point
and set a key. Use Level horizon for a view of the limb. The camera is
virtual. The crew's observation uses the recorded spacecraft orientation.
For the 23-second version without the two additional shots visit
http://127.0.0.1:4179/flight.html?film=window&reel=flight

For a clean live shot, open http://127.0.0.1:4179/flight.html?shot=splashdown
and choose Start here. You can replace splashdown in that address with
orbit, entry, descent, night, tow or recovery. These are separate rehearsal
starts. U restores the controls and P releases the camera. A tap on the
picture also takes over the camera and restores controls for a new shot.

Choose Direct a film for a recording of the fictional rehearsal.
It opens paused at ignition. In Scenes choose Earth observation,
Radio blackout, Splashdown or Crew recovered to film later phases.
The simulator prepares the selected flight before switching. Cancel
keeps the current take.

For the ground campaign, open
http://127.0.0.1:4179/flight.html?film=junction&preroll=3
Press Space to play across the turnback. Choose Ground · Detail to see
the wheel assemblies or Ground · Reverse to look back down the line.
Use Scenes to jump from the first lift to the crew and ignition on this
recording. Ground operations use estimated times and a virtual camera.
To check a cut, export 114899 to 115019 at 24 fps with a 180 degree
shutter and the active camera microphone. The junction has outdoor
ambience. Machinery sounds are not yet simulated.

To join separate moments, choose Scenes, then At the junction in
Assembly and rollout. Open Edit, Build a reel. Add the seven highlights,
then Play reel to see the booster, junction, crew, launch and staging.
Select a clip to trim it. Update replaces the selected clip. Add clip
appends another occurrence. Use Earlier and Later to move clips. Save in
the main editor. In Export, keep Use reel checked to skip the gaps or
clear it to render a single tick range.

For a six-second cut, open Scenes and choose Ready to leave in the separate
Crew departure exercise. Select Export and choose WebM, ticks 2100 to 2220,
960 x 540 and 24 fps. Watch the seat profile cut to the full room and the van.
Pressure check and Van departure put the playhead on either side of that cut.
Use the camera listener for a microphone that changes with the picture.

For a launch shot, switch to Range tracker and add a key. Set
Tick to 1360, press Enter, change Focal length to 350 mm and add a key.
Click the first key, then Play. Choose Events to jump to staging. Use
Zoom in for a closer look at the timeline. Still downloads a clean
PNG at the preview size. Save and Projects keep edits in this browser
at this address. Use Projects, Download film file for a portable copy.

Choose Shots, Use three-shot launch. Select the range microphone in Sound
settings and play from ignition. The first cut arrives just before the roar.
In Export, select the WebM movie. Try ticks 1198 to 1530, 960 x 540 and
23.976 fps and 180 degrees of shutter. Each frame averages eight views
of the recorded motion. A cut or flight event ends the exposure early.
Choose Off for instant exposures and a faster render. Render movie
produces the clip, a ZIP of pictures and a ZIP with seven stereo WAVs. The out tick is exclusive. Use numbered PNGs
and WAVs if video encoding is unavailable. Browser worker file access is
required for offline renders. Use recent Chrome on the launcher address.
Allow for the estimated peak storage and download before clearing a cache.
To resume, keep the same film, profile, lighting and output settings and
select Reuse verified frames. The sound and movie are rebuilt from scratch.
The recording stays separate from the edit. The Radio slider controls
receiver sounds at the crew seat. Try Orbit confirmed and export ticks
195518 to 195548 at 20 fps. The WAVs omit speech and music.
""",
}


def zip_allowance(data):
    """One archive plus the bundler output and tooling, without a public data copy."""
    size = sum((data/name).stat().st_size for name in FILES)
    # Reserve full input bytes, ZIP framing and DEFLATE expansion, and 80 MB
    # for temporary code, guides, the index, compression and build caches.
    return size + size//20 + 80_000_000


def verify_archive(path, name):
    prefix = name+"/site/"
    with ZipFile(path) as z:
        names = z.namelist()
        if len(set(names)) != len(names):
            raise ValueError("Duplicate ZIP entries.")
        info = json.loads(z.read(name+"/build-info.json"))
        files = checked_files(info)
        if {n[len(prefix):] for n in names if n.startswith(prefix)} != files.keys():
            raise ValueError("ZIP site inventory differs from build-info.json.")
        for member in names:
            with z.open(member) as stream:
                # Read every member to EOF for the CRC, including launchers.
                actual = digest_stream(stream)
                if member.startswith(prefix) and actual != files[member[len(prefix):]]:
                    raise ValueError("Incomplete or changed "+member)
    return info["model"],len(files)


def pack(bundle, packed, external):
    entries = {p.relative_to(bundle).as_posix():p for p in bundle.rglob("*") if p.is_file()}
    for name, source in external.items():
        member = "site/"+name
        if member in entries:
            raise ValueError("Bundler produced duplicate site inputs.")
        entries[member] = source
    with ZipFile(packed, "x", ZIP_DEFLATED) as z:
        for member, path in sorted(entries.items()):
            if path.is_symlink() or not path.is_file():
                raise ValueError("Invalid input "+member)
            z.write(path, bundle.name+"/"+member)
    return verify_archive(packed, bundle.name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", help="new folder name under artifacts/package")
    parser.add_argument("--zip-only", action="store_true",
                        help="Stream data directly to the ZIP without keeping a staging folder.")
    parser.add_argument("--include", action="append", default=[], type=Path,
                        help="Count an additional project directory in the storage budget.")
    args = parser.parse_args()
    name = args.name
    if not name or Path(name).name != name or name.startswith(".") or name.endswith(".zip"):
        parser.error("Choose a simple folder name.")
    output = OUTPUT / name
    archive = OUTPUT / (name + ".zip")
    if output.exists() or output.is_symlink() or archive.exists() or archive.is_symlink():
        parser.error("Choose a fresh build name to preserve previous packages.")
    defer_heavy_job()
    try:
        model, stamps = validate()
    except (OSError, ValueError) as error:
        parser.error(str(error))
    allowance = zip_allowance(DATA) if args.zip_only else max(
        500_000_000, 3 * sum(p.stat().st_size for p in DATA.iterdir()))
    check_space(OUTPUT, extra=allowance, report=True)
    engine = engine_root()
    if footprint([ROOT] + ([engine] if engine.is_dir() else []) + args.include) + allowance > TARGET:
        parser.error(f"Packaging would exceed {TARGET // GB} GB. See STORAGE.md.")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as temp:
        bundle = Path(temp) / name
        site = bundle / "site"
        npm = "npm.cmd" if sys.platform == "win32" else "npm"
        defer_heavy_job()
        env = dict(os.environ, SITARA_ZIP_ONLY="1" if args.zip_only else "0")
        subprocess.run([npm, "run", "build", "--", "--outDir", site], cwd=ROOT / "web", check=True, env=env)
        external = {k:DATA/k for k in FILES} if args.zip_only else {}
        if {p.name for p in site.iterdir()} != (FILES-external.keys()) | {"index.html", "flight.html", "hangar.html", "history.html", "assets"}:
            parser.error("Unexpected site contents. Review prepared web data and bundler output.")
        try:
            write_index(site, model, stamps, external)
            if not args.zip_only:
                verify_site(bundle)
        except (OSError, ValueError) as error:
            parser.error(str(error))
        shutil.copyfile(ROOT / "tools/serve_web.py", bundle / "serve_web.py")
        for label, flag in [("Start Sitara", ""), ("Start Sitara Low", " --low"),
                            ("Direct a Film", " --film"), ("Direct a Film Low", " --film --low")]:
            script = bundle / (label + ".command")
            script.write_bytes(MAC.replace("serve_web.py", "serve_web.py" + flag).encode())
            script.chmod(0o755)
            windows = WINDOWS.replace("serve_web.py", "serve_web.py" + flag)
            (bundle / (label + ".cmd")).write_bytes(windows.replace("\n", "\r\n").encode())
        for label, guide in GUIDES.items():
            (bundle / label).write_text(guide, encoding="utf8")
        packed = Path(temp) / archive.name
        defer_heavy_job()
        pack(bundle, packed, external)
        if not args.zip_only:
            bundle.rename(output)
        packed.rename(archive)
    if not args.zip_only:
        print("Browser folder", output)
    print("ZIP", archive, archive.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
