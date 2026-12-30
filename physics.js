// State layout is [Ax, Ay, Bx, By, Cx, Cy, Avx, Avy, Bvx, Bvy, Cvx, Cvy].
// Equal unit masses, G = 1. Plummer softening keeps encounters finite.
export const SOFTENING = 0.12
export const DT = 1 / 400
export const TRIALS = 100
export const DURATION = 12
export const HISTORY = 3
export const MAX_AHEAD = 6

function kick(s, dt) {
  for (let i = 0; i < 4; i += 2) {
    for (let j = i + 2; j < 6; j += 2) {
      const x = s[j] - s[i], y = s[j + 1] - s[i + 1]
      const r2 = x*x + y*y + SOFTENING*SOFTENING
      const k = dt / (r2 * Math.sqrt(r2))
      s[i+6] += k*x
      s[i+7] += k*y
      s[j+6] -= k*x
      s[j+7] -= k*y
    }
  }
}

// Fourth-order symmetric composition of three velocity Verlet steps.
// Weights satisfy 2a + b = 1 and 2a³ + b³ = 0. Merge adjacent half kicks.
const a = 1 / (2 - Math.cbrt(2))
const b = 1 - 2*a

function drift(s, dt) {
  for (let i = 0; i < 6; i++) s[i] += dt*s[i+6]
}

export function advance(s, steps, dt = DT) {
  if (!steps) return s
  const outer = a*dt, inner = b*dt, middle = (outer+inner)/2
  kick(s, outer/2)
  for (let n = 0; n < steps; n++) {
    drift(s, outer)
    kick(s, middle)
    drift(s, inner)
    kick(s, middle)
    drift(s, outer)
    kick(s, n === steps-1 ? outer/2 : outer)
  }
  return s
}

function sampleOffsets() {
  let seed = 83017
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: TRIALS }, () => {
    const delta = []
    for (let i = 0; i < 3; i++) {
      const angle = 2*Math.PI*random(), r = Math.sqrt(random())
      delta.push(r*Math.cos(angle), r*Math.sin(angle))
    }
    return delta
  })
}
const offsets = sampleOffsets()

export function perturb(state, error, target, trial) {
  const s = state.slice()
  for (let i = 0; i < 6; i++) {
    if (target === -1 || target === (i >> 1)) s[i] += offsets[trial][i]*error
  }
  return s
}

export function forecast(state, {ahead, error, target}, {dt = DT, trace = false} = {}) {
  const steps = Math.round(ahead / dt)
  const ref = state.slice()
  // Use identical step boundaries for the reference and every traced path.
  // A zero-offset trial should reproduce its reference bit for bit.
  const stride = trace ? Math.round(1 / (FPS * dt)) : steps
  for (let k = 0; k < steps; k += stride) advance(ref, Math.min(stride, steps - k), dt)
  const errors = Array.from({length:3}, () => new Float64Array(TRIALS))
  const paths = []
  for (let n = 0; n < TRIALS; n++) {
    const s = perturb(state, error, target, n)
    if (trace) {
      const path = [s.slice(0, 6)]
      for (let k = 0; k < steps; k += stride) {
        advance(s, Math.min(stride, steps - k), dt)
        path.push(s.slice(0, 6))
      }
      paths.push(path)
    } else advance(s, steps, dt)
    for (let i = 0; i < 6; i += 2) {
      errors[i/2][n] = Math.hypot(s[i]-ref[i], s[i+1]-ref[i+1])
    }
  }
  return {errors,paths}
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
export const FPS = 40

export function orbit(name, dt = DT) {
  const state = Float64Array.from(SCENARIOS[name])
  const stride = Math.round(1 / (FPS * dt))
  advance(state, (HISTORY + 3) * FPS * stride, -dt)
  return Array.from({length:(HISTORY + DURATION + MAX_AHEAD)*FPS + 1}, (_, i) =>
    (i ? advance(state, stride, dt) : state).slice())
}
