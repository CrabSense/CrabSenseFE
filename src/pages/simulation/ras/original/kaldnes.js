import * as T from 'three'
import { group, mesh, paint, graphite, metal, steel, box, cyl,
  rand, tau, texture, pipe } from './geometry.js'
import { mm, bioTank, airLine } from './layout.mjs'
import { tankSurface } from './levels.mjs'
import { aeration, lidPanel } from './aeration.js'

// Approximate dimensions from the reference. One central cell, six and twelve
// in successive rings. Stretch the outermost corners up to the fluted sleeve.
const radius=12.5, length=12, count=1860
const cells=[]
for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){
  if(Math.abs(q+r)>2) continue
  const corners=[]
  for(let k=0;k<6;k++){
    const a=(k+.5)*tau/6
    const v=new T.Vector2(4.47*(q+r/2)+2.31*Math.cos(a),4.47*r*Math.sqrt(3)/2+2.31*Math.sin(a))
    if(v.length()>9.55) v.setLength(11.44)
    corners.push(v)
  }
  cells.push(corners)
}

function carrierGeometry(){
  const outline=new T.Shape()
  for(let i=0;i<=40*4;i++){
    const a=i*tau/160, rad=(i%4<2?radius:radius-.55)
    const x=rad*Math.cos(a),y=rad*Math.sin(a)
    if(i)outline.lineTo(x,y)
    else outline.moveTo(x,y)
  }
  outline.closePath()
  for(const points of cells) outline.holes.push(new T.Path(points))
  const geo=new T.ExtrudeGeometry(outline,{
    depth:length-.22,bevelSegments:1,bevelThickness:.11,bevelSize:.08
  }).translate(0,0,-length/2+.11).rotateX(-Math.PI/2)
  // Shade inner walls separately to retain the open cells in bright water.
  const {position:p,normal:n}=geo.attributes
  const colors=[]
  for(let i=0;i<p.count;i++){
    const end=Math.abs(n.getY(i)),outer=Math.hypot(p.getX(i),p.getZ(i))>11.7
    const light=end>.7?.74:outer?.76:.135+.49*(p.getY(i)/length+.5)**2
    colors.push(light,light*.99,light*.94)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo.scale(mm,mm,mm)
}

// Warm, patchy film with deeper shading inside the cells. Geometry UVs
// are in millimetres before the final scale to scene units.
function filmMaterial(){
  const film=texture(384,384,(ctx,w,h)=>{
    ctx.fillStyle='#e2c18a'
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<5500;i++){
      ctx.fillStyle=['#73522a23','#89783929','#fff3c533'][i%3]
      const r=.6+rand(i+404)**5*8
      ctx.beginPath()
      ctx.arc(rand(i+25)*w,rand(i+513)*h,r,0,tau)
      ctx.fill()
    }
  })
  film.wrapS=film.wrapT=T.RepeatWrapping
  film.repeat.set(.05,.05)
  return new T.MeshStandardMaterial({map:film,vertexColors:true,roughness:.62})
}

// At low pixel sizes bake cell shading on both ends to avoid aliasing.
// Use the extruded honeycomb for the sample and on zoom.
function distantCarrier(){
  const sides=texture(256,8,(ctx,w,h)=>{
    for(let i=0;i<40;i++){
      ctx.fillStyle='#b48c53'
      ctx.fillRect(i*w/40,0,w/40+1,h)
      ctx.fillStyle='#edd39c'
      ctx.fillRect(i*w/40,0,w/80,h)
    }
  })
  const ends=texture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#e4c795'
    ctx.fillRect(0,0,w,h)
    ctx.translate(w/2,h/2)
    ctx.scale(w/(radius*2),h/(radius*2))
    ctx.fillStyle='#82613e'
    ctx.strokeStyle='#b18c5c'
    ctx.lineWidth=.37
    for(const cell of cells){
      ctx.beginPath()
      for(const point of cell) ctx.lineTo(point.x,point.y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  })
  const side=new T.MeshLambertMaterial({map:sides})
  const face=new T.MeshLambertMaterial({map:ends})
  return {geometry:new T.CylinderGeometry(radius*mm,radius*mm,length*mm,16),material:[side,face,face]}
}

