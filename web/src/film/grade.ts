import type {Lens} from './project'

export const looks={
  neutral:{warmth:0,contrast:100,saturation:100},
  warm:{warmth:54,contrast:104,saturation:92},
  cool:{warmth:-38,contrast:106,saturation:82},
  mono:{warmth:0,contrast:100,saturation:0}
}
export function lookOf(l:Lens){
  return Object.entries(looks).find(([,look])=>
    look.warmth===(l.warmth??0)&&look.contrast===(l.contrast??100)&&
    look.saturation===(l.saturation??100))?.[0]??'custom'
}
export function graded(l:Lens){
  return (l.gradeMix??100)>0&&((l.warmth??0)!==0||(l.contrast??100)!==100||(l.saturation??100)!==100)
}
// XYZ Y row from the W3C linear sRGB matrix. The artist's relative red
// and blue gains are normalized so an achromatic patch retains its Y.
export const luma=[87098/409605,175762/245763,12673/175545] as const
export function whiteGain(warmth=0){
  const r=2**(warmth/250),b=2**(-warmth/220)
  const n=r*luma[0]+luma[1]+b*luma[2]
  return [r/n,1/n,b/n] as const
}
