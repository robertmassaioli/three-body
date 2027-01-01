import {newBody, MAX_BODIES, SOFTENING, validate} from './physics.js'

export const ARROW_TIME=.5
export const maxMagnitude=1e6

export function problem(bodies) {
  for (const body of bodies) {
    for (const key of ['x','y','vx','vy']) {
      if (!Number.isFinite(body[key]) || Math.abs(body[key])>maxMagnitude)
        return 'Body '+body.label+' needs a finite '+key+' between −1,000,000 and 1,000,000.'
    }
    if (Number.isFinite(body.mass) && Number(body.mass.toFixed(2))!==body.mass)
      return 'Body '+body.label+' needs a mass in steps of 0.01 × M₀.'
  }
  return validate(bodies)
}

export function closePairs(bodies) {
  const pairs=[]
  for (const [i,a] of bodies.entries()) {
    for (const b of bodies.slice(i+1)) {
      if (Math.hypot(a.x-b.x,a.y-b.y)<SOFTENING) pairs.push(a.label+'–'+b.label)
    }
  }
  return pairs
}

export function velocity(body,tip) {
  return {vx:(tip.x-body.x)/ARROW_TIME, vy:(tip.y-body.y)/ARROW_TIME}
}

export function arrowTip({x,y,vx,vy}) {
  return {x:x+vx*ARROW_TIME,y:y+vy*ARROW_TIME}
}

// Each edit replaces a body or the entire list. Earlier lists can be kept
// intact for undo without copying or rounding any untouched coordinates.
export class Draft {
  constructor(bodies,source,nextId) {
    this.bodies=bodies.map(b=>({...b}))
    this.source=source
    this.nextId=nextId
    this.selected=this.bodies[0]?.id
    this.history=[]
    this.initial=this.snapshot()
  }
  snapshot() {
    return {bodies:this.bodies,selected:this.selected,source:this.source}
  }
  get current() { return this.bodies.find(b=>b.id===this.selected) }
  get dirty() { return this.history.length>0 }
  save() { this.history.push(this.snapshot()) }
  undo() {
    if (this.dirty) Object.assign(this,this.history.pop())
  }
  discard() {
    this.history=[]
    Object.assign(this,this.initial)
  }
  replace(bodies,source) {
    this.discard()
    this.save()
    this.bodies=bodies.map(b=>({...b}))
    this.source=source
    this.selected=bodies[0]?.id
  }
  add({x,y}) {
    if (this.bodies.length>=MAX_BODIES) return
    const slot=[...'ABCDEF'].findIndex(letter=>!this.bodies.some(b=>b.label===letter))
    this.save()
    this.selected=this.nextId++
    this.bodies=[...this.bodies,newBody(this.selected,slot,x,y)]
  }
  remove() {
    if (!this.current) return
    this.save()
    this.bodies=this.bodies.filter(b=>b.id!==this.selected)
    this.selected=this.bodies[0]?.id
  }
  update(fields,grouped=false) {
    if (!this.current) return
    if (!grouped) this.save()
    this.bodies=this.bodies.map(b=>b.id===this.selected ? {...b,...fields} : b)
  }
  freeze() {
    const error=problem(this.bodies)
    if (error) throw new Error(error)
    return Object.freeze({anchor:0,bodies:Object.freeze(this.bodies.map(b=>Object.freeze({...b})))})
  }
}
