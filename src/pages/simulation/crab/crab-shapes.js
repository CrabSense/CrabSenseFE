import * as T from 'three'
const tau = Math.PI * 2
import { legUnderside } from './crab-material.js'
import { REFERENCE_WIDTH } from './crab-pose.js'

// Closed cross-sections, in local millimetres for the shell and in joint
// coordinates for the limbs. UVs stay on the cuticle as the skeleton moves.
function rings(n,m,point,fringe){
  const positions=[],colors=[],triangles=[],uv=[]
  for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
    const [x,y,z,c,u,v]=point(i,j/m)
    positions.push(x,y,z)
    colors.push(c.r,c.g,c.b)
    uv.push(u,v)
    if(j===m)continue
    const a=j*n+i,b=j*n+(i+1)%n
    triangles.push(a,a+n,b,b,a+n,b+n)
  }
  // Fine, tapered setae follow the two margins of each blade. Bake them
  // into the blade mesh to keep them attached when it rolls at the ankle.
  if(fringe)for(const side of [0,n/2]){
    const sign=side===0?1:-1
    const steps=fringe==='fan'?65:17
    for(let i=0;i<steps;i++){
      const t=.19+.788*(i+.3)/steps
      const [x,y,z]=point(side,t)
      const k=positions.length/3
      const reach=(fringe==='fan'?.16:.23)*(.78+.18*Math.sin(i*31.7))
      const c=color(0x805629)
      const vertices=[
        [x*.98,y-.004,z+.015],[x*.98,y+.004,z+.015],[x*.98,y,z-.025],
        [x+sign*reach*(1-.8*t**6),y+.033+.034*t**7,z-.12]
      ]
      for(const p of vertices){
        positions.push(...p)
        colors.push(c.r,c.g,c.b)
        uv.push(.3*x,.4*y)
      }
      triangles.push(k,k+1,k+3,k+1,k+2,k+3,k+2,k,k+3)
    }
  }
  return surface(positions,colors,triangles,uv)
}

function surface(positions,colors,triangles,uv){
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shape.setIndex(triangles)
  shape.computeVertexNormals()
  return shape
}

const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const color=hex=>new T.Color(hex)
const gauss=(x,z=0)=>Math.exp(-x*x-z*z)
const mix=(a,b,t)=>color(a).lerp(color(b),clamp(t))

// Half-outline measured from the top view. Each station has a root on
// the smooth shield and, where appropriate, a sharp tooth at the edge.
// The ocular notch separates the four frontal teeth from the side teeth.
function margin(detail){
  const half=[]
  const add=(x,z,dx=0,dz=0,h=0)=>half.push([x,z,dx,dz,h])
  add(0,39.4)
  for(const [x,z] of [[2.9,39.8],[8.8,39.1]]){
    add(x-1.8,z-.2)
    add(x,z,.38,2.35,1.05)
    add(x+2.3,z-.6)
  }
  add(12.6,38.4)
  add(14.3,37.1)
  add(15.6,34.7)
  add(18.2,33.8)
  add(21,34.1)
  add(23.5,35)
  const teeth=[
    [25.1,35.6,1.1,3.9],[30.2,33.6,1.45,3.65],[35.4,30.9,1.8,3.5],
    [40.3,27.6,2.1,3.6],[44.6,23.3,2.6,3.55],[48.3,18.5,3.07,3.24],
    [51.1,12.9,3.35,3.13],[53.4,6.3,3.75,2.9],[54.2,-1.4,3.8,2.85]
  ]
  for(let i=0;i<teeth.length;i++){
    const [x,z,dx,dz]=teeth[i]
    add(x,z,dx,dz,2.27+i*.112)
    if(i===teeth.length-1)break
    const [nx,nz]=teeth[i+1]
    const step=(ratio,depth)=>add(x+(nx-x)*ratio,z+(nz-z)*ratio,depth*dx,depth*dz,depth*.86)
    step(.3,.32)
    step(.59,.035)
    if(detail)step(.83,.09)
  }
  // Nearly straight posterior edge, with a stepped transition to each flank.
  add(52.2,-3.9)
  add(48.3,-7.2)
  add(43.8,-11)
  add(40.2,-14.7)
  add(36.1,-20.2)
  add(32.4,-26)
  add(28.6,-32.2)
  add(25.6,-36.4)
  add(22.8,-38.7)
  add(18.9,-39.9)
  add(13.1,-40.6)
  add(6.8,-40.95)
  add(0,-41.1)
  const outline=half.map(([x,z,dx,dz,h])=>[-x,z,-dx,dz,h]).concat(half.slice(1,-1).reverse())
  if(!detail)return outline
  // Round just the roots. Preserve the pointed ends in silhouette.
  const rounded=outline.flatMap((p,i)=>{
    const a=outline[(i+outline.length-1)%outline.length],b=outline[(i+1)%outline.length]
    const tangent=q=>p.map((v,j)=>v*.78+q[j]*.22)
    return p[4]>1?[p]:[tangent(a),p,tangent(b)]
  })
  // Evenly sample long runs along the rear skirt, where there are no
  // teeth to subdivide the mesh and a highlight would show long facets.
  return rounded.flatMap((p,i)=>{
    const q=rounded[(i+1)%rounded.length]
    const count=Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/.84)
    return Array.from({length:count},(_,k)=>p.map((v,j)=>v+(q[j]-v)*k/count))
  })
}

