// State layout: N pairs of positions followed by N pairs of velocities.
// G = 1. Plummer softening keeps encounters finite.
export const MIN_MASS = 0.1
export const MAX_MASS = 10
export const MAX_BODIES = 6
export const FPS = 40
export const SOFTENING = 0.12
export const DT = 1 / 400
export const TRIALS = 100
export const DURATION = 12
export const HISTORY = 3
export const MAX_AHEAD = 6

const unitMasses = Float64Array.of(1,1,1)
const originalIds = [0,1,2]

function kick(s, dt, masses) {
  const v = masses.length * 2
  for (let i = 0; i < v-2; i += 2) {
    for (let j = i+2; j < v; j += 2) {
      const x = s[j] - s[i], y = s[j+1] - s[i+1]
      const r2 = x*x + y*y + SOFTENING*SOFTENING
      const k = dt / (r2 * Math.sqrt(r2))
      const ki = k*masses[j/2], kj = k*masses[i/2]
      s[v+i] += ki*x
      s[v+i+1] += ki*y
      s[v+j] -= kj*x
      s[v+j+1] -= kj*y
    }
  }
}

// Fourth-order symmetric composition of three velocity Verlet steps.
// Weights satisfy 2a + b = 1 and 2a³ + b³ = 0. Merge adjacent half kicks.
const a = 1 / (2 - Math.cbrt(2))
const b = 1 - 2*a

function drift(s, dt) {
  for (let i = 0; i < s.length/2; i++) s[i] += dt*s[i+s.length/2]
}

export function advance(s, steps, dt = DT, masses = unitMasses) {
  if (!steps) return s
  const outer = a*dt, inner = b*dt, middle = (outer+inner)/2
  kick(s, outer/2, masses)
  for (let n = 0; n < steps; n++) {
    drift(s, outer)
    kick(s, middle, masses)
    drift(s, inner)
    kick(s, middle, masses)
    drift(s, outer)
    kick(s, n === steps-1 ? outer/2 : outer, masses)
  }
  return s
}

function sampleOffsets(seed, count) {
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: TRIALS }, () => {
    const delta = []
    for (let i = 0; i < count; i++) {
      const angle = 2*Math.PI*random(), r = Math.sqrt(random())
      delta.push(r*Math.cos(angle), r*Math.sin(angle))
    }
    return delta
  })
}
// Keep the original triples in exactly the same random stream. Other bodies
// have separate streams keyed by stable ID, independent of the display order.
const original = sampleOffsets(83017, 3)
const streams = new Map()
function offsetsFor(id) {
  if (!streams.has(id)) {
    const offsets = id < 3
      ? original.map(row => row.slice(id*2,id*2+2))
      : sampleOffsets(Math.imul(id, 2654435761) >>> 0, 1)
    streams.set(id, offsets)
  }
  return streams.get(id)
}

export function perturb(state, error, target, trial, ids = originalIds) {
  const s = state.slice()
  for (let i = 0; i < ids.length; i++) {
    if (target !== -1 && target !== ids[i]) continue
    const delta = offsetsFor(ids[i])[trial]
    s[2*i] += delta[0]*error
    s[2*i+1] += delta[1]*error
  }
  return s
}

function checkState(state) {
  if (!state.every(Number.isFinite)) throw new Error('Orbit overflow. Reduce the positions or velocities in Setup.')
}

export function forecast(state, {ahead, error, target}, {
  dt = DT, masses = unitMasses, ids = originalIds, trace = false, packed = false,
} = {}) {
  const stride = Math.round(1 / (FPS*dt))
  const frames = Math.round(ahead*FPS)
  const width = 2*masses.length
  const ref = state.slice()
  // Use the same step boundaries in the chart, display and reference orbit.
  const future = packed ? [ref.slice()] : []
  for (let k=0; k<frames; k++) {
    advance(ref, stride, dt, masses)
    if (packed) future.push(ref.slice())
  }
  checkState(ref)
  const errors = Array.from({length:masses.length}, () => new Float64Array(TRIALS))
  const paths = []
  // One transferable buffer avoids cloning thousands of typed arrays per frame.
  const points = packed ? new Float64Array(TRIALS*(frames+1)*width) : null
  for (let n = 0; n < TRIALS; n++) {
    const s = perturb(state, error, target, n, ids)
    if (trace) paths.push([])
    for (let k=0; k<=frames; k++) {
      if (k) advance(s, stride, dt, masses)
      if (trace) paths[n].push(s.slice(0,width))
      if (packed) {
        const start = (n*(frames+1)+k)*width
        for (let i=0; i<width; i++) points[start+i] = s[i]
      }
    }
    checkState(s)
    for (let i = 0; i < width; i += 2) {
      const distance = Math.hypot(s[i]-ref[i], s[i+1]-ref[i+1])
      if (!Number.isFinite(distance)) throw new Error('Forecast distance is out of range.')
      errors[i/2][n] = distance
    }
  }
  return {errors, paths, points, future}
}

