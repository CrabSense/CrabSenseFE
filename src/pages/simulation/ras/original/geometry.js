import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const V = (x,y,z) => new T.Vector3(x,y,z)
export const up = V(0,1,0)
export const tau = Math.PI * 2
const shapes = new Map(), colors = new Map()
function cached(key, factory) {
  if (!shapes.has(key)) shapes.set(key, factory())
  return shapes.get(key)
}
export function paint(color, metalness = 0, roughness = 0.48) {
  if (color.isMaterial) return color
  const key = [color,metalness,roughness].join()
  if (!colors.has(key)) colors.set(key,new T.MeshStandardMaterial({color, metalness, roughness}))
  return colors.get(key)
}
export const transparent = (color, opacity) => new T.MeshPhongMaterial({
  color, opacity, transparent:true, depthWrite:false, side:T.DoubleSide,
  shininess:90, specular:0xc4ecf1, forceSinglePass:true
})
export const basic = color => new T.MeshBasicMaterial({color})
export const metal = paint(0xafc3cc,.56,.34)
export const steel = paint(0x657f92,.62,.38)
export const graphite = paint(0x233546,.15,.46)
export const ink = paint(0x101d2b,.1,.55)
export const white = paint(0xf4f8fb,.1,.38)
export const glass = transparent(0xc4eeff,.22)
export const aqua = transparent(0x00b8e4,.5)
export const green = paint(0x009b5c,.15,.3)
export const red = paint(0xee3339,.18,.32)
export const led = basic(0x26ffb7)

export function group(parent,x=0,y=0,z=0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
export function mesh(g, geo, color, x=0,y=0,z=0) {
  const mat = paint(color)
  const obj = new T.Mesh(geo,mat)
  obj.position.set(x,y,z)
  obj.castShadow = !mat.transparent && !mat.isMeshBasicMaterial
  obj.receiveShadow = !mat.transparent
  g.add(obj)
  return obj
}
export function box(g,c,x,y,z,w,h,d,r=0) {
  if (r) return mesh(g,cached(['rounded',w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,2,r)),c,x,y,z)
  const b = mesh(g,cached('cube',()=>new T.BoxGeometry()),c,x,y,z)
  b.scale.set(w,h,d)
  return b
}
export function cyl(g,c,x,y,z,r,h,axis='y',top=1,segments=32) {
  const obj = mesh(g,cached([segments,top].join(':'),()=>new T.CylinderGeometry(top,1,1,segments)),c,x,y,z)
  obj.scale.set(r,h,r)
  if(axis==='x') obj.rotation.z=-Math.PI/2
  if(axis==='z') obj.rotation.x=Math.PI/2
  return obj
}
export function ball(g,c,x,y,z,r,sy=1,sz=1) {
  const obj = mesh(g,cached('sphere',()=>new T.SphereGeometry(1,18,12)),c,x,y,z)
  obj.scale.set(r,r*sy,r*sz)
  return obj
}
export function rod(g,c,start,end,r) {
  const a=V(...start), b=V(...end), p=a.clone().lerp(b,.5)
  const m=cyl(g,c,...p.toArray(),r,a.distanceTo(b))
  m.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
  return m
}
export function texture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function plate(g,label,x,y,z,w,h,bg='#163848',color='#fff') {
  const map=texture(512,Math.round(512*h/w),(ctx,cw,ch)=>{
    ctx.fillStyle=bg
    ctx.fillRect(0,0,cw,ch)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.font='700 '+Math.floor(Math.min(ch*.67,800/label.length))+'px Geist, Arial'
    ctx.fillText(label,cw/2,ch*.53,cw*.94)
  })
  const m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
  return m
}

const occlusion = new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,map:texture(128,128,(ctx,w,h)=>{
    const grad=ctx.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'#0a354c66')
    grad.addColorStop(.48,'#0b2b4642')
    grad.addColorStop(1,'#10334500')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,w,h)
  })
})
export function contact(g,x,z,w,d,y=.008) {
  const obj=mesh(g,cached('plane',()=>new T.PlaneGeometry(1,1)),occlusion,x,y,z)
  obj.rotation.x=-Math.PI/2
  obj.scale.set(w,d,1)
  obj.userData.floor=true
  return obj
}

