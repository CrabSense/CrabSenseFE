import * as T from 'three'
import { V, group } from './geometry.js'
import { clearPVC, stream } from './pipe-flow.js'
import { MAX_FLOW, rackWater } from './simulation.mjs'
import { pumpOutlet, sourceElbow34, sourceDrop34, socket27, drop27, feedHoles, rackSlots } from './layout.mjs'

const unit=Math.min(...socket27.scale)
const mainRadius=sourceDrop34.inside*unit/2
const branchRadius=drop27.inside*unit/2
const line=(a,b)=>new T.LineCurve3(a,b)

// Follow the centreline around the bend, between the two socket shoulders.
function elbow(a,corner,b){
  const r=(sourceElbow34.reach-sourceElbow34.depth-1)*unit
  const before=corner.clone().addScaledVector(a.clone().sub(corner).normalize(),r)
  const after=corner.clone().addScaledVector(b.clone().sub(corner).normalize(),r)
  const path=new T.CurvePath()
  path.add(line(a,before))
  path.add(new T.QuadraticBezierCurve3(before,corner,after))
  path.add(line(after,b))
  return path
}

export function rackSupply(scene,{shelves,riser,extension,sourceElbow,positions=feedHoles.centers,offset=0}){
  const root=group(scene)
  root.name='rack-supply-water'
  const walls=[],liners=[]
  function remember(obj){
    if(obj?.isMesh)walls.push({obj,material:obj.material,shadow:obj.castShadow})
  }
  riser.traverse(remember)
  extension.traverse(remember)
  const centers=shelves.map(({feedFitting,pipes})=>{
    for(const name of ['feed-pipe-27','valve-sockets','valve-bypass','feed-stub-27'])remember(pipes.getObjectByName(name))
    liners.push(pipes.getObjectByName('feed-lining'))
    feedFitting.traverse(remember)
    return feedFitting.getWorldPosition(V())
  })
  const extensionWater=group(root)
  const main=stream(extensionWater,'pump-to-rack',elbow(V(...pumpOutlet).add(V(offset,0,0)),sourceElbow.getWorldPosition(V()),centers.at(-1)),mainRadius,'feed',192)
  const capacity=MAX_FLOW/shelves.length
  const [feed]=rackSlots
  const rows=shelves.map(({shelf,present},i)=>{
    let from=centers[i]
    const vertical=i?stream(root,'feed-down-'+i,line(from,centers[i-1]),mainRadius,'feed'):null
    // The pump is on the right. Each successive span carries one fewer box.
    const spans=positions.slice().reverse().map((x,j)=>{
      const hole=shelf.localToWorld(V(x,feed.pipeY,feed.z))
      const run=stream(root,'feed-row-'+(i+1)+'-'+(j+1),line(from,hole),branchRadius,'feed')
      const end=hole.clone()
      end.y-=feed.pipeRadiusY
      const jet=stream(root,'feed-hole-'+(i+1)+'-'+(j+1),line(hole,end),Math.min(feedHoles.radiusX,feedHoles.radiusZ),'feed')
      from=hole
      return {run,jet,populated:!present||present[positions.length-1-j]}
    })
    return {vertical,spans}
  })
  function show(enabled,showMain=true){
    root.visible=enabled
    extensionWater.visible=showMain
    for(const liner of liners)liner.visible=!enabled
    for(const {obj,material,shadow} of walls){
      obj.material=enabled?clearPVC:material
      obj.castShadow=!enabled&&shadow
    }
  }
  function update(s){
    if(!root.visible)return
    const {tiers}=rackWater(s)
    let rate=0,travel=0
    rows.forEach(({vertical,spans},i)=>{
      if(vertical)vertical(rate,travel,MAX_FLOW)
      const phase=s.feedValves[i].motion
      const outlets=Math.max(1,s.storage.taps?.counts[i]??spans.length)
      const perBox=tiers[i]/outlets
      let remaining=0
      for(let j=spans.length-1;j>=0;j--){
        const {run,jet,populated}=spans[j]
        if(populated)remaining++
        run(perBox*remaining,phase*remaining/outlets,capacity)
        jet(populated?perBox:0,phase,capacity/outlets)
      }
      rate+=perBox*remaining
      travel+=phase*remaining/outlets/rows.length
    })
    main(rate,travel,MAX_FLOW)
  }
  return {show,update}
}
