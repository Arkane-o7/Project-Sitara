import check from 'node:assert/strict'

// Keep the native tap path for an aria-disabled button. The user should
// still get an explanation of the lock without changing simulation state.
export async function tryBlocked(page,touch,key,query){
  const b=page.locator(query)
  check.equal(await b.getAttribute('aria-disabled'),'true')
  if(!touch)return page.keyboard.press(key)
  await b.scrollIntoViewIfNeeded()
  const {x,y,width,height}=await b.boundingBox()
  const px=x+width/2,py=y+height/2
  check.ok(await b.evaluate((el,p)=>el.contains(document.elementFromPoint(...p)),[px,py]),query)
  await page.touchscreen.tap(px,py)
}
