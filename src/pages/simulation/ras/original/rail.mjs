import { rackSpec, rackFloor, rackPos, aisleWidth, socket27 } from './layout.mjs'

// The box CAD was normalised per axis. Use its millimetres and the installed
// shelf pitch, including the offset from the room floor to the bottom shelf.
const {columns,rows,pitch,rise,postX,postSize}=rackSpec
const [dx,dy]=socket27.scale
const halfWidth=postX+postSize/2+32*dx
const rear=.56 // behind the uprights, clear of the rack's front feet at Z=.55
const front=-aisleWidth/2-rackPos.z-.005
const dz=(front-rear)/320
const postZ=front-230*dz
const lensZ=.616, lensY=.465, aimY=.116, aimZ=-.042
const lensPitch=-Math.atan2(lensY-aimY,lensZ-aimZ)
const railOffset=.103
export const gantry={
  dx,dy,dz,halfWidth,front,postZ,postX:halfWidth-10*dx,beamZ:postZ+.106,
  screwX:halfWidth+.051,top:rackFloor+(rows-1)*rise+lensY+.277,
  lensZ,lensY,lensPitch,aimY,aimZ,railOffset,
  left:-(columns-1)*pitch/2,bottom:rackFloor+lensY-railOffset
}

// Alternate direction between rows. Retrace the path after the last box,
// so the camera never cuts diagonally from the top right to the bottom left.
export const scanPath=Array.from({length:columns*rows},(_,i)=>{
  const row=Math.floor(i/columns),c=i%columns
  return row*columns+(row%2?columns-1-c:c)
})
const dwell=2
// The computed time for a one-shelf move can be a few ulps over one second.
const timeEpsilon=1e-9
const location=index=>({x:gantry.left+(index%columns)*pitch,
  y:gantry.bottom+Math.floor(index/columns)*rise})
// Choose the window under the lens, even on a long manual move past other boxes.
export function nearestBox({x,y}){
  const col=Math.round((x-gantry.left)/pitch)
  const row=Math.round((y-gantry.bottom)/rise)
  return row*columns+col
}

export function newScanner(){
  return {...location(0),target:0,auto:true,direction:1,rest:dwell,move:null,shutter:true}
}

function travel(scan,end){
  const duration=Math.max(Math.abs(end.x-scan.x)/pitch,Math.abs(end.y-scan.y)/rise)
  scan.move=duration>1e-6?{x:scan.x,y:scan.y,end,duration:Math.max(.3,duration),time:0}:null
  if(!scan.move)Object.assign(scan,end)
}

function go(scan,index){
  if(index!==scan.target||scan.move)scan.shutter=true
  scan.target=index
  scan.rest=dwell
  travel(scan,location(index))
}

export function selectBox(state,index){
  if(state.reference||!Number.isInteger(index)||index<0||index>=scanPath.length)return
  state.rail=true
  state.scanner.auto=false
  go(state.scanner,index)
}

// Capture only at rest. Resuming from a manual visit starts an automatic
// pass with a fresh frame, even if the camera is already in position.
export function advanceScanner(scan,dt,onStop){
  function arrived(){
    const resuming=scan.auto&&scan.shotAuto===false
    if(!scan.shutter&&!resuming)return
    if(resuming){
      if(scan.target===scanPath[0])scan.direction=1
      if(scan.target===scanPath.at(-1))scan.direction=-1
    }
    scan.shutter=false
    scan.shotAuto=scan.auto
    onStop?.(scan)
  }
  if(!scan.move&&dt>0)arrived()
  while(dt>0){
    const move=scan.move
    if(move){
      const step=Math.min(dt,move.duration-move.time)
      move.time+=step
      dt-=step
      const t=move.time/move.duration,ease=t*t*(3-2*t)
      scan.x=move.x+(move.end.x-move.x)*ease
      scan.y=move.y+(move.end.y-move.y)*ease
      if(move.duration-move.time<=timeEpsilon){
        Object.assign(scan,move.end)
        scan.move=null
        arrived()
      }
    }else{
      if(!scan.auto)return
      const wait=Math.min(dt,scan.rest)
      scan.rest-=wait
      dt-=wait
      if(scan.rest>timeEpsilon)return
      const i=scanPath.indexOf(scan.target)
      // The outgoing and returning scans need distinct pictures of the
      // end box. Take the return shot after its dwell, before moving.
      if(i+scan.direction<0||i+scan.direction>=scanPath.length){
        scan.direction*=-1
        onStop?.(scan)
      }
      go(scan,scanPath[i+scan.direction])
    }
  }
}

// Temporarily borrow the gantry. Keep the interrupted pass (including any
// unfinished move, direction and pending shutter) intact for the return.
function startReference(s){
  const indices=[...s.pendingReferences].filter(([i,crab])=>s.crabs[i]===crab&&!crab.harvested).map(([i])=>i)
  s.pendingReferences.clear()
  if(!indices.length)return
  const scan=s.scanner
  const id=crypto.randomUUID()
  const ref={id,boxes:indices.map(i=>i+1),next:0,hold:0,saved:new Set(),failed:0,
    resume:{...scan},running:s.rail}
  s.reference=s.lastReference=ref
  for(const i of indices)s.crabs[i].referenceId=id
  s.rail=true
  scan.auto=false
  go(scan,indices[0])
}

export function advanceCamera(s,dt,onStop){
  if(!s.reference&&s.pendingReferences.size)startReference(s)
  if(!s.rail)return
  const scan=s.scanner,ref=s.reference
  if(!ref)return advanceScanner(scan,dt,onStop)
  // Move without firing the ordinary shutter. Hold briefly after the
  // carriage settles, even when the first target is already under the lens.
  if(scan.move){
    advanceScanner(scan,dt)
    if(scan.move)return
  }
  if(ref.returning){
    // Dropping the temporary fields also restores a never-started scanner.
    delete scan.shotAuto
    Object.assign(scan,ref.resume)
    s.rail=ref.running
    s.reference=null
    return
  }
  const before=ref.hold
  ref.hold+=dt
  if(before<.32&&ref.hold>=.32)onStop?.(scan,ref)
  if(ref.hold<1.45)return
  ref.hold=0
  ref.next++
  if(ref.next<ref.boxes.length)go(scan,ref.boxes[ref.next]-1)
  else{
    ref.returning=true
    scan.target=ref.resume.target
    travel(scan,{x:ref.resume.x,y:ref.resume.y})
  }
}
