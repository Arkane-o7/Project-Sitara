import {rates} from './edit'
import {mounts,targets,curves} from './project'
import mark from '../mark.svg'
const paths={
  swap:'M3 8h17l-4-4m5 12H4l4 4',
  back:'M20 12H4m7-7-7 7 7 7',
  clean:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  scenes:'M3 4h18v16H3z M8 4v16m8-16v16 M3 9h5m8 0h5M3 15h5m8 0h5',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  save:'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v6h9V3M7 21v-7h10v7',
  export:'M12 16V3M7 8l5-5 5 5M4 13v7h16v-7',
  still:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  key:'M12 2 22 12 12 22 2 12Z M9 12h6M12 9v6',
  play:'M6 4l14 8-14 8Z',pause:'M8 4v16m8-16v16',
  prev:'M5 5v14M18 5 8 12l10 7Z',next:'M19 5v14M6 5l10 7-10 7Z',
  focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  reset:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  close:'M5 5l14 14M5 19 19 5',
  new:'M12 5v14M5 12h14',undo:'M4 10h11a6 6 0 1 1 0 12H9M9 5l-5 5 5 5',
  redo:'M20 10H9a6 6 0 1 0 0 12h6M15 5l5 5-5 5',
  drop:'M6 9l6 6 6-6'
}
export const icon=(name:keyof typeof paths)=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
const choices=(items:Record<string,string>)=>Object.entries(items).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')
const field=(id:string,label:string,min:number,max:number,step:number,suffix:string)=>
  `<label class="film-value"><span class="film-field-name">${label}</span><span><input id="film${id}" type="number" min="${min}" max="${max}" step="${step}" inputmode="decimal"><i>${suffix}</i></span></label>`