// Dorsal pigment shared by the carapace and the swimming feet.
const shellColor=t=>mix(0x201e18,0x3e3825,t)

function shield(detail){
  const edge=margin(detail)
  const carapace=rings(edge.length,detail?105:25,(i,t)=>{
    const [px,pz,dx,dz,h]=edge[i]
    const under=t<.2
    const f=(t-.2)/.8
    const r=under?t*5:1-f**1.33
    const teeth=under?smooth(.902,1,r)**1.65:smooth(.91,1,r)**1.5
    // One continuous surface all the way from under the rim to the crown.
    const x=px*r+dx*teeth,z=pz*r+dz*teeth
    const u=Math.abs(x)
    const front=smooth(27,38,z),back=smooth(20,41,-z)
    const scallop=gauss((u-20)/5,(z+34)/6)
    const lip=(2.7+1.5*front-3*back-.021*u)*smooth(.53,1,Math.hypot(x/54,z/41))+1.75*scallop
    const edgeY=lip+h*teeth**1.32
    if(under){
      const y=edgeY-9.3*(1-r*r)**1.05-.39*gauss((r-.95)/.024)
      const c=mix(0xb68e53,0xe0c99b,front).lerp(color(0x43422b),smooth(.73,.95,r))
      c.lerp(color(0x8c7c47),.51*gauss((r-.946)/.033))
      c.lerp(color(0x2d2e1e),smooth(.72,.9,r)*gauss((u-19)/7,(z-34)/8))
      return [x,y,z,c,(x+y*.21)/71,(z+.91*y)/71]
    }
    const g=(cx,cz,w,d)=>gauss((u-cx)/w,(z-cz)/d)
    // Low relief: branchial lobes on each side and central gastric plate.
    const neck=gauss((u-10-.012*(z-5)**2)/1.5,(z-7)/11.4)
    const side=gauss((z+8-.21*u-.008*u*u+1.9*Math.sin(u*.42))/1.28,(u-22)/9)
    const heart=g(6,-11,1.7,3.7)+.74*g(0,-16,4.9,1.4)
    const arch=gauss((z+3.1-.047*u*u)/1.08,u/8.4)
    const grooves=neck*.48+side*.36+heart*.64+g(8,-5,2,3)+.48*arch+.51*g(14,22,2,6)
    const lobes=1.33*g(28,-3,12,13)+1.48*g(4,14,8,11)+1.1*g(0,-9,8,6)
      +.64*g(22,17,8,6)+.58*g(10,-23,7,6)+.71*g(0,2,6,5)
    const roll=gauss((r-.945)/.026)
    const noise=Math.sin(1.9+x*.53+Math.cos(z*.42))*Math.sin(z*.81-.14*x)
    // Use a smooth ellipsoidal field under the lobes. The serrations
    // influence only the last few millimetres of the rim.
    const radial=Math.hypot(x/(54-12*smooth(0,37,-z)),z/40.5)
    const curve=T.MathUtils.lerp(radial,r,smooth(.84,1,r))
    const dome=17.2*Math.max(0,1-curve*curve)**.83
    const y=edgeY+dome+lobes-grooves*.82+.061*noise
      +roll*(.87*back+.16)-.84*gauss((r-.904)/.022)*back
    const c=shellColor(.28+.55*radial+.08*noise+.05*lobes)
    c.lerp(color(0x514324),.42*back+.16*roll)
    c.lerp(color(0x191911),.54*smooth(.835,.985,r))
    c.lerp(color(0x977343),.76*smooth(.982,.999,r))
    c.lerp(color(0xb78641),.84*smooth(1.47,2.78,h*teeth))
    c.multiplyScalar(1-.42*grooves+.06*noise)
    return [x,y,z,c,x/92,z/92]
  })
  // Working outline spans 116 by 83.25. Measure across the actual spine tips.
  carapace.scale(REFERENCE_WIDTH/116,1,88/83.25)
  return carapace
}

// Coordinates on the underside use millimetres, +Z towards the mouth.
// Build adjoining curved panels in one mesh. Adjacent panels share their
// boundary curve but have independent bevels and normals along the suture.
function panels(){
  const positions=[],colors=[],triangles=[],uv=[]
  function patch(nx,nz,sample,reverse=false){
    const base=positions.length/3
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const [x,y,z,c,s=(x+.12*y)/66,t=(z-.47*y)/66]=sample(i/nx,j/nz)
      positions.push(x,y,z)
      colors.push(c.r,c.g,c.b)
      uv.push(s,t)
      if(i===nx||j===nz)continue
      const a=base+j*(nx+1)+i,b=a+nx+1
      if(reverse)triangles.push(a,a+1,b,b,a+1,b+1)
      else triangles.push(a,b,a+1,b,b+1,a+1)
    }
  }
  return {patch,mesh:()=>surface(positions,colors,triangles,uv)}
}

