import * as T from 'three'
import { group, mesh, box, transparent, paint, tau, contact } from './geometry.js'
import { mm, fitting, ports, tank200 } from './layout.mjs'

const pvc=transparent(0x90d6e7,.4)
const lip=transparent(0xbcecf5,.72)
const edge=transparent(0x246b81,.71)
const thread=transparent(0x367e93,.66)
const seal=paint(0x245564,.06,.48)
const half=tank200.wall/(2*mm)
const nominal=fitting.diameter/(2*mm)

// Hollow profiles in mm, with +Z pointing out of the tank.
function sleeve(inner,outer,start,end){
  const profile=[[outer,start],[outer,end],[inner,end],[inner,start],[outer,start]]
  return new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),64).rotateX(Math.PI/2)
}
function nut(){
  const polygon=new T.Shape()
  for(let i=0;i<=6;i++){
    const r=fitting.flangeRadius/mm, x=r*Math.cos(tau*i/6), y=r*Math.sin(tau*i/6)
    if(i) polygon.lineTo(x,y)
    else polygon.moveTo(x,y)
  }
  const hole=new T.Path()
  hole.absarc(0,0,nominal+.45,0,tau)
  polygon.holes.push(hole)
  return new T.ExtrudeGeometry(polygon,{depth:11,bevelSegments:2,bevelSize:.85,bevelThickness:1,curveSegments:24})
}

// A helical ridge on the male barrel and the complementary ridge inside
// the female socket. Pitch and wall thickness are illustrative, not tooling data.
function spiral(root,crest,start,length){
  const pitch=4.2, count=Math.ceil(48*length/pitch)
  const positions=[],indices=[]
  for(let i=0;i<=count;i++){
    const z=start+i*length/count, a=tau*z/pitch
    for(const [r,dz] of [[root,-1.6],[crest,-.35],[crest,.35],[root,1.6]]){
      positions.push(r*Math.cos(a),r*Math.sin(a),z+dz)
    }
    if(!i) continue
    for(let j=i*4;j<i*4+3;j++) indices.push(j-4,j,j+1,j-4,j+1,j-3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const flange=nut()
const gasket=sleeve(45.6,56.8,0,2.2)
const throat=fitting.throat/(2*mm)
const maleBarrel=sleeve(throat,43,-half-29,half+15)
const shoulder=sleeve(throat,46,half+14,half+16)
const maleThread=spiral(43,nominal,-half-26.8,2*half+26.8)
const femaleThread=spiral(45.6,43.4,-half-28.9,24.8)
const maleSocket=sleeve(nominal,50,half+14,fitting.reach/mm+half)
const femaleSocket=sleeve(45.6,51,-half-fitting.inside/mm,-half-2)
const bead=sleeve(45,50.6,-1,1)

function pair(parent){
  const male=group(parent), female=group(parent)
  mesh(male,maleBarrel,pvc)
  mesh(male,maleThread,thread)
  mesh(male,maleSocket,pvc)
  mesh(male,shoulder,lip)
  mesh(male,bead,lip,0,0,half+fitting.reach/mm-1)
  mesh(male,flange,lip,0,0,half+3.2)
  mesh(female,femaleSocket,pvc)
  mesh(female,femaleThread,thread).rotation.z=Math.PI
  mesh(female,bead,lip,0,0,-half-fitting.inside/mm+1)
  mesh(female,flange,lip,0,0,-half-14.2)
  for(const [part,side] of [[male,1],[female,-1]]){
    mesh(part,gasket,seal,0,0,side*(half+1.1)-1.1)
    mesh(part,bead,edge,0,0,side*(half+16.7))
  }
  return {male,female}
}

// The actual tank panel and the detail view use the same through-hole.
function drilled(w,h,depth,x,y){
  const shape=new T.Shape()
  shape.moveTo(-w/2,-h/2)
  shape.lineTo(w/2,-h/2)
  shape.lineTo(w/2,h/2)
  shape.lineTo(-w/2,h/2)
  shape.closePath()
  const hole=new T.Path()
  hole.absarc(x,y,fitting.diameter/2+.5*mm,0,tau)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:24}).translate(0,0,-depth/2)
}

export function tankWalls(g,spec,material,returnX){
  const {width:w,depth:d,wall:t,height:h}=spec
  const sides=[
    ['left',-(w-t)/2,0,-Math.PI/2,d-2*t],['right',(w-t)/2,0,Math.PI/2,d-2*t],
    ['rear',0,-(d-t)/2,Math.PI,w],['front',0,(d-t)/2,0,w]
  ]
  for(const [face,x,z,rotation,width] of sides){
    const panel=group(g,x,h/2,z)
    panel.rotation.y=rotation
    const port=ports[spec.id].find(p=>p.face===face)
    if(!port){
      box(panel,material,0,0,0,width,h-.052,t)
      continue
    }
    const u=(returnX??port.offset??0)*(face==='rear'?-1:1), v=fitting.axisY-h/2
    const wall=mesh(panel,drilled(width,h-.052,t,u,v),material)
    wall.userData.drilled=face
    const joint=group(panel,u,v,0)
    joint.scale.setScalar(mm)
    joint.userData.port=face
    pair(joint)
  }
}

export function fittingDetail(parent){
  const loose=group(parent), mounted=group(parent)
  loose.scale.setScalar(mm)
  const {male,female}=pair(loose)
  male.rotation.x=Math.PI/2
  male.position.set(-75,half+fitting.reach/mm,0)
  female.rotation.x=-Math.PI/2
  female.position.set(75,half+fitting.inside/mm,0)
  for(const x of [-75,75]) contact(loose,x,0,166,166,.1)
  const wall=mesh(mounted,drilled(172*mm,164*mm,tank200.wall,0,0),transparent(0x70beda,.23))
  wall.renderOrder=1
  const joint=group(mounted)
  joint.scale.setScalar(mm)
  pair(joint)
  const show=mode=>{
    loose.visible=mode==='body'
    mounted.visible=mode==='wall'
  }
  return {loose,mounted,show}
}
