import {selector} from '../platform'
export const $=selector
export const button=(id:string)=>selector<HTMLButtonElement>('#'+id)
export const input=(id:string)=>selector<HTMLInputElement>('#'+id)
export const select=(id:string)=>selector<HTMLSelectElement>('#'+id)
export const panel=selector<HTMLDialogElement>('#panel')
export const contents=selector('#contents')
export const text=(id:string,value:string)=>{
  const el=selector('#'+id)
  if(el.textContent!==value)el.textContent=value
}
export const pressed=(b:HTMLElement,value:boolean)=>b.setAttribute('aria-pressed',String(value))
export const tag=<T extends keyof HTMLElementTagNameMap>(kind:T,content='',cls='')=>{
  const el=document.createElement(kind)
  if(cls)el.className=cls
  if(content)el.textContent=content
  return el
}
export const action=(title:string,run:()=>void,cls='')=>{
  const el=tag('button',title,cls)
  el.onclick=run
  return el
}
export const row=(...elements:HTMLElement[])=>{
  const el=tag('div','','row')
  el.append(...elements)
  return el
}
export const distance=(n:number)=>Math.abs(n)<1000?Math.round(n)+' m':
  (n/1000).toFixed(Math.abs(n)<100000?1:0)+' km'
export const clock=(t:number)=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60]
  .map(n=>String(n).padStart(2,'0')).join(':')
let timer=0
export function tell(message:string){
  text('notice',message)
  $('#notice').hidden=false
  clearTimeout(timer)
  timer=window.setTimeout(()=>$('#notice').hidden=true,3600)
}
