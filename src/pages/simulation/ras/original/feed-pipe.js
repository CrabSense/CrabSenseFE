import * as T from 'three'
import { drop27, feedCap27, feedHoles, rackPipeLength, rackSlots, rackSpec, socket27 } from './layout.mjs'
import { group, mesh, bubbles, rand, tau } from './geometry.js'
import { clearPVC, stream } from './pipe-flow.js'
import { MAX_FLOW, tierRate } from './simulation.mjs'
import { boxSurface } from './levels.mjs'

const [feed]=rackSlots
const {centers,radiusX,radiusZ}=feedHoles
const inside=drop27.inside/drop27.outside

// The pipe runs along X. Its parent scales Y and Z by the outer radii.
// At each drill, sweep open arcs on both skins and join the cut edges.
// Using the same (x,z) for both edges makes a vertical, cylindrical hole.
export function drilledFeed(holes=centers,length=rackPipeLength){
  const slices=[[-length/2,0]], steps=24
  const edges=[], walls=[]
  for(const x of holes){
    const start=slices.length
    for(let i=0;i<=steps;i++){
      const t=Math.PI*i/steps
      const z=i===steps?0:radiusZ/feed.pipeRadius*Math.sin(t)
      slices.push([x-radiusX*Math.cos(t),z])
    }
    for(const side of [-1,1]){
      for(let i=0;i<=steps;i++){
        const [px,z]=slices[start+i], n=edges.length/3
        for(const r of [1,inside])edges.push(px,-Math.sqrt(r*r-z*z),side*z)
        if(!i)continue
        if(side>0)walls.push(n-2,n-1,n, n,n-1,n+1)
        else walls.push(n-2,n,n-1, n,n+1,n-1)
      }
    }
  }
  slices.push([length/2,0])
  const cuts=new T.BufferGeometry()
  cuts.setAttribute('position',new T.Float32BufferAttribute(edges,3))
  cuts.setIndex(walls)
  cuts.computeVertexNormals()

  function skin(r){
    const points=[],normals=[],indices=[],segments=48
    for(const [i,[x,gap]] of slices.entries()){
      const start=Math.asin(gap/r)
      for(let j=0;j<=segments;j++){
        const a=start+(2*Math.PI-2*start)*j/segments
        const edge=j===0||j===segments
        const y=edge?-Math.sqrt(r*r-gap*gap):-r*Math.cos(a)
        const z=edge?(j===0?gap:-gap):r*Math.sin(a)
        const n=points.length/3, prev=n-segments-1
        points.push(x,y,z)
        normals.push(0,y/r,z/r)
        if(i&&j)indices.push(prev-1,n-1,n, prev-1,n,prev)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geometry.setIndex(indices)
    return geometry
  }
  return {tube:skin(1),lining:skin(inside),cuts}
}

// Revolve the closed end and slip socket as one piece. The pipe rests
// against the inner face at x=0, with the mouth pointing along +X.
export function feedEndCap(){
  const {outside,bore,depth,wall}=feedCap27
  const r=outside/2, b=bore/2
  const profile=[
    [0,-wall],[r-1.6,-wall],[r-.85,-wall+.18],[r-.33,-wall+.6],[r,-wall+1.4],
    [r,depth-.45],[r-.12,depth-.12],[r-.45,depth],
    [b+.32,depth],[b,depth-.32],[b,0],[0,0]
  ].map(([radius,x])=>new T.Vector2(radius,x))
  // X follows the bin's mm scale. Y and Z inherit the pipe radii.
  const cap=new T.LatheGeometry(profile,64).rotateZ(-Math.PI/2)
    .scale(socket27.scale[0],1/b,1/b)
  // Make the two ends of the revolution and the axial vertices coincide
  // exactly. Tiny residuals from sin(2π) can let a ray through the seam.
  const positions=cap.attributes.position.array
  for(let i=0;i<positions.length;i++)if(Math.abs(positions[i])<1e-12)positions[i]=0
  return cap
}

// Isolate the length of drilled pipe spanning one box, in the same frame
// as the real row. Flow enters on +X. Only the boxes to its left draw
// water beyond this hole.
const halfRun=rackSpec.pitch*.54
const section=drilledFeed([0],halfRun*2)
const maxPerBox=MAX_FLOW/(rackSpec.rows*rackSpec.columns)
const exitSpeed=maxPerBox/3.6e6/(Math.PI*(feedHoles.diameter/2000)**2)
export function boxFeed(parent,tier,animate){
  const pipe=group(parent,0,feed.pipeY,feed.z)
  pipe.name='box-feed-27'
  const wall=group(pipe)
  wall.scale.set(1,feed.pipeRadiusY,feed.pipeRadius)
  mesh(wall,section.tube,clearPVC).renderOrder=3
  mesh(wall,section.cuts,0x176188).name='box-hole-6'
  const rim=new T.RingGeometry(inside,1,48).rotateY(Math.PI/2)
  for(const sign of [-1,1])mesh(wall,rim,0x578bab,sign*halfRun).scale.x=sign
  const line=(a,b)=>new T.LineCurve3(new T.Vector3(...a),new T.Vector3(...b))
  const r=inside*feed.pipeRadius,center=[0,0,0]
  const inlet=stream(pipe,'box-supply',line([halfRun,0,0],center),r,'feed')
  const next=stream(pipe,'box-next',line(center,[-halfRun,0,0]),r,'feed')
  const hole=stream(pipe,'box-nozzle',line(center,[0,-feed.pipeRadiusY,0]),radiusZ,'feed')
  animate(s=>{
    if(!parent.visible||!pipe.visible)return
    const q=tierRate(s,tier)/rackSpec.columns
    const remaining=pipe.userData.column
    const phase=s.feedValves[tier].motion
    inlet(q*(remaining+1),phase,maxPerBox*(remaining+1))
    next(q*remaining,phase,maxPerBox*Math.max(1,remaining))
    hole(q,phase,maxPerBox)
  })
  return pipe
}

// The stream contracts as gravity increases its speed. Keep its top at the
// drilled underside and move the impact, spray and ripples with the water.
const falling=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{phase:{value:0},contraction:{value:0}},
  vertexShader:`
    varying vec2 coord;
    varying vec3 n;
    uniform float contraction;
    void main(){
      coord=uv;
      n=normalMatrix*normal;
      vec3 p=position;
      p.xz*=pow(1.+contraction*(1.-uv.y),-.25);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    varying vec2 coord;
    varying vec3 n;
    uniform float phase;
    void main(){
      float x=coord.x*6.2831853;
      float y=(coord.y*2.3+phase)*6.2831853;
      float f=abs(normalize(n).z);
      float stripe=pow(.5+.5*sin(5.*x+.32*sin(y+3.*x)),6.);
      float sparkle=pow(.5+.5*cos(y+.55*sin(x*3.+y)),5.);
      vec3 c=mix(vec3(.001,.095,.43),vec3(.0,.67,1.),f);
      c=mix(c,vec3(.96,1.,1.),.48*stripe+.42*sparkle);
      gl_FragColor=vec4(c,.94);
      #include <colorspace_fragment>
    }`
})
export function feedPreview(shelf,tier,animate,present,positions=centers){
  const surface=rackSpec.waterY+.0035
  const exit=feed.pipeY-feed.pipeRadiusY
  const height=exit-surface
  const preview=group(shelf,0,surface,feed.z)
  preview.name='feed-preview'
  preview.visible=false
  const jet=new T.CylinderGeometry(1,1,height,20,10,true)
  const ripple=new T.RingGeometry(.945,1,48).rotateX(-Math.PI/2)
  const rings=[0,1,2].map(()=>new T.MeshBasicMaterial({color:0xe0ffff,transparent:true,depthWrite:false,side:T.DoubleSide}))
  const streams=positions.map((x,i)=>{
    const stream=group(preview,x)
    const column=mesh(stream,jet,falling.clone(),0,height/2)
    column.name='water-jet'
    column.scale.set(radiusX,1,radiusZ)
    column.renderOrder=5
    const waves=rings.map(material=>mesh(stream,ripple,material,0,.0006))
    for(const wave of waves)wave.renderOrder=6
    const splash=bubbles(stream,14,.0036,true)
    stream.children.at(-1).renderOrder=7
    return {stream,column,waves,splash,index:tier*positions.length+i}
  })
  animate(s=>{
    if(!preview.visible)return
    const q=tierRate(s,tier)/rackSpec.columns
    const fraction=q/maxPerBox
    const time=s.feedValves[tier].motion
    const width=Math.sqrt(fraction)
    const selected=preview.userData.column
    for(const [i,{stream,column,waves,splash,index}] of streams.entries()){
      const active=q>0&&(!present||present[i])&&(selected==null||selected===i)
      stream.visible=active
      column.userData.litersPerHour=active?q:0
      if(!active)continue
      // The rack meniscus extends .0035 scene units above the water.
      // The isolated box uses its exact water line.
      const y=boxSurface(s,index)+(selected==null ? .0035 : 0)
      const fall=Math.max(0,exit-y)
      stream.position.y=y-surface
      column.position.y=fall/2
      column.scale.set(radiusX*width,fall/height,radiusZ*width)
      const {phase,contraction}=column.material.uniforms
      phase.value=(time*5+index*.31)%1
      contraction.value=2*9.81*fall/(1000*socket27.scale[1]*exitSpeed**2)
      waves.forEach((wave,j)=>{
        const t=(time*1.3+j/3)%1
        wave.scale.setScalar(radiusX+(.05+.063*width)*t)
        wave.material.opacity=.9*(1-t)*width
      })
      splash(Math.ceil(14*width),(obj,k)=>{
        const t=(time*3.4+rand(k+index))%1
        const a=tau*rand(k+12*index+35)
        const r=radiusX+(.018+.042*rand(k+9))*t*width
        const rise=Math.min(.033,fall*.36)*(.45+rand(k+4)*.55)*width
        obj.position.set(r*Math.cos(a),4*rise*t*(1-t),r*Math.sin(a))
        obj.scale.setScalar((.44+rand(k+32))*(1-.66*t)*width)
      })
    }
  })
  return preview
}
