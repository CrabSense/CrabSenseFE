import {rackSpec,rackFloor,rackPos,socket27} from './layout.mjs'
import {BOX_FLOOR} from './levels.mjs'
import {crabActivity,crabPose,MOLT_SECONDS,blend,replacementFor,restockBox} from './crabs.mjs'

// Rack-local coordinates. Positive Z is out through the acrylic door.
// The two trays stay in the aisle, on the operator's right.
export const trays={crab:[1.48,2.14,1.55],shell:[.76,2.14,1.55]}
export const hinge={y:.3856,z:.308}
export const firstPick=5.25,passTime=6.3
// Cart offset from the operator's workstation, and spacing between transfer racks.
export const dockX=rackPos.x-5.03, baySpacing=1.26
const mix=(a,b,u)=>a+(b-a)*u
export const between=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u))
export function slotAt(index){
  const row=Math.floor(index/rackSpec.columns),col=index%rackSpec.columns
  return {row,col,x:rackPos.x+(col-(rackSpec.columns-1)/2)*rackSpec.pitch,
    y:rackFloor+row*rackSpec.rise,z:rackPos.z}
}

export function canCollect(s,box){
  const crab=s.crabs[box-1]
  return !!crab&&!crab.harvested&&crabActivity(crab,s.elapsed).stage==='soft'
}

export function startHarvest(s,box,record=null){
  if(!Number.isInteger(box)||!s.crabs[box-1]||s.reference||s.harvest&&!s.harvest.done)return false
  const demo=!record||record.box!==box||!canCollect(s,box)
  s.harvest=makeJob([stopAt(s,box,record,demo)],demo)
  return true
}

function stopAt(s,box,record,demo){
  const index=box-1
  const reference=s.crabs[index]
  const hasShell=demo?!record||record.result==='shed':crabActivity(reference,s.elapsed).shell
  const sample=demo?{...reference,stage:hasShell?'molting':'soft',meal:null,cleared:false,started:s.elapsed-MOLT_SECONDS-1}:reference
  const pose=crabPose(sample,s.elapsed)
  const slot=slotAt(index)
  const bed=p=>[p.x*socket27.scale[0],slot.y+BOX_FLOOR,p.z*socket27.scale[2]]
  const close=firstPick+passTime*(hasShell?2:1)
  return {index,box,slot,record,occupant:reference,hasShell,close,duration:close+2.55,
    pose,crab:bed(pose),shell:bed(pose.shed),extra:0,targets:trays}
}

function legTo(x,to,first=false){
  const distance=to-x
  const count=Math.ceil(Math.abs(distance)/.59)
  const start=first?0:.85,end=start+count*.49
  return {x,distance,count,start,end,arrival:distance?end+1.07:1.25}
}

// A fresh blue tray has one animal per compartment. The cart visits the
// same aisle positions after the outgoing trays have slid onto the dock.
function deliveryRoute(stops){
  let x=dockX
  return stops.map(({box,index,slot,record,occupant},i)=>{
    const leg=legTo(x,slot.x,i===0)
    x=slot.x
    const extra=leg.arrival-2.85,close=firstPick+passTime
    const replacement=replacementFor(occupant)
    const pose=crabPose(replacement,0)
    return {index,box,slot,record,occupant,replacement,pose,leg,extra,hasShell:false,
      crab:[pose.x*socket27.scale[0],slot.y+BOX_FLOOR,pose.z*socket27.scale[2]],
      targets:{crab:i%2?trays.crab:trays.shell},close,duration:close+2.55+extra}
  })
}

const duration=route=>route.reduce((sum,stop)=>sum+stop.duration,0)

function makeJob(stops,demo){
  const last=stops.at(-1)
  const leg=legTo(last.slot.x,dockX)
  const swap={leg,duration:leg.end+3.6}
  const deliveries=deliveryRoute(stops)
  return {...stops[0],stops,step:0,demo,wide:false,done:false,time:0,
    phase:'harvest',swap,deliveries,vacancies:[],stocked:0,completed:[],
    elapsed:0,total:duration(stops)+swap.duration+duration(deliveries)}
}

export function replayHarvest(s){
  const job=s.harvest
  if(!job?.done)return
  s.harvest={...makeJob(job.stops,true),wide:job.wide}
}