function cover(g){
  const lid=group(g,0,bioTank.height,0)
  const {width:w,depth:d}=bioTank
  const trim=paint(0x2a7584,.16,.32)
  lidPanel(lid,w-.038,d-.038)
  for(const sign of [-1,1]){
    box(lid,trim,0,.025,sign*(d/2-.031),w+.012,.057,.069,.015)
    box(lid,trim,sign*(w/2-.031),.025,0,.069,.057,d-.075,.015)
    box(lid,metal,0,.055,sign*(d/2-.066),w-.127,.007,.009)
    const x=sign*.78
    pipe(lid,steel,[[x-.147,.044,.68],[x-.147,.129,.68],[x+.147,.129,.68],[x+.147,.044,.68]],.017)
    for(const dx of [-.147,.147]) cyl(lid,graphite,x+dx,.052,.68,.036,.024)
    for(const z of [-1,1]){
      box(lid,steel,x,-.01,z*d/2,.106,.115,.028,.009)
      box(lid,metal,x,.043,z*(d/2-.036),.112,.031,.106,.01)
      cyl(lid,graphite,x,.062,z*(d/2-.058),.014,.009)
    }
  }
  return lid
}

export function biofilter(g,shell,support,level,animate,powered=true){
  const lid=cover(g)
  const tank=group(g)
  const air=powered?aeration(g,level,animate):null
  const detailed=carrierGeometry()
  const plastic=filmMaterial()
  const sample=group(g)
  const carrier=mesh(sample,detailed,plastic)
  carrier.castShadow=false
  sample.visible=false
  const far=distantCarrier()
  const bed=new T.InstancedMesh(far.geometry,far.material,count)
  bed.frustumCulled=false
  bed.raycast=()=>{} // The surrounding vessel is the pick target, even at full detail.
  bed.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pale=new T.Color(0xfff8e3),dark=new T.Color(0xa78558)
  const tint=new T.Color()
  for(let i=0;i<count;i++) bed.setColorAt(i,tint.lerpColors(pale,dark,rand(i+745)**1.5))
  tank.add(bed)
  const o=new T.Object3D()
  const lower=bioTank.base+airLine.discHeight+.049
  let lastLift,lastTime,lastLevel
  animate(s=>{
    if(!g.visible||!tank.visible) return
    const lift=s.airLift,t=s.airTime
    const level=tankSurface(s,bioTank)
    if(t===lastTime&&lift===lastLift&&level===lastLevel) return
    lastLevel=level
    lastTime=t
    lastLift=lift
    for(let i=0;i<count;i++){
      // One roll rises over the central disc and returns along the tank walls.
      // As the air fades the carriers float up and stop tumbling.
      const a=rand(i+76)*tau+t*(1.25+rand(i+12)*1.08)
      const h=.5+.5*Math.sin(a)
      const dir=i*2.39996+t*(.18+.4*rand(i+38))+.38*Math.sin(2*a+i)
      const jitter=.014*Math.sin(5*a+i*17)
      const y=lower+h*(level-lower-.045)+jitter*.65
      const surface=level-.04-.095*rand(i+68)
      const dy=surface+(y-surface)*Math.min(1,lift/.42)
      const cx=Math.cos(dir),cz=Math.sin(dir)
      const track=1/Math.sqrt(Math.sqrt(cx**4+cz**4))
      const radial=.60-(.29+.145*rand(i+29))*Math.cos(a)+.136*Math.sin(2*a+i)+jitter
      const r=Math.max(.186,Math.min(.99,radial))*track
      const z=.906*r*cz
      const nearPort=Math.max(0,Math.min(1,(.265-Math.abs(z))/.065,(.58-dy)/.075))
      const nearGauge=Math.max(0,Math.min(1,(-.71-z)/.06))
      const span=1.10-.144*Math.max(nearPort,nearGauge)
      o.position.set(span*r*cx,dy,z)
      o.rotation.set(a*(1.2+rand(i+17))+dir,dir*3+a,jitter*6-a*1.45+i)
      o.updateMatrix()
      bed.setMatrixAt(i,o.matrix)
    }
    bed.instanceMatrix.needsUpdate=true
  })
  function show(mode){
    air?.show(mode)
    lid.visible=support.visible=mode==='body'
    sample.visible=mode==='kaldnes'
    tank.visible=mode==='body'||mode==='bed'
    shell.visible=tank.visible||mode==='intake'
  }
  function lod(pixels){
    const near=pixels*mm*2*radius>=32
    bed.geometry=near?detailed:far.geometry
    bed.material=near?plastic:far.material
  }
  show('body')
  return {sample,show,lod,disc:air?.disc}
}
