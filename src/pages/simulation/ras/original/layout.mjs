import { rack, rowFrame } from "../../../../lib/rowFrame.js"
import { bin } from "../../../../lib/boxPositions.js"

// Local drum axes in centimetres. +X is the motor side, +Z the spray manifold.
export const cm = 1.05 / 40
export const mm = cm/10
export const drumSpec = {
  width:64, depth:52, height:52, length:40, diameter:35, pipeDiameter:6,
  centerX:5, centerY:20, dividerX:-16, inletY:6.7, inletLength:7, inletWall:.32,
  outletY:5.75, outletLength:10, outletZ:[-13,13],
  manifoldY:48, manifoldZ:9, nozzleLength:3, nozzles:5, angle:65,
  mesh:200, watts:60, teeth:84, pinionTeeth:14
}
const d=drumSpec
export const spray = {
  x:Array.from({length:d.nozzles},(_,i)=>d.centerX + ((i+.5)/d.nozzles-.5)*(d.length-2)),
  tilt:Math.atan2(d.manifoldZ,d.manifoldY-d.centerY),
  gap:Math.hypot(d.manifoldZ,d.manifoldY-d.centerY)-d.nozzleLength-2.1-d.diameter/2,
  spread:Math.tan(d.angle*Math.PI/360)
}
export const rimHeight = drumSpec.height*cm
export const rackFloor = 1.5 * rimHeight
export const lift = rackFloor - .27
export const modelUnitsPerMeter = cm*100
// The normalized CAD bin has a horizontal rim and a sloping acrylic door.
// Measure the crest of the door separately so the common lid closes both.
// Use the farm's STL dimensions for the demo rack and its socket datums.
const frame=rowFrame({tierCount:3,columnCount:5})
export const rackSpec={
  rows:frame.tiers, columns:frame.columns, pitch:(bin.width+rack.gap)*mm, rise:rack.rise*mm,
  binWidth:bin.width*mm, binHeight:bin.height*mm, binDepth:bin.depth*mm,
  binY:bin.height*mm/2, waterY:116*mm, postX:(frame.length/2-20)*mm, postSize:40*mm
}
const rackWidth=(rackSpec.columns-1)*rackSpec.pitch+rackSpec.binWidth
export const rowLid={
  width:rackWidth+.018, rim:rackSpec.binY+rackSpec.binHeight/2,
  doorDrop:(.5-.4019434452)*rackSpec.binHeight,
  doorZ:.3759*rackSpec.binDepth, back:-rackSpec.binDepth/2-.017,
  // Keep the handles in front of the overflow line on the next shelf.
  top:.029, seal:.004, handleRise:.057, handleZ:.047, exploded:.49, slideBack:.5
}
// Crab_set_1box_1napv3.stl was normalised per axis. Apply the same
// transform to the original millimetres of the bin slots and the PVC run.
// Local Z points towards the door. Use the throat, not the flared lip.
const binDepthMM=bin.depth, binHeightMM=bin.height
const dz=rackSpec.binDepth/binDepthMM, dy=rackSpec.binHeight/binHeightMM
// Measured at the two bottom spigots of the same STL, not the horizontal
// runs. The base plate cut-outs and the pipe bores are distinct rings.
const dx=rackSpec.binWidth/bin.width
export const binOutlets=[
  {x:-110.5*dx,y:rowLid.rim-192.2*dy,z:177*dz-rackSpec.binDepth/2,inner:25,outer:27,cutout:27.2},
  {x:0,y:rowLid.rim-195.2*dy,z:82*dz-rackSpec.binDepth/2,inner:32,outer:34,cutout:32}
]
// Both sleeves sit flush against the underside. The original Ø27 insert
// is replaced at render time. The Ø34 stub stays in the CAD assembly.
function sleeveSpec(port,depth){
  const stopWidth=3
  return {
    bore:port.outer, outside:port.outer+6, throat:port.inner,
    depth, stopWidth, length:2*depth+stopWidth,
    top:rowLid.rim-182.2*dy, scale:[dx,dy,dz]
  }
}
export const socket27=sleeveSpec(binOutlets[0],20)
export const socket34=sleeveSpec(binOutlets[1],25)
export const rackOutlet={socket:'overflow',section:'overflow',drain:'drain',draincut:'drain'}
// Lower pipe is seated against the underside of the central stop. Local
// millimetres run down from the top of the sleeve, along negative Y.
function dropSpec(socket,length,wall){
  const top=-(socket.depth+socket.stopWidth)
  return {
    outside:socket.bore, wall, inside:socket.bore-2*wall,
    insertion:socket.depth, belowSleeve:length-socket.depth, length,
    top, bottom:top-length
  }
}
export const drop27=dropSpec(socket27,40,1.7)
export const drop34=dropSpec(socket34,50,2)

