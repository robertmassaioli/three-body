import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, perturb, orbit, forecast, missRates, radius90, DEFAULTS, DT,
  TRIALS, DURATION, FPS, HISTORY, SCENARIOS, SOFTENING } from './physics.js'

const start = Float64Array.from(SCENARIOS.encounter)
const at = t => (HISTORY+t)*FPS

test('only selected positions change, within the disk, with repeatable samples', () => {
  for (let n=0; n<TRIALS; n++) {
    const sample = perturb(start,.01,1,n)
    assert.deepEqual(sample,perturb(start,.01,1,n))
    assert.deepEqual(sample.slice(0,2),start.slice(0,2))
    assert.deepEqual(sample.slice(4),start.slice(4))
    const r = Math.hypot(sample[2]-start[2],sample[3]-start[3])
    assert.ok(r > 0 && r <= .01)
  }
})

test('zero uncertainty gives zero misses even at the longest horizon', () => {
  for (const state of Object.values(SCENARIOS)) {
    const {errors} = forecast(Float64Array.from(state),{...DEFAULTS,error:0,ahead:6})
    assert.deepEqual(missRates(errors,0),[0,0,0])
    const traced = forecast(Float64Array.from(state),{...DEFAULTS,error:0,ahead:6},{trace:true})
    assert.deepEqual(traced.errors.map(radius90),[0,0,0])
  }
})

test('threshold is strict and the 90% radius is a nearest rank',()=>{
  const distances = Float64Array.of(10,5,4,3,2,1,6,7,8,9)
  assert.deepEqual(missRates([distances],7),[30])
  assert.equal(radius90(distances),9)
  assert.equal(distances[0],10)
})

test('the displayed paths, endpoint counts and timeline agree',()=>{
  const series = orbit('encounter')
  const {paths,errors} = forecast(series[at(3)],DEFAULTS,{trace:true})
  assert.equal(paths.length,100)
  assert.deepEqual(missRates(errors,.1),[65,16,59])
  const endpoint = series[at(5.5)]
  for (const [n,path] of paths.entries()) {
    const p = path.at(-1)
    for (let i=0; i<6; i+=2) {
      const distance = Math.hypot(p[i]-endpoint[i],p[i+1]-endpoint[i+1])
      assert.ok(Math.abs(distance-errors[i/2][n])<1e-9)
    }
  }
  assert.deepEqual(missRates(forecast(series[at(3)],DEFAULTS).errors,.1),[65,16,59])
  assert.deepEqual(missRates(forecast(series[at(6)],DEFAULTS).errors,.1),[0,0,0])
})

test('pairwise forces conserve momentum and the step is reversible',()=>{
  const state = start.slice()
  advance(state,1200)
  for (const i of [6,7]) {
    const sum = s=>s[i]+s[i+2]+s[i+4]
    assert.ok(Math.abs(sum(state)-sum(start))<1e-12)
  }
  advance(state,1200,-DT)
  assert.ok(state.every((x,i)=>Math.abs(x-start[i])<1e-9))
})

function energy(s) {
  let e = 0
  for (let i=0; i<6; i+=2) {
    e += (s[i+6]**2+s[i+7]**2)/2
    for (let j=0; j<i; j+=2)
      e -= 1/Math.hypot(s[i]-s[j],s[i+1]-s[j+1],SOFTENING)
  }
  return e
}

test('softened total energy stays bounded on the reference paths',()=>{
  for (const name in SCENARIOS) {
    const states = orbit(name)
    const initial = energy(states[0])
    for (const state of states) assert.ok(Math.abs(energy(state)-initial)<0.0001)
  }
})

test('halving the step changes default timeline samples by at most one percentage point',()=>{
  for (const name in SCENARIOS) {
    const standard = orbit(name), fine = orbit(name,DT/2)
    for (let k=0; k<=DURATION*10; k++) {
      const i = HISTORY*FPS+k*(FPS/10)
      const a = missRates(forecast(standard[i],DEFAULTS).errors,DEFAULTS.threshold)
      const b = missRates(forecast(fine[i],DEFAULTS,{dt:DT/2}).errors,DEFAULTS.threshold)
      assert.ok(a.every((x,j)=>Math.abs(x-b[j])<=1),name+' t='+k/10+' '+a+' vs '+b)
    }
  }
})
