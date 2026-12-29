// Match the two independent forecasts by elapsed time. A sample index
// alone is not comparable, since burn duration and orbital period differ.
type Profile={coast:string;burn:string;min:number;max:number;span:number}
export function altitudeProfile(coast:number[],burn:number[],radius:number):Profile|undefined{
  if(coast.length<14||burn.length<14)return
  const start=burn[0],end=Math.min(coast.at(-7)!,burn.at(-7)!)
  if(end<=start)return
  const height=(path:number[],i:number)=>(Math.hypot(path[i+1],path[i+2],path[i+3])-radius)/1000
  // Interpolate altitude, not position along a chord through the Earth.
  const sample=(path:number[])=>{
    let first=0
    return (time:number)=>{
      while(first+14<path.length&&path[first+7]<time)first+=7
      const part=(time-path[first])/(path[first+7]-path[first])
      const a=height(path,first),b=height(path,first+7)
      return a+(b-a)*part
    }
  }
  const history=(path:number[])=>{
    const value=sample(path)
    return Array.from({length:141},(_,i)=>value(start+(end-start)*i/140))
  }
  const a=history(coast),b=history(burn)
  const min=5*Math.floor((Math.min(...a,...b)-1)/5)
  const max=5*Math.ceil((Math.max(...a,...b)+1)/5)
  const line=(values:number[])=>values.map((v,i)=>(i?'L':'M')+(i*3)+' '+((max-v)*80/(max-min)).toFixed(2)).join('')
  return {coast:line(a),burn:line(b),min,max,span:end-start}
}