// In sleeve-local millimetres, Y=0 is the outside face of the 2 mm plate.
// The overflow crest is measured from the wet side of the plate.
const floorThickness=2, crest=84
export const standpipe27={
  outside:drop27.outside, inside:drop27.inside, wall:drop27.wall,
  floor:floorThickness, height:crest, insertion:socket27.depth,
  bottom:-socket27.depth, top:floorThickness+crest,
  length:socket27.depth+floorThickness+crest
}
export const rackPipeLength=rowLid.width+.22
// Smooth socket cap on the drum side (-X). Model the fit after the Ø27
// sleeve, with the same thickness on the closed end as on the sides.
export const feedCap27={
  bore:socket27.bore, outside:socket27.outside, depth:socket27.depth,
  wall:(socket27.outside-socket27.bore)/2, seatX:-rackPipeLength/2
}
// Ø27 socket ball valve. The left seat meets the existing supply pipe
// without shortening it. The other seat faces the source tank.
const valveLength=96
export const feedValve27={
  bore:socket27.bore, depth:socket27.depth, throat:drop27.inside,
  length:valveLength, handleLength:86, handleY:41,
  centerX:rackPipeLength/2+(valveLength/2-socket27.depth)*dx
}
// Short straight PVC stub on the source side, in valve-local millimetres.
const stubLength=40
export const feedStub27={
  outside:feedValve27.bore, inside:feedValve27.throat, wall:drop27.wall,
  length:stubLength, insertion:feedValve27.depth, beyondValve:stubLength-feedValve27.depth
}
function sideSlot(fromBack,belowRim,widthMM,pipe){
  const y=rowLid.rim-belowRim*dy
  const pipeRadius=pipe.diameter*dz/2, pipeRadiusY=pipe.diameter*dy/2
  // Both deeper slots allow the run to sit a little above the water.
  const pipeY=Math.max(y,rackSpec.waterY+.0035+pipeRadiusY+2*dy)
  return {
    ...pipe, widthMM, z:fromBack*dz-rackSpec.binDepth/2, y, pipeY, pipeRadius, pipeRadiusY,
    radius:widthMM*dz/2, radiusY:widthMM*dy/2
  }
}
// Number the slots from the acrylic door towards the rear.
export const rackSlots=[
  sideSlot(247,22.7,35,{id:'feed',name:'Cấp nguồn',diameter:27,color:'#1470d4'}),
  sideSlot(177,57.7,45,{id:'overflow',name:'Xả tràn',diameter:34,color:'#008762'}),
  sideSlot(82,57.7,45,{id:'drain',name:'Xả đáy',diameter:34,color:'#df7810'})
]
// The supply pipe follows the first slot. Drill vertically at the X centre
// of each bin, accounting for the separate STL scales along X and Z.
const holeDiameter=6
export const feedHoles={
  diameter:holeDiameter, radiusX:holeDiameter*dx/2, radiusZ:holeDiameter*dz/2,
  centers:Array.from({length:rackSpec.columns},(_,i)=>(i-(rackSpec.columns-1)/2)*rackSpec.pitch)
}
// Local millimetres measured from the top of each sleeve. Both horizontal
// runs share the same 90 mm body. The branch seats the entire lower stub.
function teeSpec(socket,drop,run){
  const height=45
  return {
    branch:drop.outside, branchDepth:drop.belowSleeve, branchThroat:drop.inside,
    top:-socket.length, axisY:-socket.length-height, height,
    run, length:2*height, runDepth:25, runThroat:30
  }
}
export const tee34=teeSpec(socket27,drop27,rackSlots[1].diameter)
// Bottom to top. Each fitting keeps the Ø27 stop and the Ø34 riser
// centreline at the same X, measured in mm from the valve centre.
export const feedFittings=['elbow','verticalTee','horizontalTee']
export const feedRiserAxisX=feedValve27.length/2+feedStub27.beyondValve+tee34.height-tee34.branchDepth
export const drainTee34=teeSpec(socket34,drop34,rackSlots[2].diameter)
// Use the CAD scale along the actual run (X for drains, Y for the supply).
// Each span includes two sockets and stops at the Ø30 shoulders.
function pipeSpan(tee,count,pitchMM){
  const gap=pitchMM-tee.length
  return {
    count, outside:tee.run, inside:tee.runThroat,
    insertion:tee.runDepth, gap, length:gap+2*tee.runDepth
  }
}
export const overflow34=pipeSpan(tee34,rackSpec.columns-1,rackSpec.pitch/socket27.scale[0])
export const drain34=pipeSpan(drainTee34,rackSpec.columns-1,rackSpec.pitch/socket34.scale[0])
export const feedRiser34=pipeSpan(tee34,rackSpec.rows-1,rackSpec.rise/socket27.scale[1])

