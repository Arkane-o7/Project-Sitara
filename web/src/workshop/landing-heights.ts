import {file} from '../platform'

let pending:Promise<ReturnType<typeof landingHeights>>|undefined
export function loadHeights(){
  return pending??=file('/landing.sit').then(r=>r.arrayBuffer()).then(landingHeights)
    .catch(e=>{pending=undefined;throw e})
}

// Same four pixel-centred grids and edge blends as descent.cpp.
// Keep this independent of the visual grain and small crater detail.
export function landingHeights(raw:ArrayBuffer){
  const regional=360*180+960*384,site=regional+1024*256
  if(raw.byteLength!==8+(site+512*384)*2||new TextDecoder().decode(raw.slice(0,8))!=='SILUNA02')
    throw Error('Incomplete lunar landing heights. Refresh the prepared data.')
  const data=new DataView(raw,8)
  function blend(base:number,x:number,y:number,w:number,h:number,offset:number,edge:number){
    const weight=edge===0?1:Math.min(1,Math.min(x,y,w-1-x,h-1-y)/edge)
    if(weight<=0)return base
    const i=Math.floor(x),j=Math.floor(y),f=x-i
    function line(row:number){
      const start=offset+Math.min(h-1,Math.max(0,row))*w
      const a=data.getUint16(2*(start+(i+w)%w),true)
      const b=data.getUint16(2*(start+(i+w+1)%w),true)
      return a+(b-a)*f
    }
    const bottom=line(j),value=bottom+(line(j+1)-bottom)*(y-j)
    const height=offset>=regional?value*.1-3000:value*.5-10000
    return base+(height-base)*weight*weight*(3-2*weight)
  }
  return (lon:number,lat:number)=>{
    const global=blend(0,lon+179.5,89.5-lat,360,180,0,0)
    const near=blend(global,(lon+60)*16-.5,(8-lat)*16-.5,960,384,360*180,8)
    if(lon< -60||lon> -56||lat< -7.1875||lat> -6.1875)return near
    const area=blend(near,(lon+60)*256-.5,(-lat-6.1875)*256-.5,1024,256,regional,16)
    return blend(area,(lon+58)*512-.5,(-lat-6.25)*512-.5,512,384,site,12)
  }
}
