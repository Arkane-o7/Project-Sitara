import * as T from 'three/webgpu'
import {steelwork,type Shop} from './steelwork'
import {dice} from './hall-surfaces'

export const steel=0x435663,blue=0x155382,ink=0x182738,rail=0xcc472f,signal=0xe19918,pale=0xc0c7be

function tug(s:Shop,x:number,z:number,side:number,tow:boolean){
  const {plate,lit,tube}=s
  plate(ink,x,.33,z,1.55,.23,3.05)
  plate(side>0?signal:0xf0c14a,x,.63,z,1.68,.6,3.34)
  plate(steel,x,.93,z,1.7,.07,3.38)
  plate(pale,x,1.37,z+.64*side,1.42,1.1,1.37)
  plate(0x274356,x,1.52,z+.64*side,1.48,.65,1.4)
  plate(pale,x,1.89,z+.64*side,1.6,.12,1.5)
  lit(0xff9331,x,2.05,z+.7*side,.16,.22,.16)
  for(const sign of [-1,1]){
    plate(pale,x+sign*.73,1.52,z+1.32*side,.09,.7,.09)
    lit(0xffe7bb,x+.59*sign,.69,z+1.68*side,.26,.16,.05)
    for(const f of [-1,1]){
      tube(0x20262a,[x+sign*.67,.36,z+f*1.05],[x+sign*.93,.36,z+f*1.05],.72)
      tube(steel,[x+sign*.93,.36,z+f*1.05],[x+sign*.96,.36,z+f*1.05],.42)
    }
  }
  if(!tow)return
  plate(steel,x,.3,z-side*2.12,.12,.12,1.35)
  z-=side*5
  plate(steel,x,.46,z,2.2,.32,4.8)
  plate(signal,x,.64,z,2.25,.11,4.9)
  for(const sign of [-1,1]){
    for(const f of [-1,1]){
      tube(ink,[x+sign*.82,.28,z+f*1.65],[x+sign*1.15,.28,z+f*1.65],.56)
      plate(signal,x+sign*.76,1.03,z+f*1.44,.3,.75,.3)
    }
  }
  tube(0xdddedb,[x,1.58,z-2.22],[x,1.58,z+2.22],1.74)
  tube(steel,[x,1.58,z-2.24],[x,1.58,z+2.24],1.13)
  for(const sign of [-1,1])tube(rail,[x,1.58,z+sign*1.58],[x,1.58,z+sign*1.68],1.77)
}

export function fieldGear(low:boolean){
  const group=new T.Group()
  const shop=steelwork(group)
  const {plate,lit,strut,tube}=shop
  const rand=dice(997)
  for(const side of [1,-1]){
    tug(shop,side*11.4,-16*side,side,true)
    tug(shop,side*16,side*5,-side,false)
    for(let i=-3;i<=3;i++){
      const z=i*8,x=side*(15+rand()*3)
      const h=1.5+rand()*.8
      plate(ink,x,.13,z,2.2,.25,3.1)
      plate(i%2?0x798d95:blue,x,h*.5+.22,z,2.1,h,3)
      plate(steel,x,h+.3,z,2.17,.16,3.1)
      for(let j=-1;j<=1;j++){
        plate(0x9caaaf,x-side*1.06,h*.5+.18,z+.92*j,.11,h-.22,.86)
        plate(ink,x-side*1.14,h*.5+.18,z+.92*j,.06,.32,.33)
        lit(0xabffa3,x-side*1.18,h*.5+.24,z+.92*j,.03,.12,.22)
      }
      if(low||i%2===0)continue
      for(let j=0;j<6;j++)plate(0xc4a780,x-side*2.7,.42+.8*Math.floor(j/2),z+j%2*1.5,1.2,.77,1.42)
    }
    // Wheeled maintenance platform and crossed lift arms.
    const x=side*10,z=side*4.8
    plate(blue,x,.43,z,1.72,.55,3.38)
    for(const f of [-1,1])for(const t of [-1,1]){
      const xx=x+f*.74
      tube(ink,[xx-.18,.3,z+t*1.32],[xx+.18,.3,z+t*1.32],.59)
      for(let i=0;i<3;i++)
        strut(signal,[xx,.74+i*.86,z+t*1.25],[xx,1.6+i*.86,z-t*1.25],.11,.12)
      plate(signal,xx,3.91,z+1.52*t,.075,1.17,.075)
      plate(signal,xx,t===1?4.5:4,z,.07,.07,3.1)
      plate(signal,x,t===1?4.5:4,z+f*1.52,1.53,.07,.07)
    }
    plate(steel,x,3.32,z,1.76,.23,3.23)
    for(let i=0;i<5;i++){
      const x=side*(8.5+rand()*.2),z=(i*2.6+7)*side
      plate(ink,x,.035,z,.5,.07,.5)
      tube(0xed6028,[x,.05,z],[x,.54,z],.22)
      tube(0xf2f1d3,[x,.36,z],[x,.47,z],.23)
    }
  }
  shop.finish()
  return group
}

export function overhead(low:boolean){
  const group=new T.Group()
  const {plate,lit,strut,tube,finish}=steelwork(group)
  for(let x=-21;x<=21;x+=3){
    plate(steel,x,2,0,.4,.7,6.8)
    for(const f of [1,-1]){
      plate(signal,x,1.22,f*2.4,.066,1.33,.066)
      if(x<21){
        plate(signal,x+1.5,1.84,f*2.4,3,.082,.08)
        strut(0xce7e13,[x,-.9,f*2.14],[x+2.8,.38,f*2.14],.21,.18)
      }
    }
  }
  for(const f of [1,-1]){
    plate(0xbf7610,0,-.33,f*2,46,1.8,.6)
    for(const y of [.56,-1.22])plate(signal,0,y,f*2,46,.18,.86)
    for(const x of [-19,-8,8,19]){
      plate(ink,x,-1.4,f*2,2.61,.23,.52)
      lit(0xfff4d4,x,-1.53,f*2,2.45,.16,.44)
    }
  }
  // Park the trolley away from the build axis.
  plate(steel,-9,1.3,0,4.2,1.3,5.5)
  for(const f of [-1,1]){
    for(let i=0;i<(low?1:3);i++){
      tube(ink,[-9+f*.95,.6,i*.18],[-9+f*.5,-7,i*.18],.06)
    }
    tube(signal,[-9+f*.81,-7,-.35],[-9+f*.81,-7,.55],1.08)
  }
  plate(signal,-9,-7.3,0,2.21,1.21,1.14)
  for(let i=0;i<4;i++)strut(ink,[-10.03+i*.54,-7.83,.58],[-9.66+i*.54,-6.75,.58],.25,.055)
  tube(steel,[-9,-7.84,0],[-9,-8.4,0],.27)
  for(let i=0;i<10;i++){
    const point=(a:number):[number,number,number]=>[-9+.42*Math.sin(a),-8.8+.42*Math.cos(a),0]
    tube(ink,point(i*.49),point((i+1)*.49),.18)
  }
  finish()
  return group
}
