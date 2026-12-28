import * as T from 'three'
import { group, mesh, box, transparent, paint } from './geometry.js'
import { boxDepth } from './levels.mjs'
import { clearPVC } from './pipe-flow.js'
import { overflowWater } from './overflow-water.js'
import { wyeGeometry } from './drum-wye.js'
import { fitDrainValve } from './feed-valve.js'
import { fitTees, mountTee, mountSourceElbow, mountEqualBend } from './reducing-tee.js'
import { rackSpec, rackSlots, feedHoles, feedRiser34, sourceFeed34, sourceElbow34, sourceDrop34, rackOutlet, binOutlets, socket27, socket34, standpipe27, drop27, drop34, tee34, drainTee34, overflow34, drain34, drumStub34, drumTeeAxisX, drumRiser34, drumPlug34, drumDrop34, drumWye, drainValve34, drainElbow34, wasteBend34 } from './layout.mjs'

// Revolve one closed section, including the two open sockets and the
// central shoulder. Y=0 is the underside of the box, positive Y faces up.
function sleeveGeometry({bore,outside,throat,depth,stopWidth,length}){
  const r=outside/2, b=bore/2, s=throat/2, end=depth+stopWidth
  const profile=[
    [r-.3,-length],[r-.08,-length+.08],[r,-length+.3],
    [r,-.3],[r-.08,-.08],[r-.3,0],[b+.35,0],[b,-.35],
    [b,-depth],[s,-depth],[s,-end],[b,-end],
    [b,-length+.35],[b+.35,-length],[r-.3,-length]
  ].map(([x,y])=>new T.Vector2(x,y))
  return revolved(profile,7,12)
}

// Leave a flat upper edge against the stop and bevel only the open end.
function dropGeometry({outside,inside,top,bottom}){
  const od=outside/2, id=inside/2
  const profile=[
    [od-.16,bottom],[od,bottom+.16],[od,top],
    [id,top],[id,bottom+.16],[id+.16,bottom],
    [od-.16,bottom]
  ].map(([x,y])=>new T.Vector2(x,y))
  return revolved(profile,3,4)
}

function revolved(profile,start,end){
  return {
    body:lathe(profile,false,start,end),
    half:lathe(profile,true,start,end),
    face:new T.ShapeGeometry(new T.Shape(profile))
  }
}

function lathe(points,cut,innerStart,innerEnd){
  const geometry=cut?new T.LatheGeometry(points,48,Math.PI/2,Math.PI)
    :new T.LatheGeometry(points,96)
  const pos=geometry.attributes.position
  const colors=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const j=i%points.length
    const inner=j>=innerStart&&j<=innerEnd
    colors.fill(inner ? .42 : 1,3*i,3*i+3)
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  return geometry
}

const pvc=new T.MeshStandardMaterial({color:0xb4b9c4,roughness:.34,vertexColors:true})
const pipePVC=new T.MeshStandardMaterial({color:0x91a9bd,roughness:.38,vertexColors:true})

function pipeOutline({outside,inside,length}){
  const ro=outside/2, ri=inside/2, half=length/2
  return [
    [ro-.1,-half],[ro,-half+.1],[ro,half-.1],[ro-.1,half],
    [ri,half],[ri,-half],[ro-.1,-half]
  ].map(([x,y])=>new T.Vector2(x,y))
}

