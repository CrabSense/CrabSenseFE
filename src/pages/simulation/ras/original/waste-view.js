import * as T from 'three'
import { V, group, mesh, box, cyl, metal, steel, graphite, paint, transparent, particles, rand, tau, up } from './geometry.js'
import { clearPVC, stream } from './pipe-flow.js'
import { drumSpec, drumPos, cm } from './layout.mjs'
import { pipeSpeed, pit, pitFloor, pitLevel, pipePoint, pipeLength, bends, pipeTime, firstWater,
  pulseEnd, arrivalTime, fallingDistance } from './waste.mjs'

const radius=drumSpec.pipeDiameter/2
const bore=radius-drumSpec.inletWall
const segments=240
const amber=0xc48a46

class OutletPath extends T.Curve {
  constructor(low=0){super();this.low=low}
  getPoint(t,target=V()){return pipePoint(target,t*pipeLength,0,this.low)}
  getPointAt(t,target){return this.getPoint(t,target)}
}

function pipeShell(parent){
  const curve=new OutletPath()
  const pipe=mesh(parent,new T.TubeGeometry(curve,segments,radius,32,false),clearPVC)
  pipe.name='drum-waste-60'
  pipe.renderOrder=3
  const inner=transparent(0x94cde1,.10)
  inner.side=T.BackSide
  mesh(parent,new T.TubeGeometry(curve,segments,bore,32,false),inner).renderOrder=3
  for(const distance of bends){
    const point=pipePoint(V(),distance)
    const axis=pipePoint(V(),distance+.01).sub(point).normalize()
    const ring=mesh(parent,new T.RingGeometry(bore,radius,40),steel,...point.toArray())
    ring.quaternion.setFromUnitVectors(V(0,0,1),axis)
    if(distance===pipeLength)continue
    const collar=mesh(parent,new T.CylinderGeometry(3.27,3.27,2.1,40,1,true),clearPVC,...point.toArray())
    collar.quaternion.setFromUnitVectors(up,axis)
    collar.renderOrder=4
    for(const sign of [-1,1]){
      const lip=point.clone().addScaledVector(axis,sign*1.04)
      const band=mesh(parent,new T.TorusGeometry(3.18,.12,8,32),steel,...lip.toArray())
      band.quaternion.copy(ring.quaternion)
    }
  }
  // Saddles carry the long run behind the housing.
  for(const fraction of [.14,.69]){
    const p=pipePoint(V(),bends[3]+fraction*(bends[4]-bends[3]))
    const x=p.x
    mesh(parent,new T.TorusGeometry(3.14,.18,8,32),metal,...p.toArray()).rotation.y=Math.PI/2
    cyl(parent,steel,x,(p.y-radius)/2,p.z,.42,p.y-radius)
    box(parent,metal,x,.35,p.z,4.2,.7,3.5,.23)
  }
}

