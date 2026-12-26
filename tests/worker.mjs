// Drive the production WASM entry points with the native probe's line protocol.
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {client} from '../web/src/wasm-client.mjs'
const {default:load}=await import(pathToFileURL(process.argv[2]).href)
const module=await load()
const mission=client(module)
try {
  for await (const command of createInterface({input:process.stdin})) {
    console.log(mission.send(command))
  }
} finally {
  mission.close()
}
