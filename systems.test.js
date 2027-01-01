import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  advance, compile, DEFAULTS, DURATION, FPS, forecast, frameIndex, MAX_AHEAD, missRates,
  newBody, orbit, perturb, playback, preset, snapshot, SOFTENING, TRIALS, validate,
} from './physics.js'

const custom = bodies=>compile({anchor:0,bodies})
const pair = [newBody(0,0,-1,0), {...newBody(1,1,1,0),mass:2}]
const four = [...preset('encounter').bodies,{...newBody(3,3,0,1.5),mass:.25,vx:.35}]
const near = (a,b,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<tolerance, a+' vs '+b)

test('accelerations point towards the other body and scale with its mass',()=>{
  const {state,masses} = custom(pair)
  const dt = 1e-6
  advance(state,1,dt,masses)
  const force = 2 / (4+SOFTENING**2)**1.5
  near(state[4]/dt,2*force)
  near(state[6]/dt,-force)
  assert.equal(state[5],0)
})

function conserved({state:s,masses:m}) {
  let px=0, py=0, energy=0
  const v = m.length*2
  for (let i=0; i<m.length; i++) {
    px += m[i]*s[v+2*i]
    py += m[i]*s[v+2*i+1]
    energy += m[i]*(s[v+2*i]**2+s[v+2*i+1]**2)/2
    for (let j=0; j<i; j++) {
      energy -= m[i]*m[j]/Math.hypot(s[2*i]-s[2*j],s[2*i+1]-s[2*j+1],SOFTENING)
    }
  }
  return {px,py,energy}
}

test('mass-weighted energy and both momentum components are conserved',()=>{
  const sys = custom(four)
  const initial = conserved(sys)
  for (let i=0;i<12;i++) {
    advance(sys.state,1/sys.dt,sys.dt,sys.masses)
    const {px,py,energy} = conserved(sys)
    near(px,initial.px)
    near(py,initial.py)
    near(energy,initial.energy,.0001)
  }
})

test('permutation preserves accelerations and forecast counts by identity',()=>{
  const run = bodies=>{
    const sys = custom(bodies)
    const rates = missRates(forecast(sys.state,DEFAULTS,sys).errors,.1)
    advance(sys.state,100,sys.dt,sys.masses)
    return snapshot(bodies,sys.state).map((b,i)=>({...b,rate:rates[i]})).sort((a,b)=>a.id-b.id)
  }
  const actual = run(four), reversed = run([...four].reverse())
  actual.forEach((b,i)=>{
    for (const key of ['x','y','vx','vy','rate']) near(b[key],reversed[i][key])
  })
})

test('removing B or adding D preserves survivor offsets, D can be targeted alone',()=>{
  for (let trial=0;trial<TRIALS;trial++) {
    const sampled = (bodies,target=-1)=>{
      const sys=custom(bodies)
      return snapshot(bodies,perturb(sys.state,.01,target,trial,sys.ids))
    }
    const all = sampled(four)
    assert.deepEqual(sampled(four.slice(0,3)),all.slice(0,3))
    assert.deepEqual(sampled(four.filter(b=>b.id!==1)),all.filter(b=>b.id!==1))
    assert.deepEqual(sampled(four,3),[...four.slice(0,3),all[3]])
  }
})

test('custom starts exactly at the copied frame, with a complete final forecast',()=>{
  const src=preset('encounter'), sys=compile(src)
  const start=orbit(sys)[frameIndex(sys,3)]
  const copied=custom(snapshot(src.bodies,start))
  const {states}=playback(copied)
  assert.equal(frameIndex(copied,0),0)
  assert.deepEqual(states[0],start)
  assert.deepEqual(missRates(forecast(states[0],DEFAULTS,copied).errors,.1),[65,16,59])
  assert.equal(states.length,1+(DURATION+MAX_AHEAD)*FPS)
})

test('four-body packed paths match every endpoint distance and zero offsets',()=>{
  const system=custom(four)
  for (const error of [0,.01]) {
    const settings={...DEFAULTS,error,target:3}
    const {points,errors,future}=forecast(system.state,settings,{...system,packed:true})
    assert.deepEqual(errors,forecast(system.state,settings,system).errors)
    for (let n=0;n<TRIALS;n++) {
      const end=8*((n+1)*future.length-1)
      const ref=future.at(-1)
      for (let i=0;i<8;i+=2) {
        near(errors[i/2][n],Math.hypot(points[end+i]-ref[i],points[end+i+1]-ref[i+1]))
        if (!error) assert.equal(errors[i/2][n],0)
      }
    }
  }
})

test('invalid masses, non-finite values and overflow cannot produce results',()=>{
  for (const mass of [0,NaN,Infinity,10.01,.09]) assert.match(validate([pair[0],{...pair[1],mass}]),/Body B/)
  assert.match(validate([{...pair[0],vx:NaN},pair[1]]),/vx/)
  assert.throws(()=>orbit(custom([{...pair[0],vx:1e308},pair[1]])),/overflow/)
})

test('close heavy pair and six-body stress case agree with a finer solve',()=>{
  const six = structuredClone(four)
  six.push({...newBody(4,4,3,1),vy:.8},{...newBody(5,5,-2,-1),vy:-1})
  six[0].mass=10
  six[1].mass=1.05
  six[2].mass=.1
  const close=[{...pair[0],x:-.2,mass:.1,vy:1},{...pair[1],x:.2,mass:10}]
  for (const bodies of [close,six]) {
    const s=custom(bodies), finer={...s,dt:s.dt/2}
    const a=playback(s).states, b=orbit(finer,finer.dt/32)
    for (const time of [0,6,12]) {
      const i=frameIndex(s,time)
      const rates=(state,system)=>missRates(forecast(state,DEFAULTS,system).errors,.1)
      const actual=rates(a[i],s), expected=rates(b[i],finer)
      actual.forEach((rate,j)=>near(rate,expected[j],3))
    }
  }
})
