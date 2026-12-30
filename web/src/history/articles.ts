// H03 Fig. 1, H05 Fig. 22 and X26. Independent meshes for the two
// demonstrators. All dimensions below are metres in the local Y-up frame.
import * as T from 'three/webgpu'
import type {V3} from '../pilot'
import {batch,texture,type Batch} from '../workshop/parts'
import type {State} from './pilot'

const up=new T.Vector3(0,1,0),tau=2*Math.PI
const ivory=0xf5f3e9,stone=0xc2c6c7,iron=0x48505a,dark=0x262831,coal=0x16191e
const honey=0xb88e54,copper=0xb96035,venetian=0x742e30,graphite=0x353944
const yaw=(t:number)=>new T.Quaternion().setFromAxisAngle(up,t)
const p=(r:number,y:number,t:number):V3=>[Math.sin(t)*r,y,Math.cos(t)*r]
const lerp=(a:V3,b:V3,x:number):V3=>a.map((v,i)=>v+(b[i]-v)*x) as V3

// Original rivet and insulation pattern. X29 is a postflight exhibit.
function insulation(parent:T.Group,pad:boolean,low:boolean,base:number){
  const n=low?1024:2048
  const map=texture(n,n/4,g=>{
    g.scale(n/2048,n/2048)
    let seed=731
    const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const w=128,h=128
    for(let row=0;row<4;row++){
      for(let col=0;col<16;col++){
        const x=col*w,y=row*h,v=rnd()
        g.fillStyle=pad?'hsl('+(18+7*v)+' 25% '+(35+v*9)+'%)':'hsl(40 11% '+(91+v*5)+'%)'
        g.fillRect(x,y,w,h)
        g.lineWidth=pad?2.7:1.7
        g.strokeStyle=pad?'#d8996c':'#c5c3bb';g.strokeRect(x,y,w,h)
        for(let i=0;i<(pad?1050:265);i++){
          g.fillStyle=rnd()<.5?'#300a001a':'#ffffeb26'
          g.fillRect(x+rnd()*w,y+rnd()*h,rnd()*3+1,rnd()*6+1)
        }
        const rivet=(a:number,b:number)=>{
          g.fillStyle=pad?'#352921':'#a6a9aa'
          g.beginPath();g.arc(x+a,y+b,2,0,tau);g.fill()
          g.fillStyle=pad?'#d1a58d':'#f2f2f1'
          g.beginPath();g.arc(x+a,y+b-.57,1.3,0,tau);g.fill()
        }
        for(let k=0;k<10;k++){
          rivet(4,7+k*12);rivet(7+k*12,4)
          if(pad&&row===2)rivet(7+k*12,123)
        }
        if(pad&&row===3&&col%2===0)for(const j of [34,67,100]){
          g.fillStyle='#d0a580';g.beginPath();g.arc(x+74,y+j,6,0,tau);g.fill()
          g.fillStyle='#36251d';g.beginPath();g.arc(x+74,y+j,3,0,tau);g.fill()
        }
      }
    }
    if(!pad)for(const x of [0,512,1024,1536]){
      g.fillStyle='#f4f4ec'
      g.fillRect(x+112,303,288,122)
      g.font='bold 36px sans-serif';g.textAlign='center';g.fillStyle='#19243a'
      g.fillText('INDIA   भारत',x+256,378)
      for(const [k,c] of ['#e57b37','#fdfbf8','#168348'].entries()){
        g.fillStyle=c;g.fillRect(x+196,42+k*29,120,29)
      }
      g.fillStyle='#193760';g.beginPath();g.arc(x+256,85,11,0,tau);g.fill()
      g.strokeStyle='#9ba0a1';g.strokeRect(x+151,26,210,242)
      g.font='bold 24px sans-serif';g.fillText('TV-D1',x+256,231)
    }
  })
  const body=new T.Mesh(new T.CylinderGeometry(1.026,base,2.03,low?36:80,1,true),
    new T.MeshStandardMaterial({map,roughness:pad?.82:.59,metalness:pad?.19:.045}))
  body.position.y=1.355;body.castShadow=body.receiveShadow=!low
  parent.add(body)
}

