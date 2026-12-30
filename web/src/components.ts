// Visual parts that come away with the CE20. Telemetry stays on CY.
export const cryogenicLayers=new Set(['bell','engine','feed','manifold','turbine'])
export const titles:Record<string,string> = {
  stack:'Whole vehicle', ES:'Crew escape', CM:'Crew module', SM:'Service module',
  CY:'Cryogenic stage',LC:'Liquid core','HS.1':'West booster','HS.2':'East booster'
}
export const purpose:Record<string,string> = {
  stack:'A three-stage launcher with twin solid boosters. Select a stage to inspect its construction.',
  ES:'Four grid fins unfold during a pad escape. The hatch, outlet dimensions and paint placement are estimates. ISRO mark courtesy of DOS/ISRO.',
  CM:'Crewed reconstruction. The early 3.5 m envelope and provisional opening inform an illustrative cabin, belts and panels. The rear profile remains uncertain.',
  SM:'Supplies power and propulsion for circularisation, orbital operations and the return burn.',
  CY:'One CE20 engine puts the crew on a transfer ellipse. Its bell follows family photos. The scale, pipes, mounts and tank interiors are estimates.',
  LC:'Two liquid engines sustain the climb after the solid boosters fall away.',
  'HS.1':'One of two solid boosters that lift the stack. The hollow grain is illustrative. Six small separation motors move the released stage.',
  'HS.2':'The second solid booster. Its six separation jets act on the detached body. Their pulse is estimated.'
}
export const offsets:Record<string,[number,number,number]> = {
  'HS.1':[-9,0,0],'HS.2':[9,0,0],LC:[0,0,0],CY:[0,0,6],SM:[0,0,12],CM:[0,0,17],ES:[0,0,26]
}