// The gill chambers bridge the shell rim and sternum between the legs.
// Each section gives its position, half-width, height and vertical radius.
function thorax(detail){
  const profile=[
    [38.7,0,-2,0],[36.1,14,-2.5,4.6],[32.21,24,-3.3,5.88],
    [26,34.34,-4.3,6.08],[18,39.31,-4.3,6.61],[9,42,-4.61,6.82],
    [0,43,-4.8,7.04],[-13,37.65,-4.67,6.98],[-25,31,-4.38,6.77],
    [-32,27.24,-4.5,6.34],[-37,23.45,-4.56,5.61],
    [-40.1,19.39,-4.05,4.46],[-42.4,13,-2.9,2.8],[-43.1,0,-2,0]
  ]
  const n=detail?80:24
  return rings(n,(profile.length-1)*(detail?4:1),(i,t)=>{
    const k=t*(profile.length-1),a=tau*i/n
    const x=Math.cos(a)*station(profile,k,1)
    const y=station(profile,k,2)+Math.sin(a)*station(profile,k,3)
    const z=station(profile,k,0)
    const c=mix(0xbe9058,0x422815,smooth(-10,0,y))
    return [x,y,z,c,(x+y*.52)/62,(z-y*.32)/62]
  })
}

// The two branchial walls roll under the teeth and into the chest. Trace
// three rails from the notch above the mouth, under the eye and back to
// the last lateral spine. All rails are in shell space (X, Y, Z in mm).
function cheeks(detail){
  const {patch,mesh}=panels()
  const rails=[
    [0,2.9,40.7,    0,-3.6,41.4,      0,-11.5,33.7],
    [5.1,2.75,40.4, 5.1,-3.8,41.95,   5.2,-12.1,32.4],
    [11.9,2.4,39.9, 11.8,-4.1,40.65, 12.6,-14,27.6],
    [16.1,2,36.2,   16.4,-4.55,38.7,  16.6,-14.63,25.3],
    [20,1.9,35.1,   20.8,-4.94,37.94, 21,-14.33,23],
    [26,1.8,37.2,   26.7,-5,37.15,    26.5,-13.92,21],
    [31.2,1.6,35,   31.3,-5.18,35.1,  30.5,-13.38,19.4],
    [36.6,1.4,32.1, 36.5,-5.5,32,    33.8,-12.32,17.5],
    [41.6,1,28.6,   41.2,-5.62,28.2,  36.8,-11.86,15.7],
    [46,.9,24,      45.5,-5.61,23.67, 38,-11.35,12.3],
    [49.9,.82,19,   49.5,-5.45,18.4,  39,-10.89,9.6],
    [52.8,.67,13.2, 52,-4.93,12.44,   39.65,-10.5,6.2],
    [55,.61,6.55,   53.6,-4.1,6.45,   40.6,-10.1,3],
    [55.6,.56,-1.6, 53.2,-3.68,.27,   40.5,-9.4,-1.4],
    [51.3,.47,-5.4, 48.64,-3.24,-4.3, 39.6,-8.94,-4.7],
    [43.1,.12,-10,  40.28,-2.94,-9,   36.2,-7.7,-7.8]
  ]
  for(const side of [-1,1]){
    patch(detail?150:30,detail?52:12,(u,v)=>{
      const k=u*(rails.length-1)
      // Round the lower edge towards the body instead of exposing a cut.
      const turn=smooth(.831,1,v),join=1-smooth(0,.24,v)
      const section=j=>{
        const upper=station(rails,k,j),mid=station(rails,k,3+j),low=station(rails,k,6+j)
        return upper*(1-v)+low*v+(mid-(upper+low)/2)*4*v*(1-v)
      }
      const x=section(0),flank=smooth(29,55,x)
      const orbit=gauss((x-20)/5.87)
      const crest=.3+.26*gauss((x-38)/18)+.086*orbit
      const ridge=gauss((v-crest)/.057),crease=gauss((v-crest+.064)/.044)
      const lip=gauss((v-.843)/.047),nose=gauss(x/1.34,(v-.22)/.165)
      const pit=gauss((x-6.8)/4.91,(v-.16)/.082)
      const fold=(.7-.33*flank)*ridge-.33*crease+.28*lip-2.84*turn+.74*nose
      const roll=gauss((x-24)/21,(v-.82)/.34)
      const socket=gauss((x-9)/6.5,(v-.56)/.21)
      const y=section(1)+3.09*turn-.29*lip-.15*ridge-.32*orbit+.91*nose-3.84*roll+1.3*socket+1.87*join
      const z=section(2)+fold*(1-flank)-1.66*socket+2.14*roll-1.41*join-.93*pit
      const c=mix(0x2a2a19,0xb59c63,smooth(.145,.5,v+.04*Math.sin(x*.21)))
      c.lerp(color(0xe9d5a7),clamp(smooth(.32,.64,v)+.26*ridge))
      c.lerp(color(0xffdf91),.36*ridge+.19*lip)
      c.lerp(color(0x594423),clamp(.41*crease+.61*gauss((v-.89)/.035)+.5*orbit*gauss((v-.2)/.16)+.74*socket))
      c.lerp(color(0x463018),Math.max(smooth(.823,.942,v),smooth(12.6,15,k),.78*gauss(x/10,(v-.63)/.25)))
      c.lerp(color(0x281e10),.75*pit)
      // Parametrise down the wall so the pigment flows around the lower fold.
      return [side*(x+flank*fold-1.77*flank*join),y,z,c,side*u*1.36,v*.44]
    },side<0)
  }
  return mesh()
}

