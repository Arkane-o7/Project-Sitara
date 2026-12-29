import type {V3} from './pilot'

// Estimated camera positions in the capsule's shared vehicle datum, metres.
// The wide shot looks over the console bank. The oblique angles include the
// opposite side of the selected crew member's face and the lateral window.
export const portraits={
  cabin:{eye:[0,.31,38.93],aim:[0,.447,37.986]},
  portCrew:{eye:[-.48,.268,38.651],aim:[-.68,.536,38.003]},
  centreCrew:{eye:[0,.268,38.651],aim:[0,.536,38.003]},
  starboardCrew:{eye:[.48,.268,38.651],aim:[.68,.536,38.003]},
  portProfile:{eye:[-.074,.238,38.155],aim:[-.94,.306,38.128]},
  starboardProfile:{eye:[.074,.238,38.155],aim:[.94,.306,38.128]}
} satisfies Record<string,{eye:V3;aim:V3}>
export type Portrait=keyof typeof portraits
export const portrait=(name:string):name is Portrait=>Object.hasOwn(portraits,name)
export const isCabin=(name:string)=>portrait(name)||name==='seat'||name==='left'||name==='right'
