import {Draft, problem, closePairs, velocity, arrowTip, maxMagnitude} from './draft.js'
import {MAX_BODIES, MIN_MASS, MAX_MASS, SOFTENING} from './physics.js'
import {bounds, cameraTransform, drawDraft, fit, zoom} from './render.js'

const el=id=>document.getElementById(id)
const canvas=el('board')
const fields=[...document.querySelectorAll('#fields input')]
const tools=[...document.querySelectorAll('[data-tool]')]
const camera={}
const messages={
  move:'Drag a body or tap where you want the selected body to start.',
  add:'Tap empty space to add a body at rest. Drag the sky to pan.',
  velocity:'Drag from a body to set its velocity, or tap where the arrow should end.',
}
const view=()=>cameraTransform(canvas.clientWidth,canvas.clientHeight,camera)
const coord=value=>Number.isFinite(value) && Math.abs(value)<=maxMagnitude ? value : 0
const massText=value=>Number.isFinite(value) && value>=MIN_MASS && value<=MAX_MASS &&
  Number(value.toFixed(2))===value ? value.toFixed(2)+' × M₀' : 'Invalid mass'
const display=value=>Number.isFinite(value) ? String(Number(value.toPrecision(6))) : ''

export function setupEditor({current,run,pause}) {
  let draft, mode, gesture, nextId=3, typing=null
  const editing=()=>!el('setup').hidden
  const positions=()=>draft.bodies.map(b=>({
    ...b,x:coord(b.x),y:coord(b.y),vx:coord(b.vx),vy:coord(b.vy),
    mass:b.mass>=MIN_MASS && b.mass<=MAX_MASS ? b.mass : 1,
  }))

  function draw() {
    if (!editing() || !draft) return
    drawDraft(canvas,el('ruler'),camera,positions(),draft.selected,mode)
  }

  function fitBoard() {
    const bodies=positions()
    const points=bodies.flatMap(b=>[b,arrowTip(b)]).map(p=>[p.x,p.y])
    const box=bounds(points,points.length?1:0)
    box.width=Math.max(3,box.width*1.2)
    box.height=Math.max(2.2,box.height*1.2)
    fit(camera,box)
    draw()
  }

  function selectMode(tool) {
    mode=tool
    canvas.dataset.mode=tool
    tools.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.tool===tool)))
    if (el('warning').hidden) el('hint').textContent=messages[tool]
    draw()
  }

  function renderList() {
    const list=el('list')
    const buttons=[]
    for (const b of draft.bodies) {
      const id='select-'+b.id
      let btn=el(id)
      if (!btn) {
        btn=document.createElement('button')
        btn.id=id
        btn.innerHTML='Body '+b.label+'<span></span>'
        btn.style.setProperty('--color',b.color)
        btn.onclick=()=>{
          draft.selected=b.id
          if (mode==='add') selectMode('move')
          refresh()
        }
      }
      btn.lastChild.textContent=massText(b.mass)
      btn.setAttribute('aria-pressed',String(b.id===draft.selected))
      buttons.push(btn)
    }
    if (buttons.length!==list.children.length || buttons.some((b,i)=>list.children[i]!==b))
      list.replaceChildren(...buttons)
  }

  function refresh() {
    const count=draft.bodies.length
    const full=count===MAX_BODIES
    const b=draft.current
    if (full && mode==='add') selectMode('move')
    if (!count && mode!=='add') selectMode('add')
    for (const tool of tools) tool.disabled=tool.dataset.tool==='add' ? full : !count
    el('count').textContent=count+' / '+MAX_BODIES
    el('limit').hidden=!full
    el('centre').disabled=full
    el('dirty').hidden=!draft.dirty
    el('undo').disabled=el('discard').disabled=!draft.dirty
    el('source').textContent=draft.source
    renderList()
    el('fields').hidden=!b
    if (b) {
      el('selected').textContent='Body '+b.label
      el('selected').style.color=b.color
      for (const field of fields) {
        if (field!==typing) {
          const value=b[field.id]
          field.value=field.id==='mass' && Number.isFinite(value)
            ? (Number(value.toFixed(2))===value ? value.toFixed(2) : String(value))
            : display(value)
        }
      }
    }
    const error=problem(draft.bodies)
    const pairs=closePairs(draft.bodies)
    el('run').disabled=!!error
    const alert=error || (pairs.length ?
      pairs.join(', ')+' closer than '+SOFTENING+' u. Gravity is softened at this scale.' : '')
    el('warning').textContent=alert
    el('warning').hidden=!alert
    el('run').title=error || 'Start at t = 0'
    if (alert) el('hint').textContent=alert
    else el('hint').textContent=messages[mode]
    el('hint').classList.toggle('warn',!!alert)
    draw()
  }

  function switchTab(open) {
    if (open===editing()) return
    cancelGesture()
    if (open) {
      pause()
      if (!draft?.dirty) {
        const {bodies,source}=current(false)
        draft=new Draft(bodies,source,nextId)
        mode=null
      }
    }
    for (const [tab,selected] of [[el('editTab'),open],[el('simTab'),!open]]) {
      tab.tabIndex=selected ? 0 : -1
      tab.setAttribute('aria-selected',String(selected))
    }
    el('simulation').hidden=el('reset').hidden=open
    window.scrollTo(0,0)
    el('setup').hidden=el('run').hidden=!open
    if (open) {
      el('inspector').scrollTop=0
      if (!mode) {
        fitBoard()
        selectMode('move')
      }
      refresh()
    }
  }
  el('editTab').onclick=()=>switchTab(true)
  el('simTab').onclick=()=>switchTab(false)
  document.querySelector('nav').onkeydown=e=>{
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
    e.preventDefault()
    const open=e.key==='Home' ? false : e.key==='End' ? true : !editing()
    switchTab(open)
    el(open?'editTab':'simTab').focus()
  }
  el('run').onclick=()=>{
    try {
      run(draft.freeze())
      nextId=draft.nextId
      draft=null
      el('dirty').hidden=true
      switchTab(false)
      el('play').focus({preventScroll:true})
    } catch (e) {
      el('warning').hidden=false
      el('warning').textContent=e.message
    }
  }

  function replace(blank) {
    if (draft.dirty && !confirm('Replace your unapplied edits?')) return
    const {bodies,source}=blank ? {bodies:[],source:'Blank system'} : current(true)
    draft.replace(bodies,source)
    fitBoard()
    selectMode(blank?'add':'move')
    refresh()
  }

  el('capture').onclick=()=>replace(false)
  el('blank').onclick=()=>replace(true)
  el('discard').onclick=()=>{
    draft.discard()
    selectMode('move')
    fitBoard()
    refresh()
  }
  el('undo').onclick=()=>{draft.undo(); refresh()}
  el('centre').onclick=()=>{
    draft.add(view().world(canvas.clientWidth/2,canvas.clientHeight/2))
    refresh()
  }
  el('remove').onclick=()=>{draft.remove(); refresh()}
  el('zero').onclick=()=>{draft.update({vx:0,vy:0}); refresh()}
  for (const btn of document.querySelectorAll('[data-mass]')) {
    btn.onclick=()=>{draft.update({mass:Number(btn.dataset.mass)}); refresh()}
  }
  for (const field of fields) {
    field.oninput=()=>{
      const grouped=typing===field
      typing=field
      draft.update({[field.id]:field.valueAsNumber},grouped)
      refresh()
    }
    field.onblur=()=>{
      if (typing===field) {
        typing=null
        refresh()
      }
    }
    field.onkeydown=e=>{if (e.key==='Enter') field.blur()}
  }
  tools.forEach(btn=>btn.onclick=()=>selectMode(btn.dataset.tool))
  for (const id of ['minus','plus','fit']) {
    const btn=el(id).cloneNode(true)
    btn.id='board-'+id
    if (id==='fit') {
      btn.title='Fit starting positions'
      btn.setAttribute('aria-label',btn.title)
      btn.onclick=fitBoard
    } else btn.onclick=()=>{zoom(camera,id==='minus' ? .8 : 1.25); draw()}
    el('boardZoom').append(btn)
  }

  function pointer(e) {
    const box=canvas.getBoundingClientRect()
    return {x:e.clientX-box.left,y:e.clientY-box.top}
  }
  function cancelGesture() {
    if (!gesture) return
    draft.bodies=gesture.before
    Object.assign(camera,gesture.camera)
    gesture=null
    refresh()
  }
  canvas.onpointerdown=e=>{
    if (gesture || e.button!==0) return
    if (typing) typing.blur()
    const start=pointer(e), transform=view()
    const distance=p=>{
      const q=transform.screen(p.x,p.y)
      return Math.hypot(start.x-q.x,start.y-q.y)
    }
    const bodies=positions()
    const hit=bodies.filter(b=>distance(b)<22).sort((a,b)=>
      Number(b.id===draft.selected)-Number(a.id===draft.selected) || distance(a)-distance(b))[0]
    const handle=mode==='velocity' && distance(arrowTip(bodies.find(b=>b.id===draft.selected)))<16
    if (hit && !handle) draft.selected=hit.id
    const action=handle || (hit && mode==='velocity') ? 'velocity' : hit && mode==='move' ? 'move' : 'pan'
    gesture={id:e.pointerId,start,hit,action,transform,moved:false,
      before:draft.bodies, camera:{...camera}, original:draft.current}
    canvas.setPointerCapture(e.pointerId)
    refresh()
  }
  canvas.onpointermove=e=>{
    const g=gesture
    if (!g || e.pointerId!==g.id) return
    const p=pointer(e), dx=p.x-g.start.x, dy=p.y-g.start.y
    if (!g.moved && Math.hypot(dx,dy)<5) return
    g.moved=true
    if (g.action==='pan') {
      camera.dx=g.camera.dx+dx
      camera.dy=g.camera.dy+dy
      draw()
    } else {
      const b=g.original
      const change=g.action==='move' ?
        {x:b.x+dx/g.transform.scale,y:b.y-dy/g.transform.scale} :
        velocity(b,g.transform.world(p.x,p.y))
      draft.update(change,true)
      refresh()
    }
  }
  canvas.onpointerup=e=>{
    const g=gesture
    if (!g || e.pointerId!==g.id) return
    canvas.onpointermove(e)
    gesture=null
    if (g.moved) {
      if (g.action!=='pan') draft.history.push({...draft.snapshot(),bodies:g.before})
    } else if (!g.hit) {
      const p=g.transform.world(g.start.x,g.start.y)
      if (mode==='add') draft.add(p)
      else if (mode==='move') draft.update(p)
      else draft.update(velocity(draft.current,p))
    }
    refresh()
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if (gesture?.id===e.pointerId) cancelGesture()
  }
  document.addEventListener('keydown',e=>{
    if (!editing() || el('guide').open) return
    if (e.key==='Escape') cancelGesture()
    if ((e.metaKey||e.ctrlKey) && e.key==='z' && !e.target.matches('input')) {
      e.preventDefault()
      cancelGesture()
      el('undo').click()
    }
  })
  new ResizeObserver(draw).observe(canvas)
}