// Each mouth plate has a squared basal section and a smaller domed lobe.
// The suture curves across the front, and recedes towards the corners.
function maxilliped(detail){
  const profile=[
    [0,0,0,0],[.064,.61,.49,.01],[.16,.9,.73,.09],[.36,.99,.91,.21],
    [.485,.99,.92,.31],[.549,.89,.83,.27],[.591,.92,.93,.31],
    [.68,.975,.95,.34],[.82,.825,.87,.28],[.929,.62,.61,.09],[1,0,0,0]
  ]
  const n=detail?44:12
  return rings(n,detail?60:20,(i,t)=>{
    const k=t*(profile.length-1),a=i*tau/n
    const soften=v=>Math.sign(v)*Math.abs(v)**.7
    const u=soften(Math.cos(a)),v=soften(Math.sin(a))
    const x=u*station(profile,k,1)
    const y=station(profile,k,0)+.092*u*u*gauss((t-.5)/.15)-.054*u*u*gauss((t-.79)/.125)
    const z=v*station(profile,k,2)+station(profile,k,3)-.11*u*u*gauss((t-.68)/.173)
    const seam=gauss((t-.5)/.047)
    const c=mix(0xd7b481,0xd6a04a,smooth(.45,.65,t))
    c.lerp(color(0xffdb88),.32*gauss((t-.7)/.12,u/.54))
    c.lerp(color(0x422511),Math.min(1,.92*seam+.83*smooth(.69,.97,Math.abs(u))+.91*smooth(.7,.913,t)))
    return [x,y,z,c,x*.115+.05*v,y*.39]
  })
}

// One continuous palp from the lower lip to its socket. Position the
// two lobes on a bent axis, with a narrow amber hinge between them.
function palp(detail){
  // Elevation, forward reach, width and thickness from the lower tip.
  // Keep X symmetric so that the reflected lip can use the same mesh.
  const profile=[
    [0,0,0,0],[1.35,2.4,.53,.64],[3.43,4.78,.86,.92],
    [5.12,6.19,1.05,1.06],[5.75,6.44,.84,.91],[6.07,6.59,.98,1.02],
    [7.47,6.8,1.16,1.19],[8.82,6.62,1.23,1.23],
    [9.34,5.76,.91,.97],[9.5,5.21,0,0]
  ]
  const n=detail?24:10
  return rings(n,detail?45:9,(i,t)=>{
    const k=t*(profile.length-1),a=i*tau/n
    const x=Math.cos(a)*station(profile,k,2)
    const radial=Math.sin(a)*station(profile,k,3)
    const y=station(profile,k,0)-.58*radial
    const z=station(profile,k,1)+.81*radial
    const c=mix(0x845222,0xf3bf6f,smooth(.01,.71,t))
    c.lerp(color(0x673714),.75*gauss((k-4)/.327)+.59*smooth(.8,1,t))
    return [x,y,z,c,.023*x,.019*(y+z)]
  })
}

