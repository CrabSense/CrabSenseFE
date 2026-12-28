import { rackSlots, rackSpec, socket27, standpipe27, tanks, tub, drumSpec } from './layout.mjs'

// One display second represents one minute of water movement. Nominal
// volumes match level 3 with all six rack valves open.
export const LEVEL_TIME_SCALE=60
const [dx,dy,dz]=socket27.scale
export const BOX_FLOOR=socket27.top+standpipe27.floor*dy
export const OVERFLOW_MM=standpipe27.height
const litersPerMM=(rackSpec.binWidth*.84/dx)*(rackSpec.binDepth*.806/dz)/1e6
export const MENISCUS=.0035
const boxLimit=(rackSlots[0].pipeY-rackSlots[0].pipeRadiusY-MENISCUS-BOX_FLOOR)/dy*litersPerMM

// All fitted taps on a tier have the same flow. Throttle the inlet over
// the last second of available space instead of clipping the water surface
// or losing volume if the return pump cannot keep up.
export function availableFeed({columns,taps,boxes},tier){
  let space=boxLimit
  for(let i=tier*columns;i<(tier+1)*columns;i++){
    if(!taps||taps.active[i])space=Math.min(space,boxLimit-boxes[i])
  }
  return Math.max(0,space)*3600*(taps?.counts[tier]??columns)
}
const vessels=[tub,...tanks]
const nominal={drum:48,...Object.fromEntries(vessels.map(t=>[t.id,
  t===tub?100*(tub.water-tub.base)/(tub.height-tub.base):t.level]))}
// The Drum uses the 26 cm operating range of its level probe.
const capacity={drum:drumSpec.width*drumSpec.depth*26/1000,
  ...Object.fromEntries(vessels.map(t=>[t.id,t.capacity]))}
const ids=Object.keys(capacity)
const ref=Object.fromEntries(ids.map(id=>[id,nominal[id]*capacity[id]/100]))
export function newStorage(columns=rackSpec.columns){
  const boxes=Array.from({length:rackSpec.rows*columns},()=>100*litersPerMM)
  return {
    columns,boxes,drainByBox:boxes.map(()=>120),spillByBox:boxes.map(()=>120),volumes:{...ref},levels:{...nominal},
    bottomDrain:Array(rackSpec.rows).fill(600),overflow:Array(rackSpec.rows).fill(600),
    treatment:3600,bioLink:3600,bottomLink:1800,dc9:1800,transfer:3600,recovery:3600,
    travel:0,bioTravel:0,recoveryTravel:0
  }
}
export const boxDepth=(s,index)=>s.storage.boxes[index]/litersPerMM
export const boxSurface=(s,index)=>BOX_FLOOR+boxDepth(s,index)*dy
export function tankSurface(s,spec){
  return spec.base+(spec.height-spec.base)*s.storage.levels[spec.id]/100
}

