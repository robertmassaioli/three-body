import { orbit, forecast, missRates, radius90, FPS, DURATION, HISTORY, DEFAULTS } from './physics.js'
import { bounds, colors, drawSpace, drawChart } from './render.js'

const el = id => document.getElementById(id)
const space = el('space'), scrub = el('scrub'), scenario = el('scenario')
const settings = {...DEFAULTS}
const camera = {zoom:1, dx:0, dy:0}
let states, frame, chart, samples, worker, timer
let focus = -1, time = 3, playing = false, tick = 0

const bodies = colors.map((color,i) => {
  const btn = document.createElement('button')
  btn.className = 'body'
  btn.style.setProperty('--color',color)
  btn.innerHTML = '<span class="identity">Body '+'ABC'[i]+'<output></output></span><span class="track"><i></i></span>'
  btn.title = 'Highlight body '+'ABC'[i]
  btn.onclick = () => {
    focus = focus===i ? -1 : i
    paint()
  }
  el('bodies').append(btn)
  return btn
})

function paint() {
  bodies.forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(focus===i))
    btn.querySelector('output').value = frame.rates[i]+'%'
    btn.querySelector('i').style.width = frame.rates[i]+'%'
  })
  const detail = el('detail')
  detail.hidden = focus===-1
  if (focus!==-1) {
    const distance = radius90(frame.errors[focus])
    detail.style.color = colors[focus]
    detail.textContent = 'Body '+'ABC'[focus]+' · 90% within '+(Math.ceil(distance*1000)/1000).toFixed(3)+' units of forecast'
  }
  drawSpace(space,el('scale'),frame,camera,focus)
  drawChart(el('chart'),chart,time,focus,frame.rates)
}

function seek(t) {
  const n = Math.round(Math.min(DURATION,Math.max(0,t))*FPS)
  time = n/FPS
  el('time').value = time.toFixed(n%2 ? 3 : 2)
  scrub.value = time
  const start = HISTORY*FPS+n
  const past = states.slice(n,start+1)
  const future = states.slice(start,start+settings.ahead*FPS+1)
  const {errors,paths} = forecast(states[start],settings,{trace:true})
  frame = {past,future,paths,errors}
  classify()
}

function classify() {
  frame.threshold = settings.threshold
  frame.rates = missRates(frame.errors,settings.threshold)
  paint()
}

function refreshChart() {
  clearTimeout(timer)
  worker?.terminate()
  samples = chart = null
  el('tip').hidden = true
  const name = scenario.value
  timer = setTimeout(()=>{
    worker = new Worker(new URL('./timeline.js',import.meta.url),{type:'module'})
    worker.onmessage = ({data})=>{
      samples = data
      chart = samples.map(errors=>missRates(errors,settings.threshold))
      worker.terminate()
      paint()
    }
    worker.postMessage({scenario:name, settings})
  },100)
}

function updateSettings(event) {
  for (const key of ['error','ahead','threshold']) {
    const slider = el(key)
    const value = settings[key] = Number(slider.value)
    const unit = key==='ahead' ? ' t' : ' u'
    const valueText = value.toFixed(key==='error'?3:2)+unit
    slider.previousElementSibling.value = valueText
    slider.setAttribute('aria-valuetext',valueText)
    slider.style.setProperty('--fill',100*(value-slider.min)/(slider.max-slider.min)+'%')
  }
  settings.target = Number(document.querySelector('[name=target]:checked').value)
  el('horizon').textContent = settings.ahead.toFixed(2)
  el('cutoff').textContent = settings.threshold.toFixed(2)
  if (event?.target.id==='threshold') {
    el('tip').hidden = true
    chart = samples?.map(errors=>missRates(errors,settings.threshold))
    classify()
  } else {
    refreshChart()
    seek(time)
  }
}

function fit(box) {
  Object.assign(camera,{box,zoom:1,dx:0,dy:0})
}

function load() {
  setPlaying(false)
  states = orbit(scenario.value)
  focus = -1
  time = 3
  fit(bounds(states.slice(HISTORY*FPS, (HISTORY+DURATION)*FPS+1)))
  updateSettings()
}

function animate(now) {
  if (!playing) return
  if (tick) {
    const t = time + (now-tick)*Number(el('speed').value)/1000
    if (t >= time + 1/FPS) {
      const steps = Math.floor((t-time)*FPS)
      tick += steps*1000/FPS/Number(el('speed').value)
      seek(time + steps/FPS)
      if (time>=DURATION) return setPlaying(false)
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
  } else cancelAnimationFrame(animation)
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
  if (!chart || event.pointerType==='touch') return
  const rect = scrub.getBoundingClientRect()
  const frac = Math.max(0,Math.min(1,(event.clientX-rect.x-6)/(rect.width-12)))
  const k = Math.round(frac*(chart.length-1))
  const tip = el('tip')
  tip.innerHTML = 't = '+(k/10).toFixed(1)+chart[k].map((p,i)=>
    ' <span style="color:'+colors[i]+'">'+'ABC'[i]+' '+p+'%</span>').join('')
  tip.hidden = false
  tip.style.left = Math.max(0,Math.min(el('plot').clientWidth-tip.offsetWidth,45+frac*(rect.width-12)-tip.offsetWidth/2))+'px'
}
scrub.onpointerleave = () => el('tip').hidden = true
scenario.onchange = load
el('help').onclick = () => {setPlaying(false); el('guide').showModal()}
el('reset').onclick = () => {
  scenario.selectedIndex = 0
  el('speed').value = '1'
  document.querySelector('[name=target]').checked = true
  for (const key of ['error','ahead','threshold']) el(key).value = DEFAULTS[key]
  load()
}
document.querySelectorAll('.settings input').forEach(input=>input.oninput = updateSettings)
document.onkeydown = e=>{
  if (el('guide').open || e.target.matches('button,select,input')) return
  if (e.code==='Space') {
    e.preventDefault()
    if (!e.repeat) setPlaying(!playing)
  }
}
document.onvisibilitychange = () => {if (document.hidden) setPlaying(false)}

function zoom(factor) {
  const next = Math.max(.3,Math.min(8,camera.zoom*factor))
  camera.dx *= next/camera.zoom
  camera.dy *= next/camera.zoom
  camera.zoom = next
  paint()
}
el('plus').onclick = () => zoom(1.25)
el('minus').onclick = () => zoom(.8)
el('fit').onclick = () => {
  fit(bounds([...frame.past,...frame.future,...frame.paths.flat()]))
  paint()
}
let drag
space.onpointerdown = event => {
  space.setPointerCapture(event.pointerId)
  drag = [event.clientX-camera.dx,event.clientY-camera.dy]
}
space.onpointermove = event => {
  if (!drag) return
  camera.dx = event.clientX-drag[0]
  camera.dy = event.clientY-drag[1]
  paint()
}
space.onlostpointercapture = () => drag = null
load()
new ResizeObserver(paint).observe(document.querySelector('main'))
