import { newScanner, advanceCamera } from './rail.mjs'
import { advanceHarvest } from './harvest.mjs'
import { newCrabs } from './crabs.mjs'
import { drumSpec, rackSpec } from './layout.mjs'
import { advanceLevels, availableFeed, newStorage } from './levels.mjs'
import { sedimentBatch, advanceSediment, screenHead } from './sediment.mjs'
import { WASH_SECONDS, newEffluent, advanceEffluent } from './waste.mjs'

export const AIR = {
  'ACO-012A': { watts: 390, litersPerMinute: 158, outlets: 22 },
  'ACO-001': { watts: 18, litersPerMinute: 25, outlets: 6 }
}
export const BOXES = rackSpec.rows*rackSpec.columns
export const MAX_FLOW = 6000
export { WASH_SECONDS }
export const THRESHOLD = 80
export const BASE_LEVEL = 48
const VALVE_SECONDS = .7

export function initialState(columns=rackSpec.columns) {
  return {
    // Both rack collectors join the Drum inlet through the reducing Y.
    crabs:newCrabs(BOXES), storage:newStorage(columns), effluent:newEffluent(), boxCycle:null, sediment:null, loop:false, connected: true, elapsed: 0, paused: false, pump: true, speed: 3, air: true, airTime: 0, airLift: 1, model: 'ACO-012A',
    feedValves:Array.from({length:rackSpec.rows},()=>({target:1,opening:1,motion:0})),
    drainValves:Array.from({length:rackSpec.rows},()=>({target:1,opening:1,motion:0,overflowMotion:0})),
    liftPump:true, liftSpeed:3, liftMotion:0, dischargeMotion:0, bypassMotion:0,
    skimmer: true, skimmerTime: 0, foam: 1,
    skimmerValve: true, valveTravel: 1, skimmerFlow: 1,
    rail: true, scheduled: true, interval: 60, sensor: true,
    lastWash: 0, washLeft: 0, washLevel: BASE_LEVEL, reason: '', washes: 0, dirtyLevel: BASE_LEVEL,
    motion: 0, rotation: 0, scanner:newScanner(),pendingReferences:new Map()
  }
}

// Supply a fixed share of pump capacity per tier. Linear throttling is
// illustrative; closing one tier does not redistribute flow to the others.
function setOpening(s,valve,value){
  if(s.paused||!valve||!Number.isFinite(value))return
  s.boxCycle=null // A manual command takes over at the current water level.
  if(s.sediment)s.sediment.sequence=null
  valve.target=Math.max(0,Math.min(1,value))
}
export function setFeedOpening(s,tier,value){
  setOpening(s,s.feedValves[tier],value)
}
export function setDrainOpening(s,tier,value){
  setOpening(s,s.drainValves[tier],value)
}
export function tierRate(s,tier){
  const ready=s.pump&&(s.independentPumps ? s.paths?.feed!==false&&s.storage.volumes.tub>0 : !s.loop||s.connected&&s.liftPump)
  if(!ready)return 0
  const count=s.storage.taps?.counts[tier]
  const share=count==null?1:Math.min(1,count/rackSpec.columns)
  const fraction=s.feedValves[tier].opening*share/rackSpec.rows
  const capacity=MAX_FLOW*s.speed/5
  if(!s.independentPumps||!s.loop)return capacity*fraction
  const supply=Math.min(capacity,s.storage.volumes.tub*3600)
  return Math.min(supply*fraction,availableFeed(s.storage,tier))
}
function turnValve(valve,travel){
  const delta=valve.target-valve.opening
  valve.opening=Math.abs(delta)<=travel?valve.target:valve.opening+Math.sign(delta)*travel
}
// Prepare an empty rack for a single demonstration. Run the existing return
// circuit off-screen so the 15 boxes' water goes back into the tanks.
export function startBoxCycle(s){
  if(s.paused||!s.loop||!s.connected||s.boxCycle)return
  s.boxCycle={phase:'fill',time:0,pump:s.pump,liftPump:s.liftPump,
    feeds:s.feedValves.map(v=>v.target),drains:s.drainValves.map(v=>v.target)}
  for(const v of s.drainValves)v.opening=1
  const off=s.feedValves.map(()=>0)
  for(let i=0;i<300&&s.storage.boxes.some(l=>l>0);i++)advanceLevels(s,off,.05,MAX_FLOW)
  s.pump=s.liftPump=true
  for(const v of s.feedValves){v.opening=0;v.target=1}
  for(const v of s.drainValves)v.opening=v.target=0
}
export function stopBoxCycle(s){
  const cycle=s.boxCycle
  if(!cycle)return
  s.pump=cycle.pump
  s.liftPump=cycle.liftPump
  s.feedValves.forEach((v,i)=>v.target=cycle.feeds[i])
  s.drainValves.forEach((v,i)=>v.target=cycle.drains[i])
  s.boxCycle=null
}
function advanceBoxCycle(s,dt){
  const cycle=s.boxCycle
  if(cycle.phase==='fill'){
    if(s.storage.spillByBox.every(q=>q>0))cycle.phase='spill'
  }else if(cycle.phase==='spill'){
    cycle.time+=dt
    if(cycle.time<3.5)return
    cycle.phase='drain'
    cycle.time=0
    for(const v of s.feedValves)v.target=0
    for(const v of s.drainValves)v.target=1
  }else if(s.storage.boxes.every(l=>l===0)){
    cycle.time+=dt
    if(cycle.time>=1)stopBoxCycle(s)
  }
}
// A new batch is an explicit preview action. Normal changes of viewpoint
// retain the grains already in the collectors and on the screen.
export function prepareSediment(s,tier=0,auto=false){
  if(!s.loop||s.paused)return
  stopBoxCycle(s)
  s.sediment=sedimentBatch(s.storage)
  for(const v of s.drainValves)v.target=v.opening=0
  if(auto){
    s.pump=s.liftPump=true
    for(const v of s.feedValves)v.target=1
    s.sediment.sequence={tier,next:0,start:s.elapsed}
  }
}
function advanceRack(s,dt){
  if(s.loop&&!s.sediment)s.sediment=sedimentBatch(s.storage)
  const seq=s.sediment?.sequence
  if(seq&&seq.next<rackSpec.rows&&s.elapsed-seq.start>=1+seq.next*1.2){
    s.drainValves[(seq.tier+seq.next)%rackSpec.rows].target=1
    seq.next++
  }
  for(const [i,valve] of s.feedValves.entries()){
    turnValve(valve,dt/VALVE_SECONDS)
    turnValve(s.drainValves[i],dt/VALVE_SECONDS)
  }
  const tiers=s.feedValves.map((_,i)=>tierRate(s,i))
  advanceLevels(s,tiers,dt,MAX_FLOW)
  if(s.boxCycle)advanceBoxCycle(s,dt)
  advanceSediment(s,dt)
  for(const [i,valve] of s.feedValves.entries()){
    const drain=s.drainValves[i]
    // Integrate the actual opening. Changing the target must not move
    // existing highlights backwards or restart a running branch.
    const scale=dt*rackSpec.rows/MAX_FLOW
    valve.motion+=scale*tiers[i]
    drain.motion+=scale*(s.loop||s.independentPumps?s.storage.bottomDrain[i]:tiers[i]*drainShare(drain))
    drain.overflowMotion+=scale*(s.loop||s.independentPumps?s.storage.overflow[i]:tiers[i]*(1-drainShare(drain)))
  }
}