function sternum(detail){
  const {patch,mesh}=panels()
  // From the cheeks to the swimming legs. Each transverse line runs from
  // the midline to a hip. The central ends disappear under the folded apron.
  const rows=[
    [[0,37.4],[7,36.4],[15,31.6],[23,28.8],[30,26.9]],
    [[0,26.8],[6.2,25.8],[13.5,21.6],[23,19.3],[36,18.6]],
    [[0,14.4],[6.75,15.4],[14.3,18.6],[20.55,17.64],[24.7,13.1]],
    [[0,-2.2],[6.8,-.22],[14.3,1.6],[19.82,3.65],[25.18,5.32]],
    [[0,-14.1],[7,-13.5],[15,-12.1],[21.4,-10.4],[26.51,-7.8]],
    [[0,-24.8],[7,-24.9],[15,-24.4],[21.85,-22.7],[25.8,-19.6]],
    [[0,-33.5],[6,-34.1],[13.4,-33],[20,-31.2],[24,-28.9]],
    [[0,-39.4],[6,-39.7],[13.6,-39.5],[20.3,-37],[24.4,-33.3]]
  ]
  // The widest part of the chest tapers towards the leg sockets.
  const depth=(x,z)=>15.77-.00345*x*x-.00338*z*z-2.95*smooth(23,38,z)
  for(const side of [-1,1]){
    const mirror=side<0
    for(let row=0;row<rows.length-1;row++){
      const point=(u,v)=>{
        const along=k=>station(rows[row],4*u,k)*(1-v)+station(rows[row+1],4*u,k)*v
        const arch=Math.sin(Math.PI*v)
        const x=along(0)+u*u*arch*[1.46,-.8,1,1.04,.95,.8,1.1][row]
        const z=along(1)+.43*arch*Math.sin(4.4*u)
        const edge=Math.min(2.06*u,2.06*(1-u),v,1-v)
        const lip=gauss((edge-.099)/.052)
        const seam=gauss(edge/.048)
        const chest=row<2
        const ridge=chest?gauss((x-14-.21*(z-31))/1.2):0
        const crease=chest?gauss((x-15.5-.21*(z-31))/.44,(z-29)/8.8):0
        const curve=.66*Math.sin(Math.PI*u)*arch+.2*lip+.52*ridge-.21*crease
        const y=-depth(x,z)-curve+.61*seam-.44*smooth(.8,1,u)
        const shade=.69*smooth(.72,1,u)+.37*smooth(14,38,-z)+.29*smooth(28,38,z)
        const c=mix(0xdabc89,0xa87842,shade)
        c.lerp(color(0xffe4b0),.26*lip)
        c.lerp(color(0x664322),Math.min(1,.8*seam+.15*gauss(edge/.12)+.58*crease))
        return [side*x,y,z,c]
      }
      patch(detail?40:10,detail?24:6,point,mirror)
      // Fold the outer edge up underneath the serrated rim. This closes
      // the small spaces visible between the moving bases of the legs.
      patch(detail?10:3,detail?24:6,(u,v)=>{
        const [x,y,z]=point(1,v)
        const round=Math.sin(Math.PI*.5*u)
        const c=mix(0x86542a,0x503218,u)
        const width=1.54+2.34*smooth(1,3,row+v)
        return [x+side*width*round,y*(1-u**1.45)+u*(.6-2.1*smooth(1,3,row+v)),z,c]
      },mirror)
      // Carry the front and rear lips back into the thorax.
      if(row===0||row===rows.length-2){
        const front=row===0
        patch(detail?40:10,detail?10:3,(u,v)=>{
          const [x,y,z]=point(u,front?0:1)
          const c=mix(0x9b7542,0x5d3819,v)
          return [x,y*(1-v),z+(front?1:-1)*.52*Math.sin(Math.PI*v),c]
        },front!==mirror)
      }
    }
  }
  return mesh()
}

// The small triangular telson caps a broad, almost square apron. The last
// three segments turn under the posterior lip, staying clear of the hips.
function apron(detail){
  const {patch,mesh}=panels()
  // Half-width, longitudinal position, depth, transverse bow in mm.
  const sections=[
    [0,8.46,16.62,0],[6.33,2.1,17.53,.51],[19.63,-11.65,18.19,1.58],
    [22.09,-24.31,17.72,1.51],[21.92,-33.13,16.11,1.65],
    [20.35,-39.1,13.37,1.75],[18.14,-42.8,8.23,1.53],[16.74,-42.76,.04,1.68]
  ]
  for(let row=0;row<sections.length-1;row++){
    const point=(u,v)=>{
      const k=row+v,r=u*2-1
      const width=row===0?sections[1][0]*v**.77:
        row===1?sections[1][0]+(sections[2][0]-sections[1][0])*(1-(1-v)**1.82):
        station(sections,k,0)
      const x=width*r,a=Math.abs(x)
      const seam=station(sections,k,3)*(r*r-.33*gauss(x/3.1)+.14*Math.cos(r*6))
      const z=station(sections,k,1)+seam-smooth(4,7,k)*.61*Math.sin(v*Math.PI)
      const outer=1-Math.abs(r),edge=Math.min(v,1-v)
      const groove=gauss(edge/.062),border=gauss(outer/.063)
      const crest=gauss((edge-.115)/.078)
      const fold=smooth(2.9,5.3,k)
      const round=(.35+.32*fold)*Math.sin(Math.PI*v)*(1-r*r)
      const depth=station(sections,k,2)-.0035*x*x+.14*crest+round+.16*gauss(x/2.8)-.31*gauss((k-2.4)/1.7)
      const y=-depth+(.28+.2*fold)*groove+.82*border
      const cloud=gauss((k-2.45-.15*Math.sin(a*.37))/.46,(a-9)/10.3)
        +.57*gauss((k-1.67)/.41,(a-7)/4.3)+.58*gauss((k-3.6)/.31,a/12)
      const c=mix(0xdedbc0,0x989572,smooth(2.81,5.97,k))
      c.lerp(color(0x5d6660),clamp(.66*cloud+.18*gauss((k-2.55)/.38)))
      c.lerp(color(0xffedb4),.34*crest+.36*gauss((outer-.12)/.065)+.34*gauss((k-3.4)/.62))
      c.lerp(color(0x392d19),Math.min(1,(.42+.29*fold)*groove+.98*border))
      return [x,y,z,c]
    }
    patch(detail?64:16,detail?18:6,point)
    for(const side of [-1,1]){
      patch(detail?5:2,detail?18:6,(u,v)=>{
        const [x,y,z]=point(side>0?1:0,v)
        const rear=smooth(4,7,row+v)
        const c=mix(0x68563d,0x281c10,smooth(0,.63,u))
        return [x+side*.51*Math.sin(u*Math.PI),y+u*4.1*(1-rear),z+u*(.49+3.6*rear),c]
      },side<0)
    }
  }
  return mesh()
}