// Measure the pipe tips from the outside face of the left rack post.
// Both cuts include the portion seated in the tee under the first box.
const frameEdge=-rackSpec.postX-rackSpec.postSize/2
function drumStub(port,tee,overhang){
  const tipX=frameEdge-overhang*dx
  const teeX=-(rackSpec.columns-1)*rackSpec.pitch/2+port.x
  const length=(teeX-tipX)/dx-tee.length/2+tee.runDepth
  return {tipX,overhang,length}
}
export const drumStub34={
  overflow:drumStub(binOutlets[0],tee34,80),
  drain:drumStub(binOutlets[1],drainTee34,100)
}

export const drainElbow34={
  bore:drain34.outside, throat:drain34.inside, depth:drain34.insertion, reach:drainTee34.length/2
}
// Relative to the drain riser tee, the valve sits on the +X (rack) side.
// Only the gap between socket faces is exposed on the short linking pipe.
const drainValveLength=110, faceGap=15
export const drainValve34={
  bore:drain34.outside, throat:drain34.inside, depth:drain34.insertion,
  length:drainValveLength, handleLength:86, handleY:49, tilt:-Math.PI/2,
  centerX:drainTee34.height+faceGap+drainValveLength/2,
  linkLength:drain34.insertion+faceGap+drainTee34.branchDepth
}
export const drumTeeAxisX={
  overflow:drumStub34.overflow.tipX-(drainTee34.height-drainTee34.branchDepth)*dx,
  drain:drumStub34.drain.tipX-(drainValve34.centerX+drainValve34.length/2-drainValve34.depth)*dx
}
export const drumRiser34=pipeSpan(drainTee34,rackSpec.rows-1,rackSpec.rise/dy)
export const drumPlug34={
  outside:drainTee34.run, inside:drainTee34.runThroat, depth:drainTee34.runDepth,
  flange:42, head:6, wall:3
}

// The inlet is in drum cm. The vertical pipe ends at the shoulder of
// the elbow, one socket depth below its lip in the rack's CAD mm.
const inletHeight=drumSpec.inletY*cm
const lowerStop=inletHeight+(drainElbow34.reach-drainElbow34.depth)*dy
function drumDropLength(socket,axisY){
  const lip=rackFloor+socket.top+(axisY-drainTee34.length/2)*dy
  return (lip-lowerStop)/dy+drainTee34.runDepth
}
export const drumDrop34={
  outside:drainTee34.run, inside:drainTee34.runThroat,
  insertion:drainTee34.runDepth, bottom:lowerStop,
  overflow:drumDropLength(socket27,tee34.axisY),
  drain:drumDropLength(socket34,drainTee34.axisY)
}

