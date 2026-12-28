import * as T from 'three'
import { group, mesh, paint, basic, metal, steel, white, box, cyl,
  contact, particles, bubbles, texture, transparent, rand, tau } from './geometry.js'
import { drumSpec as d, cm, drumPos, spray } from './layout.mjs'
import { BASE_LEVEL, THRESHOLD, WASH_SECONDS, MAX_FLOW, drumProbe, rackWater } from './simulation.mjs'
import { clearPVC } from './pipe-flow.js'
import { gutter as drain, firstWater, lastWater } from './waste.mjs'
import { washPump, motorBox } from './drum-drive.js'

// Measurements are relative to the centre of the base, before placement.
const half=d.width/2, depth=d.depth/2, port=d.pipeDiameter/2
const radius=d.diameter/2, left=d.centerX-d.length/2, right=d.centerX+d.length/2
const shell=paint(0xe2d9bf,.05,.37)
const edging=paint(0xeee7cd,.02,.42)
const seam=paint(0xbeb69e,.12,.52)
const pvc=paint(0x929eaf,.08,.36)
const lemon=paint(0xffb500,.07,.36)
const nylon=paint(0xeee5c9,0,.61)
const xAxis=Math.PI/2


function extrude(g,shape,length,material,x,y,z) {
  const geometry=new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:32})
  geometry.translate(0,0,-length/2)
  return mesh(g,geometry,material,x,y,z)
}
function collar(g,material,x,y,z,inner,outer,length){
  const ring=new T.Shape()
  ring.absarc(0,0,outer,0,tau,false)
  const bore=new T.Path()
  bore.absarc(0,0,inner,0,tau,true)
  ring.holes.push(bore)
  const obj=extrude(g,ring,length,material,x,y,z)
  obj.rotation.y=xAxis
  return obj
}
function openDrain(g,x0,x1,outer,material) {
  const halfPipe=new T.Shape()
  halfPipe.absarc(0,0,outer,Math.PI,tau,false)
  halfPipe.absarc(0,0,port-.32,tau,Math.PI,true)
  halfPipe.closePath()
  extrude(g,halfPipe,x1-x0,material,(x0+x1)/2,drain.y,drain.z).rotation.y=xAxis
}
function portTube(g,sign,y,z,length=10) {
  const x=sign*half
  const tube=collar(g,pvc,x+sign*(length/2-.5),y,z,port-d.inletWall,port,length+1)
  collar(g,edging,x-sign*.29,y,z,port,port+.87,1.75)
  collar(g,steel,x+sign*.82,y,z,port,port+.32,.31)
  return tube
}
function wall(g,x,openings,height=d.height-1.74) {
  const w=depth-1.2
  const face=new T.Shape()
  face.moveTo(-w,.74)
  face.lineTo(w,.74)
  face.lineTo(w,height)
  face.lineTo(-w,height)
  face.closePath()
  for(const [z,y,r] of openings){
    const hole=new T.Path()
    hole.absarc(-z,y,r,0,tau,true)
    face.holes.push(hole)
  }
  extrude(g,face,.78,shell,x,0,0).rotation.y=xAxis
}

function housing(g) {
  const front=group(g), inlet=group(g)
  box(g,shell,0,.59,0,d.width-1.24,1.18,d.depth-1.24,.26)
  for(const side of [-1,1]) {
    const edge=side<0?front:g
    box(edge,shell,0,25.5,side*(depth-1),d.width-1.25,50,.78,.14)
    const z=side*(depth-.54)
    for(const sx of [-1,1]) box(edge,edging,sx*(half-.93),25.71,z,.51,50.3,.39,.15)
    box(edge,seam,0,.73,z,d.width-1.12,.32,.28,.09)
    box(edge,edging,0,d.height-.79,side*(depth-.85),d.width,1.58,1.7,.52)
    box(edge,seam,0,d.height-1.89,side*(depth-1),d.width-1.35,.37,1.19,.14)
  }
  for(const sx of [-1,1]){
    const edge=sx===1?g:inlet
    box(edge,edging,sx*(half-.85),d.height-.79,0,1.7,1.58,d.depth-2.31,.51)
    box(edge,seam,sx*(half-1),.73,0,1.11,.38,d.depth-1.48,.11)
  }
  wall(g,half-1,d.outletZ.map(z=>[z,d.outletY,port]))
  const outlets=d.outletZ.map(z=>portTube(g,1,d.outletY,z,d.outletLength))
  for(const tube of outlets) tube.name='drum-outlet-60'
  wall(inlet,-half+1,[[0,d.inletY,port],[drain.z,drain.y,port]])
  wall(inlet,d.dividerX,[[0,d.centerY,radius-1.8]],49.8)
  portTube(inlet,-1,drain.y,drain.z,Math.abs(drain.exit)-half)
  collar(inlet,nylon,d.dividerX+.56,d.centerY,0,radius-1.8,radius+.32,1.26)
  return {front,inlet,outlets}
}