export function screen(canvas:HTMLCanvasElement){
  const root=document.createElement('section')
  root.id='filmEditor'
  root.setAttribute('aria-label','Film editor')
  root.innerHTML=`<div class="film-bar">
    <a id="filmHome" aria-label="Back to missions" title="Back to missions">${icon('back')}</a>
    <img src="${mark}" alt=""><span class="film-brand">SITARA</span><span class="film-ident">Director</span>
    <input id="filmTitle" maxlength="64" aria-label="Film title" spellcheck="false">
    <span id="filmStatus" role="status"></span>
    <button id="filmScenes" aria-haspopup="dialog" aria-label="Scenes" title="Choose a scene">${icon('scenes')}<span>Scenes</span></button>
    <button id="filmSound" aria-haspopup="dialog" aria-label="Sound settings" title="Sound settings">${icon('sound')}</button>
    <button id="filmLibrary" aria-haspopup="dialog" aria-label="Projects" title="Open projects">${icon('folder')}<span>Projects</span></button>
    <button id="filmSave" title="Save project" aria-label="Save project">${icon('save')}<span>Save</span></button>
    <button id="filmStill" title="Download the clean frame as PNG" aria-label="Save still">${icon('still')}<span>Still</span></button>
    <button id="filmExport" class="film-gold" title="Render a film" aria-haspopup="dialog" aria-label="Export film">${icon('export')}<span>Export</span></button>
  </div>
  <div class="film-main">
    <div class="film-monitor">
      <div id="filmStage">
        <div id="filmWarm" hidden>
          <span role="status">Preparing the screening</span>
          <progress aria-label="Preparing camera views"></progress>
          <small>Tap or press Esc to cancel</small>
        </div>
        <button id="filmReturn" hidden aria-label="Pause and return to the editor. Press Escape or tap the picture." aria-keyshortcuts="Escape H"></button>
        <div id="filmMarks" aria-hidden="true" hidden><i></i><b></b></div>
      </div>
      <div class="film-strip">
        <span id="filmActive"></span><span id="filmGlass"></span>
        <span id="filmAcoustic"></span><span id="filmStats"></span>
      </div>
    </div>
    <aside id="filmInspector" aria-label="Camera settings">
      <div id="filmTabs" class="film-row">
        <button id="filmCameraTab" aria-pressed="true" aria-controls="filmCameraPanel">Camera</button>
        <button id="filmEditTab" aria-pressed="false" aria-controls="filmEditPanel">Edit</button>
        <button id="filmShots" aria-haspopup="dialog">Shots</button>
        <button id="filmUndo" aria-label="Undo" title="Undo" disabled>${icon('undo')}</button>
        <button id="filmRedo" aria-label="Redo" title="Redo" disabled>${icon('redo')}</button>
      </div>
      <section id="filmCameraPanel" aria-label="Camera">
      <div id="filmCameras" class="film-row">
        <select id="filmCamera" aria-label="Preview camera"></select>
        <button id="filmNew" title="Add camera" aria-label="Add camera">${icon('new')}</button>
        <button id="filmReset" aria-label="Reset lens and mount" title="Reset lens and mount">${icon('reset')}</button>
      </div>
      <div id="filmPreview" hidden>
        <span id="filmAudition"></span>
        <div class="film-row">
          <button id="filmCut" class="film-gold">Cut here</button>
          <button id="filmSequence">Return to edit</button>
        </div>
      </div>
      <label>Mount<select id="filmMount">${choices(mounts)}</select></label>
      <label>Track<select id="filmTarget">${choices(targets)}</select></label>
      <section id="filmSurface" hidden aria-label="Surface target">
        <div class="film-angles">
          ${field('Latitude','Latitude',-90,90,.01,'°')}
          ${field('Longitude','Longitude',-180,180,.01,'°')}
        </div>
        <label>Level horizon<input id="filmLevel" type="checkbox"></label>
        <p id="filmGroundInfo"></p>
      </section>
      <div class="film-row film-sub"><h3>Lens</h3><select id="filmSensor" aria-label="Sensor width"><option value="24">24 mm sensor</option><option value="36">36 mm sensor</option><option value="50">50 mm sensor</option></select></div>
      ${field('Focal','Focal length',8,5000,1,'mm')}
      <div class="film-angles">
        ${field('Pan','Pan',-180,180,.1,'°')}
        ${field('Tilt','Tilt',-180,180,.1,'°')}
        ${field('Roll','Roll',-180,180,.1,'°')}
      </div>
      <details id="filmFocusFields">
        <summary>Focus & exposure <span id="filmIrisNote"></span></summary>
        <label>Aperture<select id="filmIris" aria-label="Aperture">
          <option value="0">Deep focus</option>
          ${[1.4,2,2.8,4,5.6,8,11,16,22].map(n=>`<option value="${n}">ƒ/${n}</option>`).join('')}
        </select></label>
        ${field('Focus','Focus',0,10000000,.01,'m')}
        <p id="filmPlane"></p>
        ${field('Exposure','Exposure',-4,4,.1,'EV')}
      </details>
      <details id="filmGradeFields">
        <summary>Colour & framing <span id="filmLookNote"></span></summary>
        <label>Look<select id="filmGradePreset">
          <option value="neutral">Neutral</option><option value="warm">Warm print</option>
          <option value="cool">Cool light</option><option value="mono">Monochrome</option>
          <option value="custom" disabled>Custom</option>
        </select></label>
        ${field('Warmth','Warmth',-100,100,1,'')}
        ${field('Contrast','Contrast',50,150,1,'%')}
        ${field('Saturation','Saturation',0,180,1,'%')}
        <button id="filmGradeToggle" aria-pressed="false">Bypass grade</button>
        <label>Guides<select id="filmGuides">
          <option value="off">Off</option><option value="thirds">Thirds</option>
          <option value="safe">90% safe area</option><option value="scope">2.39 frame</option>
        </select></label>
        <p>Guides stay in the editor.</p>
      </details>
      <div id="filmPosition" class="film-angles">
        ${field('East','Rail E',-1000000,1000000,.1,'m')}
        ${field('North','Rail N',-1000000,1000000,.1,'m')}
        ${field('Height','Height',.2,1000000,.1,'m')}
      </div>
      <button id="filmSwitchSide" hidden>${icon('swap')}<span>Switch sides for all swimmer keys</span></button>
      <p id="filmGuide"></p>
      <div id="filmKeyTools">
        <button id="keyPose">${icon('key')}<span>Add key</span></button>
        <button id="filmDrop" aria-label="Remove key here" title="Remove key here" disabled>${icon('close')}</button>
      </div>
      <label id="filmCurveRow" hidden>Easing<select id="filmCurve">${choices(curves)}</select></label>
      <div id="filmKeyList"></div>
      <div id="filmKeyMovement" class="film-row film-shift" hidden>
        <label>Tick<input type="number" min="0" step="1" id="filmKeyTime" aria-label="Key destination tick"></label>
        <button id="filmMoveKey">Move key</button>
      </div>
      <div class="film-sub">
        <label>Name<input id="filmName" maxlength="64" aria-label="Camera name"></label>
        <div class="film-row"><button id="filmDuplicate">Duplicate</button><button id="filmRemove">Remove</button></div>
      </div>
      </section>
      <section id="filmEditPanel" hidden aria-label="Edit cuts and speed">
        <div class="film-row film-reel-link"><button id="filmReel" aria-haspopup="dialog">Build a reel</button><span id="filmReelCount"></span></div>
        <div class="film-row"><h3>Camera cuts</h3><span id="filmCutCount"></span></div>
        <div id="filmCutList" class="film-list"></div>
        <div class="film-row film-shift">
          <label>Tick<input id="filmCutTime" step="1" min="1" type="number" aria-label="Cut destination tick"></label>
          <button id="filmMoveCut">Move cut</button>
        </div>
        <button id="filmDropCut">Remove cut</button>
        <div class="film-sub"><h3>Film speed</h3></div>
        <p>Applies from this tick in playback and export.</p>
        <div class="film-row">
          <select id="filmSpeed" aria-label="Film speed">${rates.map(n=>`<option value="${n}">${n}×</option>`).join('')}</select>
          <button id="filmSetSpeed">Set speed</button>
        </div>
        <div id="filmSpeedList" class="film-list"></div>
        <button id="filmDropSpeed">Remove speed change</button>
      </section>
    </aside>
  </div>
  <div class="film-deck">
    <div class="film-transport">
      <output id="filmTime" aria-label="Mission time" aria-live="off"></output>
      <label class="film-exact">Tick <input id="filmTick" aria-label="Flight tick" type="number" min="0" step="1" inputmode="numeric"></label>
      <select id="filmEvents" aria-label="Jump to event"></select>
      <div class="film-shuttle">
        <button id="filmPrev" title="Previous tick (,)" aria-label="Previous tick">${icon('prev')}</button>
        <button id="filmPlay" title="Play or pause (Space)" aria-label="Play">${icon('play')}</button>
        <button id="filmNext" title="Next tick (.)" aria-label="Next tick">${icon('next')}</button>
        <select id="filmRate" aria-label="Preview speed">${[.25,.5,1,2,5,10,25,50].map(r=>`<option value="${r}" ${r===1?'selected':''}>${r}×</option>`).join('')}</select>
      </div>
      <div class="film-end"><span id="filmEventName"></span><button id="filmScale" aria-pressed="false">Zoom in</button>
        <button id="filmClean" aria-label="Hide editor" aria-keyshortcuts="H" title="Hide editor (H). Press Space to play. Tap or press Escape to return.">${icon('clean')}</button></div>
    </div>
    <div id="filmRail">
      <div id="filmRuler" aria-hidden="true"></div>
      <div id="filmTrack" aria-hidden="true"></div>
      <div id="filmSegments" aria-hidden="true"></div>
      <div id="filmFlags" aria-hidden="true"></div>
      <div id="filmNeedle"></div>
      <input id="filmScrub" type="range" min="0" step="1" aria-label="Scrub flight">
    </div>
  </div>
  <dialog id="filmReelPanel" aria-labelledby="filmReelTitle">
    <div class="film-row"><h2 id="filmReelTitle">Build a reel</h2><button id="filmReelClose" aria-label="Close reel">${icon('close')}</button></div>
    <div class="reel-body">
      <section aria-label="Reel order">
        <div class="film-row"><h3>Running order</h3><span id="filmReelLength"></span></div>
        <div id="filmReelList"></div>
        <div class="reel-tools">
          <button id="filmEarlier">Earlier</button><button id="filmLater">Later</button>
          <button id="filmReelRemove">Remove</button>
        </div>
        <label id="filmIndiaOption" hidden><input type="checkbox" id="filmIndia">Include two India passes</label>
        <div class="reel-presets">
          <button id="filmShort" aria-describedby="filmShortDetail">Add launch film</button>
          <button id="filmHighlights">Add highlights</button>
        </div>
        <p id="filmShortDetail"></p>
      </section>
      <section aria-label="Clip details">
        <label>Start with<select id="filmClipSource"></select></label>
        <label>Clip name<input id="filmClipName" maxlength="64"></label>
        <label>Camera<select id="filmClipCamera"></select></label>
        <div class="reel-range">
          <label>In tick<input id="filmClipIn" type="number" step="1" min="0" required></label>
          <label>Out · exclusive<input id="filmClipOut" type="number" step="1" min="1" required></label>
        </div>
        <p id="filmClipReadout"></p>
        <div class="reel-tools">
          <button id="filmClipAdd">Add clip</button><button id="filmClipUpdate">Update</button>
          <button id="filmClipCue">Cue</button>
        </div>
        <p>Keep the original cuts or choose one camera for this clip. Check the mount with Cue.</p>
      </section>
    </div>
    <div class="reel-feedback">
      <p id="filmReelNote" role="status"></p>
      <label for="filmHideReel"><input id="filmHideReel" type="checkbox">Hide editor<span>Tap or Esc to return</span></label>
    </div>
    <div class="film-row reel-end">
      <button id="filmReelUndo">Undo</button>
      <button id="filmReelExport" aria-haspopup="dialog">Export reel</button>
      <button id="filmReelPlay" class="film-gold">${icon('play')}Play reel</button>
    </div>
  </dialog>
  <dialog id="filmExportPanel" aria-labelledby="filmOutputTitle">
    <div class="film-row"><h2 id="filmOutputTitle">Export film</h2><button id="filmExportClose" aria-label="Close export">${icon('close')}</button></div>
    <div id="filmOutputBody" role="region" aria-label="Export settings">
    <p id="filmOutputIntro">Numbered PNGs follow the edit, without guides or overlays.</p>
    <fieldset id="filmOutputSettings">
      <label class="film-full">Output<select id="filmFormat">
        <option value="frames">Numbered PNGs</option>
        <option value="video">WebM only · less storage</option>
        <option value="movie">WebM movie + PNGs + WAVs</option>
        <option value="audio">WAV mix + separate tracks</option>
      </select></label>
      <div class="film-full" id="filmExportRange">
        <label class="film-resume"><input id="filmUseReel" type="checkbox"><span id="filmReelSize"></span></label>
        <button id="filmExportReel" aria-haspopup="dialog">Build a reel from multiple clips</button>
      </div>
      <label>In tick<input id="filmIn" type="number" min="0" step="1" required></label>
      <label>Out tick · exclusive<input id="filmOut" type="number" min="1" step="1" required></label>
      <label>Frame size<select id="filmResolution"></select></label>
      <label>Frames per second<select id="filmFps"></select></label>
      <label class="film-full">Shutter angle<select id="filmShutter" aria-describedby="filmForecast"></select></label>
      <label class="film-resume"><input id="filmResume" type="checkbox" checked>Reuse verified frames</label>
    </fieldset>
    <div id="filmForecast"></div>
    </div>
    <progress id="filmProgress" aria-label="Render progress" value="0" max="1"></progress>
    <p role="status" id="filmProgressNote"></p>
    <div class="film-row film-actions">
      <button id="filmRender" class="film-gold">Render frames</button>
      <button id="filmCancelRender" hidden>Stop after frame</button>
      <button id="filmWatch" hidden>Watch</button>
      <button id="filmDownloadMovie" class="film-gold" hidden>Save movie</button>
      <button id="filmDownloadSound" hidden>WAVs</button>
      <button id="filmDownloadFrames" class="film-gold" hidden>Save ZIP</button>
      <button id="filmClearRender" hidden>Clear cache</button>
    </div>
  </dialog>
  <dialog id="filmReviewPanel" aria-labelledby="filmReviewTitle">
    <div class="film-row"><h2 id="filmReviewTitle">Review movie</h2><button id="filmReviewClose" aria-label="Close review">${icon('close')}</button></div>
    <video id="filmReview" controls playsinline preload="auto" aria-label="Rendered movie"></video>
    <p id="filmReviewNote" role="status"></p>
  </dialog>
  <dialog id="filmSoundPanel" aria-labelledby="filmSoundTitle">
    <div class="film-row"><h2 id="filmSoundTitle">Sound</h2><button id="filmSoundClose" aria-label="Close sound">${icon('close')}</button></div>
    <label>Listen from<select id="filmListener">
      <option value="camera">Active camera</option><option value="range">Range microphone</option>
      <option value="cabin">Crew seat</option>
    </select></label>
    <p id="filmDelay"></p>
    <div id="filmLevels"></div>
    <p>Preview audio pauses above 1×. The microphone and levels travel with the film.</p>
    <button id="filmMute"></button>
  </dialog>
  <dialog id="filmShotPanel" aria-labelledby="filmShotTitle">
    <div class="film-row"><h2 id="filmShotTitle">Shots</h2><button id="filmShotClose" aria-label="Close shots">${icon('close')}</button></div>
    <div class="film-row film-sub"><h3>Launch sequence</h3></div>
    <p>Wide at ignition, range at +5 s, onboard at +16 s. Keeps later cuts and existing cameras. Undo to restore the edit.</p>
    <button id="filmLaunchEdit" class="film-gold">Use three-shot launch</button>
    <div class="film-row film-sub"><h3>Saved camera moves</h3></div>
    <p id="filmShotNote" role="status"></p>
    <div class="film-row"><input id="filmShotName" maxlength="64" aria-label="Shot name"><button id="filmStoreShot">Save shot</button></div>
    <div id="filmShotList" class="film-list"></div>
  </dialog>
  <dialog id="filmScenePanel" aria-labelledby="filmSceneHeading">
    <div class="film-row"><h2 id="filmSceneHeading">Choose a scene</h2><button id="filmSceneClose" aria-label="Close scenes">${icon('close')}</button></div>
    <p>Jump within the recording or start another take. Both exercises reach ascent. Assembly and rollout use estimated lifts, loading and travel times.</p>
    <div class="film-row film-variants"><button id="filmVariants" aria-haspopup="dialog">Flight variants</button>
      <span id="filmBranchInfo"></span></div>
    <div id="filmSceneList"></div>
    <div id="filmDrafts"></div>
    <div class="film-row"><button id="filmFlightImport">${icon('folder')} Open .sitara flight</button>
      <input type="file" hidden accept=".sitara" id="filmFlightFile" aria-label="Open a flight recording"></div>
    <p id="filmSceneNote" role="status">Switched takes stay here until you leave. Save to keep them.</p>
  </dialog>
  <dialog id="filmVariantPanel" aria-labelledby="filmVariantTitle">
    <div class="film-row"><h2 id="filmVariantTitle">Flight variants</h2>
      <button id="filmVariantClose" aria-label="Close flight variants">${icon('close')}</button></div>
    <p id="filmVariantInfo"></p>
    <section>
      <h3>Ascent</h3>
      <p id="filmBurnNote"></p>
      <div class="film-variant-grid">
        <button id="filmVariantNominal">Nominal burn</button>
        <div><label for="filmBurnEnd">Cutoff at T+ (s)</label>
          <input id="filmBurnEnd" required type="number" min="310" max="800" step="1" value="550">
          <button id="filmVariantShort">Early cutoff</button></div>
      </div>
    </section>
    <section>
      <h3>Before ignition</h3>
      <p id="filmPadNote"></p>
      <div class="film-variant-grid">
        <button id="filmVariantEscape">Pad escape</button>
        <div><label for="filmHoldTime">Hold for (s)</label>
          <input id="filmHoldTime" required type="number" min="1" max="120" step="1" value="20">
          <button id="filmVariantHold">Delay ignition</button></div>
      </div>
    </section>
    <label id="filmContinue"><input type="checkbox" id="filmFollow" checked><span id="filmFollowAt"></span></label>
    <p id="filmVariantHelp">Each choice runs the simulator and saves a separate film. The original stays in Projects. Shots past the new end are trimmed.</p>
    <p id="filmVariantError" role="alert"></p>
    <button id="filmVariantParent">Open parent film</button>
  </dialog>
  <dialog id="filmBuild" aria-labelledby="filmBuildTitle">
    <h2 id="filmBuildTitle">Preparing the flight</h2>
    <progress id="filmBuildMeter" aria-label="Flight progress"></progress>
    <div class="film-row"><span id="filmBuildTime" role="status"></span><button id="filmBuildCancel">Cancel</button></div>
  </dialog>
  <dialog id="filmLibraryPanel" aria-labelledby="filmLibraryTitle">
    <div class="film-row"><h2 id="filmLibraryTitle">Projects</h2><button id="filmClose" aria-label="Close projects">${icon('close')}</button></div>
    <p>Saved in this browser. Mission recordings stay separate.</p>
    <div id="filmProjects"></div>
    <div class="film-row">
      <button id="filmCopy">Save a copy</button>
      <button id="filmDownload">Download film file</button>
    </div>
    <input id="filmFile" type="file" hidden accept=".sitara-film,.json,application/json">
    <button id="filmImport">Open film file…</button>
  </dialog>`
  const back=new URL(location.href)
  back.searchParams.delete('film')
  back.searchParams.delete('reel')
  root.querySelector<HTMLAnchorElement>('#filmHome')!.href=back.href
  root.querySelector('#filmStage')!.append(canvas)
  canvas.setAttribute('aria-label','Film preview. Drag or use arrows to aim. Plus and minus change focal length.')
  document.body.append(root)
  return root
}
