import {setupEditor} from './editor.js'
import {snapshot, compile, preset, playback, frameIndex, missRates, radius90, FPS, DURATION, HISTORY, DEFAULTS} from './physics.js'
import {bounds, drawSpace, drawChart, fit, zoom} from './render.js'
import {forecasts} from './forecasts.js'

const el = id => document.getElementById(id)
const space=el('space'), scrub=el('scrub'), scenario=el('scenario')
const settings={...DEFAULTS}
const camera={}
let active, custom, system, states, frame, session, rows
let chart=[], samples=[]
let autoFrame=false
let focus=-1, time=3, playing=false, tick=0

function rebuildControls() {
  const {bodies}=active
  el('bodies').replaceChildren()
  el('targets').replaceChildren()
  if (!system.ids.includes(settings.target)) settings.target=-1
  for (const {id,label} of [{id:-1,label:'All'},...bodies]) {
    const item=document.createElement('label')
    item.innerHTML='<input name="target" type="radio"><span></span>'
    item.firstChild.value=id
    item.firstChild.checked=settings.target===id
    item.lastChild.textContent=label
    el('targets').append(item)
  }
  rows=bodies.map(({label,color,mass},i)=>{
    const btn=document.createElement('button')
    btn.className='body'
    btn.style.setProperty('--color',color)
    btn.innerHTML='<span class="identity">Body '+label+'<small>'+mass.toFixed(2)+' × M₀</small><output></output></span><span class="track"><i></i></span>'
    btn.title='Highlight body '+label
    btn.onclick=()=>{
      focus=focus===i ? -1 : i
      paint()
    }
    el('bodies').append(btn)
    return btn
  })
}

function paintChart() {
  if (el('simulation').hidden) return
  el('progress').textContent=chart.length<=10*DURATION ? Math.floor(100*chart.length/(10*DURATION+1))+'%' : ''
  drawChart(el('chart'),chart,time,focus,frame.rates,active.bodies)
}

function paint() {
  if (el('simulation').hidden) return
  rows.forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(focus===i))
    btn.querySelector('output').value=frame.errors ? frame.rates[i]+'%' : '…'
    btn.querySelector('i').style.width=(frame.rates[i]||0)+'%'
  })
  const detail=el('detail')
  detail.hidden=focus===-1 || !frame.errors
  if (!detail.hidden) {
    const distance=radius90(frame.errors[focus])
    const {label,color}=active.bodies[focus]
    detail.style.color=color
    detail.textContent='Body '+label+' · 90% within '+(Math.ceil(distance*1000)/1000).toFixed(3)+' units of forecast'
  }
  drawSpace(space,el('scale'),frame,camera,focus)
  paintChart()
}

function present(index,data={}) {
  const n=index-system.first
  time=n/FPS
  el('time').value=time.toFixed(n%2 ? 3 : 2)
  scrub.value=time
  // Frame a custom launch using the paths seen so far and the forecast.
  // A later escape should not squash the initial arrangement into one dot.
  if (autoFrame) {
    const through=index+settings.ahead*FPS
    fit(camera,bounds(states.slice(0,through+1),active.bodies.length))
  }
  frame={
    bodies:active.bodies,
    past:states.slice(Math.max(0,index-HISTORY*FPS),index+1),
    future:states.slice(index,index+settings.ahead*FPS+1),
    ...data,
  }
  classify()
}

function classify() {
  frame.threshold=settings.threshold
  frame.rates=frame.errors ? missRates(frame.errors,settings.threshold) : []
  paint()
}

function seek(t) {
  const index=frameIndex(system,Math.min(DURATION,Math.max(0,t)))
  present(index)
  session.request(index)
}

function notice(message) {
  el('notice').textContent=message
  el('notice').hidden=!message
}

function startSession() {
  session?.stop()
  samples=[]
  chart=[]
  el('tip').hidden=true
  session=forecasts(system,states,settings,{
    showFrame(data) {
      present(data.index,data)
      if (time>=DURATION) setPlaying(false)
    },
    showSample(k,errors) {
      samples[k]=errors
      // Results may arrive out of order. Only draw consecutive samples.
      if (k!==chart.length) return
      while (samples[chart.length]) chart.push(missRates(samples[chart.length],settings.threshold))
      paintChart()
    },
    fail(message) {
      setPlaying(false)
      notice(message)
    },
  })
  seek(time)
}

function updateSettings(event) {
  for (const key of ['error','ahead','threshold']) {
    const slider=el(key)
    const value=settings[key]=Number(slider.value)
    const unit=key==='ahead' ? ' t' : ' u'
    const valueText=value.toFixed(key==='error'?3:2)+unit
    slider.previousElementSibling.value=valueText
    slider.setAttribute('aria-valuetext',valueText)
    slider.style.setProperty('--fill',100*(value-slider.min)/(slider.max-slider.min)+'%')
  }
  settings.target=Number(document.querySelector('[name=target]:checked').value)
  el('horizon').textContent=settings.ahead.toFixed(2)
  el('cutoff').textContent=settings.threshold.toFixed(2)
  if (event?.target.id==='threshold') {
    el('tip').hidden=true
    chart=chart.map((_,k)=>missRates(samples[k],settings.threshold))
    classify()
  } else startSession()
}