function receiver(parent){
  const g=group(parent,pit.x,0,pit.z)
  g.name='recessed-waste-pit'
  const {width:w,depth:d,height:h,wall:t}=pit
  const lining=paint(0xc8d5cf,.18,.48)
  const front=transparent(0x9fbfd0,.17)
  const base=paint(0x839b9c,.23,.55)
  box(g,base,0,-h+t/2,0,w,t,d)
  for(const sign of [-1,1]){
    box(g,sign>0?front:lining,sign*(w-t)/2,pitFloor/2,0,t,-pitFloor,d-2*t)
    box(g,sign<0?front:lining,0,pitFloor/2,sign*(d-t)/2,w,-pitFloor,t)
    for(const end of [-1,1]){
      box(g,steel,(w-.72)*sign/2,-h/2,(d-.72)*end/2,.78,h,.78,.1)
      cyl(g,metal,sign*(w/2-1),.18,end*(d/2-1),.38,.24,'y',1,6)
    }
    box(g,steel,sign*(w/2-.81),-.47,0,1.66,1.17,d,.15)
    box(g,steel,0,-.47,sign*(d/2-.81),w-3.24,1.17,1.66,.15)
    box(g,metal,0,.12,sign*(d/2-.23),w,.2,.45,.08)
    box(g,metal,sign*(w/2-.23),.12,0,.45,.2,d,.08)
    // Recessed lifting grips.
    box(g,graphite,sign*(w/2-.85),.15,0,.9,.16,5.3,.07)
    cyl(g,metal,sign*(w/2-.85),.22,0,.18,4.4,'z')
  }
  const lid=new T.Shape(),x=w/2-1.55,z=d/2-1.55
  lid.moveTo(-x,-z);lid.lineTo(x,-z);lid.lineTo(x,z);lid.lineTo(-x,z);lid.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,radius+.48,0,tau)
  lid.holes.push(hole)
  const cover=mesh(g,new T.ExtrudeGeometry(lid,{depth:.66,bevelEnabled:false,curveSegments:48}).rotateX(-Math.PI/2),
    transparent(0xb7ebf9,.21),0,-.62,0)
  cover.name='waste-pit-cover'
  cover.renderOrder=5
  mesh(g,new T.TorusGeometry(radius+.34,.32,12,48),graphite).rotation.x=Math.PI/2
  mesh(g,new T.TorusGeometry(radius+.82,.16,10,48),metal).rotation.x=Math.PI/2

  // A small section of the slab stays visible in the cutaway views.
  const slab=group(g),concrete=paint(0xc5d2da,.03,.74)
  for(const sign of [-1,1]){
    box(slab,concrete,sign*(w/2+1.8),-3.6,0,3.6,7.2,d,.12)
    box(slab,concrete,0,-3.6,sign*(d/2+1.8),w+7.2,7.2,3.6,.12)
    box(slab,steel,sign*(w/2+1.8),-7.2,0,3.6,.3,d)
    box(slab,steel,0,-7.2,sign*(d/2+1.8),w+7.2,.3,3.6)
  }
  // Graduations are 1 cm apart, with a long tick every 5 cm.
  box(g,metal,-w/2+t+.05,-22,-d/2+4.5,.19,42,3.8)
  for(let i=1;i<=41;i++){
    const len=i%5===0?3:1.45
    box(g,graphite,-w/2+t+.16,pitFloor+i,-d/2+3+len/2,.12,.14,len)
  }
  const liquid=box(g,transparent(0xb67933,.48),0,0,0,w-2*t-.08,1,d-2*t-.08)
  liquid.name='waste-pit-water'
  liquid.renderOrder=1
  const surface=group(g)
  const rings=Array.from({length:4},()=>mesh(surface,new T.TorusGeometry(1,.023,6,48),
    transparent(0xffe7b1,.6)))
  const drops=particles(surface,65,paint(0xffcd83,.1,.18),.13)
  function update(s,impact){
    const y=pitLevel(s),height=y-pitFloor
    liquid.visible=height>.001
    liquid.position.y=pitFloor+height/2
    liquid.scale.y=height
    surface.position.y=y+.12
    surface.visible=impact
    if(!impact)return
    rings.forEach((o,i)=>{
      const f=(s.elapsed*1.32+i/4)%1
      o.rotation.x=Math.PI/2
      o.scale.setScalar(1.35+f*11)
      o.material.opacity=(1-f)*.78
      o.renderOrder=4
    })
    drops(65,(o,i)=>{
      const f=(s.elapsed*(2.1+rand(i))+rand(i+52))%1
      const r=1.1+f*(2.2+rand(i+21)*5.2),a=i*2.4
      o.position.set(r*Math.cos(a),f*(1-f)*(5+13*rand(i+2)),r*Math.sin(a))
      o.scale.set(.86,1.7,.86)
    })
  }
  return {g,slab,update}
}

// One more rinse can start while the previous tail is still in the line.
function movingWater(parent){
  const name='drum-rinse-flow'
  const layer=group(parent)
  const move=stream(layer,name,new OutletPath(1.05),1.49,'sludge',segments,.01)
  const water=layer.getObjectByName(name)
  water.material.transparent=true
  water.material.depthWrite=false
  water.renderOrder=2
  const indicesPerRing=water.geometry.parameters.radialSegments*6
  const jet=cyl(layer,transparent(amber,.84),pit.x,0,pit.z,.91,1,'y',1.38)
  jet.renderOrder=2
  return (s,pulse)=>{
    layer.visible=!!pulse
    if(!pulse)return false
    const t=s.elapsed-pulse.start
    const lastWater=pulseEnd(pulse)
    const portion=age=>Math.round(T.MathUtils.clamp(age/pipeTime,0,1)*segments)
    const head=portion(t-firstWater),tail=portion(t-lastWater)
    move(head>tail?1:0,t*pipeSpeed/23.5/2.8,1)
    water.geometry.setDrawRange(tail*indicesPerRing,(head-tail)*indicesPerRing)
    const fall=age=>Math.max(pitLevel(s),pit.tip-fallingDistance(Math.max(0,age-pipeTime)))
    const top=fall(t-lastWater),bottom=fall(t-firstWater)
    jet.visible=top-bottom>.01
    jet.position.y=(top+bottom)/2
    jet.scale.y=Math.max(.001,top-bottom)
    return t>=firstWater+arrivalTime(s)&&t<=lastWater+arrivalTime(s)
  }
}

export function buildWaste({make,animate,connected=true}){
  const root=make('wasteLine',drumPos.x,0,drumPos.z)
  root.rotation.y=drumPos.yaw
  root.scale.setScalar(cm)
  const shell=group(root)
  if(connected) pipeShell(shell)
  const pool=receiver(root)
  const flows=connected?[movingWater(shell),movingWater(shell)]:[]
  animate(s=>{
    if(!root.visible)return
    const pulses=s.effluent.pulses
    let impact=false
    for(let i=0;i<flows.length;i++)if(flows[i](s,pulses[i]))impact=true
    pool.update(s,impact)

  })
  return {
    pool:pool.g,shell,
    show(visible,cut){
      root.visible=visible
      pool.slab.visible=cut
    }
  }
}
