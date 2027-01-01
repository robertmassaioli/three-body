import {DURATION,FPS,frameIndex} from './physics.js'

// A new session owns its workers. Replacing a scenario or changing any
// simulation parameter invalidates all pending replies in one operation.
export function forecasts(system, states, settings, {showFrame, showSample, fail}) {
  let closed=false, busy=false, pending=null
  const workers=[]
  const options={...settings}
  const worker=()=>{
    const w=new Worker(new URL('./timeline.js',import.meta.url),{type:'module'})
    workers.push(w)
    w.onerror=()=>stop('Forecast worker failed. Reload to try again.')
    return w
  }
  const job=(index,packed)=>({system,settings:options,index,state:states[index],packed})
  const display=worker()
  function request(index) {
    if (closed) return
    if (busy) {
      pending=index
      return
    }
    busy=true
    display.postMessage(job(index,true))
  }
  display.onmessage=({data})=>{
    if (closed) return
    if (data.error) return stop(data.error)
    busy=false
    if (pending===null || data.index===pending) {
      pending=null
      showFrame(data)
    } else {
      const next=pending
      pending=null
      request(next)
    }
  }
  // Fill the chart progressively. Keep one worker dedicated to interactions.
  const timer=setTimeout(()=>{
    let next=0
    const last=frameIndex(system,DURATION)
    const count=Math.min(3,Math.max(1,(navigator.hardwareConcurrency||2)-1))
    for (let i=0; i<count; i++) {
      const w=worker()
      function sample() {
        const index=frameIndex(system,next++ / 10)
        if (index>last) return w.terminate()
        w.postMessage(job(index,false))
      }
      w.onmessage=({data})=>{
        if (closed) return
        if (data.error) return stop(data.error)
        showSample((data.index-system.first)/(FPS/10),data.errors)
        sample()
      }
      sample()
    }
  },120)
  function stop(error) {
    if (closed) return
    closed=true
    clearTimeout(timer)
    workers.forEach(w=>w.terminate())
    if (error) fail(error)
  }
  return {request,stop,get busy(){return busy}}
}