// Small bevelled plates around the buccal cavity.
function scute(detail){
  const n=detail?44:12
  return rings(n,detail?16:8,(i,t)=>{
    const a=i*tau/n
    const power=x=>Math.sign(x)*Math.abs(x)**.72
    const extent=Math.sin(t*Math.PI)**.7
    const z=power(Math.sin(a))*extent
    const x=power(Math.cos(a))*extent*(1-.12*z)
    const y=-Math.cos(t*Math.PI)+.14*x*x
    const c=mix(0xfffae6,0xcfad74,smooth(.63,.96,extent))
    c.lerp(color(0x452a0e),smooth(.953,.999,extent))
    return [x,y,z+.22*x*x,c,.27*x,.125*z]
  })
}

// Cubic interpolation avoids hard seams between hand-shaped sections.
function station(points,k,j){
  const end=points.length-1,i=Math.min(end-1,Math.floor(k)),t=k-i
  const p=points[i][j],q=points[i+1][j]
  const a=.5*(q-points[Math.max(0,i-1)][j])
  const b=.5*(points[Math.min(end,i+2)][j]-p)
  return p+t*(a+t*(3*(q-p)-2*a-b+t*(2*(p-q)+a+b)))
}
function loft(detail,points,shade,length=24,width=6,fringe){
  const n=detail?(fringe==='fan'?72:28):10
  return rings(n,(points.length-1)*(detail?5:1),(i,t)=>{
    const k=t*(points.length-1),a=i*tau/n
    const soften=shade===leg
    const square=v=>soften?Math.sign(v)*Math.pow(Math.abs(v),.89):v
    const u=square(Math.cos(a)),v=square(Math.sin(a))
    // Fluted edges and a small point over each joint. Vary the overhang
    // around the circumference so opposing ends do not form straight bands.
    const corner=soften?gauss((Math.abs(u)-.88)/.17,(v-.53)/.31):0
    const hook=corner*gauss((t-.797)/.073)
    const ridge=corner*Math.sin(t*Math.PI)
    const x=u*(station(points,k,0)+.064*ridge+.129*hook)+station(points,k,2)
    const z=v*(station(points,k,1)+.105*ridge+.132*hook)+station(points,k,3)
    const y=soften?t*1.136-.068-.071*Math.sin(t*tau):fringe==='fan'?.25*(1-Math.cos(Math.PI*t))+.5*t:t
    const c=shade(t,u,v,x)
    if(soften)c.lerp(color(0xb87c32),.36*hook+.105*ridge)
    const lip=soften?smooth(.36,.96,Math.abs(u))*gauss((t-.826)/.13):0
    const overhang=soften?.067*hook+.048*v*gauss((t-.84)/.154)+.068*lip:0
    return [x,y+overhang,z,c,width*(u+v*.26)/50,length*y/50]
  },detail&&fringe)
}
const leg=(t,u,v)=>{
  const c=mix(legUnderside,0x514020,smooth(-.94,-.38,v))
  c.lerp(color(0x322b1b),smooth(-.41,.47,v))
  const joint=gauss((t-.894)/.044)+gauss((t-.118)/.044)
  const trim=gauss((t-.834)/.019)+gauss((t-.192)/.027)
  c.lerp(color(0x180c03),.84*joint)
  c.lerp(color(0xb27c3f),.115*trim+.096*smooth(.91,1,Math.abs(u)))
  return c.multiplyScalar(.77+.23*Math.sin(Math.PI*t))
}
// The last two walking segments are slim plates with paired longitudinal
// ridges. Their Y coordinate runs from hinge to hinge. The dactyl bends
// below its chord, returning to the exact planted point at the sharp tip.
function walkingSegment(detail,tip){
  // Distance along link, width, thickness, offset from the chord.
  const profile=tip?[
    [-.032,0,0,0],[.015,.77,.72,-.01],[.09,1,.98,-.13],
    [.19,.94,.95,-.275],[.39,.79,.77,-.62],[.58,.59,.61,-.86],
    [.73,.45,.44,-.76],[.86,.3,.27,-.435],[.955,.14,.12,-.13],[1,0,0,0]
  ]:[
    [-.04,0,0,0],[.014,.81,.73,0],[.084,.99,.94,.055],
    [.155,.957,.92,.086],[.34,.923,.894,.14],[.61,.848,.84,.143],
    [.796,.78,.763,.091],[.892,.847,.789,.04],[.96,.734,.705,.01],[1.023,0,0,0]
  ]
  const n=detail?32:12
  return rings(n,detail?45:12,(i,t)=>{
    const k=t*(profile.length-1),a=i*tau/n
    const facet=v=>Math.sign(v)*Math.abs(v)**(tip?.86:.78)
    const u=facet(Math.cos(a)),v=facet(Math.sin(a))
    const ridge=gauss((Math.abs(u)-.79)/.12,(v-.72)/.28)*Math.sin(t*Math.PI)
    const collar=tip?0:gauss((t-.795)/.052)
    const x=u*station(profile,k,1)*(1+.088*ridge+.041*collar)
    const z=v*station(profile,k,2)*(1+.097*ridge)+station(profile,k,3)
    const y=station(profile,k,0)+.041*collar*v
    const c=tip?mix(0x302719,0x895121,smooth(.37,.91,t)):leg(t,u,v)
    if(tip){
      c.lerp(color(0x824121),.8*smooth(.8,.98,Math.abs(u))+.2*gauss((v-.76)/.09))
      c.lerp(color(0xcf8435),smooth(.85,1,t))
    }else{
      c.lerp(color(0xb87c32),.105*ridge+.15*collar)
    }
    return [x,y,z,c,(u+.24*v)*(tip?.06:.08),y*.4]
  },detail&&!tip?'leg':null)
}
function claw(t,u){
  // Dark dorsal face, olive gold sides and an ivory palm underneath.
  const edge=u+.03+.11*Math.sin(13*t)+.07*Math.sin(29*t)
  const c=mix(0xc29a63,0x836134,smooth(-1.1,-.33,edge))
  c.lerp(color(0x574322),smooth(-.53,.02,edge))
  c.lerp(color(0x302c1e),smooth(-.09,.71,edge))
  c.lerp(color(0x181308),.79*gauss((t-.027)/.025))
  c.lerp(color(0x713c19),smooth(.62,.91,t)*smooth(-.52,.69,-u))
  return c
}
// The rim is thicker along the dorsal edge, with a little projecting
// corner on each side. The pleated amber membrane lies under the lip.
function jointSocket(detail){
  const profile=[
    [0,0],[.075,.64],[.19,.95],[.32,1.03],[.41,1.02],[.485,.952],
    [.53,.959],[.57,.946],[.63,.967],[.72,.93],[.88,.78],[1,0]
  ]
  const n=detail?28:10
  return rings(n,(profile.length-1)*(detail?3:1),(i,t)=>{
    const k=t*(profile.length-1),angle=i*tau/n
    const u=Math.cos(angle),v=Math.sin(angle),r=station(profile,k,1)
    const lip=gauss((t-.31)/.17)
    const corners=smooth(.62,.99,Math.abs(u))
    const y=station(profile,k,0)+(.106*v+.071*corners)*lip
    const c=mix(0x865027,0x312915,smooth(-1,.22,v))
    c.lerp(color(0x180d04),.89*gauss((t-.45)/.093))
    c.lerp(color(0x985126),.35*gauss((t-.555)/.051))
    c.lerp(color(0xcc8841),(.11+.35*corners)*gauss((t-.29)/.04))
    return [r*u,y,r*v+.094*lip,c,.11*u+.02*v,.18*y]
  })
}