// Keep the riser on the rack, separate from each removable shelf. Place
// one hollow tube between the axes of each adjacent pair of fittings.
export function connectFeedTees(rack,shelves){
  const riser=group(rack)
  riser.name='feed-riser-34'
  const body=lathe(pipeOutline(feedRiser34),false,4,5)
  const supplyPVC=new T.MeshStandardMaterial({color:rackSlots[0].color,roughness:.32,vertexColors:true})
  const centers=shelves.map(({feedFitting})=>rack.worldToLocal(feedFitting.getWorldPosition(new T.Vector3())))
  for(let i=0;i<feedRiser34.count;i++){
    const pipe=mesh(riser,body,supplyPVC)
    pipe.name='feed-pipe-34'
    pipe.scale.set(...socket27.scale)
    pipe.position.lerpVectors(centers[i],centers[i+1],.5)
  }
  // One shared mm frame, with the top tee axis as the origin.
  const extension=group(rack)
  extension.name='source-line-34'
  extension.scale.set(...socket27.scale)
  extension.position.copy(centers.at(-1))
  const start=tee34.length/2-sourceFeed34.insertion
  const pipe=lathe(pipeOutline(sourceFeed34),false,4,5).rotateZ(-Math.PI/2)
  mesh(extension,pipe,supplyPVC,start+sourceFeed34.length/2).name='feed-source-34'
  const axis=start+sourceFeed34.length+sourceElbow34.reach-sourceElbow34.depth
  const sourceElbow=mountSourceElbow(extension,sourceElbow34,axis)
  const top=sourceDrop34.insertion-sourceElbow34.reach
  const drop=mesh(extension,lathe(pipeOutline(sourceDrop34),false,4,5),supplyPVC,
    axis,top-sourceDrop34.length/2,0)
  drop.name='feed-pump-34'
  return {riser,extension,sourceElbow}
}

// A spigot seats inside the tee. The flange rests on its lip at Y=0.
function plugGeometry({outside,inside,depth,flange,head,wall}){
  const r=outside/2, b=inside/2, f=flange/2
  const profile=[
    [r-.25,-depth],[r,-depth+.25],[r,0],
    [f-.5,0],[f,.5],[f,head-1],[f-.3,head-.3],[f-1,head],
    [0,head],[0,head-wall],[b,head-wall],[b,-depth],[r-.25,-depth]
  ].map(([x,y])=>new T.Vector2(x,y))
  return lathe(profile,false,9,11)
}

// The -X opening of each elbow faces the corresponding Y socket.
function mountDrumDrop(drops,center,name){
  const leg=group(drops,center.x,drumWye.center[1],center.z)
  leg.scale.set(...socket34.scale)
  const elbow=mountEqualBend(leg,drainElbow34,0)
  elbow.rotation.y=-drumWye[name].angle
  elbow.name=name+'-drum-elbow-34'
  const length=drumDrop34[name]
  const tube=lathe(pipeOutline({...drumDrop34,length}),false,4,5)
  const seat=drainElbow34.reach-drainElbow34.depth
  mesh(leg,tube,pipePVC,0,seat+length/2).name=name+'-drum-drop-34'
}

function mountDrumWye(drops,offset){
  const joint=group(drops)
  joint.name='drum-junction'
  joint.position.copy(drops.worldToLocal(new T.Vector3(...drumWye.center)))
  joint.position.x-=offset
  joint.scale.set(...socket34.scale)
  mesh(joint,wyeGeometry(),pvc).name='drum-wye-60-34'
  for(const name of ['overflow','drain']){
    const {angle,length}=drumWye[name]
    const outline=pipeOutline({...drumDrop34,length})
    const pipe=mesh(joint,lathe(outline,false,4,5).rotateZ(-Math.PI/2),pipePVC)
    pipe.name=name+'-wye-pipe-34'
    pipe.rotation.y=-angle
    pipe.translateX(drumWye.reach-drumWye.depth+length/2)
  }
}

// Join each stack of tees and extend its lowest socket to the inlet height.
export function connectDrumTees(rack,shelves,offset=0){
  const risers=group(rack)
  risers.name='drum-risers'
  const drops=group(rack)
  drops.name='drum-drops'
  const body=lathe(pipeOutline(drumRiser34),false,4,5)
  const plug=plugGeometry(drumPlug34)
  const plugPVC=new T.MeshStandardMaterial({color:0x6388a5,roughness:.36,vertexColors:true})
  for(const [index,name] of ['overflow','drain'].entries()){
    const line=group(risers)
    line.name=name+'-riser-34'
    // Keep each plug with the top tier when the risers are hidden for inspection.
    const tee=shelves.at(-1).sockets.drumTees[index]
    const {x,y,z}=tee.position
    mesh(tee.parent,plug,plugPVC,x,y+drainTee34.length/2,z).name=name+'-drum-plug-34'
    const centers=shelves.map(({sockets})=>
      rack.worldToLocal(sockets.drumTees[index].getWorldPosition(new T.Vector3())))
    for(let i=0;i<drumRiser34.count;i++){
      const pipe=mesh(line,body,pipePVC)
      pipe.name=name+'-vertical-34'
      pipe.scale.set(...socket34.scale)
      pipe.position.lerpVectors(centers[i],centers[i+1],.5)
    }
    mountDrumDrop(drops,centers[0],name)
  }
  mountDrumWye(drops,offset)
  return {risers,drops}
}

