// Independent pilot fixture. Director must reach the same events by
// delegating each segment, even when worker progress yields between steps.
import {departureCommands} from './crew-route.mjs'
export const yardCommands=[
 'cmd 0 1 1 3 49 0','cmd 0 2 3 3 49 4','advance 17700 0',
 'cmd 17700 3 3 3 49 4','advance 340542 0',
 'cmd 340542 4 3 3 49 4','advance 620242 0',
 ...departureCommands.map(line=>{
   const f=line.split(' ')
   if(f[0]!=='save')f[1]=String(620242+Number(f[1]))
   if(f[0]==='cmd')f[2]=String(4+Number(f[2]))
   return f.join(' ')
 })
]
export const yardMilestones=[
 ['assembly',0],['core',4700],['upper',9600],['module',12800],['escapeTower',15900],
 ['doors',17700],['carrier',19300],['rollout',19860],['junction',114950],['approach',115650],
 ['anchor',306710],['withdraw',307310],['connect',340542],['fill',342442],['chill',486442],
 ['cryo',510442],['releaseCheck',618442]
]