// Sections of the chela in mm: distance from pivot, upper and lower
// contours, half thickness. The fixed finger grows out of the palm.
function chela(detail,thumb){
  const profile=thumb?[
    [-2,.3,.3,0],[0,4.5,-3.2,4.65],[3,5.6,-3.2,5.3],[9,7.3,-1.95,4.6],
    [15,7.5,-.95,3.94],[20,6.48,-.83,3.26],[24,4.61,-1.19,2.5],
    [27,2.53,-2.15,1.93],[29,-.03,-3.51,1.28],[30.45,-2.95,-4.98,.72],[31,-6.1,-6.1,0]
  ]:[
    [-3,0,0,0],[-1.46,5,-5.2,6.82],[1,7.76,-8,8.27],[6,11.4,-10.85,10.2],
    [13,13.15,-12.74,11.48],[21,13.45,-13.01,11.85],[26,12.85,-12.93,11.48],
    [30,11.22,-12.68,10.93],[32.7,8.6,-12.46,10.36],[34.15,3.19,-12.21,9.01],
    [35.95,.13,-11.84,7.75],[39,-2.11,-11.35,6.03],[45,-3.48,-10.45,4.97],
    [52,-4.71,-9.02,3.34],[57,-5.25,-7.68,2.14],[61,-4.58,-6.1,1.19],
    [63.25,-3.48,-4.38,.59],[64.35,-2.42,-2.42,0]
  ]
  const n=detail?36:12
  return rings(n,(profile.length-1)*(detail?4:1),(i,t)=>{
    const k=t*(profile.length-1),angle=i*tau/n
    const u=Math.cos(angle),v=Math.sin(angle)
    const d=station(profile,k,0),top=station(profile,k,1),bottom=station(profile,k,2)
    const ridge=1+.06*gauss((v-.14)/.22)*smooth(.4,.96,u)
    const x=(top+bottom+(top-bottom)*u*ridge)*.5
    const z=v*station(profile,k,3)
    const c=thumb?mix(0xac5724,0x251f14,smooth(-1,.14,u)):claw(d/47,u)
    if(thumb){
      c.lerp(color(0x7f3312),smooth(14,30,d))
      c.lerp(color(0x1b1107),.81*gauss((d-1.1)/1.32))
    }else{
      const rust=mix(0x6e2d13,0xb85f25,smooth(-.4,.96,u))
      c.lerp(rust,smooth(23,44,d+3*u+1.4*Math.sin(11*v)))
      c.lerp(color(0x27160c),.7*gauss((d-33)/2,(x-5.6)/4.6))
    }
    c.lerp(color(0xd99644),smooth(thumb?26:59,thumb?31:64,d))
    return [x,d,z,c,(x+.25*z)/50,d/50]
  })
}