// The PE screen covers a hexagonal cage. Wrap a whole number of cells so the
// seam never jumps when the drum turns. Both ends stay open for the fixed chute.
function screenMaterial() {
  const map=texture(2048,740,(c,w,h)=>{
    c.fillStyle='#889598'
    c.fillRect(0,0,w,h)
    const r=w/24
    for(let i=-1;i<=16;i++) for(let j=-1;j<=5;j++){
      const x=i*1.5*r, y=(j+(i%2)*.5)*h/5
      c.beginPath()
      for(let k=0;k<6;k++) c.lineTo(x+.899*r*Math.cos(k*tau/6),y+.899*r*Math.sin(k*tau/6))
      c.closePath()
      c.lineJoin='round'
      c.lineWidth=17
      c.strokeStyle='#e5ddc6'
      c.stroke()
      c.lineWidth=2.4
      c.strokeStyle='#c8c3ad'
      c.stroke()
    }
    for(let x=0;x<w;x+=4){
      c.fillStyle='rgba(250,253,242,.28)'
      c.fillRect(x,0,1,h)
    }
    for(let y=0;y<h;y+=4){
      c.fillStyle='rgba(41,60,68,.19)'
      c.fillRect(0,y,w,1)
    }
  })
  return new T.MeshStandardMaterial({map,metalness:.08,roughness:.64,side:T.DoubleSide})
}

function gear(parent,teeth,pitch,bore,phase) {
  const profile=new T.Shape()
  for(let i=0;i<teeth;i++){
    for(const [t,h] of [[-.5,-.39],[-.27,-.39],[-.154,.36],[.154,.36],[.27,-.39]]){
      const a=(i+t)*tau/teeth+phase
      const x=(pitch+h)*Math.cos(a), y=(pitch+h)*Math.sin(a)
      if(!i&&t===-.5) profile.moveTo(x,y)
      else profile.lineTo(x,y)
    }
  }
  profile.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,bore,0,tau,true)
  profile.holes.push(hole)
  extrude(parent,profile,1.02,nylon,0,0,0).rotation.y=xAxis
}

