// Fail before launching Chrome if a film run points at the authoring site.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

export function checkCapture(){
  const here=fileURLToPath(new URL('../../tools/quiet.py',import.meta.url))
  const shared=fileURLToPath(new URL('../../../../tools/quiet.py',import.meta.url))
  const test=path=>execFileSync(process.platform==='win32'?'py':'python3',
    [...(process.platform==='win32'?['-3']:[]),path,'--check'],{stdio:'inherit'})
  test(here)
  if(/[/\\]\.local[/\\][^/\\]+[/\\]tools[/\\]quiet\.py$/.test(here)&&existsSync(shared))test(shared)
}

export async function publicReel(base){
  checkCapture()
  assert.match(base,/^http:\/\/127\.0\.0\.1:[0-9]+$/)
  const get=async file=>{
    const res=await fetch(base+'/'+file,{redirect:'error',signal:AbortSignal.timeout(15000)})
    assert.equal(res.status,200,file)
    return res
  }
  const credits=await (await get('credits.csv')).text()
  assert.match(credits,/^asset_id,revision,/)
  assert.match(credits,/^LV,/m)
  assert.doesNotMatch(credits,/^(LV\.mark|SKY\.places),/m,'Use a public package')
  for(const name of ['vehicle.glb','vehicle-low.glb']){
    const data=Buffer.from(await (await get(name)).arrayBuffer())
    assert.equal(data.toString('ascii',0,4),'glTF')
    assert.equal(data.readUInt32LE(8),data.length)
    assert.equal(data.toString('ascii',16,20),'JSON')
    const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
    assert.ok(gltf.materials.length>0)
    for(const mat of gltf.materials)assert.doesNotMatch(mat.name??'',/^finish\.isro_/i,'Remove restricted livery')
  }
  return base
}