// Both swimming segments are flattened. The short one has a stout hinge
// and a squared end. The last one curves back and tapers to a leaf tip.
// Stations give distance, half-width, half-thickness and offset of the rib.
function swimBlade(detail,tip){
  const profile=tip?[
    [-.055,0,0,0],[.02,.46,.54,0],[.15,.76,.95,.09],[.36,.98,1,.21],
    [.56,1.01,.83,.32],[.74,.81,.59,.3],[.9,.44,.31,.19],[1,0,0,0]
  ]:[
    [-.055,0,0,0],[.02,.54,.51,0],[.16,.76,.83,.03],[.36,.88,1,.05],
    [.64,.98,.94,.04],[.845,1,.79,.018],[.96,.77,.49,-.04],[1.02,0,0,-.1]
  ]
  const n=detail?48:12
  return rings(n,detail?42:14,(i,t)=>{
    const k=t*(profile.length-1),a=i*tau/n
    const y=station(profile,k,0),u=Math.cos(a),v=Math.sin(a)
    const x=u*station(profile,k,1)+station(profile,k,3)
    const rib=gauss((u+.09)/.105)
    const z=v*station(profile,k,2)*(1+.21*rib)
    const c=shellColor(.44+.28*smooth(.04,.83,y)+.21*rib)
    c.lerp(color(0x514324),.28*rib+.13*gauss((u-.32)/.53))
    c.lerp(color(0x805629),.54*smooth(.9,1,Math.abs(u))+.32*smooth(.94,1,y))
    c.multiplyScalar(.6+.36*smooth(-.03,.18,y))
    return [x,y,z,c,x*7.7/50,y*(tip?28.3:21.2)/50]
  },detail&&tip?'fan':null)
}

export function crabShapes(detail){
  const part=(...args)=>loft(detail,...args)
  // The leg sections run along local Y. Local Z is dorsal. The palm and
  // fingers instead use X for the closing plane and Z for their thickness.
  return {
    shell:shield(detail),
    cheeks:cheeks(detail),
    scute:scute(detail),
    thorax:thorax(detail),
    sternum:sternum(detail),
    apron:apron(detail),
    maxilliped:maxilliped(detail),
    palp:palp(detail),
    coxa:part([[0,0,0,0],[.53,.63,0,0],[.7,.86,0,-.03],[.83,.96,0,-.14],
      [.92,.98,0,-.16],[.97,.93,0,-.074],[.82,.86,0,.024],[.74,.69,0,.04],[0,0,0,0]],
      (t,u,v)=>{
        const c=mix(0xd4b17b,0x745027,smooth(-.59,.5,v))
        c.lerp(color(0x6b411a),gauss((t-.623-u*.046)/.028)+.58*gauss((t-.85)/.046))
        return c.multiplyScalar(.51+.49*Math.sin(Math.PI*t))
      },15,7),
    socket:jointSocket(detail),
    merus:part([[0,0,0,0],[.76,.74,0,.02],[.92,.94,0,.09],[1,1,0,.15],[.91,.9,0,.14],[.82,.86,0,.17],[.91,.81,0,.18],[.72,.62,0,.04],[0,0,0,0]],leg,33,6),
    carpus:part([[0,0,0,0],[.66,.57,0,.09],[.93,.96,0,.15],[1,1,0,.24],[.94,.91,0,.28],[.93,.81,0,.23],[.71,.69,0,.03],[0,0,0,0]],leg,16,5),
    shin:walkingSegment(detail,false),
    toe:walkingSegment(detail,true),
    flipper:swimBlade(detail,false),
    paddle:swimBlade(detail,true),
    arm:part([[0,0,0,0],[.59,.57,0,.03],[.79,.83,0,.08],[.92,.95,0,.18],[1,1,0,.26],[.94,.9,0,.25],[.75,.74,0,.09],[0,0,0,0]],leg,42,11),
    wrist:part([[0,0,0,0],[.81,.69,0,.025],[.92,.91,0,.14],[1,1,0,.26],[1,.99,0,.28],[.97,.93,0,.26],[.9,.85,0,.19],[.75,.69,0,.14],[0,0,0,0]],leg,26,11),
    palm:chela(detail,false),
    thumb:chela(detail,true),
    tooth:part([[0,0,0,0],[1.19,1.17,0,0],[.98,.96,.01,0],[.62,.44,.14,0],[.197,.17,.28,0],[0,0,.31,0]],
      t=>mix(0x7a2d0e,0xf6c88b,smooth(.31,.91,t)),3,2),
    spike:part([[0,0,0,0],[1,1,0,0],[.75,.73,.07,0],[.44,.39,.12,0],[0,0,0,0]],t=>mix(0x2d2517,0xc58836,smooth(.58,1,t)),6,3),
    plate:part([[0,0,0,0],[.86,.82,0,0],[1,.95,0,0],[.92,.98,0,0],[.81,.9,0,0],[0,0,0,0]],t=>mix(0x795232,0xffe5b0,smooth(.03,.36,t)),12,4),
    bead:new T.SphereGeometry(1,detail?22:8,detail?14:5)
  }
}
