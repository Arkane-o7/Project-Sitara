// Device bits in the portable command contract (simulation/include/sitara/circuits.hpp).
export const circuits=[
 [4,'CO₂ scrubber','Removes carbon dioxide from cabin air.'],
 [2,'Oxygen supply','Feeds oxygen from the available bottles.'],
 [8,'Cooling','Removes heat and moisture from the cabin.'],
 [16,'Radio','Powers the radio. A station must also be in range.'],
 [32,'Experiment','Connects a test load to the electrical bus.'],
 [1,'Solar feed','Connects the solar panels to the bus.'],
 [128,'CM reserve','Selects the crew battery in place of the service battery.'],
 [64,'Main bus','Supplies instruments, life support and radio.']
] as const
export const warnings=(mask:number)=>[
 'Bus offline','Low battery','Low oxygen','High CO₂','Pressure','Temperature',
 'Humidity','Oxygen reserve','Drinking water','Scrubber capacity'
].filter((_,i)=>mask&(1<<i)).join(' · ')
