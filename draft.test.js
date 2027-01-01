import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Draft,velocity,arrowTip,problem,closePairs} from './draft.js'
import {preset} from './physics.js'
import {cameraTransform,bounds} from './render.js'

const example=()=>new Draft(preset('encounter').bodies,'Close encounter',3)

test('a draft edits, groups a drag, undoes and discards without changing the run',()=>{
  const draft=example()
  const original=draft.freeze()
  draft.add({x:2,y:1})
  draft.update({x:3})
  draft.update({x:4},true)
  draft.undo()
  assert.equal(draft.current.x,2)
  draft.update({mass:.25})
  const saved=draft.freeze()
  draft.remove()
  draft.undo()
  assert.equal(draft.current.mass,.25)
  draft.selected=1
  draft.remove()
  draft.add({x:2,y:2})
  assert.equal(draft.current.label,'B')
  assert.notEqual(draft.current.id,1)
  assert.deepEqual(draft.bodies.map(b=>b.id),[0,2,3,4])
  assert.deepEqual(saved.bodies.slice(0,3),original.bodies)
  draft.discard()
  assert.deepEqual(draft.freeze(),original)
  assert.equal(draft.dirty,false)
})

test('blank and overlapping drafts have finite views and invalid input blocks Run',()=>{
  const draft=example()
  draft.replace([],'Blank')
  assert.ok(bounds([],0).height>0)
  assert.throws(()=>draft.freeze(),/2 to 6/)
  for (let i=0;i<7;i++) draft.add({x:0,y:0})
  assert.equal(draft.bodies.length,6)
  assert.equal(closePairs(draft.bodies).length,15)
  assert.ok(bounds([[0,0,0,0]],2).width>0)
  assert.equal(problem(draft.bodies),'')
  draft.update({vy:NaN})
  assert.match(problem(draft.bodies),/F.*vy/)
  draft.discard()
  assert.equal(draft.bodies.length,3)
})

test('screen and world round trip across scales, densities and viewport changes',()=>{
  for (const [w,h,dpr] of [[360,400,3],[1100,600,1],[700,500,2]]) {
    const view=cameraTransform(w,h,{box:bounds([[-1,-1,1,1]],2),dx:37,dy:-15,zoom:1.25})
    const point=view.screen(.352,-.1)
    const {x,y}=view.world(point.x*dpr/dpr,point.y*dpr/dpr)
    assert.ok(Math.hypot(x-.352,y+.1)<1e-12)
    assert.ok(view.screen(0,1).y<view.screen(0,0).y)
  }
})

test('velocity handles round trip zero, vertical and sideways motion',()=>{
  for (const [vx,vy] of [[0,0],[0,1],[-2,0]]) {
    const body={x:1,y:-1,vx,vy}
    assert.deepEqual(velocity(body,arrowTip(body)),{vx,vy})
  }
})
