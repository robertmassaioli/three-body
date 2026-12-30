export const colors = ['#5edcff', '#ffb264', '#bc93ff']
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

export function bounds(path) {
  let l = Infinity, r = -Infinity, t = -Infinity, b = Infinity
  for (const p of path) {
    for (let i = 0; i < 6; i+=2) {
      l = Math.min(l,p[i])
      r = Math.max(r,p[i])
      b = Math.min(b,p[i+1])
      t = Math.max(t,p[i+1])
    }
  }
  return {x:(l+r)/2, y:(t+b)/2, width:r-l, height:t-b}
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
  const {ctx,w,h,ratio} = surface(canvas)
  const {past, future, paths, errors, threshold} = frame
  const box = camera.box
  const scale = Math.min((w-66)/box.width,(h-106)/box.height)*camera.zoom
  const ox = w/2 - box.x*scale + camera.dx
  const oy = h/2 + box.y*scale + camera.dy + 10
  const unit = [0.01,.025,.05,.1,.25,.5,1,2,5,10].filter(u=>u*scale<=100).pop() || .01
  scaleLabel.style.width = unit*scale+'px'
  scaleLabel.textContent = unit + (unit===1?' unit':' units')
  ctx.drawImage(background(w,h,ratio),0,0,w,h)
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
  const order = [0,1,2].sort((a,b)=>Number(a===focus)-Number(b===focus))
  for (const body of order) {
    const i = 2*body, c = colors[body]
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
    for (const [n,path] of paths.entries()) {
      if (n%2===0) curve(path,i,c+'1c',.9)
      const end = path.at(-1)
      dot(ctx,X(end,i),Y(end,i),1.6,c+(errors[body][n]>threshold?'ac':'52'))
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
      for (let i=0; i<6; i+=2) {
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
    const i=2*body, c=colors[body], x=X(pos,i), y=Y(pos,i)
    ctx.globalAlpha = focus===-1 || body===focus ? 1 : .4
    sphere(ctx,x,y,c,size)
    ctx.font = 'bold 15px -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#0b101b'
    ctx.fillStyle = c
    ctx.textBaseline = 'middle'
    const [lx,ly] = labelPosition(x,y)
    ctx.strokeText('ABC'[body], lx,ly)
    ctx.fillText('ABC'[body],lx,ly)
  }
  ctx.globalAlpha = 1
}

export function drawChart(canvas, chart, time, focus, rates) {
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
  if (!chart) {
    ctx.fillText('Simulating…',(left+right)/2,y(50)-5)
  } else {
    colors.forEach((c,i)=>{
      ctx.globalAlpha = focus===-1 || i===focus ? 1 : .18
      ctx.beginPath()
      chart.forEach((sample,k)=>ctx.lineTo(x(k/10),y(sample[i])))
      ctx.strokeStyle = c
      ctx.lineWidth = 1.7
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.lineTo(right,bottom)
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
    dot(ctx,x(time),y(a),4,colors[i])
    ctx.strokeStyle='#0e121c'
    ctx.lineWidth=1.3
    ctx.stroke()
  })
}
