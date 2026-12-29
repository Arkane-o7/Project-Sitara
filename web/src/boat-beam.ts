// G154–157 in research/recovery.md. The product is an analogue.
// Average the two on-axis estimates 190×3² and 47×6², rounded to 10 cd.
const rad=Math.PI/180
export const candela=1700
export const aperture=65*rad,rim=55*rad
export const spreadX=Math.tan(40*rad),spreadY=Math.tan(21*rad)

// Gaussian on the projector plane. Horizontal angle from the 50% contour.
// Fit the unknown vertical spread to integrated output, about 1,500 lm.
export function field(x:number,y:number){
  return 2**(-((x/spreadX)**2+(y/spreadY)**2))
}

function fade(a:number,b:number,x:number){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Do not use the capsule position to point the lamp during the search.
// This fictional operator fades in on a positive sighting. The remote
// cutoff excludes work outside the range of useful illumination.
export function output(visible:boolean,seen:number|null,tick:number,range:number,sunSine:number){
  if(!visible||seen===null||seen>tick)return 0
  return fade(0,12,tick-seen)*(1-fade(45,70,range))*(1-fade(-.105,.025,sunSine))
}