// Each source-side tee receives a horizontal stub, a 45° bend and an
// open rising tube.
function fitWasteEnd({row,first,port},tee,spec,name){
  const {reach,depth,angle,incline}=wasteBend34
  const last=row.children.at(-1)
  const end=group(row.parent,last.position.x,last.position.y+tee.axisY*first.scale.y,last.position.z)
  end.scale.copy(first.scale)
  end.name=name+'-end-34'
  const start=tee.length/2-tee.runDepth, length=wasteBend34.drain-port.x/first.scale.x
  const axis=start+length+reach-depth
  const tube=length=>lathe(pipeOutline({...spec,length}),false,4,5)
  mesh(end,tube(length).rotateZ(-Math.PI/2),pipePVC,start+length/2).name=name+'-stub-34'
  mountEqualBend(end,wasteBend34,axis).name=name+'-bend-45'
  const rise=group(end,axis)
  rise.rotation.z=angle-Math.PI/2
  const pipe=mesh(rise,tube(incline),pipePVC,0,reach-depth+incline/2)
  pipe.name=name+'-rise-34'
  return {end,pipe}
}

// Section both pipes at the inspected tee, including the Ø34 seat facing the drum.
function pipeSection(pipe,{length,outside,inside},angle,name){
  const section=group(pipe.parent)
  section.rotation.y=angle
  const outline=pipeOutline({length,outside,inside})
  mesh(section,lathe(outline,true,4,5).rotateZ(-Math.PI/2),pipePVC).name=name
  const wall=new T.PlaneGeometry(length,(outside-inside)/2)
  for(const side of [-1,1])mesh(section,wall,0x55c9d2,0,side*(outside+inside)/4,0)
  section.visible=false
  return enabled=>{
    section.visible=enabled
    pipe.visible=!enabled
  }
}

function connectTees({row,first,section,port},tee,spec,name){
  const {scale}=first
  const run=group(row.parent,0,first.position.y+tee.axisY*scale.y,first.position.z)
  run.name=name+'-34'
  function atX(x){
    const part=group(run,x)
    part.scale.copy(scale)
    return part
  }
  function place(x,geometry,label){
    const pipe=mesh(atX(x),geometry,pipePVC)
    pipe.name=label
    return pipe
  }
  const horizontal=pipe=>lathe(pipeOutline(pipe),false,4,5).rotateZ(-Math.PI/2)
  const body=horizontal(spec)
  let firstSpan
  for(let i=0;i+1<row.children.length;i++){
    const left=row.children[i], right=row.children[i+1]
    // Only change the straight PVC cut between racks. Both sockets still
    // receive the original 25 mm of pipe up to their shoulders.
    const length=(right.position.x-left.position.x)/scale.x-tee.length+2*tee.runDepth
    const span=Math.abs(length-spec.length)<.001?body:horizontal({...spec,length})
    const pipe=place((left.position.x+right.position.x)/2,span,name+'-pipe-34')
    if(i===0)firstSpan=pipe
  }
  // Use the rack's X axis even when the drain tee faces the rear camera.
  const shift=first.position.x-port.x-feedHoles.centers[0]
  const {tipX}=drumStub34[name]
  // The off-centre overflow port changes the first and last cuts when
  // mirrored. Keep the tee seats and the two risers fixed to the frame.
  const length=(first.position.x-shift-tipX)/scale.x-tee.length/2+tee.runDepth
  const stub={...spec,length}
  const drumPipe=place(tipX+shift+length*scale.x/2,horizontal(stub),name+'-drum-34')
  const branch=atX(drumTeeAxisX[name]+shift)
  if(name==='drain'){
    const {linkLength}=drainValve34
    const mid=drainTee34.height-drainTee34.branchDepth+linkLength/2
    mesh(branch,horizontal({...spec,length:linkLength}),pipePVC,mid).name='drain-outlet-link-34'
  }
  const drumTee=mountTee(branch,drainTee34,0,0)
  drumTee.name=name+'-drum-tee-34'
  drumTee.rotation.z=-Math.PI/2
  const cutSpan=firstSpan && pipeSection(firstSpan,spec,section.rotation.y,name+'-section')
  const cutStub=pipeSection(drumPipe,stub,section.rotation.y,name+'-drum-section')
  return {branch,drumPipe,drumTee,cut(enabled){
    cutSpan?.(enabled)
    cutStub(enabled)
  }}
}

