import * as T from 'three'
import { V, group, mesh, paint, steel, metal, transparent, texture, box,
  particles, bubbles, rand, tau } from './geometry.js'
import { mm, bottomLinks, returnRoute, liftRoute, liftPumpPos, fitting,
  coralTank, sumpTank, surfaceOf, cm, drumSpec, cleanWye, cleanRoute,
  cleanBendRadius, bioInlet } from './layout.mjs'
import { wyeGeometry } from './drum-wye.js'
import { clearPVC, stream } from './pipe-flow.js'
import { cleanFlow, treatmentFlow, MAX_FLOW } from './simulation.mjs'
import { tankSurface } from './levels.mjs'

const clear=transparent(0x92dce9,.32)
const band=transparent(0x50adc6,.56)
const edge=paint(0x347990,.24,.28)
const radius=fitting.diameter/2

// Tangent bends share a centreline with the water core, including the two 45° feeds.
function route(points,r){
  const path=new T.CurvePath()
  const p=points.map(x=>V(...x))
  let from=p[0]
  for(let i=1;i<p.length-1;i++){
    const corner=p[i]
    const back=p[i-1].clone().sub(corner).normalize()
    const next=p[i+1].clone().sub(corner).normalize()
    const angle=Math.acos(T.MathUtils.clamp(-back.dot(next),-1,1))
    const cut=r*Math.tan(angle/2)
    const start=corner.clone().addScaledVector(back,cut)
    const end=corner.clone().addScaledVector(next,cut)
    const k=4/3*r*Math.tan(angle/4)
    path.add(new T.LineCurve3(from,start))
    path.add(new T.CubicBezierCurve3(start,start.clone().addScaledVector(back,-k),
      end.clone().addScaledVector(next,-k),end))
    from=end
  }
  path.add(new T.LineCurve3(from,p.at(-1)))
  return path
}

