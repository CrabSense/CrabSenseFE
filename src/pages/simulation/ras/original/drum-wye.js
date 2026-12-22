import * as T from 'three'
import { drumWye, mm, socket34 } from './layout.mjs'

// Three hollow ports. Their inner and outer walls meet at the bisectors
// between the port axes. Sharing those seams leaves no disks in the bore.
export function wyeGeometry(wye=drumWye,scale=socket34.scale){
  const [dx,dy,dz]=scale
  const branches=wye.branches??[wye.drain,wye.overflow]
  const ports=[{angle:-Math.PI,main:true},...branches]
  const sides=96, positions=[], colors=[], indices=[]
  for(const [i,port] of ports.entries()){
    const {angle,main}=port
    const c=Math.cos(angle), s=Math.sin(angle)
    const prev=ports[(i+2)%3], next=ports[(i+1)%3]
    const gap=a=>(a+2*Math.PI)%(2*Math.PI)
    const left=gap(angle-prev.angle)/2, right=gap(next.angle-angle)/2
    // Convert the circular Drum socket to the rack's non-uniform CAD frame.
    const sx=main?mm/dx:1, sy=main?mm/dy:1, sz=main?mm/dz:1
    const bore=(main?wye.outlet:wye.bore)/2
    const throat=(main?wye.outletThroat:wye.throat)/2
    const outside=bore+(main?4:3.5)
    const end=main?wye.neck+wye.depth:wye.reach, stop=end-wye.depth
    let previous
    function ring(point,shade=1){
      const start=positions.length/3
      for(let j=0;j<sides;j++){
        const phi=j*2*Math.PI/sides
        const [d,h,r]=point(Math.cos(phi),Math.sin(phi))
        positions.push(c*d-s*r,h,s*d+c*r)
        colors.push(shade,shade,shade)
        if(previous===undefined)continue
        const k=(j+1)%sides
        indices.push(previous+j,previous+k,start+j, previous+k,start+k,start+j)
      }
      previous=start
    }
    function circle(d,r,shade){
      ring((y,z)=>[d*sx,r*y*sy,r*z*sz],shade)
    }
    function transition(inside,t){
      const wall=inside?0:3.5
      const branch=wye.throat/2+wall
      const hub=Math.SQRT2*wye.throat/2+wall
      const radius=inside?throat:throat+wall
      ring((y,z)=>{
        const neighbor=z<0?prev:next
        const side=z*(main||neighbor.main?hub:branch)
        const miter=Math.abs(side)/Math.tan(z<0?left:right)
        const blend=t*t*(3-2*t)
        return [
          T.MathUtils.lerp(miter,(stop-1)*sx,t),
          T.MathUtils.lerp(hub,radius*sy,blend)*y,
          T.MathUtils.lerp(side,radius*sz*z,blend)
        ]
      },inside?.42:1)
    }
    for(let j=0;j<=12;j++)transition(false,j/12)
    circle(stop+.5,outside)
    circle(end-.6,outside)
    circle(end-.16,outside-.2)
    circle(end,outside-.6)
    circle(end,bore+.4)
    circle(end-.4,bore,.62)
    circle(stop,bore,.42)
    circle(stop,throat,.48)
    for(let j=12;j>=0;j--)transition(true,j/12)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