export function missRates(errors, threshold) {
  return errors.map(row => Math.round(100*row.filter(d => d > threshold).length / row.length))
}

export function radius90(row) {
  return row.slice().sort()[Math.ceil(row.length*.9)-1]
}

// Each scenario gives a state at t = 3. Integrate backwards for the lead-in.
export const SCENARIOS = {
  encounter: [0.53851866,-0.76356102, 0.49028187,0.62270083,-1.02880053,0.14086019,
    -0.58917547,-0.12258931, 0.03073559,-0.34562368, 0.55843988,0.46821299],
  tangle: [0.55956813,-0.61217460,-0.81892130,-0.06220431,0.25935318,0.67437891,
    -0.07844731,0.36144317,0.405199,-0.30978816,-0.32675169,-0.05165502],
  escape: [0.03618457,-0.35825054,-1.39517947,0.28806671,1.3589949,0.07018383,
    0.01879441,0.27394498,0.11996811,0.30984847,-0.13876252,-0.58379345],
  wide: [-1.5,0,-0.3,0,1.8,0, 0,-1.16,0,0.6,0,0.56],
}
export const DEFAULTS = { ahead: 2.5, error: 0.01, threshold: 0.10, target: -1 }

const palette = ['#5edcff','#ffb264','#bc93ff','#66ebaf','#ff809e','#f7dc69']

export function newBody(id, slot, x, y) {
  return {id, label:'ABCDEF'[slot], color:palette[slot], mass:1, x, y, vx:0, vy:0}
}

export function snapshot(bodies, state) {
  const v = bodies.length*2
  return bodies.map((body,i)=>({
    ...body, x:state[2*i], y:state[2*i+1], vx:state[v+2*i], vy:state[v+2*i+1],
  }))
}

export function preset(name) {
  const bodies = originalIds.map(i=>newBody(i,i,0,0))
  return {anchor:3, bodies:snapshot(bodies,SCENARIOS[name])}
}

export function validate(bodies) {
  if (bodies.length<2 || bodies.length>MAX_BODIES) return 'Choose 2 to 6 bodies to run.'
  for (const b of bodies) {
    if (!Number.isFinite(b.mass) || b.mass<MIN_MASS || b.mass>MAX_MASS) {
      return 'Body '+b.label+' needs a mass between 0.10 and 10.00 × M₀.'
    }
    for (const key of ['x','y','vx','vy']) {
      if (!Number.isFinite(b[key])) return 'Enter a finite '+key+' value for body '+b.label+'.'
    }
  }
  return ''
}

export function compile({anchor,bodies}) {
  const error = validate(bodies)
  if (error) throw new Error(error)
  const masses = Float64Array.from(bodies, b=>b.mass)
  const ids = bodies.map(b=>b.id)
  const state = Float64Array.from([
    ...bodies.flatMap(b=>[b.x,b.y]), ...bodies.flatMap(b=>[b.vx,b.vy]),
  ])
  // A mass increase by a factor of m shortens the gravitational time
  // scale by sqrt(m). Keep an integer number of substeps per display frame.
  const dt = DT / Math.ceil(Math.sqrt(Math.max(...masses)))
  return {state, ids, masses, dt, first:anchor===0 ? 0 : HISTORY*FPS, anchor}
}

export function frameIndex(system, time) {
  return system.first + Math.round(time*FPS)
}

export function orbit(source, dt) {
  const system = typeof source==='string' ? compile(preset(source)) : source
  const {masses,first,anchor} = system
  dt ??= system.dt
  const state = system.state.slice()
  const stride = Math.round(1 / (FPS * dt))
  advance(state, (first + anchor*FPS)*stride, -dt, masses)
  return Array.from({length:frameIndex(system,DURATION+MAX_AHEAD)+1}, (_, i) => {
    if (i) advance(state,stride,dt,masses)
    checkState(state)
    return state.slice()
  })
}

// Custom encounters can magnify tiny integration differences before the
// selected instant. Refine the single playback orbit separately from the
// 100 short forecasts, which restart on that orbit at each sampled time.
export function playback(system) {
  if (system.anchor) return {states:orbit(system), uncertain:false}
  let previous = orbit(system,system.dt/2)
  for (const divisor of [4,8,16,32]) {
    const states = orbit(system,system.dt/divisor)
    const end = frameIndex(system,DURATION)
    let difference = 0
    for (let i=0; i<=end; i++) {
      for (let k=0; k<2*system.ids.length; k++) {
        difference = Math.max(difference,Math.abs(previous[i][k]-states[i][k]))
      }
    }
    if (difference < 1e-4) return {states,uncertain:false}
    previous = states
  }
  return {states:previous,uncertain:true}
}
