// SITARA's drawn interface glyphs share one 24-unit grid.
const lines={
  keys:'M2 5h20v14H2zM5 9h.5m3 0H9m3 0h.5m3 0h.5m3 0h.1M5 12h.5m3 0H9m3 0h.5m3 0h.5m3 0h.1M8 15.5h8',
  engine:'M5 4h14M7 4v4h10V4M9 8q0 6-4 11 7 2 14 0-4-5-4-11M8 13h8',
  joint:'M4 8a8 3 0 1 1 16 0 8 3 0 1 1-16 0ZM4 8v7a8 3 0 1 0 16 0V8M8 12v4m8-4v4',
  fin:'M6 3h3l10 13v4H6ZM6 3v17M8 18h9',
  rocket:'M14 5c2.3-2.3 5-2.8 7-2.7.2 2-.4 5-2.6 7.3l-7.5 7.5-4.4-4.4L14 5ZM8.8 10H5l-3 3 5 1m6.5 1.2V20l-3 2-1-5M4 17l-2 4 4-2m10-12 .1.1',
  book:'M3 5q4-1.5 9 1.5Q16.5 3.5 21 5v14q-5-1.6-9 1-4.7-2.5-9-1ZM12 6.5V20',
  fast:'m5 5 7 7-7 7m9-14 7 7-7 7',
  pad:'M3 21h18M5 18v-4l3-3m11 7v-4l-3-3M9 17V7l3-5 3 5v10Zm2 3v1m2-1v1',
  craft:'M4 14 14 4a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3L10 20a2 2 0 0 1-3 0l-3-3a2 2 0 0 1 0-3Zm2-2 6 6m-1-11 6 6M3 21l2-2',
  arrow:'M3.5 12h16m-6-6 6 6-6 6',
  menu:'M3 5h18M3 12h18M3 19h18',
  library:'M3 6h5l2 2h11v12H3zM4 3h6l2 2h8',
  film:'M3 9h18v11H3zM3 9 2 5l18-3 1 4Zm4-5 3 3m4-4 3 3',
  photo:'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  focus:'M3 10V4h6m6 0h6v6m0 4v6h-6m-6 0H3v-6M10 12h4m-2-2v4',
  settings:'M4 7h6m4 0h6M4 17h1m4 0h11M10 5v4h4V5zM5 15v4h4v-4Z',
  rewind:'M6 6v5h5M6 11a7 7 0 1 1 0 5m7-8v5l3 2',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  plus:'M5 12h14M12 5v14',
  minus:'M5 12h14',
  undo:'M8 5 2 10l6 5M3 10h11a6 6 0 0 1 6 6v3',
  redo:'m16 5 6 5-6 5m5-5H10a6 6 0 0 0-6 6v3',
  save:'M4 3h12l4 4v14H4zM8 3v6h8V3M8 21v-7h8v7',
  search:'M16 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-1.6 4.4L21 21',
  filter:'M3 4h18l-7 8v7l-4 2v-9Z',
  pause:'M8 5v14M16 5v14',
  play:'M6 4v16l13-8Z',
  map:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-7 9 0 18 7-9 0-18',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v.3m0 4v5',
  close:'M6 6l12 12M6 18 18 6',
  down:'m6 9 6 6 6-6',
  extra:'M4 12h.2m7.8 0h.2m7.8 0h.2',
  orbit:'M21 5c4 4-14 19-18 14S17 1 21 5ZM18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  speaker:'M3 9v6h4l5 4V5L7 9Zm13 0q3 3 0 6m3-9q6 6 0 12',
  mute:'M3 9v6h4l5 4V5L7 9Zm13 0 6 6m-6 0 6-6'
}
export type SymbolName=keyof typeof lines
export function symbol(name:SymbolName){
  const ns='http://www.w3.org/2000/svg'
  const root=document.createElementNS(ns,'svg')
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d',lines[name])
  root.setAttribute('aria-hidden','true')
  root.setAttribute('viewBox','0 0 24 24')
  root.setAttribute('width','20')
  root.setAttribute('height','20')
  root.setAttribute('fill','none')
  root.setAttribute('stroke','currentColor')
  root.setAttribute('stroke-width',name==='extra'?'3.5':name==='pause'?'3':'1.8')
  root.setAttribute('stroke-linejoin','round')
  root.setAttribute('stroke-linecap','round')
  root.classList.add('glyph')
  root.append(path)
  return root
}