function filter(g,animate) {
  const rotor=group(g,0,d.centerY,0)
  const barrel=group(rotor)
  const screen=mesh(barrel,new T.CylinderGeometry(radius,radius,d.length,96,1,true),
    screenMaterial(),d.centerX,0,0)
  screen.rotation.z=xAxis
  for(const sign of [-1,1]){
    const x=d.centerX+sign*d.length/2
    collar(rotor,metal,x-sign*.95,0,0,radius-.15,radius+.21,1.45)
    collar(rotor,nylon,x-sign*1.92,0,0,radius-.12,radius+.31,.54)
    collar(rotor,edging,x,0,0,radius-1.71,radius+.45,.69)
    box(rotor,steel,x-sign*.95,radius+.32,0,1.33,.54,2.07,.16)
    cyl(rotor,metal,x-sign*.95,radius+.63,0,.24,2.76,'z')
  }
  const end=group(rotor,right+.51,0,0)
  const pitch=radius+1, small=pitch*d.pinionTeeth/d.teeth
  const rise=14, offset=-Math.sqrt((pitch+small)**2-rise**2)
  const angle=Math.atan2(rise,-offset)
  gear(end,d.teeth,pitch,radius-.74,angle)
  cyl(end,shell,.12,0,0,radius-1.22,.84,'x',1,64)
  for(let j=0;j<6;j++){
    const a=j*tau/6
    cyl(end,steel,.62,14.26*Math.cos(a),14.26*Math.sin(a),.41,.27,'x',1,6)
  }
  cyl(g,metal,28.32,d.centerY,0,1.06,6.48,'x')
  cyl(g,steel,29.66,d.centerY,0,2.49,2.28,'x')
  const pinion=group(g,right+.51,d.centerY+rise,offset)
  gear(pinion,d.pinionTeeth,small,.59,angle+Math.PI+Math.PI/d.pinionTeeth)
  cyl(pinion,steel,1.91,0,0,.64,10.35,'x')
  for(const x of [-.98,1]) cyl(pinion,metal,x,0,0,1.19,.92,'x',1,6)
  const caked=particles(barrel,225,paint(0x976039),.24)
  animate(s=>{
    rotor.rotation.x=s.rotation
    pinion.rotation.x=-s.rotation*d.teeth/d.pinionTeeth
    const buildUp=Math.max(0,((s.washLeft?s.washLevel:s.dirtyLevel)-BASE_LEVEL)/BASE_LEVEL)
    const turns=2*(1-s.washLeft/WASH_SECONDS)
    caked(Math.round(225*buildUp),(o,i)=>{
      const a=rand(i)*tau
      // Release each speck when it passes the jets on one of the two turns.
      const pass=(spray.tilt-a+tau)%tau/tau+i%2
      if(s.washLeft&&turns>pass) return o.scale.setScalar(0)
      o.position.set(left+2+rand(i+96)*(d.length-4),Math.cos(a)*radius,Math.sin(a)*radius)
      o.scale.set(.6+rand(i+43),.52+rand(i+27),.74+rand(i+157))
    })
  })
  return barrel
}

function inletWater(g,animate) {
  const water=transparent(0x129eba,.25)
  water.side=T.FrontSide
  const x=(-half+1.43+d.dividerX-.4)/2
  const width=d.dividerX-.4-(-half+1.43)
  const fill=box(g,water,x,0,0,width,1,d.depth-2.8)
  const surface=box(g,transparent(0x16b9ce,.35),x,0,0,width,.036,d.depth-2.8)
  const clean=box(g,transparent(0x24acce,.22),7.49,9.17,0,46,15.9,d.depth-2.81)
  clean.name='drum-clean-water'
  const sensor=group(g,x-1,0,16.53)
  cyl(sensor,metal,0,21.6,0,.41,38.81)
  box(sensor,pvc,0,41,-.15,3.11,1.31,2.51,.31)
  box(sensor,shell,-3.49,41,0,7.4,.56,1.57)
  cyl(sensor,lemon,0,6+THRESHOLD*.26,0,1,.81)
  const incoming=bubbles(g,64,.17,true)
  const float=group(sensor)
  cyl(float,white,0,0,0,1.97,2.27)
  cyl(float,lemon,0,.52,0,2.02,.69)
  animate(s=>{
    // Percent shown by the UI is relative to the simulated probe range.
    const h=6+drumProbe(s)*.26
    const filtered=6+s.storage.levels.drum*.26-1.36
    clean.scale.y=filtered-1.22
    clean.position.y=(filtered+1.22)/2
    fill.scale.y=h-1.2
    fill.position.y=(h+1.2)/2
    surface.position.y=float.position.y=h
    // The submerged Ø60 inlet faces local +X into the dirty-water chamber.
    const power=Math.min(1,rackWater(s).returning/MAX_FLOW)
    const travel=s.drainValves.reduce((sum,v)=>sum+v.motion+v.overflowMotion,0)/s.drainValves.length
    incoming(Math.round(64*power),(obj,i)=>{
      const t=(travel*1.5+rand(i+79))%1
      const spread=1.65+t*3
      obj.position.set(-half+1.4+t*(width-1.5),d.inletY+t*t*(h-d.inletY-1.5)+(rand(i+82)-.5)*2.4,
        (rand(i+15)-.5)*spread*2)
      obj.scale.setScalar((.6+rand(i+6))*(1-t*t))
    })
  })
}

