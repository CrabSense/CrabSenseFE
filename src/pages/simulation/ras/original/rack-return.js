import * as T from 'three'
import { V, group } from './geometry.js'
import { rackWater, MAX_FLOW } from './simulation.mjs'
import { rackSpec, socket34, drop27, drain34, drainElbow34, drumWye, drumInlet, drumSpec, cm, mm } from './layout.mjs'
import { clearPVC, stream } from './pipe-flow.js'

const [dx,dy,dz]=socket34.scale
const boreScale=Math.min(dx,dy,dz)/2

// The same PVC meshes are also used for inspecting the shoulders. Switch only
// the return parts to clear walls and retain their original section materials.
function clearWalls(shelves,risers,drops,inlet){
  const items=[]
  function remember(obj){
    if(!obj.isMesh||obj.name.endsWith('-plug-34'))return
    // The quarter-turn ball, handle and union nuts stay solid.
    if(obj.name!=='valve-sockets'){
      for(let p=obj.parent;p;p=p.parent)if(p.name==='drain-valve-34')return
    }
    items.push({obj,material:obj.material,shadow:obj.castShadow})
  }
  for(const {sockets} of shelves)for(const line of sockets.lines)line.traverseVisible(remember)
  risers.traverse(remember)
  drops.traverse(remember)
  if(inlet) remember(inlet)
  return enabled=>{
    for(const {obj,material,shadow} of items){
      obj.material=enabled?clearPVC:material
      obj.castShadow=!enabled&&shadow
    }
  }
}

// Match the actual 90° elbow in its local millimetres. The two rack axes
// use slightly different scales, so transform the control points as well.
function toY(top,elbow,hub){
  const tangent=drainElbow34.reach-drainElbow34.depth-1
  const k=tangent*(1-4*(Math.SQRT2-1)/3)
  const at=(x,y)=>elbow.localToWorld(V(x,y,0))
  const a=at(0,tangent), b=at(-tangent,0)
  const path=new T.CurvePath()
  path.add(new T.LineCurve3(top,a))
  path.add(new T.CubicBezierCurve3(a,at(0,k),at(-k,0),b))
  path.add(new T.LineCurve3(b,hub))
  return path
}

export function rackReturn(scene,{shelves,wasteRisers,wasteDrops,offset=0},inlet){
  const root=group(scene)
  root.name='rack-return-water'
  const walls=clearWalls(shelves,wasteRisers,wasteDrops,inlet)
  const hub=V(...drumWye.center)
  hub.x-=offset
  const radius=drain34.inside*boreScale
  const level=shelves.map(({sockets})=>sockets.lines.map(()=>group(root)))
  const vertical=group(root), lower=group(root)
  const capacity=MAX_FLOW/rackSpec.rows
  const world=obj=>obj.getWorldPosition(V())
  const line=(a,b)=>new T.LineCurve3(a,b)
  function collector(kind,index){
    const tees=shelves.map(({sockets})=>world(sockets.drumTees[index]))
    const elbow=wasteDrops.getObjectByName(kind+'-drum-elbow-34')
    return shelves.map(({sockets},i)=>{
      const first=index===0?sockets.first:sockets.firstDrain
      const taps=first.parent.children.map(world)
      const joints=taps.map(p=>p.clone().setY(tees[i].y))
      const tag=kind+'-'+(i+1)
      const branches=taps.map((p,j)=>{
        const inlet=stream(level[i][index],tag+'-box-'+(j+1),line(p,joints[j]),
          index===0?drop27.inside*boreScale:radius,kind)
        const span=stream(level[i][index],tag+'-span-'+(j+1),line(joints[j],joints[j-1]??tees[i]),radius,kind)
        return {inlet,span,populated:!shelves[i].present||shelves[i].present[j]}
      })
      const down=i?stream(vertical,tag+'-riser',line(tees[i],tees[i-1]),radius,kind):
        stream(lower,kind+'-to-y',toY(tees[i],elbow,hub),radius,kind,128)
      return {branches,down}
    })
  }
  const overflow=collector('overflow',0), drain=collector('drain',1)
  const inside=V(...drumInlet)
  inside.x-=offset+(drumSpec.inletLength+1.4)*cm
  const merged=stream(lower,'y-to-drum',line(hub,inside),drumWye.outletThroat*mm/2,'mixed',18)
  function updateLine(parts,flows,state){
    let sum=0,travel=0
    // Tier 3 enters first. Each lower tee adds only its own five boxes.
    for(let i=parts.length-1;i>=0;i--){
      const {branches,down}=parts[i]
      const motion=parts===drain?state.drainValves[i].motion:
        state.drainValves[i].overflowMotion
      const columns=branches.length
      const outlets=Math.max(1,state.storage.taps?.counts[i]??columns)
      const taps=parts===drain?state.storage.drainByBox:state.storage.spillByBox
      let collected=0, contributors=0
      for(let j=columns-1;j>=0;j--){
        const {inlet,span,populated}=branches[j]
        const q=!populated?0:state.storage.taps?taps[shelves[i].indices[j]]:flows[i]/columns
        if(populated)contributors++
        collected+=q
        inlet(q,motion,capacity/outlets)
        span(collected,motion*contributors/outlets,capacity)
      }
      sum+=collected
      travel+=motion*contributors/outlets
      down(sum,travel/rackSpec.rows,MAX_FLOW)
    }
    return {travel,sum}
  }
  function show(enabled){
    root.visible=enabled
    walls(enabled)
    for(const [i,{shelf,sockets}] of shelves.entries()){
      level[i].forEach((row,j)=>{row.visible=shelf.visible&&sockets.lines[j].visible})
    }
    vertical.visible=wasteRisers.visible
    lower.visible=wasteDrops.visible
  }
  function update(s){
    if(!root.visible)return
    lower.visible=wasteDrops.visible&&s.connected
    const w=rackWater(s)
    const a=updateLine(overflow,w.overflow,s)
    const b=updateLine(drain,w.bottomDrain,s)
    merged(a.sum+b.sum,(a.travel+b.travel)/rackSpec.rows,MAX_FLOW)
  }
  return {show,update,root}
}
