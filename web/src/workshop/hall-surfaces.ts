import * as T from 'three/webgpu'
import {texture} from './parts'

// All lettering and surfaces are drawn locally. The hall is a fictional
// workshop. It has no bearing on the launch solution or weather.
export function dice(seed:number){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

export function shopFloor(low:boolean){
  const n=low?1024:2048
  const map=texture(n,n,g=>{
    const rand=dice(4719)
    g.scale(n/80,n/80)
    g.translate(40,40)
    g.fillStyle='#454e51'
    g.fillRect(-40,-40,80,80)
    // Individual concrete pours, expansion joints and saw cuts.
    for(let i=-40;i<40;i+=4)for(let j=-40;j<40;j+=4){
      const v=99+Math.round(rand()*7)
      g.fillStyle='rgb('+v+','+(v+11)+','+(v+14)+')'
      g.fillRect(i+.02,j+.02,3.96,3.96)
      g.fillStyle='#b5bdba5e'
      g.fillRect(i+.04,j+.04,3.9,.03)
    }
    for(const x of [-1,1]){
      g.save()
      g.scale(x,1)
      g.fillStyle='#38484c'
      g.fillRect(15,-36,9,72)
      g.fillStyle='#cc9032'
      g.fillRect(14.8,-36,.18,72)
      g.fillStyle='#bcc3b9'
      g.fillRect(14.55,-36,.07,72)
      for(let j=-36;j<36;j+=6){
        g.fillRect(15,j,5,.095)
        g.fillRect(11,j,.08,3.7)
        g.fillRect(10.3,j+1,.7,.12)
      }
      g.fillStyle='#283436'
      g.fillRect(6.65,-40,.7,80)
      for(let k=-40;k<40;k+=.4){
        g.fillStyle='#666867'
        g.fillRect(6.68,k,.64,.16)
      }
      for(const offset of [6.91,7.14]){
        g.fillStyle='#181e24'
        g.fillRect(offset,-40,.1,80)
        g.fillStyle='#abb3b5'
        g.fillRect(offset+.05,-40,.06,80)
      }
      g.fillStyle='#face59'
      g.fillRect(7.55,-40,.13,80)
      g.restore()
    }
    // A shaft of light cuts across the apron through the open leaf.
    const light=g.createLinearGradient(0,-35,-11,12)
    light.addColorStop(0,'#f8f1dcde')
    light.addColorStop(.7,'#d1e2e86d')
    light.addColorStop(1,'#c6d4e609')
    g.fillStyle=light
    g.beginPath()
    g.moveTo(-12,-36);g.lineTo(12,-36);g.lineTo(-5,13);g.lineTo(-29,13)
    g.fill()
    const occlusion=g.createRadialGradient(0,0,8,0,0,36)
    occlusion.addColorStop(0,'#24354300')
    occlusion.addColorStop(.58,'#0b172c37')
    occlusion.addColorStop(1,'#071520ce')
    g.fillStyle=occlusion
    g.fillRect(-40,-40,80,80)
    for(const side of [-1,1]){
      g.save()
      g.rotate(side*Math.PI/2)
      g.fillStyle='#dbe2d4a5'
      g.font='bold 2.5px Arial'
      g.textAlign='center'
      g.fillText('01',0,13.7)
      g.fillRect(-4,12.8,1.8,.18)
      g.fillRect(2.2,12.8,1.8,.18)
      g.restore()
    }
    // Ambient contact under parked vehicles and service lockers. Direct
    // light on the ship is dynamic on the high tier.
    for(const sign of [-1,1]){
      const occlude=(x:number,z:number,w:number,h:number)=>{
        g.save()
        g.translate(sign*x,sign*z)
        g.scale(w,h)
        const fall=g.createRadialGradient(0,0,.18,0,0,1)
        fall.addColorStop(0,'#010d1999')
        fall.addColorStop(.52,'#03112070')
        fall.addColorStop(1,'#07162500')
        g.fillStyle=fall
        g.fillRect(-1,-1,2,2)
        g.restore()
      }
      occlude(11.4,-16,1.85,2.8)
      occlude(11.4,-21,2.2,3.7)
      occlude(16,5,1.83,2.81)
      occlude(10,4.8,1.72,3.17)
      for(let i=-3;i<=3;i++)occlude(16.3,i*8,3.25,3.58)
      for(let i=0;i<5;i++)occlude(8.6,i*2.6+7,.53,.45)
    }
    for(let i=0;i<2200;i++){
      g.fillStyle=rand()<.48?'#1a272b21':'#e3eff313'
      g.fillRect(rand()*50-25,rand()*68-34,.03+rand()*.06,.03+rand()*.7)
    }
    const pixels=g.getImageData(0,0,n,n)
    for(let i=0;i<pixels.data.length;i+=4){
      const v=(rand()-.5)*11
      for(let j=0;j<3;j++)pixels.data[i+j]+=v
    }
    g.putImageData(pixels,0,0)
  })
  map.anisotropy=low?2:8
  return map
}

export function turntable(low:boolean){
  const n=low?512:1024
  return texture(n,n,g=>{
    g.scale(n/1024,n/1024)
    g.translate(512,512)
    g.fillStyle='#394247'
    g.fillRect(-512,-512,1024,1024)
    const ring=(r:number,w:number,c:string)=>{
      g.strokeStyle=c
      g.lineWidth=w
      g.beginPath()
      g.arc(0,0,r,0,2*Math.PI)
      g.stroke()
    }
    for(let i=0;i<24;i++){
      g.rotate(Math.PI/12)
      g.fillStyle=i%2?'#636f75':'#687579'
      g.beginPath();g.arc(0,0,453,0,Math.PI/12);g.lineTo(0,0);g.fill()
      g.fillStyle='#333e48'
      g.fillRect(0,0,2,493)
      for(const z of [14,99])for(const x of [337,423]){
        g.beginPath();g.arc(x,z,4,0,2*Math.PI);g.fill()
      }
    }
    ring(468,27,'#182633')
    ring(496,5,'#98abb0')
    ring(453,3,'#abb6bc')
    ring(423,2,'#acb6bc')
    ring(387,5,'#d5dbd3')
    ring(365,2,'#dfd7bb')
    ring(318,9,'#293744')
    ring(310,4,'#aab6ba')
    ring(203,5,'#b8c4c8')
    ring(156,4,'#b5bfc2')
    for(let i=0;i<120;i++){
      g.rotate(Math.PI/60)
      g.fillStyle='#ffbb40'
      g.beginPath()
      g.moveTo(-6,481);g.lineTo(7,481);g.lineTo(17,456);g.lineTo(4,456);g.fill()
      g.fillStyle=i%5?'#a1abb0':'#ffe197'
      g.fillRect(-1.5,389,3,i%5?7:21)
    }
    g.fillStyle='#1a2939'
    g.beginPath();g.arc(0,0,150,0,Math.PI*2);g.fill()
    for(let i=0;i<42;i++){
      g.fillStyle='#2d3c44'
      g.fillRect(-146,-145+i*7,292,3)
    }
    const shadow=g.createRadialGradient(0,0,85,0,0,318)
    shadow.addColorStop(0,'#06101cda')
    shadow.addColorStop(1,'#0c172200')
    g.fillStyle=shadow
    g.fillRect(-350,-350,700,700)
  })
}

export function outsideSky(low:boolean){
  // Equirectangular sky with a seeded broken cloud band. Keep depth
  // in the real apron, trees and sheds outside the open door.
  const w=low?1024:2048,h=w/2
  const map=texture(w,h,g=>{
    g.scale(w/2048,h/1024)
    const sky=g.createLinearGradient(0,0,0,540)
    for(const [stop,c] of [[0,'#204471'],[.55,'#4987c2'],[.78,'#639ed0'],[.94,'#add4ee'],[1,'#d6ddda']] as const)
      sky.addColorStop(stop,c)
    g.fillStyle=sky;g.fillRect(0,0,2048,1024)
    const rand=dice(1537)
    for(let i=0;i<25;i++){
      const x=i<7?1510+(i-3)*43:rand()*2048,y=414+rand()*91
      const size=9+rand()*26
      for(let j=0;j<52;j++){
        const dx=(rand()-.5)*5.7
        const r=size*(1-.16*Math.abs(dx))*(.3+.85*rand())
        const xx=x+size*dx,yy=y-r*(.9+rand()*.85)
        const shade=g.createRadialGradient(xx,yy,0,xx,yy,r)
        shade.addColorStop(0,'#ffffff65')
        shade.addColorStop(.62,'#f9faf954')
        shade.addColorStop(1,'#f1f7ff00')
        g.fillStyle=shade
        g.fillRect(xx-r,yy-r,2*r,2*r)
      }
    }
  })
  const sky=new T.Mesh(new T.SphereGeometry(880,40,22),new T.MeshBasicMaterial({map,side:T.BackSide,depthWrite:false,toneMapped:false}))
  sky.renderOrder=-100
  return sky
}

export function treesOutside(low:boolean){
  const rand=dice(201124)
  const n=low?256:512
  const map=texture(n,n,g=>{
    g.scale(n/512,n/512)
    g.fillStyle='#666456';g.fillRect(245,239,21,273)
    // Clusters have a darker lower canopy and broken sunlit tips.
    for(let level=0;level<3;level++)for(let i=0;i<68;i++){
      const x=(rand()-.5)*(421-level*80)
      const y=204+rand()*(140-level*32)+Math.abs(x)*.27-level*65
      const r=19+rand()*40
      const hue=80+rand()*33
      const tint=23+level*4+rand()*6
      g.fillStyle='hsl('+hue+',20%,'+tint+'%)'
      g.beginPath();g.arc(x+256,y,r*.77,0,Math.PI*2);g.fill()
      for(let j=0;j<64;j++){
        const a=rand()*Math.PI*2,d=r*Math.sqrt(rand())
        g.fillStyle='hsl('+hue+',24%,'+(tint-Math.cos(a)*6+rand()*4)+'%)'
        g.beginPath();g.arc(x+256+Math.sin(a)*d,y-d*Math.cos(a),1+rand()*7,0,Math.PI*2);g.fill()
      }
    }
  })
  const material=new T.MeshBasicMaterial({map,alphaTest:.4,toneMapped:false,side:T.DoubleSide})
  const trees=new T.InstancedMesh(new T.PlaneGeometry(),material,low?330:760)
  for(let i=0;i<trees.count;i++){
    const x=(rand()-.5)*420,z=-124-rand()*174-(Math.abs(x)<18?159:0)
    const r=7+rand()*9
    trees.setMatrixAt(i,new T.Matrix4().makeScale(r*1.29,r,r).setPosition(x,r*.43,z))
    const tint=.69+rand()*.53
    trees.setColorAt(i,new T.Color(tint,tint,tint))
  }
  return trees
}
