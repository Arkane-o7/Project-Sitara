// Change the presentation name independently of the file and protocol IDs.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {publicTitle} from '../vite.config.js'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const ini=read('../../desktop/Config/DefaultGame.ini')
const name=publicTitle(ini)
for(const [file,num] of [['flight',3],['index',2]]){
  const html=read('../'+file+'.html')
  const built=read('../dist/'+file+'.html')
  assert.equal(built.split(name).length-1,num)
  const alternate=publicTitle(ini.replace('ProjectName='+name,'ProjectName=A & B'))
  assert.equal(alternate,'A &amp; B')
  assert.equal(html.replaceAll('__PUBLIC_TITLE__',alternate).split(alternate).length-1,num)
  assert.ok(!built.includes('__PUBLIC_TITLE__'))
}
assert.throws(()=>publicTitle(''))
console.log('Both built pages use the configured title. Alternate name and markup escaping passed.')