// Illustrative linear head differences, in L/h per percentage point of
// working depth. The nominal offsets account for unlike vessel datums.
function gravity(volume,from,to,gain,drive=3600){
  if(!drive)return 0
  const change=id=>100*(volume[id]-ref[id])/capacity[id]
  const flow=drive+gain*(change(from)-change(to))
  return flow<.001?0:Math.min(9000,flow)
}
export function advanceLevels(s,tiers,dt,maxFlow){
  // Keep the accelerated demo separate from a controller that reports in
  // real time. A zero-duration read refreshes the streams without moving water.
  const h=dt*(s.independentPumps?1:LEVEL_TIME_SCALE)/3600
  const step=h||.05/3600
  const store=s.storage
  const {columns,boxes,volumes:v,levels,bottomDrain,overflow,drainByBox,spillByBox}=store
  if(!s.connected&&!s.independentPumps){
    bottomDrain.fill(0)
    overflow.fill(0)
    drainByBox.fill(0)
    spillByBox.fill(0)
    store.treatment=store.bioLink=store.dc9=store.bottomLink=store.transfer=store.recovery=0
    return
  }
  let supply=tiers.reduce((a,b)=>a+b,0)
  // The two measured pump outputs can disagree. Limit the source draw to
  // the water still in the tank while the settling pump is stopped.
  if(s.independentPumps && supply>0 && supply*step>v.tub){
    const fraction=Math.max(0,v.tub/(supply*step))
    for(let i=0;i<tiers.length;i++)tiers[i]*=fraction
    supply*=fraction
  }
  // All connections read the same pre-step volumes. Limit by both donor
  // water and receiver space, so no clamping can discard or invent water.
  const limit=(q,from,to)=>Math.max(0,Math.min(q,v[from]/step,(capacity[to]-v[to])/step))
  const paths=s.paths
  const driven=s.independentPumps
  // The screen passes water independently of its rinse motor. The DC9
  // spout and submerged bypass share the inlet, but the spout also works
  // with just the skimmer pump drawing from its own tank.
  const drive=driven?supply:3600
  const input=driven&&(!s.connected||paths?.clean===false)?0:drive
  store.treatment=limit(gravity(v,'drum','bio',240,input),'drum','bio')
  const bio=driven&&paths?.bio===false?0:input
  store.bioLink=limit(gravity(v,'bio','skimmer',720,bio),'bio','skimmer')
  const passive=driven&&paths?.settling===false?0:bio
  const bypass=gravity(v,'skimmer','sump',480,passive)
  const dc9=driven&&paths?.settling===false?0:(passive?bypass:3600)*.5*s.skimmerFlow
  const through=limit(Math.max(bypass,dc9),'skimmer','sump')
  store.dc9=passive?through*.5*s.skimmerFlow:through
  store.bottomLink=through-store.dc9
  const lift=driven ? (s.liftPump&&paths?.lift!==false?maxFlow*s.liftSpeed/5:0) : supply
  store.transfer=limit(lift,'sump','coral')
  const recovery=driven?(paths?.recovery===false?0:lift):3600
  store.recovery=limit(gravity(v,'coral','tub',150,recovery),'coral','tub')

  let returned=0
  for(let i=0;i<tiers.length;i++){
    let bottom=0,spill=0
    const flowing=!driven||s.connected&&tiers[i]>0
    const taps=Math.max(1,store.taps?.counts[i]??columns)
    for(let j=0;j<columns;j++){
      const index=i*columns+j
      if(store.taps&&!store.taps.active[index]){
        drainByBox[index]=spillByBox[index]=0
        continue
      }
      const depth=Math.max(0,boxes[index]/litersPerMM)
      // Gravity drain and open standpipe. At 100 mm both pass 120 L/h.
      const drain=flowing?Math.min(Math.max(0,boxes[index]/step),12*Math.sqrt(depth)*s.drainValves[i].opening):0
      // If the water first reaches the lip within this step, only the
      // remaining fraction of the step can spill. Average that rising
      // head over the wet interval, so even a fast fill starts on time.
      const head=depth-OVERFLOW_MM
      const rise=h*(tiers[i]/taps-drain)/litersPerMM
      const crosses=head<=0&&head+rise>0
      const over=flowing?7.5*(crosses ? .5*(head+rise)**2/rise : Math.max(0,head)):0
      drainByBox[index]=drain
      spillByBox[index]=over
      bottom+=drain
      spill+=over
    }
    bottomDrain[i]=bottom
    overflow[i]=spill
    returned+=bottom+spill
  }
  const ratio=returned>0?Math.max(0,Math.min(1,(capacity.drum-v.drum)/(step*returned))):1
  for(let i=0;i<tiers.length;i++){
    bottomDrain[i]*=ratio
    overflow[i]*=ratio
    const taps=Math.max(1,store.taps?.counts[i]??columns)
    for(let j=0;j<columns;j++){
      const index=i*columns+j
      if(store.taps&&!store.taps.active[index])continue
      drainByBox[index]*=ratio
      spillByBox[index]*=ratio
      if(!driven||s.loop)boxes[index]=Math.max(0,boxes[index]+h*(tiers[i]/taps-drainByBox[index]-spillByBox[index]))
    }
  }
  // An incomplete diagram can show individual live branches. Only a
  // closed loop has enough endpoints to redistribute tank volumes.
  if(!driven||s.loop){
    v.drum+=h*(returned*ratio-store.treatment)
    v.bio+=h*(store.treatment-store.bioLink)
    v.skimmer+=h*(store.bioLink-through)
    v.sump+=h*(through-store.transfer)
    v.coral+=h*(store.transfer-store.recovery)
    v.tub+=h*(store.recovery-supply)
    for(const id of ids)levels[id]=100*v[id]/capacity[id]
  }
  store.travel+=dt*store.treatment/maxFlow
  store.bioTravel+=dt*store.bioLink/maxFlow
  store.recoveryTravel+=dt*store.recovery/maxFlow
}
