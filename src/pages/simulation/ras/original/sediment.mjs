import { rackSpec, drumSpec, spray } from './layout.mjs'
import { gutter, arrivalTime } from './waste.mjs'

const {rows,columns}=rackSpec
const turn=2*Math.PI
const perBox=24
export const grainCount=perBox*rows*columns
// Representative particles, not measured masses. A loaded screen raises
// the upstream level seen by the same sensor used in the Drum controls.
export const screenHead=s=>s.sediment?.head??0
const noise=i=>{const n=Math.sin(i*83.456+56)*6518;return n-Math.floor(n)}

export function sedimentBatch(storage){
  const width=storage?.columns??columns
  const installed=Array.from({length:rows*width},(_,i)=>i)
    .filter(i=>!storage?.taps||storage.taps.active[i])
  const grains=Array.from({length:installed.length*perBox},(_,id)=>{
    const box=installed[Math.floor(id/perBox)]
    return {id,box,tier:Math.floor(box/width),col:box%width,stage:'bed',u:0,
      lift:.52+3.85*noise(id+72),pace:.86+.24*noise(id+140),
      // Scatter across the five nozzle footprints, away from the rims.
      x:spray.x[id%drumSpec.nozzles]+(noise(id+43)-.5)*5.1,
      angle:2.35+noise(id+67)*2.55}
  })
  return {grains,bed:grains.length,pipe:0,screen:0,waste:0,line:0,out:0,atY:0,head:0}
}

// Each branch has its own clock. Only after a particle crosses its tier
// valve can another tier's water carry it down the shared vertical stack.
function advance(g,s,dt,stack,total){
  const {tier,box}=g
  const {bottomDrain,drainByBox}=s.storage
  const move=(q,nominal,seconds)=>{
    if(q<=0||!s.connected)return false
    g.u+=dt*g.pace*Math.sqrt(q/nominal)/seconds
    return g.u>=1
  }
  function enter(stage){g.stage=stage;g.u=0}
  switch(g.stage){
    case 'bed':
      if(move(drainByBox[box],120,g.lift))enter('tap')
      break
    case 'tap':
      if(move(drainByBox[box],120,.38))enter('row')
      break
    case 'row':
      if(move(bottomDrain[tier],600,g.col===0?.74:.56)){
        if(g.col>0){g.col--;g.u=0}
        else {g.level=tier;enter(tier?'stack':'bend')}
      }
      break
    case 'stack':
      if(move(stack[g.level],600,.69)){
        g.level--
        g.u=0
        if(!g.level)enter('bend')
      }
      break
    case 'bend':
      if(move(stack[0],1200,2.6))enter('mixed')
      break
    case 'mixed':
      if(move(total,3600,.87))enter('entry')
      break
    case 'entry':
      if(move(total,3600,1.18)){
        enter('mesh')
        // Attach in the mesh's rotating frame. Material arriving partway
        // through a rinse must wait until it actually passes the spray bar.
        g.hit=s.rotation+turn+spray.tilt-g.angle
      }
      break
    case 'mesh':
      if(s.rotation>=g.hit)enter('gutter')
      break
    case 'gutter':
      g.u+=dt
      if(g.u>=gutter.fall+(g.x-gutter.exit)/gutter.speed){
        g.u-=gutter.fall+(g.x-gutter.exit)/gutter.speed
        g.stage='line'
      }
      break
    case 'line':
      g.u+=dt
      if(g.u>=arrivalTime(s)){
        g.landed=s.elapsed
        enter('out')
      }
      break
  }
}

export function advanceSediment(s,dt){
  const stock=s.sediment
  if(!stock)return
  if(stock.out===stock.grains.length&&stock.head===0)return
  const stack=[]
  let sum=0
  for(let i=rows-1;i>=0;i--)stack[i]=sum+=s.storage.bottomDrain[i]
  const total=s.storage.overflow.reduce((n,q)=>n+q,sum)
  stock.bed=stock.pipe=stock.screen=stock.waste=stock.line=stock.out=stock.atY=0
  for(const g of stock.grains){
    advance(g,s,dt,stack,total)
    if(g.stage==='bed')stock.bed++
    else if(g.stage==='mesh')stock.screen++
    else if(g.stage==='gutter'||g.stage==='line'){
      stock.waste++
      if(g.stage==='line')stock.line++
    }
    else if(g.stage==='out')stock.out++
    else {
      stock.pipe++
      if(g.stage==='mixed'||(g.stage==='bend'&&g.u>.75))stock.atY++
    }
  }
  // Water backs up over time as mesh openings clog. When the jets clear
  // the screen, the dirty chamber equalises faster than it fills.
  const target=Math.min(48,stock.screen*44/(perBox*columns))
  const response=target>stock.head?6:.55
  stock.head+=(target-stock.head)*(1-Math.exp(-dt/response))
  if(!target&&stock.head<.001)stock.head=0
}
