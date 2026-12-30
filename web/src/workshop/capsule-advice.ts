import type {Capsule} from './vehicle'

export function coordinates(c:Capsule){
  return Math.abs(c.latitude).toFixed(2)+'°'+(c.latitude<0?'S':'N')+'  '+Math.abs(c.longitude).toFixed(2)+'°'+(c.longitude<0?'W':'E')
}
export function capsuleAdvice(c:Capsule){
  if(c.mode==='lost'&&c.touch>=0)return 'Capsule did not settle upright. Retry from orbit.'
  if(c.mode==='water'&&c.primary>=0)return c.heel>45?'Floats deployed. Waiting for the capsule to right itself.':'Holding upright for 5 seconds to confirm recovery.'
  if(c.mode==='water')return 'Contact at '+Math.abs(c.contactVertical).toFixed(2)+' m/s. Space to float or N to finish.'
  if(c.mode==='splash')return 'Splashdown · '+coordinates(c)
  if(c.mode==='landfall')return 'Landed on dry ground. Change the burn delay to target open water.'
  if(c.failure)return 'Canopy lost. Wait for the drogues to slow you before opening the mains.'
  if(c.mode==='lost')return !c.shield?'Heat shield exhausted. Try a different burn.':
    c.maxLoad>12?'Over 12 g. Try a shallower entry or less bank.':'Hard impact. Open the mains with more altitude.'
  if(!c.automatic&&c.mains<0)return c.drogues<0?'Enter opens the drogues. Aim for 7 km.':'Enter opens the mains. Aim for 2.5 km below 65 m/s.'
  if(c.mode==='coast')return 'N to reach the atmosphere. Space to watch the stage drift away.'
  if(c.mode==='entry'||c.mode==='hot')return 'A/D banks the capsule. G levels it. N advances.'
  if(c.mode==='braking')return 'Air drag is slowing you. Drogues open near 7 km.'
  if(c.mode==='drogues')return 'Two drogues out. Main parachutes open near 2.5 km.'
  return c.mode==='mains'?'Three mains out. N skips to 150 m.':'Space to watch the descent or N for splashdown.'
}