function load(source,apply=false) {
  setPlaying(false)
  const next=compile(source)
  const result=playback(next)
  if (apply) {
    custom=source
    if (!scenario.querySelector('[value=custom]')) scenario.add(new Option('Custom','custom'))
    scenario.value='custom'
  }
  active=source
  system=next
  states=result.states
  notice(result.uncertain ? 'Smaller time steps changed this orbit. Treat late forecasts with caution.' : '')
  focus=-1
  time=source.anchor
  autoFrame=source===custom
  if (!autoFrame) fit(camera,bounds(states.slice(system.first,frameIndex(system,DURATION)+1),active.bodies.length))
  el('reset').querySelector('span').textContent=source===custom ? 'Restart' : 'Reset'
  el('bodies').closest('aside').scrollTop=0
  rebuildControls()
  updateSettings()
}

function animate(now) {
  if (!playing) return
  if (tick) {
    const t = time + (now-tick)*Number(el('speed').value)/1000
    if (!session.busy && t >= time + 1/FPS) {
      const steps = Math.floor((t-time)*FPS)
      tick += steps*1000/FPS/Number(el('speed').value)
      session.request(frameIndex(system,Math.min(DURATION,time+steps/FPS)))
    }
  } else tick = now
  animation = requestAnimationFrame(animate)
}

let animation
function setPlaying(value) {
  playing = value
  el('play').setAttribute('aria-label',playing?'Pause':'Play')
  el('play').querySelector('path').setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4.6 19 12 7 19.4Z')
  if (playing) {
    if (time>=DURATION) seek(0)
    tick = 0
    animation = requestAnimationFrame(animate)
  } else {
    cancelAnimationFrame(animation)
    // Pin the visible instant if playback still has a forecast in flight.
    if (session?.busy) session.request(frameIndex(system,time))
  }
}

function step(t) {
  setPlaying(false)
  seek(t)
}
el('play').onclick = () => setPlaying(!playing)
el('back').onclick = () => step(time-.1)
el('next').onclick = () => step(time+.1)
scrub.oninput = () => step(Number(scrub.value))
scrub.onpointerdown = () => setPlaying(false)
scrub.onpointermove = event => {
  if (!chart.length || event.pointerType==='touch') return
  const rect = scrub.getBoundingClientRect()
  const frac = Math.max(0,Math.min(1,(event.clientX-rect.x-6)/(rect.width-12)))
  const k = Math.round(frac*DURATION*10)
  if (!chart[k]) { el('tip').hidden=true; return }
  const tip = el('tip')
  tip.innerHTML = 't = '+(k/10).toFixed(1)+chart[k].map((p,i)=>
    ' <span style="color:'+active.bodies[i].color+'">'+active.bodies[i].label+' '+p+'%</span>').join('')
  tip.hidden = false
  tip.style.left = Math.max(0,Math.min(el('plot').clientWidth-tip.offsetWidth,45+frac*(rect.width-12)-tip.offsetWidth/2))+'px'
}
scrub.onpointerleave = () => el('tip').hidden = true
scenario.onchange = () => load(scenario.value==='custom' ? custom : preset(scenario.value))
el('help').onclick = () => {setPlaying(false); el('guide').showModal()}
el('reset').onclick = () => {
  if (active===custom) return load(custom)
  scenario.selectedIndex = 0
  el('speed').value = '1'
  settings.target = -1
  for (const key of ['error','ahead','threshold']) el(key).value = DEFAULTS[key]
  load(preset(scenario.value))
}
document.querySelector('.settings').oninput = updateSettings
document.onkeydown = e=>{
  if (el('simulation').hidden || el('guide').open || e.target.matches('button,select,input')) return
  if (e.code==='Space') {
    e.preventDefault()
    if (!e.repeat) setPlaying(!playing)
  }
}
document.onvisibilitychange = () => {if (document.hidden) setPlaying(false)}

el('plus').onclick = () => {autoFrame=false; zoom(camera,1.25); paint()}
el('minus').onclick = () => {autoFrame=false; zoom(camera,.8); paint()}
el('fit').onclick = () => {
  autoFrame=false
  const count=system.ids.length
  const points=[...frame.past,...frame.future]
  if (frame.points) {
    for (let i=0;i<frame.points.length;i+=count*2) points.push(frame.points.subarray(i,i+count*2))
  }
  fit(camera,bounds(points,count))
  paint()
}
let drag
space.onpointerdown = event => {
  space.setPointerCapture(event.pointerId)
  drag = [event.clientX-camera.dx,event.clientY-camera.dy]
}
space.onpointermove = event => {
  if (!drag) return
  autoFrame=false
  camera.dx = event.clientX-drag[0]
  camera.dy = event.clientY-drag[1]
  paint()
}
space.onlostpointercapture = () => drag = null
load(preset(scenario.value))
new ResizeObserver(paint).observe(space)

setupEditor({
  pause() {
    setPlaying(false)
  },
  current(fromPlayhead) {
    if (active===custom && !fromPlayhead) return {bodies:custom.bodies, source:'Custom at t = 0'}
    return {
      bodies:snapshot(active.bodies,states[frameIndex(system,time)]),
      source:scenario.selectedOptions[0].text+' at t = '+el('time').value,
    }
  },
  run:source=>load(source,true),
})