// Walk the aisle once. Boxes directly above one another share a parking spot.
export function startRound(s,records,demo=false){
  if(s.reference||s.harvest&&!s.harvest.done)return false
  const targets=new Map()
  for(const record of records){
    const box=record.box
    if(!Number.isInteger(box)||!s.crabs[box-1]||record.reviewed)continue
    if(!demo&&(!['soft','shed','persisting'].includes(record.result)||!canCollect(s,box)))continue
    targets.set(box,stopAt(s,box,demo?null:record,demo))
  }
  if(targets.size<2)return false
  const stops=[...targets.values()].sort((a,b)=>a.slot.col-b.slot.col||a.slot.row-b.slot.row)
  let x=slotAt(0).x-2.75
  for(const [i,stop] of stops.entries()){
    stop.leg=legTo(x,stop.slot.x,i===0)
    stop.extra=stop.leg.arrival-2.85
    stop.duration+=stop.extra
    // The first animal goes in the back compartment, then the front.
    const z=i%2 ? .176 : -.176
    stop.targets={crab:[trays.crab[0],trays.crab[1],trays.crab[2]+z],
      shell:[trays.shell[0],trays.shell[1],trays.shell[2]+z]}
    x=stop.slot.x
  }
  s.harvest=makeJob(stops,demo)
  return true
}

function moveTo(job,route,step){
  Object.assign(job,route[step],{step,time:0})
}

function finishStop(s,job){
  if(job.phase==='harvest'){
    if(job.demo)job.vacancies.push(job.stops[job.step])
    else if(s.crabs[job.index]===job.occupant&&canCollect(s,job.box)){
      job.occupant.harvested=true
      job.occupant.cleared=true
      job.vacancies.push(job.stops[job.step])
      job.completed.push(job.record)
    }
    if(job.step+1<job.stops.length)return moveTo(job,job.stops,job.step+1)
    // The UI drains completed to acknowledge alerts. Keep the actual list
    // of vacated boxes separate, never rebuild it from all empty boxes.
    if(job.vacancies.length){
      if(job.vacancies.length!==job.stops.length){
        job.deliveries=deliveryRoute(job.vacancies)
        job.total=job.elapsed+job.swap.duration+duration(job.deliveries)
      }
      Object.assign(job,job.swap,{phase:'exchange',time:0})
      return
    }
  }else if(job.phase==='exchange'){
    job.phase='restock'
    return moveTo(job,job.deliveries,0)
  }else{
    // Commit only a closed door and only the vacancy we created.
    if(job.demo)job.stocked++
    else if(s.crabs[job.index]===job.occupant&&job.occupant.harvested){
      restockBox(s,job.index)
      job.stocked++
    }
    if(job.step+1<job.deliveries.length)return moveTo(job,job.deliveries,job.step+1)
  }
  job.elapsed=job.total
  job.done=true
}

export function advanceHarvest(s,dt){
  const job=s.harvest
  if(!job||job.done)return
  while(dt>0&&!job.done){
    const elapsed=Math.min(dt,job.duration-job.time)
    job.time+=elapsed
    job.elapsed+=elapsed
    dt-=elapsed
    if(job.time<job.duration-1e-7)return
    job.time=job.duration
    finishStop(s,job)
  }
}

// Position in the current box's coordinates. The next leg starts exactly at
// the previous stop. Both hands, planted feet, wheels and loads use this pose.
function pushMotion(job){
  const leg=job.leg
  if(!leg||!leg.distance)return {x:0,turn:0,steps:0}
  const t=job.time
  const u=Math.max(0,Math.min(1,(t-leg.start)/(leg.end-leg.start)))
  const travel=.56*u+.44*blend(0,1,u)
  const arrive=job.phase==='exchange'?0:blend(leg.end,leg.arrival-.1,t)
  const turn=(leg.start?blend(0,leg.start,t):1)-arrive
  return {x:leg.x+leg.distance*travel-job.slot.x,turn,steps:leg.count*travel}
}

export const trayPitch=.213
export function cargoPoint(stop,key,cart,level){
  const [x,y,z]=stop.targets[key]
  return [x+cart.x,y-(cart.deck-level)*trayPitch,z+cart.z]
}

export function harvestPhase(job){
  if(job.done)return 'Hoàn tất'
  if(job.phase==='exchange'){
    const t=job.time-job.leg.end
    if(t<.25)return 'Về trạm đổi khay'
    return t<1.68?'Chuyển khay đã thu':'Nhận khay cua mới'
  }
  const t=job.time-job.extra
  if(job.leg&&t<2.85)return job.leg.distance?'Đẩy xe đến hộp':'Chuyển tầng cùng cột'
  if(t<2.95)return 'Đi tới hộp'
  if(t<firstPick)return 'Mở cửa mica'
  if(t>=job.close)return 'Đóng cửa mica'
  if(job.phase==='restock'){
    const u=t-firstPick
    if(u<2.75)return 'Gắp cua mới từ khay'
    if(u<4.46)return 'Đưa cua vào hộp'
    return u<5.23?'Thả cua mới':'Rút kẹp khỏi hộp'
  }
  if(t<firstPick+passTime)return t<firstPick+3.55?'Lấy cua mềm':'Đặt cua vào khay'
  return t<firstPick+passTime+3.55?'Dọn vỏ cũ':'Đặt vỏ vào khay riêng'
}