// Five fixed flat fans span the rotating surface. Droplets and the fan
// material share the nozzle axis, cone angle and distance to the mesh.
function sprayBar(g,animate) {
  const bar=group(g,0,d.manifoldY,d.manifoldZ)
  bar.rotation.x=spray.tilt
  cyl(bar,pvc,7.81,0,0,1.03,49.64,'x')
  cyl(bar,pvc,-18.55,0,0,1.38,3.36,'x')
  const jet=group(bar,0,-d.nozzleLength-2.1,0)
  const fan=new T.BufferGeometry()
  const h=spray.gap, w=h*spray.spread
  fan.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-w,-h,0,w,-h,0],3))
  fan.setAttribute('uv',new T.Float32BufferAttribute([.5,1,0,0,1,0],2))
  const map=texture(128,128,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#edffffeb')
    grad.addColorStop(.66,'#66dbff92')
    grad.addColorStop(1,'#6cddff44')
    c.fillStyle=grad
    c.fillRect(0,0,w,h)
  })
  const veil=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})
  for(const x of spray.x){
    cyl(bar,pvc,x,0,0,1.38,7.54,'x')
    cyl(bar,pvc,x,-1.52,0,1.28,2.26)
    cyl(bar,pvc,x,-2.63,0,1.58,.79)
    cyl(bar,lemon,x,-2.1-d.nozzleLength/2,0,.78,d.nozzleLength)
    cyl(bar,lemon,x,-3.79,0,1.02,.85,'y',1,6)
    cyl(bar,lemon,x,-4.51,0,.88,.85)
    cyl(bar,steel,x,-5.12,0,.43,.1)
    cyl(bar,metal,x,1.36,0,.22,.08)
    mesh(jet,fan,veil,x,0,0)
  }
  const drops=particles(jet,300,basic(0xecffff),.064,'jet')
  const mist=particles(jet,125,basic(0x98ebff),.11)
  animate(s=>{
    jet.visible=s.washLeft>0
    if(!jet.visible)return
    drops(300,(o,i)=>{
      const f=(s.elapsed*4.55+rand(i+82))%1
      const a=spray.spread*(rand(i+301)*2-1)
      o.position.set(spray.x[i%d.nozzles]+a*f*h,-f*h,(rand(i)-.5)*.73*f)
      o.rotation.z=Math.atan(a)
      o.scale.set(.86,3.94,.86)
    })
    mist(125,(o,i)=>{
      const f=(s.elapsed*4+rand(i+60))%1
      o.position.set(spray.x[i%d.nozzles]+(rand(i+81)-.5)*w*2,-h+4.96*f*(1-f),f*2.6*rand(i+7))
      o.scale.setScalar(1.35-f)
    })
  })
}

