import assert from 'node:assert/strict'
import {keyboardDefaults,assign,decodeKey,studyRangeExit,instruction,readKeys,writeKeys,hint,shortcutList,guardHold,groups} from '../src/keyboard.ts'

let prefs=keyboardDefaults()
const input=(key,options={})=>decodeKey({key,...options},prefs)
for(let i=0;i<26;i++){
  const letter=String.fromCharCode(65+i)
  assert.equal(input(letter),letter.toLowerCase())
}
assert.equal(groups.flatMap(g=>g.actions).length,26)
for(const flag of ['ctrlKey','metaKey','altKey','isComposing','defaultPrevented']){
  for(const key of ['w','m','Enter','F5','F8','ArrowLeft','+'])assert.equal(input(key,{[flag]:true}),null)
}
for(const tagName of ['INPUT','SELECT','TEXTAREA']){
  for(const key of ['w','m','k','1','F8','Enter',' ','ArrowLeft'])
    assert.equal(input(key,{target:{tagName}}),null)
}
assert.equal(input('A',{target:{isContentEditable:true}}),null)
assert.equal(input('W',{shiftKey:true}),'w')
assert.equal(input('F8'),'f8')
assert.equal(input('Enter'),'enter')
for(const key of ['Enter',' ','F5','F8','Escape']){
  let prevented=false
  const event={key,repeat:true,target:{tagName:'BUTTON'},preventDefault:()=>{prevented=true}}
  guardHold({...event,repeat:false})
  assert.equal(prevented,false)
  guardHold(event)
  assert.equal(prevented,true)
}
let reload=false
guardHold({key:'F5',target:{tagName:'INPUT'},preventDefault:()=>{reload=true}})
assert.ok(reload,'an ignored F5 on a range must not reload the whole flight')
const range=(key,options={})=>studyRangeExit({key,target:{tagName:'INPUT',type:'range'},...options},prefs)
assert.equal(range('I'),'i')
assert.equal(range('Escape'),'escape')
for(const key of ['ArrowRight','PageDown','Home','s','Enter',' '])assert.equal(range(key),null)
for(const flag of ['ctrlKey','metaKey','altKey','isComposing','defaultPrevented'])
  assert.equal(range('i',{[flag]:true}),null)
assert.equal(range('I',{target:{tagName:'INPUT',type:'text'}}),null)
assert.equal(range('Escape',{target:{tagName:'SELECT'}}),null)
const original=prefs
prefs=assign(prefs,'forward','i')
assert.equal(input('I'),'w')
assert.equal(range('I'),null)
assert.equal(range('W'),'i')
assert.equal(input('w'),'i')
assert.equal(input('I',{target:{tagName:'SELECT'}}),null)
assert.equal(original.keys.forward,'w')
assert.equal(hint('W/S move · I inspects. At T+60. GO and ISRO. F7.',prefs),'I/S move · W inspects. At T+60. GO and ISRO. F7.')
assert.equal(shortcutList('I Escape F4 W ArrowUp',prefs),'W Escape F4 I ArrowUp')
prefs=assign(prefs,'left','k')
assert.equal(input('K'),'a')
assert.equal(input('a'),'k')
assert.equal(assign(prefs,'left','Escape'),prefs)
const mem=new Map()
const store={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)}
assert.ok(writeKeys(prefs,store))
assert.deepEqual(readKeys(store),prefs)
prefs={...prefs,letters:false}
assert.equal(input('i'),null)
assert.equal(range('W'),null)
assert.equal(range('Escape'),'escape')
assert.equal(input('M'),null)
assert.equal(input('ArrowUp'),'arrowup')
assert.match(instruction('pad','Hold W or the ↑ button to walk.',{...prefs,tap:true}),/^Tap ↑ to walk/)
assert.match(instruction('pad','Hold W or the ↑ button to walk.',{...prefs,tap:true,letters:true}),/^Tap I or ↑ to walk/)
assert.equal(shortcutList('I Escape F4 W',prefs),'Escape F4')
assert.equal(hint('Cabin · Q',prefs),'Cabin')
assert.equal(instruction('pad','Hold W or the ↑ button to walk.',prefs),'Hold the ↑ button to walk.')
assert.equal(instruction('pad','Select the unrestrained seat with Q.',prefs),'Use Next seat to find the unrestrained crew member.')
assert.equal(instruction('ascent','T+45.0 N · B',original),'T+45.0 N · B')
for(const name of Object.keys(original.keys)){
  const other=assign(original,name,'b')
  for(const [k,v] of Object.entries(other.keys)){
    assert.equal(decodeKey({key:v},other),original.keys[k])
    assert.equal(hint('Press '+original.keys[k].toUpperCase()+'.',other),'Press '+v.toUpperCase()+'.')
  }
}
for(const bad of ['{','null','[]',JSON.stringify({...prefs,letters:'false'}),
  JSON.stringify({...prefs,keys:{}}),JSON.stringify({...prefs,keys:{...prefs.keys,left:prefs.keys.forward}})]){
  assert.deepEqual(readKeys({getItem:()=>bad}),keyboardDefaults())
}
const disabled={getItem(){throw Error()},setItem(){throw Error()}}
assert.deepEqual(readKeys(disabled),keyboardDefaults())
assert.equal(writeKeys(prefs,disabled),false)
console.log('26 actions, modifier and focus guards, held commands, swaps, hints and storage passed')
