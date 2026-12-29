import type {Sink} from './zip'

export async function handle(folder:FileSystemDirectoryHandle,name:string):Promise<Sink>{
  const file=await folder.getFileHandle(name,{create:true})
  const exclusive=file as FileSystemFileHandle & {createSyncAccessHandle?:()=>Promise<Sink>}
  if(!exclusive.createSyncAccessHandle)throw Error('Offline renders need file access in a browser worker. Try a current browser on localhost.')
  return exclusive.createSyncAccessHandle()
}
