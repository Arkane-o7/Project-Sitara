// Unattended browser checks use an isolated profile and never need audible output.
// Defer before the suite sets up test data and recheck just before Chrome starts.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

function checkQuietHours(){
  const script=fileURLToPath(new URL('../../tools/quiet.py',import.meta.url))
  const windows=process.platform==='win32'
  const check=(cmd,...prefix)=>spawnSync(cmd,[...prefix,script,'--check'],{stdio:'inherit'})
  let result=windows?check('py','-3'):check('python3')
  if(windows&&result.error?.code==='ENOENT')result=check('python')
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status??1)
}
checkQuietHours()

export async function openBrowser(){
  const {chromium}=await import('playwright')
  checkQuietHours()
  return chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
}