// A stationary open gutter runs inside the drum. The closed section across
// the inlet chamber keeps the rinse discharge separate from incoming water.
function gutter(g,animate) {
  const start=right-2, end=d.dividerX+.49, lip=port-.33
  const slope=drain.slope, floor=drain.y-lip+.38
  const channel=group(g,end,floor,drain.z)
  channel.rotation.z=Math.atan(slope)
  const run=(start-end)/Math.cos(channel.rotation.z)
  box(channel,edging,run/2,-.25,0,run,.5,7.95)
  const near=group(channel)
  for(const sign of [-1,1]){
    const wallGroup=sign<0?near:channel
    box(wallGroup,edging,run/2,2.53,sign*3.75,run,5.11,.45)
    box(wallGroup,metal,run/2,5.12,sign*3.75,run,.23,.62,.09)
  }
  box(channel,edging,run,2.51,0,.53,5.11,7.91)
  const closed=collar(g,edging,(end-half+1)/2,drain.y,drain.z,lip,port+.71,half-1+end)
  const cut=group(g)
  wall(cut,-half+1,[[0,d.inletY,port]],12)
  openDrain(cut,drain.exit,-half+1,port,pvc)
  openDrain(cut,-half+1,end,port+.71,edging)
  const waste=group(g)
  waste.visible=false
  const dirty=transparent(0xbe8c4c,.85)
  const flush=box(waste,dirty,0,0,0,run,.65,6.94)
  flush.rotation.z=channel.rotation.z
  flush.position.set((end+start)/2,floor+.36+(start-end)*slope/2,drain.z)
  const tubeWater=box(waste,dirty,(drain.exit+end)/2,floor+.41,drain.z,end-drain.exit,.61,2.62)
  const fragments=particles(waste,240,paint(0x814720),.228)
  const rinse=particles(waste,135,basic(0xb4e8ed),.09,'jet')
  animate(s=>{
    // Keep draining briefly after the spray stops. Simulation time also freezes
    // the falling droplets and the water in the gutter when the user pauses.
    const pulse=s.effluent.pulses.at(-1)
    const t=s.elapsed-(pulse?.start??-Infinity)
    const duration=pulse?.duration??WASH_SECONDS
    const {fall,speed}=drain,transit=lastWater-WASH_SECONDS
    waste.visible=t<duration+transit
    if(!waste.visible)return
    const height=d.centerY+Math.cos(spray.tilt)*(radius-.38)
    const depth=T.MathUtils.clamp((t-fall)*5,0,1)
    const tail=Math.max(0,t-duration-fall)
    flush.scale.y=.65*depth*Math.max(0,1-tail*speed/run)
    flush.visible=flush.scale.y>0
    tubeWater.scale.x=T.MathUtils.clamp((t-firstWater)*speed+end-drain.exit,0,end-drain.exit)
    tubeWater.position.x=end-tubeWater.scale.x/2
    tubeWater.scale.y=(.61+.12*Math.sin(t*9))*Math.max(0,1-tail/(transit-fall))
    tubeWater.visible=tubeWater.scale.x>0
    fragments(s.sediment?0:240,(o,i)=>{
      const age=(t+rand(i)*transit)%transit
      const origin=spray.x[i%d.nozzles]+(rand(i+47)-.5)*5.35
      const x=origin-speed*Math.max(0,age-fall)
      if(age>t||t-age>duration||x<drain.exit)return o.scale.setScalar(0)
      const y=floor+Math.max(0,x-end)*slope+.84+.09*Math.sin(17*t+i)
      const spread=T.MathUtils.clamp(x-end,2.03,5.59)
      o.position.set(x,height-(height-y)*Math.min(1,(age/fall)**2),drain.z+(rand(i+89)-.5)*spread)
      o.scale.set(1.16,.83,.91)
    })
    rinse(s.washLeft?135:0,(o,i)=>{
      const f=(t/fall+rand(i+17))%1
      if(f*fall>t)return o.scale.setScalar(0)
      const x=spray.x[i%d.nozzles]+(rand(i+705)-.5)*6.86
      const target=floor+(x-end)*slope+.82
      o.position.set(x,height-(height-target)*f*f,drain.z+(rand(i+51)-.5)*3.35)
      o.scale.set(.86,2.6,.86)
    })
  })
  return open=>{
    closed.visible=near.visible=!open
    cut.visible=open
  }
}

export function buildDrum({make,animate,wash=true,motor=true,yaw=drumPos.yaw}) {
  const model=make('drum',drumPos.x,0,drumPos.z)
  model.rotation.y=yaw
  model.scale.setScalar(cm)
  // Isolate the actual inlet with the two rack elbows for inspection.
  const cabinet=group(model), entry=group(model)
  const inletTube=portTube(entry,-1,d.inletY,0,d.inletLength)
  contact(cabinet,0,0,99,83,.23)
  const body=group(cabinet)
  const {front,inlet,outlets}=housing(body)
  const barrel=filter(body,animate)
  sprayBar(body,animate)
  const showDrain=gutter(body,animate)
  inletWater(inlet,animate)
  const service=group(body,half-.55,0,0)
  service.rotation.y=xAxis
  if(wash) washPump(service,pvc,d.manifoldY,d.manifoldZ)
  const mount=group(cabinet,half-.55,0,0)
  mount.rotation.y=xAxis
  const {enclosure,cover,circuit}=motor?motorBox(mount,shell,animate):{cover:group(mount),circuit:group(mount)}
  function show(mode,cleanConnected=false) {
    for(const port of outlets){
      port.material=cleanConnected?clearPVC:pvc
      port.castShadow=!cleanConnected
    }
    cabinet.visible=mode!=='inlet'
    entry.visible=body.visible=cover.visible=mode!=='electric'
    circuit.visible=mode==='electric'
    front.visible=mode!=='screen'&&mode!=='waste'
    inlet.visible=barrel.visible=mode!=='waste'
    showDrain(mode==='waste')
  }
  show('body')
  return {show,enclosure,inletTube,outlets,service,mount}
}
