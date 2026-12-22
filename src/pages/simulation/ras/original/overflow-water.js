import * as T from 'three'
import { bubbles, group, rand, tau, V } from './geometry.js'
import { rackSpec, socket27, standpipe27 } from './layout.mjs'
import { boxDepth } from './levels.mjs'
import { MAX_FLOW } from './simulation.mjs'
import { stream } from './pipe-flow.js'

const capacity=MAX_FLOW/(rackSpec.rows*rackSpec.columns)
const {height,top,inside}=standpipe27
const apron=29 // mm, inside the nearest side wall
const sheetGeometry=new T.LatheGeometry(Array.from({length:25},(_,i)=>
  new T.Vector2(i/24,1-(1-i/24)**4)),64)

// A free surface curves inwards from the surrounding water to the jet at
// the lip. Its two edges meet the actual waterline and the moving stream.
function inletSheet(parent){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{head:{value:0},jet:{value:0},phase:{value:0},outer:{value:apron}},
    vertexShader:`
      uniform float head,jet,outer;
      varying vec2 coord;
      void main(){
        coord=uv;
        float a=6.2831853*uv.x;
        float r=mix(jet,outer,uv.y);
        vec3 p=vec3(sin(a)*r,head*position.y,cos(a)*r);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float phase;
      void main(){
        float a=coord.x*6.2831853;
        float t=coord.y;
        float ripples=cos(6.2831853*(3.*t+phase)+.36*sin(3.*a+4.*t));
        float curl=sin(7.*a+9.*t+6.2831853*phase);
        float shine=pow(.5+.5*ripples,7.)*(.64+.36*curl);
        vec3 tint=mix(vec3(.004,.29,.33),vec3(.07,.8,.87),t);
        tint=mix(tint,vec3(.91,1.,1.),shine);
        float alpha=(.22+.24*t+.34*shine)*(1.-smoothstep(.72,1.,t));
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`
  })
  const sheet=new T.Mesh(sheetGeometry,material)
  sheet.name='overflow-inlet'
  sheet.position.y=top
  sheet.frustumCulled=false
  sheet.renderOrder=5
  parent.add(sheet)
  return material.uniforms
}

export function overflowWater(parent,tier,column,animate,columns=rackSpec.columns){
  const index=tier*columns+column
  const water=group(parent)
  water.name='standpipe-water'
  // Continue exactly to the start of the rack-return branch at the sleeve mouth.
  const run=new T.LineCurve3(V(0,top-1,0),V(0,0,0))
  const flow=stream(water,'overflow-entry-'+(index+1),run,inside/2,'overflow',1,socket27.scale[1])
  const inlet=inletSheet(water)
  const flecks=bubbles(water,24,.96,true)
  water.children.at(-1).renderOrder=6
  animate(s=>{
    const head=boxDepth(s,index)-height
    const rate=head>0&&s.connected?s.storage.spillByBox[index]:0
    const travel=s.drainValves[tier].overflowMotion
    flow(rate,travel,capacity)
    water.visible=rate>0
    if(!water.visible)return
    const power=Math.sqrt(Math.min(1,rate/capacity))
    const jet=inside/2*(.44+.48*power)
    const phase=travel*2.8
    inlet.jet.value=jet
    inlet.head.value=head
    inlet.phase.value=phase%1
    flecks(Math.ceil(24*power),(obj,i)=>{
      const t=(phase*.68+rand(i+19))%1
      const a=tau*rand(i)+1.6*t*t
      const radius=jet+(apron-jet)*(1-t)
      obj.position.set(Math.sin(a)*radius,top+head*(1-t**4),Math.cos(a)*radius)
      obj.scale.setScalar(Math.sin(t*Math.PI)*(.6+rand(i+88)))
    })
  })
}
