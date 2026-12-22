import * as T from 'three'
import { group, mesh, box, cyl, paint, metal, graphite, steel, transparent } from './geometry.js'
import { rackSpec, rackSlots, feedCap27, rackPipeLength, rowLid } from './layout.mjs'
import { drilledFeed, feedEndCap } from './feed-pipe.js'
import { fitFeedValve } from './feed-valve.js'

const {width,back,top,seal,doorDrop,doorZ,handleRise,rim}=rowLid
const {columns,pitch,binWidth,binDepth}=rackSpec
const shell=paint(0xa8d5df,.09,.32)
const grip=paint(0x184a60,.22,.38)
const tab=paint(0xf9a32b,.22,.27)

// Sweep the complete folded cross section along the row. The back skirt
// wraps the rear rim and the front turns down to meet the inclined doors.
function foldedPanel(){
  const nose=doorZ+.015
  const profile=[
    [back,-.025],[back,top-.008],[back+.008,top],
    [nose-.04,top],[nose-.011,top-.012],[nose,-doorDrop+seal],
    [doorZ-.006,-doorDrop+seal],[doorZ-.017,seal],[back+.013,seal],[back+.013,-.025]
  ]
  const shape=new T.Shape(profile.map(([z,y])=>new T.Vector2(-z,y)))
  const bevel=.0015
  return new T.ExtrudeGeometry(shape,{
    depth:width-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2
  }).rotateY(Math.PI/2).translate(-width/2+bevel,0,0)
}
const panel=foldedPanel()

// The low handles fit below the crossbar of the shelf above.
function handle(cover,x){
  const z=rowLid.handleZ
  for(const side of [-1,1]){
    const px=x+side*.118
    box(cover,steel,px,top+.006,z,.059,.012,.074,.005)
    cyl(cover,metal,px,top+.026,z,.013,.048)
    for(const dz of [-.025,.025]) cyl(cover,graphite,px,top+.014,z+dz,.006,.004,'y',1,6)
  }
  cyl(cover,metal,x,top+handleRise-.016,z,.013,.26,'x')
  box(cover,grip,x,top+handleRise-.016,z,.203,.032,.039,.012)
}

// Bridge adjacent bin flanges with a fixed catch. Keep it on the bins
// when the one-piece cover is lifted in the inspection view.
function catchAt(shelf,cover,x){
  const z=doorZ+.022
  box(shelf,grip,x,rim-.068,z-.026,.088,.048,.054,.006)
  for(const dx of [-.029,.029]) cyl(shelf,metal,x+dx,rim-.068,z+.003,.007,.007,'z')
  box(cover,steel,x,top+.004,z-.084,.085,.009,.085,.004)
  box(cover,metal,x,top+.011,z-.061,.077,.012,.049,.004)
  cyl(cover,steel,x,top+.017,z-.044,.01,.083,'x')
  for(const dx of [-.023,.023]){
    box(cover,metal,x+dx,.028,z-.018,.009,.012,.065,.003).rotation.x=.54
    box(cover,metal,x+dx,-.023,z+.009,.009,.075,.011,.003)
  }
  box(cover,tab,x,-.019,z+.015,.055,.061,.018,.006)
  cyl(cover,graphite,x,-.048,z+.009,.008,.063,'x')
}

// Each U-shaped seal stays with the shelf when the lid lifts. The
// locating ribs on the lid stop either side of each pipe and seal.
const trim=.003
const insertFace=paint(0x66bdc9,.12,.32)
function insertShape({radius,radiusY,y,pipeY,pipeRadius,pipeRadiusY},inset=0){
  const r=radius+trim-inset, bottom=y-rim
  const shape=new T.Shape()
  shape.moveTo(-r,-inset)
  shape.lineTo(-r,bottom)
  shape.absellipse(0,bottom,r,radiusY+trim-inset,Math.PI,2*Math.PI)
  shape.lineTo(r,-inset)
  shape.closePath()
  const hole=new T.Path()
  const gap=inset?.0025:.0005
  hole.absellipse(0,pipeY-rim,pipeRadius+gap,pipeRadiusY+gap,0,2*Math.PI,true)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:24})
    .translate(0,0,-.5).rotateY(Math.PI/2)
}
const inserts=rackSlots.map(slot=>insertShape(slot))
const faces=rackSlots.map(slot=>insertShape(slot,.004))

