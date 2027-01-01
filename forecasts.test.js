import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {compile,preset,newBody,DEFAULTS,forecast} from './physics.js'
import {forecasts} from './forecasts.js'

test('display and chart workers use the same four-body snapshot', async t=>{
  const url=new URL('./timeline.js',import.meta.url)
  const code=`
    import {parentPort} from 'node:worker_threads'
    globalThis.self={postMessage:(...args)=>parentPort.postMessage(...args)}
    await import('${url}')
    parentPort.on('message',data=>self.onmessage({data}))
  `
  const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(code)))
  t.after(()=>worker.terminate())
  const bodies=preset('encounter').bodies
  bodies.push({...newBody(3,3,0,1.5),mass:.25})
  const system=compile({anchor:0,bodies})
  const settings={...DEFAULTS,target:3}
  const {state}=system
  const expected=forecast(state,settings,system)
  for (const packed of [true,false]) {
    const message=once(worker,'message')
    worker.postMessage({system,state,settings,index:0,packed})
    const [result]=await message
    assert.deepEqual(result.errors,expected.errors)
    assert.equal(Boolean(result.points),packed)
  }
})

test('rapid seeks retain only the latest requested frame and ignore replaced sessions',t=>{
  const jobs=[],shown=[]
  class FakeWorker {
    postMessage(job) { jobs.push(()=>this.onmessage({data:job})) }
    terminate() {}
  }
  globalThis.Worker=FakeWorker
  t.after(()=>delete globalThis.Worker)
  const session=forecasts({},[],DEFAULTS,{showFrame:frame=>shown.push(frame.index)})
  t.after(()=>session.stop())
  session.request(0)
  session.request(1)
  session.request(2)
  jobs.shift()()
  assert.deepEqual(shown,[])
  jobs.shift()()
  assert.deepEqual(shown,[2])
  session.request(3)
  session.stop()
  jobs.shift()()
  assert.deepEqual(shown,[2])
})