// Group equal static parts into single draw calls. Parts in nested moving groups stay independent.
export function batch(root) {
  root.traverse(g=>{
    if (!g.isGroup) return
    const sets=new Map()
    for (const c of g.children) {
      if (!c.isMesh || c.isInstancedMesh || c.material.transparent || Object.keys(c.userData).length) continue
      const key=c.material.uuid+c.geometry.uuid
      if(!sets.has(key)) sets.set(key,[])
      sets.get(key).push(c)
    }
    for (const row of sets.values()) {
      if(row.length<3) continue
      const m=new T.InstancedMesh(row[0].geometry,row[0].material,row.length)
      row.forEach((o,i)=>{
        o.updateMatrix()
        m.setMatrixAt(i,o.matrix)
        g.remove(o)
      })
      m.castShadow=row[0].castShadow
      m.receiveShadow=row[0].receiveShadow
      g.add(m)
    }
  })
}

export function tubePath(points,r) {
  const p=points.map(x=>V(...x))
  const path=new T.CurvePath()
  let prev=p[0]
  for(let i=1;i<p.length-1;i++){
    const corner=p[i], a=corner.distanceTo(p[i-1]), b=corner.distanceTo(p[i+1])
    const cut=Math.min(r*2.4,a*.44,b*.44)
    const left=corner.clone().lerp(p[i-1],cut/a), right=corner.clone().lerp(p[i+1],cut/b)
    path.add(new T.LineCurve3(prev,left))
    path.add(new T.QuadraticBezierCurve3(left,corner,right))
    prev=right
  }
  path.add(new T.LineCurve3(prev,p.at(-1)))
  return path
}
export function pipe(g,c,points,r,step=.035) {
  const path=tubePath(points,r)
  const geo=new T.TubeGeometry(path,Math.max(8,Math.ceil(path.getLength()/step),points.length*7),r,12,false)
  return mesh(g,geo,c)
}

export async function loadCAD() {
  const files=await Promise.all(['box','part03-hnc'].map(async name=>{
    const data=await fetch('./assets/'+name+'.bin')
    if(!data.ok) throw Error('Thiếu tệp '+name+'.bin')
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(await data.arrayBuffer()),3))
    geo.computeVertexNormals()
    return geo
  }))
  return {bin:files[0], hnc:files[1]}
}

export function particles(g,n,c,r,form='ball') {
  const geo=form==='bubble'?new T.PlaneGeometry(r*2,r*2):
    form==='ball'?new T.IcosahedronGeometry(r,0):new T.CylinderGeometry(r,r,r*2.5,6)
  const obj=new T.InstancedMesh(geo,paint(c),n)
  obj.frustumCulled=false
  g.add(obj)
  const dummy=new T.Object3D()
  return (count,fn)=>{
    obj.count=count
    obj.visible=count>0
    for(let i=0;i<count;i++){
      fn(dummy,i)
      dummy.updateMatrix()
      obj.setMatrixAt(i,dummy.matrix)
    }
    obj.instanceMatrix.needsUpdate=true
  }
}
// A camera-facing disc per bubble gives smooth highlights at close range.
export function bubbles(group,count,radius,blueRim=false) {
  const material=new T.ShaderMaterial({
    defines:blueRim?{BLUE_RIM:1}:{},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv*2.0-1.0;
        mat4 mv=modelViewMatrix*instanceMatrix;
        vec4 p=mv[3];
        p.xy+=position.xy*length(mv[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 coord;
      void main(){
        float r=length(coord);
        if(r>1.) discard;
        float rim=smoothstep(.45,.89,r);
        float highlight=1.-smoothstep(.1,.36,length(coord-vec2(-.33,.38)));
        vec3 tint=mix(vec3(.47,.78,.84),vec3(.99,1.,1.),.44+.52*rim);
        #ifdef BLUE_RIM
          // The exposed diffuser has a light background. Keep a blue edge
          // and a small glint so individual bubbles are visible in air views.
          tint=mix(vec3(.41,.86,.97),vec3(.015,.36,.59),rim);
          tint+=highlight*.96;
        #else
          tint+=highlight*.5;
        #endif
        float edge=1.-smoothstep(.82,1.,r);
        gl_FragColor=vec4(tint,edge*(.31+.55*rim+.64*highlight));
        #include <colorspace_fragment>
      }`
  })
  return particles(group,count,material,radius,'bubble')
}

export const rand = i=> { const x=Math.sin(i*83.456+56)*6518;return x-Math.floor(x) }
