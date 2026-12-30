// Match the two independent forecasts by elapsed time. A sample index
// alone is not comparable, since burn duration and orbital period differ.
type Profile={coast:string;burn:string;min:number;max:number;span:number;peak?:number}
type Vec=[number,number,number]
export function orbitProfile(coast:number[],burn:number[],radius:number,plane?:{r:Vec;v:Vec}):Profile|undefined{
  if(coast.length<14||burn.length<14)return
  const start=burn[0],end=Math.min(coast.at(-7)!,burn.at(-7)!)
  if(end<=start)return
  let measure=(path:number[],i:number)=>(Math.hypot(path[i+1],path[i+2],path[i+3])-radius)/1000
  if(plane){
    // Use the same inertial direction at every sample. Project both
    // paths before subtracting so the unpowered J2 drift cancels.
    const [x,y,z]=plane.r,[u,v,w]=plane.v
    const a=y*w-z*v,b=z*u-x*w,c=x*v-y*u
    const length=Math.hypot(a,b,c)
    if(!(length>0))return
    measure=(path,i)=>(path[i+1]*a+path[i+2]*b+path[i+3]*c)/(length*1000)
  }
  // Interpolate altitude, not position along a chord through the Earth.
  const sample=(path:number[])=>{
    let first=0
    return (time:number)=>{
      while(first+14<path.length&&path[first+7]<time)first+=7
      const part=(time-path[first])/(path[first+7]-path[first])
      const a=measure(path,first),b=measure(path,first+7)
      return a+(b-a)*part
    }
  }
  const history=(path:number[])=>{
    const value=sample(path)
    return Array.from({length:141},(_,i)=>value(start+(end-start)*i/140))
  }
  const a=history(coast),b=history(burn)
  let min:number,max:number,peak:number|undefined
  if(plane){
    for(let i=0;i<b.length;++i){b[i]-=a[i];a[i]=0}
    peak=Math.max(...b.map(Math.abs))
    max=peak<1?Math.max(.1,Math.ceil(peak*10)/10):Math.ceil(peak)
    min=-max
  }else{
    min=5*Math.floor((Math.min(...a,...b)-1)/5)
    max=5*Math.ceil((Math.max(...a,...b)+1)/5)
  }
  const line=(values:number[])=>values.map((v,i)=>(i?'L':'M')+(i*3)+' '+((max-v)*80/(max-min)).toFixed(2)).join('')
  return {coast:line(a),burn:line(b),min,max,peak,span:end-start}
}