function mountDrops(shelf,port,spec,drop,name,positions){
  const geometry=sleeveGeometry(spec), pipe=dropGeometry(drop)
  const pipeName='drop-pipe-'+spec.bore
  const row=group(shelf)
  row.name=name
  for(const [i,x] of positions.entries()){
    const socket=group(row,x+port.x,spec.top,port.z)
    socket.name='socket-'+spec.bore+'-'+(i+1)
    socket.scale.set(...spec.scale)
    mesh(socket,geometry.body,pvc).name='sleeve'
    mesh(socket,pipe.body,pipePVC).name=pipeName
  }
  const first=row.children[0]
  const section=group(first)
  section.name='sleeve-section'
  mesh(section,geometry.half,pvc)
  mesh(section,pipe.half,pipePVC).name='drop-pipe-section'
  for(const side of [-1,1]){
    mesh(section,geometry.face,0xf1f3f7).scale.x=side
    mesh(section,pipe.face,0x55c9d2).scale.x=side
  }
  section.visible=false
  const sleeve=first.getObjectByName('sleeve'), fullPipe=first.getObjectByName(pipeName)
  return {row,first,section,port,cut(enabled){
    sleeve.visible=fullPipe.visible=!enabled
    section.visible=enabled
  }}
}

function mountLine(shelf,name,port,socket,drop,tee,pipe,rowName,positions){
  const assembly=group(shelf)
  const drops=mountDrops(assembly,port,socket,drop,rowName,positions)
  // The drain is inspected from behind the rack, the overflow from in front.
  if(name==='drain')drops.section.rotation.y=Math.PI
  const front=fitTees(drops,tee)
  const run=connectTees(drops,tee,pipe,name)
  const tail=fitWasteEnd(drops,tee,pipe,name)
  return {first:drops.first,tail,run,assembly,inspect(outlet,cut){
    assembly.visible=!outlet||outlet===name
    drops.cut(cut)
    run.cut(cut)
    front.visible=!cut
  }}
}

// Keep the upper pipes on the shelf even in views that hide all plumbing below it.
function fitStandpipes(shelf,first,tier,animate,grille,indices){
  const pipes=group(shelf)
  pipes.name='overflow-standpipes'
  const {bottom,top}=standpipe27
  const profile=pipeOutline(standpipe27)
  for(const p of profile)p.y+=(top+bottom)/2
  const shape=revolved(profile,4,5)
  const pipe=lathe(pipeOutline({...standpipe27,length:standpipe27.length-1}),false,4,5)
  const blue=paint(0x074b86,.12,.3)
  first.parent.children.forEach((socket,i)=>{
    const mount=group(pipes)
    mount.position.copy(socket.position)
    mount.scale.copy(socket.scale)
    const upper=group(mount)
    upper.name='standpipe-27'
    const wall=mesh(upper,pipe,blue,0,(top+bottom-1)/2)
    wall.name='standpipe-wall'
    wall.renderOrder=3
    wall.userData.box=tier*first.parent.children.length+i
    const lip=mesh(upper,grille,0x338ac4)
    lip.name='overflow-lip'
    overflowWater(mount,tier,i,animate,first.parent.children.length,indices?.[i])
  })
  const section=first.getObjectByName('sleeve-section')
  mesh(section,shape.half,pipePVC).name='standpipe-section'
  for(const side of [-1,1])mesh(section,shape.face,0x008e9f).scale.x=side
  return {pipes,inspect(mode){
    for(const mount of pipes.children)mount.getObjectByName('standpipe-wall').material=mode==='overflow'?clearPVC:blue
    pipes.visible=!['bends','ends','outlet','outlets','drops','section','feed'].includes(mode)&&rackOutlet[mode]!=='drain'
  }}
}

