import * as T from 'three'
import { group, mesh, metal, steel, graphite, white, paint, transparent,
  box, cyl, rod, rand, contact, plate, tau } from './geometry.js'
import { tank200, tub, tanks, mediaLayers, airStand, fitting } from './layout.mjs'
import { tankWalls } from './bulkheads.js'
import { biofilter } from './kaldnes.js'
import { tankSurface } from './levels.mjs'

function fill(g,spec,level,tint,opacity,animate) {
  const {base,width,depth,wall}=spec
  const fluid=transparent(tint,opacity)
  const surface=transparent(tint,opacity+.04)
  fluid.side=surface.side=T.FrontSide
  const body=box(g,fluid,0,(base+level)/2,0,width-2*wall,level-base,depth-2*wall)
  body.name=spec.id+'-water'
  const top=group(g,0,level,0)
  top.name=spec.id+'-surface'
  box(top,surface,0,0,0,width-2*wall,.005,depth-2*wall)
  const line=paint(0xb6f8ff)
  for(const sign of [-1,1]){
    box(top,line,0,0,sign*(depth-wall)/2,width-2*wall,.016,.012)
    box(top,line,sign*(width-wall)/2,0,0,.012,.016,depth-2*wall)
  }
  const float=levelGauge(g,spec,level)
  animate(s=>{
    const y=tankSurface(s,spec)
    body.scale.y=y-base
    body.position.y=base+body.scale.y/2
    top.position.y=float.position.y=y
  })
}

// The five independent 200 L tanks share the nominal outer dimensions.
function vessel(g,spec,level,caption,tint,animate,returnX) {
  const {width:w,depth:d,height:h,wall:t,base}=spec
  const rim=paint(0x4087a0,.08,.34)
  const wall=transparent(0x83c7df,.115)
  contact(g,0,0,w*1.41,d*1.4)
  box(g,rim,0,base/2,0,w,base,d,.036)
  tankWalls(g,spec,wall,returnX)
  for(const sign of [-1,1]){
    const x=sign*(w-t)/2,z=sign*(d-t)/2

    for(const y of [.087,h-.034]){
      box(g,rim,0,y,z,w,.064,spec.rimWidth,.018)
      box(g,rim,x,y,0,spec.rimWidth,.064,d,.018)
    }
    for(const side of [-1,1]) box(g,rim,x,h/2,side*(d-t)/2,.056,h-.036,.056,.012)
    box(g,steel,x,h-.141,0,.055,.075,.401,.02)
    box(g,white,x+sign*.03,h-.141,0,.011,.028,.29)
  }
  fill(g,spec,level,tint,spec.id==='coral'?.17:spec.id==='bio'?.19:.29,animate)
  if(caption) plate(g,caption,spec.id==='tub'?-.41:0,.105,d/2+.018,caption.length*.077,.149,'#134d63')
}

function levelGauge(g,spec,level) {
  const x=spec.width/2-.133, z=-spec.depth/2+.127
  const bottom=.122
  cyl(g,graphite,x,(1.044+bottom)/2,z,.022,1.044-bottom)
  cyl(g,0xffb93d,x,.938,z,.05,.044)
  const float=cyl(g,white,x,level,z,.061,.075)
  float.name=spec.id+'-float'
  for(let j=0;j<9;j++) box(g,white,-x,.227+.088*j,spec.depth/2+.014,j%2?.054:.091,.01,.01)
  return float
}



function perforatedSheet(w,d,height) {
  const shape=new T.Shape()
  shape.moveTo(-w/2,-d/2)
  shape.lineTo(-w/2,d/2)
  shape.lineTo(w/2,d/2)
  shape.lineTo(w/2,-d/2)
  shape.closePath()
  for(let i=0;i<16;i++) for(let j=0;j<13;j++){
    const hole=new T.Path()
    hole.absarc((i-7.5)*w/16,(j-6)*d/13,.033,0,tau,false)
    shape.holes.push(hole)
  }
  return new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:4}).rotateX(-Math.PI/2)
}

// Use instancing to keep the individual coral pieces and dark granules visible on close-up.
function mediaBed(g,w,d,layer) {
  const carbon=layer.id==='carbon'
  const cols=carbon?33:18, rows=carbon?27:15, levels=carbon?3:2
  const palette=carbon?[0x152331,0x314051,0x0d1721,0x465262]:[0xe9aa6b,0xffe0ab,0xdc8965,0xffeed2,0xd99068]
  const geo=carbon?new T.CylinderGeometry(.98,.94,2,7):new T.IcosahedronGeometry(1,0)
  const pieces=new T.InstancedMesh(geo,paint(0xffffff,.02,.83),rows*cols*levels)
  const dummy=new T.Object3D(),color=new T.Color()
  const stepX=w/cols,stepZ=d/rows,stepY=layer.height/levels
  for(let i=0;i<pieces.count;i++){
    const x=i%cols, z=Math.floor(i/cols)%rows, y=Math.floor(i/(cols*rows))
    dummy.position.set(-w/2+(x+.44+.12*rand(i))*stepX,(y+.5)*stepY,-d/2+(z+.44+.12*rand(i+75))*stepZ)
    dummy.rotation.set(rand(i+84)*1.8,rand(i+99)*tau,rand(i+7)*2.6)
    const size=.51+.076*rand(i+114)
    dummy.scale.set(size*stepX,.489*stepY,size*stepZ)
    dummy.updateMatrix()
    pieces.setMatrixAt(i,dummy.matrix)
    pieces.setColorAt(i,color.set(palette[Math.floor(rand(i+19)*palette.length)]))
  }
  g.add(pieces)
}

