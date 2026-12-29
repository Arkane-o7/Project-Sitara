import type {Snapshot} from './pilot'

// Coverage uses the same north-up, rotating cloud field as sky.ts. Read a
// small linear coverage copy once. Never read back the framebuffer in flight.
export function readCoverage(w:number,h:number,field:Uint8Array){
  return (u:number,v:number)=>{
    const x=(u-Math.floor(u))*w-.5,y=Math.max(0,Math.min(h-1,(1-v)*h-.5))
    const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy
    const l=(ix+w)%w,r=(ix+1)%w
    const row=(j:number)=>field[j*w+l]*(1-dx)+field[j*w+r]*dx
    return (row(iy)*(1-dy)+row(Math.min(iy+1,h-1))*dy)/255
  }
}

export function cloudSampler(image:HTMLImageElement){
  const w=512,h=256
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,w,h)
  const data=ctx.getImageData(0,0,w,h).data
  const field=new Uint8Array(w*h)
  for(let i=0;i<field.length;i++)field[i]=data[4*i+1]
  return readCoverage(w,h,field)
}

// Each ring covers the same projected solid angle as seen by a nadir
// facing plate. Stagger the azimuths to keep samples off a single spoke.
const rays=Array.from({length:16*8},(_,i)=>{
  const ring=i>>3,t=(ring+.5)/16,angle=(i%8+ring*.381966)*Math.PI/4
  return {t,x:Math.cos(angle)*Math.sqrt(t),y:Math.sin(angle)*Math.sqrt(t),edge:Math.sqrt(1-t)}
})
type Orbit=Pick<Snapshot,'r'|'sun'|'radius'|'rotation'>
export function discLight(s:Orbit,cover:ReturnType<typeof readCoverage>,du=0,dv=0){
  const [x,y,z]=s.r,d=Math.hypot(x,y,z),pole=Math.hypot(x,y)
  const u=x/d,v=y/d,w=z/d,b=Math.min(1,s.radius/d)
  const ex=pole?-y/pole:0,ey=pole?x/pole:1
  const [sx,sy,sz]=s.sun
  let direct=0,scatter=0
  for(const ray of rays){
    // Intersect the viewing ray with the spherical surface. The surface
    // normal is expressed in an east, north and radial basis at the craft.
    const a=Math.sqrt(1-b*b*ray.t),k=a-b*ray.edge
    const center=a*ray.edge+b*ray.t
    const nx=u*center+k*(ex*ray.x-w*ey*ray.y)
    const ny=v*center+k*(ey*ray.x+w*ex*ray.y)
    const nz=w*center+k*pole/d*ray.y
    const cosine=nx*sx+ny*sy+nz*sz
    if(cosine<=0)continue
    const lat=Math.asin(Math.max(-1,Math.min(1,nz)))
    const c=cover((Math.atan2(ny,nx)-s.rotation)/(2*Math.PI)+.5+du,lat/Math.PI+.5+dv)
    direct+=cosine
    scatter+=cosine*c
  }
  const scale=b*b/rays.length
  const flux=direct*scale,cloud=scatter*scale
  // Illustrative broad diffuse response for the uncalibrated RGB renderer.
  // The 3.45 key matches the direct sun in world.ts. No thermal input.
  const clear=(flux-cloud)*3.45,white=cloud*3.45
  return {flux,cloud,power:clear*.135+white*.54,
    r:clear*.075+white*.5,g:clear*.135+white*.54,b:clear*.23+white*.61}
}