// Both fork tips and the carried object follow this path. Lift before
// crossing the sill, then swing out to the tray before lowering the load.
function transfer(from,to,shelf,t,shell=false){
  const mouth=[.035,shelf+.236,.82]
  const points=[
    [0,mouth],[.86,[from[0],mouth[1],from[2]]],[1.49,from],[1.84,from],
    [2.53,[from[0],mouth[1],from[2]]],[3.28,mouth],[3.55,mouth],
    [4.37,[to[0],Math.max(to[1]+.32,mouth[1]),to[2]]],
    [4.96,to],[5.24,to],[5.65,[to[0],to[1]+.34,to[2]]],[passTime,mouth]
  ]
  let i=1
  while(i<points.length-1&&points[i][0]<t)i++
  const [t0,a]=points[i-1],[t1,b]=points[i]
  const tip=between(a,b,blend(t0,t1,t))
  const object=t<1.49?from:t>4.96?to:tip
  const swing=blend(3.55,4.37,t)-blend(5.65,passTime,t)
  const outside=blend(.36,.82,tip[2])*(1-swing)
  const yaw=.10*outside-(shell ? .79 : 1.19)*swing
  const pitch=-.35*(blend(.86,1.49,t)-blend(1.84,2.53,t))-.17*swing-.23*outside
  return {tip,object,swing,pitch,yaw,grip:blend(1.49,1.84,t)-blend(4.96,5.24,t)}
}

// Slides run in opposite bays at the same height as the trolley. Keep the
// occupants and their trays on one transform, including between stops.
function trayMotion(job,cart){
  const swapping=job.phase==='exchange',stocking=job.phase==='restock'
  const t=swapping?job.time-job.leg.end:0
  const dock=dockX-job.slot.x
  const fresh=job.step>0&&job.step%2===0
  cart.z=0
  cart.layer=Math.floor(job.step/2)
  cart.deck=cart.layer-(fresh&&!swapping?1-blend(0,.6,job.time):0)
  cart.open=fresh&&!swapping?blend(.57,1.03,job.time):1
  const last=Math.floor((job.stops.length-1)/2)
  const outgoing=stocking?{x:dock,z:-baySpacing,layer:last,deck:last,open:1}:cart
  if(swapping)outgoing.z=-baySpacing*blend(.25,1.58,t)

  const top=Math.floor((job.deliveries.length-1)/2)
  const layer=stocking?top-cart.layer:top
  // Fold the empty tray away before lifting the next full tray.
  const empty=stocking&&fresh?1-blend(0,.46,job.time):0
  const deck=layer+(stocking&&fresh?1-blend(.46,1.12,job.time):0)
  const incoming={x:stocking?cart.x:dock,z:stocking?0:baySpacing*(1-blend(1.68,3.2,t)),
    layer,deck,top,empty}
  return {outgoing,incoming}
}

export function stockPoint(stop,i,rack){
  return cargoPoint(stop,'crab',rack,rack.top-Math.floor(i/2))
}

export function harvestMotion(job){
  const {close,slot,targets}=job
  const swap=job.phase==='exchange',stocking=job.phase==='restock'
  const t=swap?0:job.time-job.extra
  const cart=pushMotion(job)
  const {outgoing,incoming}=trayMotion(job,cart)
  const door=blend(3.63,4.69,t)-blend(close+.57,close+1.63,t)
  const angle=-1.84*door
  const handle=[-.115,slot.y+hinge.y-.148*Math.cos(angle)-.125*Math.sin(angle),
    hinge.z-.148*Math.sin(angle)+.125*Math.cos(angle)]
  // Follow the same collision-free path in reverse. The jaws close on
  // the new animal in the tray and open only once it reaches the floor.
  const elapsed=t-firstPick
  const crab=transfer(job.crab,targets.crab,slot.y,stocking?passTime-elapsed:elapsed,stocking&&job.step%2===0)
  if(stocking&&elapsed<passTime-4.96)crab.object=stockPoint(job,job.step,incoming)
  const shell=job.hasShell?transfer(job.shell,targets.shell,slot.y,elapsed-passTime,true):null
  const pickingShell=job.hasShell&&elapsed>=passTime
  const tool=pickingShell?shell:crab
  const reach=blend(2.85,3.63,t)-blend(4.69,5.3,t)+blend(close-.15,close+.57,t)-blend(close+1.63,close+2.4,t)
  return {t,cart,outgoing,incoming,angle,handle,reach,tool,crab:crab.object,shell:shell?.object,pickingShell,
    working:blend(3.85,firstPick,t)-blend(close,close+1.55,t),
    lean:blend(2.62,3.6,t)-blend(close+1.62,close+2.5,t)}
}