function sideReturns(shelf,cover){
  const seals=group(shelf,0,rim,0)
  seals.name='pipe-seals'
  for(let i=0;i<=columns;i++){
    const outer=i===0||i===columns
    const side=i===0?-1:1
    const x=outer?side*(width/2-.004):(i-columns/2)*pitch
    const rib=(from,to)=>box(cover,grip,x,-.022,(from+to)/2,outer?.007:.018,.052,to-from)
    const thickness=outer?.013:pitch-binWidth+.006
    const center=outer?side*(width/2-thickness/2):x
    let end=.295
    rackSlots.forEach(({z,radius},j)=>{
      const edge=radius+trim
      rib(z+edge,end)
      end=z-edge
      mesh(seals,inserts[j],grip,center,0,z).scale.x=thickness
      if(outer) mesh(seals,faces[j],insertFace,side*(width/2+.001),0,z).scale.x=.002
    })
    rib(-.413,end)
  }
}

// Share the same perforated tube and cap geometry across all three tiers.
const feedBore=drilledFeed()
const endCap=feedEndCap()
const [feed]=rackSlots
// The drill exposes the darker bore. Only draw the near outer face so
// the opposite skin cannot obscure it through the openings.
const feedWall=transparent(feed.color,.88)
feedWall.side=T.FrontSide
const feedLining=transparent(0x0a2b4a,.97)
feedLining.specular.set(0x123657)
feedLining.side=T.BackSide
export function rowFeed(shelf,tier,animate,installed=true,holes,offset=0){
  const {tube,lining,cuts}=holes?drilledFeed(holes,rackPipeLength+2*offset):feedBore
  const pipes=group(shelf)
  pipes.name='rack-pipes'
  const run=group(pipes,0,feed.pipeY,feed.z)
  run.name=feed.id
  run.scale.set(1,feed.pipeRadiusY,feed.pipeRadius)
  const pipe=mesh(run,tube,feedWall)
  pipe.name='feed-pipe-27'
  pipe.renderOrder=3
  const liner=mesh(run,lining,feedLining)
  liner.renderOrder=2
  liner.name='feed-lining'
  if(cuts.attributes.position.count) mesh(run,cuts,paint(0x6496bc,.05,.4)).name='feed-drill-walls'
  mesh(run,endCap,paint(0xb4b9c4,.02,.34),feedCap27.seatX-offset).name='feed-cap-27'
  const supply=fitFeedValve(run,tier,animate,installed)
  supply.valve.position.x+=offset
  return {pipes,...supply}
}

export function coverRow(shelf,tier,animate){
  const cover=group(shelf,0,rim,0)
  cover.name='row-cover'
  mesh(cover,panel,shell).name='continuous-sheet'
  box(cover,graphite,0,-doorDrop+seal/2,doorZ+.004,width-.006,seal,.021)
  box(cover,graphite,0,seal/2,-binDepth/2+.01,width-.019,seal,.022)
  sideReturns(shelf,cover)
  const feedAssembly=rowFeed(shelf,tier,animate)
  for(let i=0;i<columns;i++){
    const x=(i-(columns-1)/2)*pitch
    for(const sign of [-1,1]){
      box(cover,graphite,x+sign*(binWidth/2-.014),seal/2,-.068,.026,seal,.682)
    }
    if(i<columns-1) catchAt(shelf,cover,x+pitch/2)
  }
  for(const sign of [-1,1]) handle(cover,sign*pitch*1.43)
  return {cover,...feedAssembly}
}