// Both right-hand runs turn up just outside the rack. Compensate for
// the offset of the Ø27 bin outlet so the two bends line up along Z.
const bendAngle=Math.PI/4
const bendReach=drainTee34.length/2
const drainStub=230
export const wasteBend34={
  bore:drainTee34.run, throat:drainTee34.runThroat, depth:drainTee34.runDepth, reach:bendReach,
  // Counter the CAD stretch so the installed pipe rises at exactly 45°.
  angle:Math.atan2(dx*Math.sin(bendAngle),dy*Math.cos(bendAngle)),
  incline:130,
  drain:drainStub,
  overflow:drainStub+(binOutlets[1].x-binOutlets[0].x)/dx
}
export const tank200 = {
  width: 91*cm, depth: 76*cm, height: 41*cm,
  base: .076, wall: .044, rimWidth: .07, capacity: 200
}

// The clear aisle runs along X, centered at z=0. Measure from the gantry feet
// to the outside of the filter rims, rather than from tank centerlines.
export const aisleWidth = 140*cm
const frameHalfD = tank200.depth/2+.10
const footDepth = .165
const rearReach = frameHalfD + footDepth/2
const frontReach = (tank200.depth - tank200.wall + tank200.rimWidth)/2
const deckHalfDepth = aisleWidth/2 + 2*Math.max(rearReach,frontReach) + .65
export const deck = { width: 5350*mm, depth: 2*deckHalfDepth }
export const rearWall = { width:deck.width-.36, height:3.94, front:-deckHalfDepth+.24 }
export const rackPos = { x: -.004, z: -aisleWidth/2-rearReach }
// From the aisle the motor faces left and the inlet faces the crab rack.
export const drumPos = { x:rackPos.x-(frame.length/2+810)*mm, z: rackPos.z, yaw: Math.PI }
// Centre of the open face on the drum's local -X side, in world units.
const inletReach=(drumSpec.width/2+drumSpec.inletLength)*cm
export const drumInlet=[
  drumPos.x-inletReach*Math.cos(drumPos.yaw),inletHeight,
  drumPos.z+inletReach*Math.sin(drumPos.yaw)
]
// The Y replaces 30 mm of the projecting Ø60 spigot. Its centre stays
// at the previous inlet face, so the two existing elbows keep their yaw.
const wyeNeck=30
const wyeCenter=[drumInlet[0]+wyeNeck*mm,inletHeight,drumInlet[2]]
const branchReach=64, socketDepth=25
function wyeBranch(x,z){
  const u=(rackPos.x+x-wyeCenter[0])/dx, v=(rackPos.z+z-wyeCenter[2])/dz
  const gap=Math.hypot(u,v)-drainElbow34.reach-branchReach
  return {angle:Math.atan2(v,u),gap,length:gap+drainElbow34.depth+socketDepth}
}
export const drumWye={
  center:wyeCenter, neck:wyeNeck, depth:socketDepth, reach:branchReach,
  bore:drainElbow34.bore, throat:drainElbow34.throat,
  outlet:drumSpec.pipeDiameter*10, outletThroat:(drumSpec.pipeDiameter-2*drumSpec.inletWall)*10,
  overflow:wyeBranch(drumTeeAxisX.overflow,binOutlets[0].z),
  drain:wyeBranch(drumTeeAxisX.drain,binOutlets[1].z)
}
export const panelPos = { x: -3.449, y:1.284, z:rearWall.front+.355 }
export const tub = { ...tank200, id:'tub', x:rackPos.x+(frame.length/2+650)*mm, z:rackPos.z, water:.851 }
// Keep the source pump outlet on the centreline of the top supply.
export const pumpPos = { x: tub.x, z: rackPos.z+rackSlots[0].z, scale: .856 }
export const pumpOrigin = tub.base - .147*pumpPos.scale
export const pumpOutlet = [pumpPos.x-.17*pumpPos.scale, pumpOrigin+.911*pumpPos.scale, pumpPos.z]
// Equal 90° elbow with the same sockets and centre-to-face distance as the Ø34 run.
export const sourceElbow34={
  bore:tee34.run, throat:tee34.runThroat, depth:tee34.runDepth, reach:tee34.length/2
}
// Measure the clear span in rack-local mm, then seat both pipe ends.
const topMouthX=rackPos.x+feedValve27.centerX+(feedRiserAxisX+tee34.length/2)*dx
const sourceGap=(pumpOutlet[0]-topMouthX)/dx-sourceElbow34.reach
export const sourceFeed34={
  outside:tee34.run, inside:tee34.runThroat, insertion:tee34.runDepth,
  length:sourceGap+tee34.runDepth+sourceElbow34.depth
}
// A single vertical Ø34 tube, measured from the pump face to the lower
// shoulder inside the elbow. The rack's Y scale differs from its X scale.
const topFeedY=rackFloor+(rackSpec.rows-1)*rackSpec.rise+rackSlots[0].pipeY
export const sourceDrop34={
  outside:sourceElbow34.bore, inside:sourceElbow34.throat, insertion:sourceElbow34.depth,
  length:(topFeedY-pumpOutlet[1])/dy-sourceElbow34.reach+sourceElbow34.depth
}
// The rear crossbar now supports the back of the WaterBench platform.
// Keep the front of the platform clear of the pump outlet.
const mountHalfSpan=.49
export const stand = {
  x: tub.x, z: tub.z, halfW: tub.width/2+.097, halfD: frameHalfD, footDepth, shelf: 2.101,
  topOffset:.083, mountZ:mountHalfSpan-frameHalfD, mountHalfSpan
}