function coralFilter(g,shell){
  // Leave a clear plenum behind the five layers for the inward PVC socket.
  const clearance=tank200.wall+fitting.inside+.02
  const w=tank200.width-.183,d=tank200.depth-.081-clearance
  const sheet=perforatedSheet(w,d,mediaLayers[0].height)
  let y=tank200.base+.049
  const layers=mediaLayers.map((layer,i)=>{
    const base=y
    const part=group(g,0,y,(clearance-.081)/2)
    if(layer.id==='sheet') mesh(part,sheet,white)
    else mediaBed(part,w,d,layer)
    const marker=group(part,0,layer.height*.5,0)
    box(marker,steel,1.286,0,.727,.354,.012,.012)
    plate(marker,(i+1)+' · '+layer.name,1.88,0,.735,.905,.218,'#154861')
    marker.visible=false
    y+=layer.height
    return {part,marker,base}
  })
  return separated=>{
    shell.visible=!separated
    layers.forEach(({part,marker,base},i)=>{
      marker.visible=separated
      part.position.y=base+(separated?i*.509:0)
    })
  }
}

function aeratorFrame(bio){
  const {halfW:a,halfD:b,zOffset,footHalfDepth,plateThickness,shelf}=airStand
  const frame=group(bio,0,0,zOffset)
  const top=shelf-plateThickness
  for(const x of [-a,a]){
    box(frame,steel,x,.079,0,.092,.074,2*footHalfDepth)
    box(frame,metal,x,top-.049,0,.086,.094,b*2+.078)
    for(const side of [-1,1]){
      const z=side*b
      box(frame,graphite,x,.025,side*(footHalfDepth-.071),.148,.05,.155,.01)
      box(frame,metal,x,top/2,z,.071,top-.071,.071)
      box(frame,steel,x,top-.121,z,.08,.188,.085)
      cyl(frame,metal,x,top-.137,z+side*.053,.022,.026,'z',1,6)
      rod(frame,steel,[x,top-.366,z],[x-Math.sign(x)*.31,top-.082,z],.023)
      rod(frame,steel,[x,.115,side*(footHalfDepth-.035)],[x,.463,z],.022)
    }
  }
  for(const z of [-b,b]){
    box(frame,metal,0,top-.044,z,2*a,.088,.074)
    box(frame,steel,0,top-.043,z+Math.sign(z)*.038,2*a-.09,.017,.008)
  }
}

// Preserve the two staggered baffles across the full inside depth of the 200 L tank.
function settlingBaffles(g,spec){
  const {width,depth,base,wall,height}=spec
  const span=depth-2*wall-.012
  const bounds=[
    [-width/6,base+.236,height-.055],
    [width/6,base,base+.435]
  ]
  for(const [x,lo,hi] of bounds){
    box(g,transparent(0x58b6c8,.5),x,(hi+lo)/2,0,.037,hi-lo,span)
    for(const y of [lo+.012,hi-.012]) box(g,white,x,y,0,.046,.024,span)
    for(const side of [-1,1]) box(g,steel,x,(hi+lo)/2,side*(span/2-.011),.048,hi-lo,.022)
  }
}

export function treatment({make,animate,source,skimmer,only,air=true,caption,returnX}) {
  if(!only||only==='tub') vessel(source,tub,tub.water,caption??'NGUỒN · 200 L',0x069ed2,animate,returnX)
  let separate,bio
  for(const spec of tanks){
    if(only && spec.id!==only) continue
    const g=spec.id==='skimmer'?skimmer:make(spec.id,spec.x,0,spec.z)
    const shell=group(g)
    const level=spec.base+(spec.height-spec.base)*spec.level/100
    const tint=spec.id==='bio'?0x6bbec7:spec.id==='sump'?0x008acf:0x4bafbc
    vessel(shell,spec,level,caption??spec.name+' · 200 L',tint,animate,returnX)
    if(spec.id==='sump') settlingBaffles(g,spec)
    if(spec.id==='bio'){
      const support=group(g)
      if(air) aeratorFrame(support)
      bio=biofilter(g,shell,support,level,animate,air)
    }

    if(spec.id==='coral') separate=coralFilter(g,shell)
  }
  return {showLayers:separate,bio}
}