// The individual fitting previews still show their nominal split. In
// the closed circuit the two outlet rates depend on actual water depth.
const drainShare=valve=>.5*valve.opening
export function rackWater(s){
  const tiers=s.feedValves.map((_,i)=>tierRate(s,i))
  const supply=tiers.reduce((sum,rate)=>sum+rate,0)
  const modeled=s.loop||s.independentPumps
  const bottomDrain=modeled?[...s.storage.bottomDrain]:tiers.map((rate,i)=>rate*drainShare(s.drainValves[i]))
  const overflow=modeled?[...s.storage.overflow]:tiers.map((rate,i)=>rate-bottomDrain[i])
  const drainTotal=bottomDrain.reduce((sum,rate)=>sum+rate,0)
  const overflowTotal=modeled?overflow.reduce((sum,rate)=>sum+rate,0):supply-drainTotal
  const returning=s.connected?(modeled?overflowTotal+drainTotal:supply):0
  return {supply,perBox:supply/BOXES,tiers,bottomDrain,overflow,drainTotal,overflowTotal,returning}
}
// Both clean outlets draw from the same Drum chamber.
export function cleanFlow(s,returning){
  const treatment=s.loop||s.independentPumps?s.storage.treatment:returning??rackWater(s).returning
  const travel=s.loop||s.independentPumps?s.storage.travel:s.feedValves.reduce((sum,valve)=>sum+valve.motion,0)/rackSpec.rows
  return {treatment,perOutlet:treatment/drumSpec.outletZ.length,travel}
}
// The DC9 discharge and submerged connection are parallel paths into
// the settling tank. At full opening each carries half of the inflow.
export function treatmentFlow(s,returning){
  const clean=cleanFlow(s,returning)
  if(s.loop||s.independentPumps){
    const {transfer,dc9,bottomLink,bioLink,recovery}=s.storage
    return {...clean,transfer,dc9,bottomLink,bioLink,recovery}
  }
  const transfer=s.liftPump?MAX_FLOW*s.liftSpeed/5:0
  return {...clean,transfer,dc9:MAX_FLOW*s.skimmerFlow,bottomLink:transfer,bioLink:transfer,recovery:transfer}
}
export function water(s) {
  const rack=rackWater(s)
  return { ...rack, ...treatmentFlow(s,rack.returning),
    levels:{...s.storage.levels,drum:drumProbe(s)} }
}
export function drumProbe(s){
  // The probe sees the hydraulic level plus upstream head from fouling.
  return Math.min(100,Math.max(0,s.storage.levels.drum+s.dirtyLevel-BASE_LEVEL+screenHead(s)))
}
// The handle and outlet use the same eased quarter-turn. Flow is relative
// to the open position and feeds the first settling chamber.
export function valveOpening(s) {
  const t = s.valveTravel
  return t * t * (3 - 2 * t)
}
function advanceSkimmer(s, dt) {
  if (s.skimmer) s.skimmerTime += dt
  s.foam = s.skimmer ? Math.min(1, s.foam + dt/1.8) : Math.max(0, s.foam - dt/1.25)
  s.valveTravel = s.skimmerValve ? Math.min(1, s.valveTravel + dt/VALVE_SECONDS)
    : Math.max(0, s.valveTravel - dt/VALVE_SECONDS)
  // Allow the jet to build up or die away when the pump switches.
  const target = s.skimmer ? valveOpening(s) : 0
  s.skimmerFlow += Math.max(-dt/.22, Math.min(dt/.28, target - s.skimmerFlow))
}
export function dueIn(s) {
  return Math.max(0, s.interval - (s.elapsed - s.lastWash))
}
export function rinse(s, reason = 'Thủ công') {
  if (s.washLeft || s.paused) return
  s.reason = reason
  s.washLevel = s.dirtyLevel
  s.washes++
  s.washLeft = WASH_SECONDS
  s.effluent.pulses.push({start:s.elapsed,delivered:0})
  if(!s.sediment){
    // Keep both sets of preview flecks when two rinses follow one another.
    s.effluent.previewTimes.push(s.elapsed)
    if(s.effluent.previewTimes.length>2)s.effluent.previewTimes.shift()
  }
}
function automatic(s) {
  if (s.sensor && drumProbe(s) >= THRESHOLD) rinse(s, 'Mức cao')
  else if (s.scheduled && dueIn(s) <= 0) rinse(s, 'Hẹn giờ')
}
export function highLevel(s) {
  if (s.washLeft || s.paused) return
  s.dirtyLevel = THRESHOLD + 4 + BASE_LEVEL - s.storage.levels.drum
  automatic(s)
}