const row2=aisleWidth/2+frontReach
// Leave room for the aerator frame beyond the walls of the first tank.
const pitch=tank200.width+.38
export const bioTank = { ...tank200, id:'bio', x:-1.5*pitch, z:row2, name:'VI SINH', level:68 }
export const skimmerTank = { ...tank200, id:'skimmer', x:-.5*pitch, z:row2, name:'SKIMMER', level:74 }
// DC9 dimensions are in millimetres. Rated capacity applies to the system.
export const skimmerSpec = {
  model:'DC9', origin:'CBX - DIY', pump:'Atman 10000',
  width:320, depth:320, height:850, volts:220, watts:92,
  litersPerHour:6000, minSystemLiters:5000, maxSystemLiters:6000
}
export const skimmerPos = { x:skimmerTank.x, z:skimmerTank.z+.089 }
export const tanks = [
  bioTank,
  skimmerTank,
  { ...tank200, id:'sump', x:.5*pitch, z:row2, name:'BỂ LẮNG', level:58 },
  { ...tank200, id:'coral', x:1.5*pitch, z:row2, name:'SAN HÔ + THAN', level:64 }
]
// Tank coordinates use X along a row and Z across the aisle. The two
// opposite rows have different pitches, so the return uses a common X axis.
export const sumpTank=tanks.find(t=>t.id==='sump')
export const coralTank=tanks.find(t=>t.id==='coral')
export const linkX=(tub.x+coralTank.x)/2
export const fitting={
  diameter:90*mm, throat:77*mm, axisY:tank200.base+90*mm, flangeRadius:64*mm,
  reach:54*mm, inside:52*mm
}
export const ports={
  bio:[{face:'left'},{face:'right'}],
  skimmer:[{face:'left'},{face:'right'}],
  sump:[{face:'left'}],
  coral:[{face:'rear',offset:linkX-coralTank.x}],
  tub:[{face:'front',offset:linkX-tub.x}]
}
// The transfer pump faces the front wall of the final settling chamber.
export const liftPumpPos={
  x:sumpTank.x+sumpTank.width/3, z:sumpTank.z+.052, scale:pumpPos.scale
}
const outletZ=liftPumpPos.z+.17*liftPumpPos.scale
const outletY=sumpTank.base+(.911-.147)*liftPumpPos.scale
const elbowY=sumpTank.height+155*mm
const pourX=coralTank.x-coralTank.width*.21
export const liftRoute=[
  [liftPumpPos.x,outletY,outletZ],
  [liftPumpPos.x,elbowY,outletZ],
  [pourX,elbowY,outletZ],
  [pourX,coralTank.height+32*mm,outletZ]
]
export const surfaceOf=tank=>tank.base+(tank.height-tank.base)*tank.level/100
// Ends insert into each socket up to the inner shoulder.
const seat=16*mm
export const bottomLinks=[bioTank,skimmerTank].map((from,i)=>{
  const to=tanks[i+1]
  return [[from.x+from.width/2+seat,fitting.axisY,from.z],
          [to.x-to.width/2-seat,fitting.axisY,to.z]]
})
const start=coralTank.z-coralTank.depth/2, end=tub.z+tub.depth/2
// Lower the return under a clear flush cover before crossing the aisle.
export const trench={x:linkX,width:.47,front:start-.21,back:end+.21,bottom:-.425}
export const returnRoute=[
  [linkX,fitting.axisY,start-seat],[linkX,fitting.axisY,start-.465],
  [linkX,-.217,start-.465],[linkX,-.217,end+.465],
  [linkX,fitting.axisY,end+.465],[linkX,fitting.axisY,end+seat]
]

