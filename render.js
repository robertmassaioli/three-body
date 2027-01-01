import {arrowTip} from './draft.js'
import {TRIALS} from './physics.js'
const tau = 2 * Math.PI

function surface(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(w*ratio) || canvas.height !== Math.round(h*ratio)) {
    canvas.width = Math.round(w*ratio)
    canvas.height = Math.round(h*ratio)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  return {ctx,w,h,ratio}
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x,y,r,0,tau)
  ctx.fill()
}

function halo(ctx,x,y,r,color) {
  const g = ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'transparent')
  dot(ctx,x,y,r,g)
}

let stars
function background(w,h,ratio) {
  if (stars?.width === Math.round(w*ratio) && stars.height === Math.round(h*ratio)) return stars
  stars = document.createElement('canvas')
  stars.width = Math.round(w*ratio)
  stars.height = Math.round(h*ratio)
  const ctx = stars.getContext('2d')
  ctx.scale(ratio,ratio)
  ctx.fillStyle = '#060912'
  ctx.fillRect(0,0,w,h)
  let seed = 562
  const rand = () => (seed = seed*16807 % 2147483647)/2147483647
  halo(ctx,w*.4,h*.44,w*.68,'#17264b85')
  halo(ctx,w*.9,h*.74,w*.53,'#38195342')
  for (let i = 0; i < 240; i++) {
    const x = rand(), y = .85-.65*x+(rand()+rand()-1)*.45
    halo(ctx,x*w,y*h,(.03+rand()*.19)*h,i%2 ? '#536de009' : '#826bda07')
  }
  for (let i = 0; i < w*h/320; i++) {
    const x = rand()*w, y = rand()*h, a = rand()**3
    ctx.globalAlpha = .15+.68*a
    if (a>.95) halo(ctx,x,y,5,'#8dbeff55')
    dot(ctx,x,y,.24+rand()*.68,a>.7?'#e0ecff':'#9fb7de')
  }
  return stars
}

export function bounds(path, count) {
  let l = Infinity, r = -Infinity, t = -Infinity, b = Infinity
  for (const p of path) {
    for (let i = 0; i < count*2; i+=2) {
      l = Math.min(l,p[i])
      r = Math.max(r,p[i])
      b = Math.min(b,p[i+1])
      t = Math.max(t,p[i+1])
    }
  }
  if (!count) return {x:0,y:0,width:4,height:3}
  return {x:l/2+r/2, y:t/2+b/2, width:Math.max(.5,r-l), height:Math.max(.5,t-b)}
}

export function cameraTransform(w,h,camera) {
  const {box,zoom,dx,dy}=camera
  const scale=Math.min(Math.max(1,w-80)/box.width,Math.max(1,h-130)/box.height)*zoom
  const ox=w/2-box.x*scale+dx, oy=h/2+box.y*scale+dy+10
  return {
    scale, ox, oy,
    screen:(x,y)=>({x:ox+x*scale,y:oy-y*scale}),
    world:(x,y)=>({x:(x-ox)/scale,y:(oy-y)/scale}),
  }
}

export function fit(camera,box) {
  Object.assign(camera,{box,zoom:1,dx:0,dy:0})
}

export function zoom(camera,factor) {
  const next=Math.max(.3,Math.min(8,camera.zoom*factor))
  camera.dx *= next/camera.zoom
  camera.dy *= next/camera.zoom
  camera.zoom=next
}

function backdrop(canvas,scaleLabel,camera) {
  const {ctx,w,h,ratio}=surface(canvas)
  const transform=cameraTransform(w,h,camera)
  const {scale}=transform
  const base=10**Math.floor(Math.log10(100/scale))
  const unit=[5,2,1].find(x=>x*base*scale<=100)*base
  scaleLabel.style.width=unit*scale+'px'
  scaleLabel.textContent=Number(unit.toPrecision(3))+(unit===1?' unit':' units')
  ctx.drawImage(background(w,h,ratio),0,0,w,h)
  return {ctx,w,h,...transform}
}

function sphere(ctx,x,y,c,r) {
  ctx.globalCompositeOperation = 'lighter'
  halo(ctx,x,y,r*5.4,c+'40')
  halo(ctx,x,y,r*2.6,c+'70')
  halo(ctx,x,y,r*1.55,c+'99')
  ctx.globalCompositeOperation = 'source-over'
  const orb = ctx.createRadialGradient(x-r*.27,y-r*.32,r*.08,x,y,r)
  orb.addColorStop(0,'#ffffff')
  orb.addColorStop(.34, c)
  orb.addColorStop(.78,c)
  orb.addColorStop(1,'#ffffff')
  dot(ctx,x,y,r,orb)
}

