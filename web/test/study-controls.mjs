// Exercise the installed Three camera and its real distance limits without a renderer.
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {studyLook} from '../src/study-look.ts'
const camera=new PerspectiveCamera(35,16/9,.01,650)
camera.position.set(0,0,50)
const controls=new OrbitControls(camera,null)
controls.minDistance=.2
controls.maxDistance=480
controls.zoomSpeed=.91
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
studyLook(controls,0,0,1/1.16)
near(controls.getDistance(),50/1.16)
studyLook(controls,0,0,1.16)
near(controls.getDistance(),50)
studyLook(controls,24,0,1)
near(controls.getAzimuthalAngle(),-.12)
studyLook(controls,0,24,1)
near(controls.getPolarAngle(),Math.PI/2-.12)
for(const direction of [1,-1]) {
  for(let i=0;i<160;i++)studyLook(controls,0,0,Math.exp(direction*.07))
  near(controls.getDistance(),direction>0?480:.2)
}
console.log('Actual inspection camera rotates and zooms in both directions with distance limits')
