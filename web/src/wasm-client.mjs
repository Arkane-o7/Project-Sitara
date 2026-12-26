// Save records can be much larger than the WASM stack. cwrap's 'string'
// arguments use temporary stack space. Pass an explicit heap pointer instead.
export function client(core) {
  const request=core.cwrap('pilot_request','string',['number','number'])
  const handle=core.cwrap('pilot_new','number',[])()
  if(!handle)throw Error('Unable to create a mission')
  let closed=false
  return {
    send(line) {
      if(closed)throw Error('Mission closed')
      if(line.length>16777300 || !/^[ -~]+$/.test(line))throw Error('Invalid recording or command')
      const data=core.stringToNewUTF8(line)
      if(!data)throw Error('Unable to allocate mission input')
      try {
        const json=request(handle,data)
        if(!json)throw Error('No simulation response')
        return json
      } finally {core._free(data)}
    },
    close() {
      if(!closed)core.cwrap('pilot_delete',null,['number'])(handle)
      closed=true
    }
  }
}