export function drawSpace(canvas, scaleLabel, frame, camera, focus) {
  const {ctx,w,h,ox,oy,scale}=backdrop(canvas,scaleLabel,camera)
  const {past, future, points, bodies, errors, threshold} = frame
  const width=bodies.length*2
  const X = (p,i) => ox + scale*p[i]
  const Y = (p,i) => oy - scale*p[i+1]
  const pos = past.at(-1)
  const size = Math.max(8,Math.min(13,h/45))
  function curve(points, i, style, width) {
    ctx.strokeStyle = style
    ctx.lineWidth = width
    ctx.beginPath()
    for (const p of points) ctx.lineTo(X(p,i),Y(p,i))
    ctx.stroke()
  }
  ctx.lineCap = 'round'
  const order = bodies.map((_,i)=>i).sort((a,b)=>Number(a===focus)-Number(b===focus))
  for (const body of order) {
    const i = 2*body, c = bodies[body].color
    const opacity = focus===-1 || body===focus ? 1 : .16
    ctx.globalAlpha = opacity
    // Fade the oldest trail segments, retaining a bright edge near the present.
    for (let k=1; k<past.length; k++) {
      const t = k/(past.length-1)
      ctx.globalAlpha = opacity*(.04+.96*t**.8)
      ctx.beginPath()
      ctx.moveTo(X(past[k-1],i),Y(past[k-1],i))
      ctx.lineTo(X(past[k],i),Y(past[k],i))
      ctx.lineWidth = .6 + t*1.9
      ctx.strokeStyle = c
      ctx.stroke()
    }
    ctx.globalAlpha = opacity
    curve(past,i,c+'0b',6)
    if (focus===body) {
      const end = future.at(-1)
      dot(ctx,X(end,i),Y(end,i),threshold*scale,c+'12')
      ctx.strokeStyle = c+'bd'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    const length=future.length*width
    for (let n=0; points && n<TRIALS; n++) {
      const last=(n+1)*length-width+i
      if (n%2===0) {
        ctx.strokeStyle=c+'1c'
        ctx.lineWidth=.9
        ctx.beginPath()
        for (let k=n*length+i;k<=last;k+=width) ctx.lineTo(X(points,k),Y(points,k))
        ctx.stroke()
      }
      dot(ctx,X(points,last),Y(points,last),1.6,c+(errors[body][n]>threshold?'ac':'52'))
    }
    curve(future,i,'#090e1ba6',2.4)
    ctx.setLineDash([6,5])
    curve(future,i,c,1.9)
    ctx.setLineDash([])
    const end = future.at(-1)
    dot(ctx,X(end,i),Y(end,i),4.5,'#0c1220')
    ctx.strokeStyle = c
    ctx.lineWidth = 1.8
    ctx.stroke()
  }
  // Place each letter in a clear gap around its body, away from crossing paths.
  const labels = []
  const arc = [...past,...future]
  function labelPosition(x,y) {
    let best, high = -Infinity
    for (const angle of [-1,-3,-2,0,1,2,3,4]) {
      const lx = x + (size+17)*Math.cos(angle*Math.PI/4)
      const ly = y + (size+17)*Math.sin(angle*Math.PI/4)
      let gap = Math.min(lx,w-lx,ly,h-ly,22)
      for (const [u,v] of labels) gap = Math.min(gap,Math.hypot(lx-u,ly-v)-8)
      for (let i=0; i<width; i+=2) {
        gap = Math.min(gap,Math.hypot(lx-X(pos,i),ly-Y(pos,i))-size)
        for (const p of arc) gap = Math.min(gap,Math.hypot(lx-X(p,i),ly-Y(p,i)))
      }
      if (gap > high+.5) {
        high = gap
        best = [lx,ly]
      }
    }
    labels.push(best)
    return best
  }
  for (const body of order) {
    const i=2*body, c=bodies[body].color, x=X(pos,i), y=Y(pos,i)
    ctx.globalAlpha = focus===-1 || body===focus ? 1 : .4
    sphere(ctx,x,y,c,size*bodies[body].mass**.16)
    ctx.font = 'bold 15px -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#0b101b'
    ctx.fillStyle = c
    ctx.textBaseline = 'middle'
    const [lx,ly] = labelPosition(x,y)
    ctx.strokeText(bodies[body].label, lx,ly)
    ctx.fillText(bodies[body].label,lx,ly)
  }
  ctx.globalAlpha = 1
}

export function drawChart(canvas, chart, time, focus, rates, bodies) {
  const {ctx,w,h} = surface(canvas)
  ctx.clearRect(0,0,w,h)
  const left = 45, right = w-13, top = 9, bottom = h-24
  const x = t=>left + (right-left)*t/12
  const y = a=>bottom - (bottom-top)*a/100
  ctx.font = '11px Menlo, monospace'
  ctx.fillStyle = '#959fb6'
  ctx.textAlign = 'right'
  for (const p of [0,50,100]) {
    ctx.fillText(p+'%',left-11,y(p)+4)
    ctx.fillStyle = '#293041'
    ctx.fillRect(left,y(p),right-left,1)
    ctx.fillStyle = '#959fb6'
  }
  ctx.textAlign = 'center'
  for(let i=0;i<=12;i+=w<600?2:1) {
    ctx.fillText(i,x(i),h-4)
    ctx.fillStyle = '#1d2332'
    ctx.fillRect(x(i),top,1,bottom-top)
    ctx.fillStyle = '#959fb6'
  }
  if (!chart.length) {
    ctx.fillText('Simulating…',(left+right)/2,y(50)-5)
  } else {
    bodies.forEach(({color:c},i)=>{
      ctx.globalAlpha = focus===-1 || i===focus ? 1 : .18
      ctx.beginPath()
      chart.forEach((sample,k)=>ctx.lineTo(x(k/10),y(sample[i])))
      ctx.strokeStyle = c
      ctx.lineWidth = 1.7
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.lineTo(x((chart.length-1)/10),bottom)
      ctx.lineTo(left,bottom)
      ctx.fillStyle = c+'0e'
      ctx.fill()
    })
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#d9e2ff'
  ctx.fillRect(x(time)-.75,top,1.5,bottom-top+3)
  dot(ctx,x(time),top-2,5,'#e5ebff')
  rates.forEach((a,i)=>{
    if (focus!==-1 && focus!==i) return
    dot(ctx,x(time),y(a),4,bodies[i].color)
    ctx.strokeStyle='#0e121c'
    ctx.lineWidth=1.3
    ctx.stroke()
  })
}

function arrow(ctx,start,end,color,selected) {
  const dx=end.x-start.x, dy=end.y-start.y
  const length=Math.hypot(dx,dy)
  if (!length) return
  ctx.save()
  ctx.translate(start.x,start.y)
  ctx.rotate(Math.atan2(dy,dx))
  ctx.strokeStyle=color
  ctx.fillStyle=color
  ctx.lineWidth=selected ? 2.5 : 1.8
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.lineTo(length,0)
  ctx.stroke()
  const head=Math.min(11,length*.55)
  ctx.beginPath()
  ctx.moveTo(length+1,0)
  ctx.lineTo(length-head,-head*.5)
  ctx.lineTo(length-head,head*.5)
  ctx.fill()
  ctx.restore()
}

export function drawDraft(canvas,scaleLabel,camera,bodies,selected,mode) {
  const {ctx,w,h,ox,oy,scale,screen}=backdrop(canvas,scaleLabel,camera)
  // Grid spacing follows the camera, while the origin stays at world (0,0).
  const step=10**Math.floor(Math.log10(90/scale))
  const gap=step*scale*(step*scale<22?5:step*scale<45?2:1)
  ctx.fillStyle='#91adff14'
  for (let x=ox%gap; x<w; x+=gap) ctx.fillRect(Math.round(x),0,1,h)
  for (let y=oy%gap; y<h; y+=gap) ctx.fillRect(0,Math.round(y),w,1)
  ctx.fillStyle='#91adff42'
  ctx.fillRect(ox,0,1,h)
  ctx.fillRect(0,oy,w,1)
  ctx.font='11px Menlo,monospace'
  ctx.textAlign='left'
  ctx.textBaseline='top'
  ctx.fillStyle='#9baaca'
  ctx.fillText('0',ox+6,oy+6)
  const size=Math.max(9,Math.min(14,h/45))
  const ordered=bodies.slice().sort((a,b)=>Number(a.id===selected)-Number(b.id===selected))
  for (const b of ordered) {
    const start=screen(b.x,b.y), tip=arrowTip(b)
    const end=screen(tip.x,tip.y)
    arrow(ctx,start,end,b.color,b.id===selected)
    if (mode==='velocity' && b.id===selected && Math.hypot(end.x-start.x,end.y-start.y)>22) {
      dot(ctx,end.x,end.y,5,'#141a2a')
      ctx.strokeStyle=b.color
      ctx.lineWidth=2
      ctx.stroke()
    }
  }
  for (const b of ordered) {
    const {x,y}=screen(b.x,b.y)
    const radius=size*b.mass**.16
    if (b.id===selected) {
      dot(ctx,x,y,radius+7,b.color+'14')
      ctx.strokeStyle=b.color
      ctx.lineWidth=1.5
      ctx.stroke()
    }
    sphere(ctx,x,y,b.color,radius)
    ctx.font='600 15px -apple-system,sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.lineWidth=4
    ctx.strokeStyle='#080d18'
    ctx.fillStyle=b.color
    const sign=b.vy>0 ? 1 : -1
    ctx.strokeText(b.label,x,y+sign*(radius+21))
    ctx.fillText(b.label,x,y+sign*(radius+21))
  }
}