function placard(parent:T.Group,title:string,flag:boolean,r:number,y:number,t:number,width:number,low:boolean){
  const map=texture(low?256:512,low?128:256,g=>{
    if(low)g.scale(.5,.5)
    let cy=130
    if(flag){
      const x=137
      for(const [i,c] of ['#f68b31','#ffffff','#108947'].entries()){
        g.fillStyle=c;g.fillRect(x,7+i*45,238,45)
      }
      g.strokeStyle='#182769'
      g.lineWidth=2
      g.beginPath();g.arc(256,74.5,20,0,tau);g.stroke()
      for(let k=0;k<24;k++){
        g.beginPath();g.moveTo(256,74.5);g.lineTo(256+20*Math.cos(k*tau/24),74.5+20*Math.sin(k*tau/24));g.stroke()
      }
      cy=207
    }
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#192239'
    g.font='700 '+(flag?65:106)+'px sans-serif'
    g.fillText(title,256,cy,482)
  })
  const f=new T.Mesh(new T.CylinderGeometry(r,r,width*.5,low?10:22,1,true,t-width/(2*r),width/r),
    new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.64}))
  f.position.y=y;f.receiveShadow=!low
  parent.add(f)
}

export function articles(pad:boolean,low:boolean){
  const white=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.06,side:T.DoubleSide})
  const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.67,side:T.DoubleSide})
  const char=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.02})
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:.63})
  const whole=new T.Group(),stage=new T.Group(),tower=new T.Group(),cm=new T.Group(),cap=new T.Group()
  const furniture=new T.Group()
  const n=low?24:56
  function shell(b:Batch,m:T.Material,c:number,coords:[number,number][]){
    const g=new T.LatheGeometry(coords.map(([y,r])=>new T.Vector2(r,y)),n)
    b.put(g,m,c,[0,0,0])
  }
  function band(b:Batch,r:number,y:number,width=.025,c=iron,m:T.Material=alloy){
    // Circumferential trim stays hollow throughout separation.
    b.put(new T.CylinderGeometry(r,r,width,n,1,true),m,c,[0,y,0])
  }
  function ring(b:Batch,r:number,y:number,rib=.014,c=stone){
    b.put(new T.TorusGeometry(r,rib,low?4:8,n),alloy,c,[0,y,0],new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
  }
  function port(b:Batch,r:number,y:number,t:number,w:number,h:number){
    for(const [depth,c,scale,surface] of [[.01,iron,1.1,alloy],[.022,stone,1,alloy],[.036,dark,.86,char],[.05,0x121924,.73,glass]] as const){
      const g=new T.CylinderGeometry(w*scale,w*scale,.023,low?16:36)
      g.rotateX(Math.PI*.5);g.scale(1,h/w,1)
      b.put(g,surface,c,p(r+depth,y,t),yaw(t))
    }
  }
  function row(b:Batch,r:number,y:number,count:number,depth=.024){
    for(let i=0;i<count;i++){
      const a=i*tau/count
      b.tile(alloy,i%3?iron:honey,p(r,y,a),[depth,depth,depth*.68],yaw(a))
    }
  }
  const size=pad?14:15.554
  const radius=pad?1.85:2.025
  const seam=pad?2.94:3.54
  const neck=pad?5.4:6.03
  const stock=pad?.399:.446
  const manifold=pad?8.85:9.17
  const exits:{node:T.Group,at:V3,axis:V3,diameter:number,since:number}[]=[]
  const sh=batch(tower,low)
  // The annulus remains open below when the module leaves.
  shell(sh,white,ivory,[[0,radius-.06],[.07,radius],[seam-.08,radius],[seam,radius-.015],
    [neck-.16,stock+.146],[neck-.06,stock+.1],[neck,stock+.07]])
  shell(sh,alloy,iron,[[0,radius-.06],[0,radius-.12],[seam-.1,radius-.14],[neck-.12,stock]])
  for(const h of [0.12,.29,seam-.05])band(sh,radius+.006,h,.022,stone)
  for(let i=1;i<4;i++){
    const u=i/4
    band(sh,T.MathUtils.lerp(radius,stock+.07,u)+.012,seam+u*(neck-seam),.018,stone)
  }
  band(sh,radius+.004,.086,.088,graphite)
  band(sh,radius+.014,.234,.075,0xb29d71)
  ring(sh,radius,.29,.022)
  row(sh,radius+.014,.113,low?28:80,.032)
  if(!low)row(sh,radius+.011,seam-.095,64,.022)
  shell(sh,white,pad?venetian:ivory,[[neck-.052,stock],[manifold+.3,stock]])
  band(sh,stock+.018,neck+.086,.14,pad?0x964339:stone)
  shell(sh,white,ivory,[[manifold-.16,stock+.02],[manifold+.74,stock+.012],
    [size-(pad?1.04:1.35),stock],[size-.63,stock*.72],[size-.18,.14],[size-.05,.091],[size,.022],[size,0]])
  for(const [i,h] of [manifold+.58,manifold+.7,size-2.67,size-1.63].entries()){
    band(sh,stock+.024,h,.032,i===2?iron:stone)
    if(!low)row(sh,stock+.027,h,16,.015)
  }
  band(sh,stock+.017,size-1.41,.035,graphite)
  const mark=pad?'PAT-01':'TV-D1'
  for(const a of [0,Math.PI]){
    port(sh,stock+.006,manifold+1.65,a,.107,.181)
    placard(tower,'INDIA',true,stock+.033,size-1.98,a,.63,low)
    placard(tower,mark,false,stock+.022,manifold+1.1,a,.42,low)
    placard(tower,mark,false,radius+.013,seam-1.19,a,.84,low)
    placard(tower,'भारत',true,radius+.014,seam-.64,a+.76,.99,low)
    if(pad)port(sh,radius,seam-.45,a,.217,.366)
    else{
      const y=seam-.58
      port(sh,radius,y,a,.212,.227)
      sh.tile(alloy,iron,p(radius+.016,y-.237,a),[.505,.516,.079],yaw(a))
      sh.tile(char,coal,p(radius+.058,y-.216,a),[.41,.466,.027],yaw(a))
      sh.tile(alloy,stone,p(radius+.084,y-.435,a),[.55,.081,.096],yaw(a))
      placard(tower,'भारत',true,radius+.018,seam-.026,a,.995,low)
    }
    sh.tube(alloy,iron,p(stock+.023,neck+.04,a+.66),p(stock+.023,size-1.46,a+.66),.018)
  }
  function outlet(b:Batch,from:V3,to:V3,dia:number,fb:number){
    const axis=new T.Vector3(...to).sub(new T.Vector3(...from)).normalize().toArray()
    b.tube(white,ivory,from,to,dia*.27,dia*.5,low?10:24)
    b.tube(alloy,iron,lerp(from,to,.89),lerp(from,to,.96),dia*.495,dia*.51,low?10:24)
    b.tube(char,coal,to,lerp(from,to,1.021),dia*.448,dia*.457,low?10:24)
    exits.push({node:tower,at:to,axis,diameter:dia,since:fb})
  }
  const grids:T.Group[]=[]
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    outlet(sh,p(.31,manifold+.68,a),p(1.035,manifold-.49,a),.455,0)
    const hemAngle=a+Math.PI*.5
    const root=radius-.397,exit=radius+.162
    const top=seam+.46,bottom=top-(exit-root)/Math.tan(31*Math.PI/180)
    outlet(sh,p(root,top,hemAngle),p(exit,bottom,hemAngle),.41,1)
    const side=a+Math.PI*.25
    const hinge=new T.Group()
    hinge.position.set(...p(radius+.048,.384,side));hinge.rotation.y=side
    tower.add(hinge)
    const grid=new T.Group()
    hinge.add(grid);grids.push(grid)
    const b=batch(grid,low)
    const w=pad?1.24:1.31,h=pad?1.49:1.76
    const color=pad?0x683533:graphite
    for(const x of [-w/2,w/2]){
      b.tile(alloy,color,[x,h/2,0],[.067,h,.177])
      b.tube(alloy,stone,[x-.082,0,0],[x+.082,0,0],.086)
      b.tube(alloy,iron,[x,0,-.07],[x,.3,-.091],.025)
    }
    for(const y of [0,h])b.tile(alloy,color,[0,y,0],[w,.071,.17])
    const step=w/(pad?4:5)
    for(const slope of [-1,1])for(let k=-4;k<11;k++){
      const b0=k*step
      const l=Math.max(-w*.5,slope>0?-b0:b0-h),r=Math.min(w*.5,slope>0?h-b0:b0)
      if(r-l<.025)continue
      const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),slope*Math.PI/4)
      b.tile(alloy,color,[(l+r)*.5,slope*(r+l)*.5+b0,0],[Math.SQRT2*(r-l),.029,.119],rot)
    }
    b.build()
    sh.tile(alloy,stone,p(radius+.056,.29,side),[w+.2,.22,.16],yaw(side))
    sh.tube(white,stone,p(radius+.007,.14,a+.33),p(radius+.007,seam-.1,a+.33),.011)
  }
  // H03, X26. Panel join strips continue over the shoulder but
  // stay clear of the lattice and the four exhaust apertures.
  for(let i=0;i<12;i++){
    const a=(i+.28)*tau/12
    sh.tube(alloy,stone,p(radius-.009,seam+.02,a),p(stock+.094,neck-.05,a),.013)
    if(!low)for(let k=0;k<7;k++){
      const y=seam+.05+k*.299
      const r=T.MathUtils.lerp(radius-.015,stock+.146,(y-seam)/(neck-seam-.16))
      sh.tile(alloy,iron,p(r+.008,y,a),[.016,.024,.014],yaw(a))
    }
  }
  for(const sign of [-1,1]){
    const side=sign*1.436
    sh.wire(white,0xdcded4,[p(radius+.023,.28,side),p(radius+.023,seam-.17,side),
      p(radius-.011,seam,side),p(stock+.127,neck-.079,side),p(stock+.046,neck+.09,side),
      p(stock+.03,manifold-.33,side)],.046)
    if(!pad)for(let j=0;j<5;j++){
      sh.tile(alloy,stone,p(radius+.076,.415+j*.53,side),[.21,.075,.041],yaw(side))
    }
  }
  if(!pad){
    band(sh,stock+.034,manifold+1.25,.047,iron)
    band(sh,stock+.027,neck+.11,.18,iron)
    shell(sh,char,coal,[[size-.26,.177],[size-.107,.119],[size+.001,.026],[size,0]])
    for(let i=0;i<8;i++){
      const a=i*tau/8
      sh.tile(alloy,graphite,p(.315,size-.58,a),[.055,.103,.064],yaw(a))
    }
  }
  sh.build()
  const m=batch(cm,low)
  const heat=pad?1.46:1.55
  shell(m,char,0x312828,[[0,0],[.02,.55],[.07,1.03],[.18,heat-.08],[.23,heat],[.32,heat]])
  insulation(cm,pad,low,heat)
  shell(m,alloy,0x33373b,[[2.38,1.01],[2.485,.988],[2.51,.91],[2.51,0]])
  band(m,heat+.009,.34,.062,iron)
  band(m,1.028,2.382,.04,iron)
  ring(m,heat-.053,.304,pad?.062:.129,pad?dark:0xff7029)
  for(let k=0;k<12;k++){
    const a=k*tau/12
    m.tube(alloy,iron,p(.874,2.5,a),p(.72,2.562,a),.043)
    m.tile(alloy,k%2?honey:iron,p(.64,2.517,a),[.163,.046,.245],yaw(a+.21))
    if(k%3===0){
      m.tube(alloy,stone,p(.856,2.38,a),p(.809,2.71,a),.11)
      m.tube(char,coal,p(.809,2.705,a),p(.807,2.72,a),.089)
    }
  }
  row(m,heat+.014,.29,low?24:84)
  // Central recovery attachment, four recessed canisters and harness.
  m.tube(alloy,graphite,[0,2.485,0],[0,2.566,0],.523,.476,n)
  ring(m,.43,2.568,.037,honey)
  for(let i=0;i<4;i++){
    const t=i*Math.PI*.5+.76
    const l=pad?.11:.17
    m.tube(alloy,stone,p(.673,2.45,t),p(.67,2.602,t),l,l*.81,low?12:24)
    m.tube(char,iron,p(.67,2.599,t),p(.67,2.612,t),l*.69,l*.69,low?10:22)
    m.wire(alloy,honey,[p(.79,2.437,t+.25),p(.741,2.561,t+.4),p(.517,2.565,t+.269)],.018)
  }
  if(!pad){
    m.tile(white,0xe45e1a,[0,2.62,.636],[.449,.25,.411])
    for(const i of [-1,1]){
      m.tile(white,0xf68a23,[i*.256,2.634,.639],[.128,.162,.402],yaw(.13*i))
      m.tube(alloy,iron,[i*.29,2.501,.852],[i*.201,2.779,.708],.041)
      m.tile(alloy,stone,[i*.203,2.789,.708],[.084,.07,.108])
    }
    ring(m,.349,2.703,.055,0xf47323)
    ring(m,.351,2.775,.022,honey)
  }
  m.build()
  const lid=batch(cap,low)
  const top=pad?2.74:2.97
  shell(lid,white,pad?stone:0xe76c29,[[2.39,1.021],[2.58,1.018],[top-.092,.785],[top-.03,.45],[top,0]])
  band(lid,1.03,2.424,.047,iron);row(lid,1.033,2.422,32);lid.build()
  if(!pad){
    const s=batch(stage,low)
    shell(s,white,ivory,[[1.63,1.012],[1.82,1.05],[16.8,1.05],[17.09,1.122],[18.51,1.996],[19.24,2.016],[19.4,1.94]])
    shell(s,alloy,iron,[[19.39,1.94],[19.31,1.85],[18.4,1.7],[17.1,.96],[17.1,0]])
    // Flared bell skirt, throat, jacket and the circular equipment bay.
    shell(s,alloy,0x84634b,[[0,.736],[.09,.736],[.35,.657],[.8,.487],[1.29,.252],[1.45,.184],[1.68,.303],[1.9,.33]])
    shell(s,char,dark,[[0,.717],[1.36,.166],[1.36,0]])
    ring(s,.73,.049,.034,honey)
    for(const y of [1.76,2.15,2.38,3.5,6.32,8.8,9.15,11.72,15.84,16.53,16.68]){
      band(s,1.057,y,.023,0x8f938f)
      if(y===2.15||y===8.8||y===16.53)row(s,1.063,y+.06,low?24:58,.028)
    }
    for(const a of [.25,2.53,4.15]){
      s.wire(alloy,stone,[p(1.036,3.46,a),p(1.172,3.64,a),p(1.121,7.61,a),
        p(1.121,13.1,a),p(1.178,16.99,a),p(1.958,18.43,a)],.042)
      for(let i=0;i<18;i++){
        const y=3.7+i*.728
        s.tile(alloy,i%2?iron:honey,p(1.124,y,a),[.147,.046,.081],yaw(a))
      }
    }
    for(const y of [18.56,19.22])band(s,2.022,y,.041,0xb7ae98)
    band(s,2.004,19.33,.052,0x473b33)
    for(let k=0;k<4;k++){
      const a=k*tau/4+.7854
      s.tube(alloy,stone,p(.93,.98,a),p(.893,2.3,a),.068)
      s.tube(alloy,iron,p(.87,1.93,a),p(.385,1.45,a),.08)
      s.wire(alloy,honey,[p(.92,1.74,a+.16),p(.89,1.1,a+.16),p(.56,.7,a+.28)],.034)
      s.tile(white,0xe9ebe5,p(1.079,9.26,a),[.13,13.25,.091],yaw(a))
      for(const h of [3.1,4.8,7.6,8.67,9.17,12.8,14.98,15.64])s.tile(alloy,iron,p(1.132,h,a),[.171,.06,.023],yaw(a))
      s.tile(white,0xe3e4df,p(1.162,2.49,a+.37),[.65,1.37,.21],yaw(a+.37))
      s.tile(white,stone,p(1.318,2.25,a+.37),[.545,.665,.196],yaw(a+.37))
      s.tile(alloy,dark,p(1.426,2.22,a+.37),[.38,.112,.028],yaw(a+.37))
      if(k%2===0){
        const side=a-.7854
        placard(stage,'भारत',true,1.062,14.89,side,.883,low)
        placard(stage,'TV-D1',false,1.069,5.88,side,.88,low)
        for(const [j,letter] of [...'INDIA'].entries())placard(stage,letter,false,1.064,13.62-.81*j,side,1.411,low)
        for(let k=0;k<4;k++)s.tile(white,k%2===0?0xdb5d36:0xe7ece4,p(1.058,7.77-k*.16,side),[.29,.156,.017],yaw(side))
      }
    }
    row(s,2.031,19.213,low?32:72,.04)
    s.build()
    exits.push({node:stage,at:[0,.09,0],axis:[0,-1,0],diameter:1.46,since:-1})
  }
  const stand=batch(furniture,low)
  if(pad){
    // Historical short cylindrical stand, distinct from either orbital pad.
    stand.tube(char,0x96938e,[0,-8,0],[0,-1.48,0],6.8,6.8,n)
    stand.tube(white,0x597987,[0,-1.52,0],[0,-.04,0],2.02,2.02,n)
    for(const h of [-1.48,-.82,-.18,-.037])band(stand,2.057,h,.077,stone)
    for(let i=0;i<16;i++){
      const a=i*tau/16
      stand.tube(alloy,stone,p(2.037,-1.48,a),p(2.037,-.06,a),.025)
      stand.tile(alloy,iron,p(1.778,-.04,a),[.333,.081,.635],yaw(a))
    }
    for(const sign of [-1,1]){
      const x=sign*4.2
      stand.tile(white,stone,[x,-1.47,.3],[1.68,.16,2.1])
      stand.tile(alloy,iron,[x,-1.12,.3],[1.24,.49,.77])
      for(let i=0;i<6;i++)stand.tile(alloy,graphite,[x,-1.31+i*.065,.71],[1.07,.037,.04])
      stand.wire(char,dark,[[x,-1.03,.86],[x*.7,-1.32,1.5],[x*.17,-1.3,2.07]],.048)
    }
  }else{
    const deck=new T.RingGeometry(1.47,3.46,n)
    deck.rotateX(-Math.PI/2)
    stand.put(deck,white,0x538053,[0,-.112,0])
    for(let i=0;i<24;i++){
      const a=i*tau/24
      stand.tile(alloy,0xb75332,p(3.47,-.142,a),[.933,.098,.114],yaw(a))
      stand.tube(alloy,0xba653c,p(2.317,-.45,a),p(2.317,.121,a),.035)
      stand.tube(alloy,stone,p(2.317,.127,a),p(2.317,.127,a+tau/24),.024)
      stand.tube(alloy,0xba6036,p(1.78,-.341,a),p(1.768,.45,a),.061)
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8
      stand.tile(alloy,0x774e42,p(1.75,-.235,a),[.36,.468,.58],yaw(a))
      stand.tube(alloy,0xb55342,p(1.8,-.055,a),p(1.25,1.77,a),.098)
      stand.tube(alloy,0xc9946b,p(1.83,.04,a),p(1.091,1.213,a),.05)
      stand.tube(alloy,stone,p(1.36,1.462,a),p(1.04,1.76,a),.072)
    }
  }
  stand.build()
  whole.add(stage,tower,cm,cap)
  const position=new T.Vector3()
  function place(s:State,project:(v:V3)=>T.Vector3,rotation:(q:State['q'])=>T.Quaternion){
    const height=s.year===2018||s.escapeTick>=0?0:19.4
    const q=rotation(s.q)
    const unit=(part:T.Group,kind:'tower'|'stage'|'cover',attached:boolean,base:number)=>{
      const piece=s.debris.find(d=>d.part===kind)
      part.visible=attached||!!piece
      if(piece){
        part.quaternion.copy(rotation(piece.q))
        part.position.copy(project(piece.r)).sub(position.set(0,piece.centre,0).applyQuaternion(part.quaternion))
      }else{
        part.quaternion.copy(q)
        part.position.set(0,base-s.centre,0).applyQuaternion(q)
      }
    }
    unit(stage,'stage',!pad&&s.escapeTick<0,0)
    unit(tower,'tower',s.freeTick<0,height)
    unit(cap,'cover',!s.log.some(e=>e.name==='cover away'),height)
    cm.quaternion.copy(q)
    cm.position.set(0,height-s.centre,0).applyQuaternion(q)
    for(const fin of grids)fin.rotation.x=s.grid*Math.PI*.5
    whole.updateMatrixWorld(true)
  }
  return {whole,stage,tower,cm,cap,grids,place,furniture,exits}
}
export type TestVehicle=ReturnType<typeof articles>