export function tick(s, seconds, onStop) {
  if (s.paused || seconds <= 0 || !Number.isFinite(seconds)) return
  // Small steps keep the two drum triggers deterministic even at low frame rates.
  const steps = Math.ceil(seconds / 0.05), dt = seconds / steps
  for (let i = 0; i < steps; i++) {
    s.elapsed += dt
    if(s.harvest&&!s.harvest.done)advanceHarvest(s,dt)
    else advanceCamera(s,dt,onStop)
    advanceSkimmer(s, dt)
    advanceEffluent(s)
    advanceRack(s,dt)
    // Each stage integrates its own water and motor motion.
    // Integrate each parallel path separately so toggling the DC9 never
    // restarts highlights or moves them back towards the skimmer.
    const flow=treatmentFlow(s)
    s.dischargeMotion+=dt*flow.dc9/MAX_FLOW
    s.bypassMotion+=dt*flow.bottomLink/MAX_FLOW
    s.liftMotion+=dt*flow.transfer/MAX_FLOW
    if(s.independentPumps){
      if(s.pump) s.motion+=dt*s.speed/5
      if(s.liftPump) s.liftMotorMotion+=dt*s.liftSpeed/5
    }else s.motion+=dt*(s.loop?flow.transfer/MAX_FLOW:s.pump?s.speed/5:0)
    // Airlift builds gradually. On shutdown the buoyant carriers coast to the surface.
    const lift=s.air?(s.model==='ACO-001'?.42:1):0
    s.airLift+=Math.max(-dt/2,Math.min(dt/1.25,lift-s.airLift))
    s.airTime+=dt*s.airLift
    if (s.washLeft > 0) {
      const delta = Math.min(s.washLeft, dt)
      s.dirtyLevel += (BASE_LEVEL - s.dirtyLevel) * delta / s.washLeft
      s.rotation += delta * Math.PI * 2 / 3
      s.washLeft -= delta
      if (s.washLeft < 1e-7) {
        s.washLeft = 0
        s.dirtyLevel = BASE_LEVEL
        s.lastWash = s.elapsed
        if(s.controllerMode && s.drumOn)rinse(s,'Controller')
      }
    } else {
      // Standalone equipment previews have no traced rack load. In the
      // circuit only particles that reach the mesh add fouling head.
      if(!s.sediment&&flow.treatment>0)s.dirtyLevel=Math.min(96,s.dirtyLevel+dt*1.2*flow.treatment/MAX_FLOW)
      automatic(s)
    }
  }
}