// The two clean ports are on local +X, opposite the Ø60 rack inlet.
// Turn each run 45° in the horizontal plane before the symmetrical Y.
const cleanY=d.outletY*cm
const outletX=drumPos.x-(d.width/2+d.outletLength)*cm
const turnX=outletX-100*mm
const hubX=turnX-Math.abs(d.outletZ[0])*cm
export const cleanWye={
  center:[hubX,cleanY,drumPos.z],
  bore:d.pipeDiameter*10, throat:(d.pipeDiameter-2*d.inletWall)*10,
  outlet:fitting.diameter/mm, outletThroat:fitting.throat/mm,
  reach:110, depth:36, neck:54,
  branches:d.outletZ.map(z=>{
    const worldZ=drumPos.z-z*cm
    return {
      angle:Math.atan2(worldZ-drumPos.z,turnX-hubX),
      face:[outletX,cleanY,worldZ], turn:[turnX,cleanY,worldZ]
    }
  }).sort((a,b)=>a.angle-b.angle)
}

// Keep the harvesting aisle clear. A second flush channel follows the
// left edge of the deck, ending at the unused left Ø90 biofilter socket.
const bioLeft=bioTank.x-bioTank.width/2
const cleanX=Math.min(bioLeft-fitting.reach-63*mm,hubX-172*mm)
const downZ=drumPos.z+280*mm, upZ=bioTank.z-220*mm
const below=-.217
export const cleanTrench={
  x:cleanX,width:2*(deck.width/2+cleanX),back:downZ-.21,front:upZ+.21,bottom:trench.bottom
}
export const cleanRoute=[
  [hubX-cleanWye.neck*mm,cleanY,drumPos.z],
  [cleanX,cleanY,drumPos.z],
  [cleanX,cleanY,downZ],[cleanX,below,downZ],
  [cleanX,below,upZ],[cleanX,fitting.axisY,upZ],
  [cleanX,fitting.axisY,bioTank.z],[bioLeft-seat,fitting.axisY,bioTank.z]
]
export const cleanBendRadius=56*mm
export const bioInlet=[bioLeft+bioTank.wall+fitting.inside,fitting.axisY,bioTank.z]

export const airStand = {
  halfW:bioTank.width/2+.113, halfD:.335, footHalfDepth:.701,
  zOffset:-.122, shelf:bioTank.height+.674, plateThickness:.062,
  plateWidth:1.331, plateDepth:.881
}
export const airPos = {
  x:bioTank.x, y:airStand.shelf, z:bioTank.z+airStand.zOffset
}

// Model dimensions only. Both hose tails fit the same clear tube. The
// grommet spans the difference between the lid bore and the hose OD.
export const airLine = {
  inside:26*mm, outside:32*mm, lidBore:40*mm, engagement:22*mm,
  discDiameter:200*mm, discHeight:54*mm, membrane:45*mm,
  manifoldY:.13, manifoldZ:.305, socket:.082,
  hoseEnd:bioTank.base+275*mm, bend:.21
}

// Bottom to top, schematic layer thicknesses for the interactive cutaway.
export const mediaLayers = [
  { id:'sheet', name:'Tấm format', height:.053 },
  { id:'coral', name:'San hô', height:.228 },
  { id:'sheet', name:'Tấm format', height:.053 },
  { id:'carbon', name:'Than', height:.192 },
  { id:'sheet', name:'Tấm format', height:.053 }
]
