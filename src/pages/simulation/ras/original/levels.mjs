import { rackSpec, socket27, standpipe27, tanks, tub, drumSpec } from './layout.mjs'

// One display second represents one minute of water movement. Nominal
// volumes match level 3 with all six rack valves open.
export const LEVEL_TIME_SCALE=60
const [dx,dy,dz]=socket27.scale
export const BOX_FLOOR=socket27.top+standpipe27.floor*dy
export const OVERFLOW_MM=standpipe27.height
const litersPerMM=(rackSpec.binWidth*.84/dx)*(rackSpec.binDepth*.806/dz)/1e6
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
function gravity(volume,from,to,gain){
  const change=id=>100*(volume[id]-ref[id])/capacity[id]
  const flow=3600+gain*(change(from)-change(to))
  return flow<.001?0:Math.min(9000,flow)
}
export function advanceLevels(s,tiers,dt,maxFlow){
  const h=dt*LEVEL_TIME_SCALE/3600
  const store=s.storage
  const {columns,boxes,volumes:v,levels,bottomDrain,overflow,drainByBox,spillByBox}=store
  if(!s.connected){
    bottomDrain.fill(0)
    overflow.fill(0)
    drainByBox.fill(0)
    spillByBox.fill(0)
    store.treatment=store.bioLink=store.dc9=store.bottomLink=store.transfer=store.recovery=0
    return
  }
  const supply=tiers.reduce((a,b)=>a+b,0)
  // All connections read the same pre-step volumes. Limit by both donor
  // water and receiver space, so no clamping can discard or invent water.
  const limit=(q,from,to)=>Math.max(0,Math.min(q,v[from]/h,(capacity[to]-v[to])/h))
  store.treatment=limit(gravity(v,'drum','bio',240),'drum','bio')
  store.bioLink=limit(gravity(v,'bio','skimmer',720),'bio','skimmer')
  const through=limit(gravity(v,'skimmer','sump',480),'skimmer','sump')
  store.dc9=through*.5*s.skimmerFlow
  store.bottomLink=through-store.dc9
  store.transfer=limit(supply,'sump','coral')
  store.recovery=limit(gravity(v,'coral','tub',150),'coral','tub')

  let returned=0
  for(let i=0;i<tiers.length;i++){
    let bottom=0,spill=0
    for(let j=0;j<columns;j++){
      const index=i*columns+j
      const depth=Math.max(0,boxes[index]/litersPerMM)
      // Gravity drain and open standpipe. At 100 mm both pass 120 L/h.
      const drain=Math.min(Math.max(0,boxes[index]/h),12*Math.sqrt(depth)*s.drainValves[i].opening)
      // If the water first reaches the lip within this step, only the
      // remaining fraction of the step can spill. Average that rising
      // head over the wet interval, so even a fast fill starts on time.
      const head=depth-OVERFLOW_MM
      const rise=h*(tiers[i]/columns-drain)/litersPerMM
      const crosses=head<=0&&head+rise>0
      const over=7.5*(crosses ? .5*(head+rise)**2/rise : Math.max(0,head))
      drainByBox[index]=drain
      spillByBox[index]=over
      bottom+=drain
      spill+=over
    }
    bottomDrain[i]=bottom
    overflow[i]=spill
    returned+=bottom+spill
  }
  const ratio=returned>0?Math.max(0,Math.min(1,(capacity.drum-v.drum)/(h*returned))):1
  for(let i=0;i<tiers.length;i++){
    bottomDrain[i]*=ratio
    overflow[i]*=ratio
    for(let j=0;j<columns;j++){
      const index=i*columns+j
      drainByBox[index]*=ratio
      spillByBox[index]*=ratio
      boxes[index]=Math.max(0,boxes[index]+h*(tiers[i]/columns-drainByBox[index]-spillByBox[index]))
    }
  }
  v.drum+=h*(returned*ratio-store.treatment)
  v.bio+=h*(store.treatment-store.bioLink)
  v.skimmer+=h*(store.bioLink-through)
  v.sump+=h*(through-store.transfer)
  v.coral+=h*(store.transfer-store.recovery)
  v.tub+=h*(store.recovery-supply)
  for(const id of ids)levels[id]=100*v[id]/capacity[id]
  store.travel+=dt*store.treatment/maxFlow
  store.bioTravel+=dt*store.bioLink/maxFlow
  store.recoveryTravel+=dt*store.recovery/maxFlow
}
