import { group, box, cyl, metal, steel, graphite, ink, red, pipe, mounted } from './geometry.js'
import { machines } from './original/machines.js'

export function valve(g,diameter=34) {
  const r=diameter/2
  cyl(g,graphite,0,0,0,r*1.48,82,'x')
  for(const side of [-1,1]) {
    cyl(g,steel,side*40,0,0,r*1.25,32,'x')
    cyl(g,ink,side*25,0,0,r*1.76,12,'x',1,12)
  }
  cyl(g,metal,0,25,0,9,31)
  const handle=group(g,0,39)
  handle.name='valve-handle'
  box(handle,red,0,0,0,101,12,21,4)
  cyl(handle,red,0,-3,0,15,19)
  cyl(handle,metal,0,8,0,6,4,'y',1,6)
}

// A device can also be added to a non-standard vessel or as a second unit.
// All compact models are centred in a 240 x 160 mm installation bay.
export function compactDevice(g,type) {
  if(type.endsWith("VALVE")) {
    const body=group(g,0,48,0)
    body.scale.setScalar(1.65)
    valve(body,type==="INLET_VALVE"?27:34)
  } else if(type==="PUMP" || type==="SKIMMER_PUMP") {
    const part=group(g,0,-24,0)
    part.scale.setScalar(223)
    machines({make:()=>part,animate:()=>{},pump:true})
    if(type==="SKIMMER_PUMP") cyl(g,0xff771f,5,103,0,57,29,"x")
  } else if(type==="AIR_PUMP" || type==="DRUM_MOTOR") {
    box(g,graphite,0,10,0,220,20,125,6)
    cyl(g,steel,0,77,0,59,168,"x")
    for(let i=-5;i<=5;i++) cyl(g,metal,i*12,77,0,64,5,"x")
    for(const side of [-1,1]) cyl(g,ink,side*86,77,0,54,40,"x")
    if(type==="AIR_PUMP") {
      box(g,ink,0,150,0,140,14,26,5)
      pipe(g,0xcbb25b,[[-107,77,0],[-119,77,0],[-119,45,64],[95,45,64]],7,7)
    } else cyl(g,metal,112,77,0,18,26,"x")
  } else if(type==="WASH_PUMP") {
    cyl(g,ink,28,56,0,50,147,"x")
    for(const y of [31,81]) box(g,0xf7bb13,-73,y,0,70,47,86,6)
    cyl(g,0xf2781a,-73,118,0,16,26)
  } else if(type==="UV" || type==="HEATER") {
    cyl(g,metal,0,55,0,36,200,"x")
    for(const side of [-1,1]) cyl(g,graphite,side*92,55,0,43,33,"x")
    cyl(g,type==="UV"?0x7858ec:0xfc8030,0,55,35,8,140,"x")
    for(const x of [-65,65]) cyl(g,steel,x,98,0,19,45)
  } else {
    box(g,steel,0,69,0,177,138,102,8)
    box(g,ink,0,80,53,123,59,9,3)
    if(type==="OZONE") {
      cyl(g,0x219baf,0,80,59,22,4,"z")
      for(const x of [-45,45]) cyl(g,metal,x,148,0,13,22)
    }
  }
}

export function fitEquipment(parent,items,width,z,base) {
  if(!items.length) return
  const pitch=width/items.length
  const size=Math.min(1,pitch/260)
  box(parent,steel,0,base+4,z,width,8,150*size)
  items.forEach((item,i)=>{
    const part=mounted(parent,item)
    part.position.set((i-(items.length-1)/2)*pitch,base+8,z)
    part.scale.setScalar(size)
    compactDevice(part,item.type)
  })
}