function waterTexture(){
  const map=texture(384,128,(ctx,w,h)=>{
    ctx.fillStyle='#069bcf'
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<95;i++){
      const x=rand(i+30)*w,y=rand(i+990)*h
      ctx.fillStyle=i%5?'#84f5ff75':'#fcffffcc'
      const length=1.5+rand(i)**4*39
      for(const dx of [-w,0,w]){
        ctx.beginPath()
        ctx.ellipse(x+dx,y,length,.6+rand(i+780)*1.65,0,0,tau)
        ctx.fill()
      }
    }
    const streak=ctx.createLinearGradient(52,0,169,0)
    streak.addColorStop(0,'#aaf9ff00')
    streak.addColorStop(.88,'#affbffb8')
    streak.addColorStop(1,'#ffffff')
    ctx.fillStyle=streak
    for(let i=0;i<4;i++)ctx.fillRect(52,i*32+8,117,8)
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

function collar(g,point,axis,r){
  const sleeve=group(g,...point.toArray())
  sleeve.quaternion.setFromUnitVectors(V(0,1,0),axis)
  mesh(sleeve,new T.CylinderGeometry(r*1.115,r*1.115,r*.57,40,1,true),band)
  for(const sign of [-1,1]){
    const bead=mesh(sleeve,new T.TorusGeometry(r*1.065,r*.055,8,40),edge,0,sign*r*.264,0)
    bead.rotation.x=Math.PI/2
  }
}

// The DC9 extension uses device millimetres. Other paths use scene units.
function lineFlow(s,dc9,points){
  const {dc9:discharge,bottomLink,bioLink,transfer,recovery}=treatmentFlow(s)
  if(dc9)return [discharge,s.dischargeMotion]
  if(s.loop||s.independentPumps){
    if(points===bottomLinks[0])return [bioLink,s.storage.bioTravel]
    if(points===bottomLinks[1])return [bottomLink,s.bypassMotion]
    if(points===returnRoute)return [recovery,s.storage.recoveryTravel]
  }
  return [transfer,s.liftMotion]
}
export function clearLine(g,points,r,animate,dc9=false,flowRoute=points){
  const path=route(points,1.7*r)
  const length=path.getLength()
  const n=points.length===2?1:Math.max(48,Math.ceil(length/(r*.16)))
  const outer=mesh(g,new T.TubeGeometry(path,n,r,36,false),clear)
  outer.renderOrder=5
  outer.name=dc9?'dc9-outlet':'pvc-90'
  const map=waterTexture()
  map.repeat.x=Math.max(1,length/(r*4.6))
  const liquid=transparent(0xffffff,.88)
  liquid.side=T.FrontSide
  liquid.map=map
  const core=mesh(g,new T.TubeGeometry(path,n,r*.887,28,false),liquid)
  core.renderOrder=3
  core.name='water-core'
  const loopStream=stream(g,dc9?'dc9-flow':'link-flow',path,r*.887,'clean',n,dc9?mm:1)
  const last=points.length-1
  for(const [a,b] of [[0,1],[last,last-1]]){
    const dir=V(...points[b]).sub(V(...points[a])).normalize()
    const rim=mesh(g,new T.RingGeometry(r*.89,r,48),edge,...points[a])
    rim.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().negate())
    if(dc9||points===liftRoute) collar(g,V(...points[a]).addScaledVector(dir,.38*r),dir,r)
  }
  if(points===liftRoute){
    for(let i=1;i<last;i++){
      const vertex=V(...points[i])
      for(const j of [i-1,i+1]){
        const axis=V(...points[j]).sub(vertex)
        if(axis.length()<3.6*r) continue
        axis.normalize()
        collar(g,vertex.clone().addScaledVector(axis,1.93*r),axis,r)
      }
    }
  }
  animate(s=>{
    const [rate,motion]=lineFlow(s,dc9,flowRoute)
    const useStream=s.loop||s.independentPumps
    loopStream(useStream?rate:0,motion,MAX_FLOW)
    const power=rate/MAX_FLOW
    core.visible=!useStream&&(power>.001 || (!dc9&&points!==liftRoute))
    liquid.opacity=power>.001?.85:.22
    map.offset.x=-(motion*2.3%1)
  })
  return outer
}

// Vertical free jets and splash radii use millimetres. Falling water
// contracts as its speed increases under gravity.
export function pour(spout,drop,radius,animate,dc9=false){
  const stripes=texture(256,512,(ctx,w,h)=>{
    const shine=ctx.createLinearGradient(0,0,w,0)
    for(const [pos,color] of [[0,'#11aadd'],[.12,'#acfcff'],[.25,'#1ac2e6'],[.43,'#e5ffff'],[.54,'#11aadd'],[.83,'#92f9ff'],[1,'#11aadd']]) shine.addColorStop(pos,color)
    ctx.fillStyle=shine
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<210;i++){
      const x=rand(i+20)*w, y=rand(i+320)*h
      const length=3+rand(i+540)**3*95
      ctx.fillStyle=i%4?'#aaf7ff74':'#ffffffdc'
      for(const dy of [-h,0,h]) {
        ctx.beginPath()
        ctx.ellipse(x,y+dy,.6+rand(i+800)*1.8,length/2,0,0,tau)
        ctx.fill()
      }
    }
  })
  stripes.wrapT=T.RepeatWrapping
  const material=transparent(0xffffff,.86)
  material.side=T.FrontSide
  material.map=stripes
  const sides=28, steps=32
  const geo=new T.PlaneGeometry(1,1,sides,steps)
  const {position,normal}=geo.attributes
  const jet=mesh(spout,geo,material)
  jet.frustumCulled=false
  jet.renderOrder=2
  const landing=group(spout,0,-drop,0)
  const patch=mesh(landing,new T.PlaneGeometry(136,136),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:texture(128,128,ctx=>{
      const grad=ctx.createRadialGradient(64,64,0,64,64,64)
      grad.addColorStop(0,'#e4ffff')
      grad.addColorStop(.32,'#63d8fadd')
      grad.addColorStop(.7,'#26b6e756')
      grad.addColorStop(1,'#11a1df00')
      ctx.fillStyle=grad
      ctx.fillRect(0,0,128,128)
    })
  }),0,1.3,0)
  patch.rotation.x=-Math.PI/2
  patch.renderOrder=1
  const rings=Array.from({length:3},()=>{
    const rim=mesh(landing,new T.TorusGeometry(1,.021,6,56),transparent(0x1aafe8,.7),0,2,0)
    rim.rotation.x=-Math.PI/2
    rim.renderOrder=3
    return rim
  })
  const spray=particles(landing,38,transparent(0x35bbf2,.85),1.65)
  const foam=bubbles(landing,80,3.45)
  for(const child of landing.children) if(child.isInstancedMesh) child.renderOrder=4
  animate(s=>{
    const [rate,motion]=lineFlow(s,dc9)
    const receiver=dc9?sumpTank:coralTank
    const fall=drop+(surfaceOf(receiver)-tankSurface(s,receiver))/mm
    landing.position.y=-fall
    const q=Math.min(1,rate/MAX_FLOW)
    const time=s.loop||s.independentPumps?motion:s.elapsed
    spout.userData.litersPerHour=rate
    spout.visible=q>.001
    if(!spout.visible)return
    stripes.offset.y=time*1.82%1
    const exit=radius*Math.pow(q,.38)
    const speed=(dc9?1220:590)*Math.pow(q,.24)
    for(let i=0;i<=steps;i++){
      const f=i/steps
      const r=exit*Math.sqrt(speed/Math.sqrt(speed*speed+2*9810*fall*f))
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j,a=tau*j/sides
        const x=Math.sin(a),z=Math.cos(a)
        const width=r*(1+f*.075*Math.sin(f*23-time*18+3*a))
        position.setXYZ(k,x*width,1-(fall+3)*f,z*width)
        normal.setXYZ(k,x,0,z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
    landing.scale.setScalar(Math.pow(q,.3))
    rings.forEach((rim,i)=>{
      const f=(time*1.3+i/3)%1
      rim.scale.setScalar(12+52*f)
      rim.material.opacity=.86*(1-f)
    })
    spray(38,(o,i)=>{
      const f=(time*(3.4+rand(i+19)*2)+rand(i+58))%1, a=i*2.4+time*.53
      const r=9+f*(14+34*rand(i+12))
      o.position.set(r*Math.cos(a),2+4*f*(1-f)*(5+24*rand(i+78)),r*Math.sin(a))
      o.scale.set(.95,1.45,.95).multiplyScalar(.45+rand(i+7))
    })
    foam(80,(o,i)=>{
      const f=(time*2.5+rand(i+33))%1, r=8+f*22, a=i*2.4+time
      o.position.set(r*Math.cos(a),3+rand(i)*6*(1-f),r*Math.sin(a))
      o.scale.setScalar(1.6*(1-f))
    })
  })
  return landing
}

// The transparent runs end at their socket shoulders. Liquid continues
// inside the spigots, Y and threaded tank fitting along the same axes.
function drumToBio(parent,animate,points=cleanRoute,inlet=bioInlet){
  const wye=cleanWye, hub=V(...wye.center)
  const manifold=group(parent)
  const joint=mesh(manifold,wyeGeometry(wye,[mm,mm,mm]),clearPVC,...wye.center)
  joint.scale.setScalar(mm)
  joint.name='clean-wye-60-90'
  function rim(point,axis,r){
    const ring=mesh(manifold,new T.TorusGeometry(r,1.25*mm,8,40),edge,...point.toArray())
    ring.quaternion.setFromUnitVectors(V(0,0,1),axis)
  }
  function skin(g,name,path,r,segments){
    const tube=mesh(g,new T.TubeGeometry(path,segments,r,32,false),clearPVC)
    tube.name=name
    return tube
  }
  const branches=wye.branches.map(({face,turn,angle},i)=>{
    const axis=V(Math.cos(angle),0,Math.sin(angle))
    const stop=hub.clone().addScaledVector(axis,(wye.reach-wye.depth)*mm)
    const start=V(...face), inner=start.clone().addScaledVector(V(1,0,0),(drumSpec.outletLength+1.4)*cm)
    const path=route([face,turn,stop.toArray()],55*mm)
    skin(manifold,'drum-to-wye-60',path,wye.bore*mm/2,48)
    // Coupler over the joint with the existing outlet on the Drum.
    const sleeve=mesh(manifold,new T.CylinderGeometry(34*mm,34*mm,64*mm,40,1,true),clearPVC,...face)
    sleeve.rotation.z=Math.PI/2
    for(const side of [-1,1])rim(start.clone().addScaledVector(V(1,0,0),side*31*mm),V(1,0,0),33*mm)
    rim(hub.clone().addScaledVector(axis,(wye.reach-1.5)*mm),axis,(wye.bore/2+3.5)*mm)
    const core=route([inner.toArray(),turn,wye.center],55*mm)
    return stream(manifold,'clean-outlet-'+(i+1),core,wye.throat*mm/2,'clean',64)
  })
  rim(hub.clone().addScaledVector(V(-1,0,0),(wye.neck+wye.depth-1.5)*mm),V(-1,0,0),radius+4*mm)
  const path=route(points,cleanBendRadius)
  skin(parent,'wye-to-bio-90',path,radius,420)
  // Collars mark the lower bends at the ends of the covered channel.
  for(const i of [3,4]){
    const end=V(...points[i])
    const dir=V(0,0,i===3?1:-1)
    collar(parent,end.addScaledVector(dir,cleanBendRadius+radius*.38),dir,radius)
  }
  const through=route([wye.center,...points.slice(1,-1),inlet],cleanBendRadius)
  const merged=stream(parent,'clean-to-bio',through,wye.outletThroat*mm/2,'clean',420)
  const outlet=group(parent,...inlet)
  outlet.name='bio-inflow'
  const plume=bubbles(outlet,150,3.3*mm,true)
  const streaks=particles(outlet,70,transparent(0x0eb6e2,.56),2*mm)
  for(const effect of outlet.children)effect.renderOrder=4
  animate(s=>{
    const {perOutlet,treatment,travel}=cleanFlow(s)
    for(const update of branches)update(perOutlet,travel,MAX_FLOW/branches.length)
    merged(treatment,travel,MAX_FLOW)
    // Show the submerged jet dispersing from the inside of the left fitting.
    const q=Math.min(1,treatment/MAX_FLOW)
    const reach=.36+.45*q
    const width=.24+.72*Math.sqrt(q)
    plume(Math.round(150*q),(o,i)=>{
      const t=(rand(i+46)+travel*(1.23+.52*rand(i+91)))%1, a=tau*rand(i+261)
      const spread=(.09*width+.112*t)*Math.sqrt(rand(i+150))
      o.position.set(t*reach,spread*Math.sin(a)+.22*t*t,spread*Math.cos(a))
      o.scale.setScalar((.61+rand(i+15))*(1-t*t))
    })
    streaks(Math.round(70*q),(o,i)=>{
      const t=(rand(i+23)+travel*(2+.8*rand(i+43)))%1, a=tau*rand(i+14)
      const spread=(.084*width+.081*t)*Math.sqrt(rand(i+12))
      o.position.set(t*reach*.8,spread*Math.sin(a)+.063*t*t,spread*Math.cos(a))
      o.rotation.z=Math.atan2(.126*t+.081*Math.sin(a),reach*.8)
      o.scale.set(10,1.24,1.24).multiplyScalar(1-t*t)
    })
  })
  return manifold
}

export function waterLines({make,animate,only,clean:cleanPath,inlet,recovery:back=returnRoute}){
  const network=make('pipes')
  const [bio,skimmer,transfer,recovery,clean]=['bio-link','skimmer-link','riser','return','drum-clean'].map(name=>{
    if(only && only!==name)return null
    const g=group(network)
    g.name=name
    return g
  })
  const manifold=clean&&drumToBio(clean,animate,cleanPath,inlet)
  if(bio) clearLine(bio,bottomLinks[0],radius,animate)
  if(skimmer) clearLine(skimmer,bottomLinks[1],radius,animate)
  if(recovery) clearLine(recovery,back,radius,animate,false,returnRoute)
  if(!transfer) return {manifold}
  clearLine(transfer,liftRoute,radius,animate)
  const [x,y,z]=liftRoute[0]
  const socketRadius=.107*liftPumpPos.scale
  const adapter=mesh(transfer,new T.CylinderGeometry(radius+.008,socketRadius+.008,.097,48,1,true),
    band,x,y+.004,z)
  adapter.name='pump-adapter'
  const mouth=group(transfer,...liftRoute.at(-1))
  mouth.scale.setScalar(mm)
  const drop=(mouth.position.y-surfaceOf(coralTank))/mm
  const landing=pour(mouth,drop,radius*.866/mm,animate)
  for(const side of [sumpTank.x+sumpTank.width/2-.023,coralTank.x-coralTank.width/2+.023]){
    const top=liftRoute[1][1]-radius
    const h=top-sumpTank.height
    box(transfer,steel,side,sumpTank.height+h/2,z,.05,h,.077,.006)
    box(transfer,metal,side,sumpTank.height,z,.114,.03,.21,.008)
    const hoop=mesh(transfer,new T.TorusGeometry(radius+.006,.009,8,40),metal,side,top+radius,z)
    hoop.rotation.y=Math.PI/2
  }
  function show(mode){
    clean.visible=['all','clean','wye','intake'].includes(mode)
    bio.visible=['all','body','bio'].includes(mode)
    skimmer.visible=['all','body','discharge'].includes(mode)
    transfer.visible=['all','body','lift'].includes(mode)
    recovery.visible=mode==='all'||mode==='return'
  }
  return {show,transfer,recovery,landing,clean,manifold}
}