// Move a single inspection section between the actual installed pipes. It
// removes the near wall of the coupling and shows a 168 × 60 mm patch of
// the bin floor around the cutout, in the same local millimetres.
export function overflowSection(animate){
  const section=new T.Group()
  section.rotation.y=-Math.PI/2
  const floor=new T.Shape()
  floor.moveTo(-84,-30).lineTo(84,-30).lineTo(84,30).lineTo(-84,30).closePath()
  const hole=new T.Path()
  hole.absarc(0,0,binOutlets[0].cutout/2,0,Math.PI*2,true)
  floor.holes.push(hole)
  const plate=new T.ExtrudeGeometry(floor,{depth:standpipe27.floor,bevelEnabled:false,curveSegments:40})
  mesh(section,plate.rotateX(-Math.PI/2),transparent(0x146789,.76))
  const sleeve=sleeveGeometry(socket27)
  mesh(section,sleeve.half,pvc)
  const drop=dropGeometry(drop27)
  mesh(section,drop.half,pipePVC)
  for(const side of [-1,1]){
    mesh(section,sleeve.face,0xe7eef3).scale.x=side
    mesh(section,drop.face,0x56c6d4).scale.x=side
  }
  const water=group(section,0,standpipe27.floor,0)
  const surface=transparent(0x12b6dc,.29),fluid=transparent(0x009acc,.16)
  surface.side=fluid.side=T.FrontSide
  const volume=box(water,fluid,0,.5,0,168,1,60)
  volume.renderOrder=1
  const line=box(water,surface,0,0,0,168,.4,60)
  line.renderOrder=2
  const edge=box(water,0x78ebf5,0,0,30,168,.72,.18)
  let index,jet
  animate(s=>{
    if(!section.parent)return
    const depth=boxDepth(s,index)
    water.visible=depth>.01
    volume.scale.y=depth
    volume.position.y=depth/2
    line.position.y=edge.position.y=depth
  })
  return (rows,selection,cut)=>{
    if(jet){
      jet.scale.y=1
      jet.position.y=0
      section.removeFromParent()
      jet=null
    }
    for(const [tier,row] of rows.entries()){
      for(const [i,mount] of row.sockets.standpipes.children.entries()){
        mount.visible=!selection||tier===selection.tier&&i===selection.hole
        if(!cut||!mount.visible)continue
        index=tier*rackSpec.columns+i
        mount.add(section)
        jet=mount.getObjectByName('overflow-entry-'+(index+1))
        jet.scale.y=1-drop27.bottom/(standpipe27.top-1)
        jet.position.y=drop27.bottom
      }
    }
  }
}

export function fitBottomSockets(shelf,tier,animate,grille,installed=true,positions=feedHoles.centers,indices,valveSide){
  // Mirroring the return assembly must not mirror the holes in the STL.
  const port=valveSide===1 ? {...binOutlets[0],x:-binOutlets[0].x} : binOutlets[0]
  const overflow=mountLine(shelf,'overflow',port,socket27,drop27,tee34,overflow34,'bottom-sockets',positions)
  const drains=mountLine(shelf,'drain',binOutlets[1],socket34,drop34,drainTee34,drain34,'bottom-drains',positions)
  const drainValve=fitDrainValve(drains.run.branch,tier,animate,installed)
  const upper=fitStandpipes(shelf,overflow.first,tier,animate,grille,indices)
  return {first:overflow.first,firstDrain:drains.first,drainValve,standpipes:upper.pipes,
    drumPipes:[overflow.run.drumPipe,drains.run.drumPipe],
    drumTees:[overflow.run.drumTee,drains.run.drumTee],
    tails:[overflow.tail,drains.tail],lines:[overflow.assembly,drains.assembly],inspect(mode){
    upper.inspect(mode)
    overflow.inspect(rackOutlet[mode],mode==='section')
    drains.inspect(rackOutlet[mode],mode==='draincut')
  }}
}
