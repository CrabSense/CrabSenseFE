import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bin } from "../../lib/boxPositions.js";
import { rack } from "../../lib/rowFrame.js";

// CrabSenseRAS3D/public/rack-cover.js, in millimetres for the full-size STL.
const pitch = bin.width + rack.gap;
const back = -bin.depth / 2 - 8.5;
const doorZ = .3759 * bin.depth;
const drop = (.5 - .4019434452) * bin.height;
const top = 14.5, seal = 2;
const slots = [
  { z: 247 - bin.depth / 2, radius: 17.5, depth: 22.7, bore: 13.5 },
  { z: 177 - bin.depth / 2, radius: 22.5, depth: 57.7, bore: 17 },
  { z: 82 - bin.depth / 2, radius: 22.5, depth: 57.7, bore: 17 },
];

// A single folded sheet, including the rear skirt and the lip over the acrylic doors.
// Extrude a unit width so every tier can share the same geometry.
function foldedPanel() {
  const nose = doorZ + 7.5;
  const profile = [
    [back,-12.5], [back,top-4], [back+4,top], [nose-20,top],
    [nose-5.5,top-6], [nose,-drop+seal], [doorZ-3,-drop+seal],
    [doorZ-8.5,seal], [back+6.5,seal], [back+6.5,-12.5],
  ];
  return extrude(new T.Shape(profile.map(([z,y]) => new T.Vector2(-z,y))));
}

function extrude(shape) {
  return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 16 })
    .translate(0, 0, -.5).rotateY(Math.PI / 2);
}

function gasket({ radius, depth, bore }) {
  const r = radius + 1.5;
  const shape = new T.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, -depth);
  shape.absarc(0, -depth, r, Math.PI, 2 * Math.PI);
  shape.lineTo(r, 0);
  shape.closePath();
  const hole = new T.Path();
  hole.absarc(0, -Math.min(depth, 51), bore + .25, 0, 2 * Math.PI, true);
  shape.holes.push(hole);
  return extrude(shape);
}

function tiers(locations) {
  const groups = new Map();
  for (const location of locations) {
    const key = location.row.id + ":" + location.box.tierNumber;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(location);
  }
  return groups.values();
}

export function buildRackCovers(scene, locations, perMeter) {
  if (!locations.length) return null;
  const covers = new T.Group();
  covers.name = "row-covers";
  scene.add(covers);
  const batches = new Map();
  const root = new T.Object3D(), part = new T.Object3D();
  const unit = perMeter / 1000;
  root.scale.setScalar(unit);

  // Batch matching fittings across racks, even when the panel widths differ.
  const panel = foldedPanel();
  const cube = new T.BoxGeometry();
  const grip = new RoundedBoxGeometry(101.5,16,19.5,2,6);
  const pin = new T.CylinderGeometry(1,1,1,16);
  const seals = slots.map(gasket);
  function add(name, geometry, color, x,y,z, w,h,d, rx=0, rz=0) {
    if (!batches.has(name)) batches.set(name, { geometry, color, matrices: [] });
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.set(rx,0,rz);
    part.updateMatrix();
    batches.get(name).matrices.push(new T.Matrix4().multiplyMatrices(root.matrix,part.matrix));
  }

  const dark = 0x184a60, steel = 0x657f92, metal = 0xafc3cc, graphite = 0x233546;
  function handle(x) {
    const z = 23.5;
    for (const px of [x-59, x+59]) {
      add("handle-feet",cube,steel,px,top+3,z,29.5,6,37);
      add("handle-posts",pin,metal,px,top+13,z,6.5,24,6.5);
      for (const dz of [-12.5,12.5]) add("bolts",pin,graphite,px,top+7,z+dz,3,2,3);
    }
    add("crossbars",pin,metal,x,top+20.5,z,6.5,130,6.5,0,Math.PI/2);
    add("handles",grip,dark,x,top+20.5,z,1,1,1);
  }

  function latch(x) {
    const z = doorZ + 11;
    add("catch-base",cube,dark,x,-34,z-13,44,24,27);
    add("hinge",cube,steel,x,top+2,z-42,42.5,4.5,42.5);
    add("hinge-plate",cube,metal,x,top+5.5,z-30.5,38.5,6,24.5);
    add("hinge-pin",pin,steel,x,top+8.5,z-22,5,41.5,5,0,Math.PI/2);
    for (const dx of [-11.5,11.5]) {
      add("clasp",cube,metal,x+dx,14,z-9,4.5,6,32.5,.54);
      add("clasp",cube,metal,x+dx,-11.5,z+4.5,4.5,37.5,5.5);
    }
    add("orange-tabs",cube,0xf9a32b,x,-9.5,z+7.5,27.5,30.5,9);
    add("catch-pin",pin,graphite,x,-24,z+4.5,4,31.5,4,0,Math.PI/2);
  }

  for (const tier of tiers(locations)) {
    tier.sort((a,b) => a.box.columnNumber - b.box.columnNumber);
    const first = tier[0], last = tier.at(-1);
    const span = last.box.columnNumber - first.box.columnNumber;
    const width = span * pitch + bin.width + 9;
    root.position.set((first.x + last.x) / 2 * unit, (first.y + bin.height / 2) * unit + .002,
      (first.z + last.z) / 2 * unit);
    root.rotation.y = first.angle;
    root.updateMatrix();
    add("continuous-sheet",panel,0xa8d5df,0,0,0,width,1,1);
    add("rim-trim",cube,graphite,0,-drop+seal/2,doorZ+2,width-3,seal,10.5);
    add("rim-trim",cube,graphite,0,seal/2,-bin.depth/2+5,width-9.5,seal,11);
    if (!span) handle(0);
    else for (const sign of [-1,1]) handle(sign * span * pitch * 1.43 / 4);

    // Only fit the side inserts where the STL actually has a flange.
    const joins = new Set();
    for (const { box } of tier) {
      const i = box.columnNumber - first.box.columnNumber;
      const center = (i - span / 2) * pitch;
      for (const sign of [-1,1]) {
        add("rim-trim",cube,graphite,center + sign*(bin.width/2-7),seal/2,-34,13,seal,341);
        const edge = sign < 0 ? i : i+1;
        if (joins.has(edge)) continue;
        joins.add(edge);
        const outer = edge === 0 || edge === span+1;
        const thickness = outer ? 6.5 : rack.gap + 3;
        const x = outer ? sign*(width-thickness)/2 : center + sign*pitch/2;
        if (!outer || !span) latch(outer ? sign*(width/2-19) : x);
        let end = 147.5;
        for (const [k,slot] of slots.entries()) {
          const pad = slot.radius + 1.5;
          const start = slot.z + pad;
          add("locating-ribs",cube,dark,x,-11,(end+start)/2,outer ? 3.5 : 9,26,end-start);
          add("pipe-seal-"+k,seals[k],dark,x,0,slot.z,thickness,1,1);
          end = slot.z - pad;
        }
        add("locating-ribs",cube,dark,x,-11,(end+back+7)/2,outer ? 3.5 : 9,26,end-back-7);
      }
    }
  }

  const materials = new Map();
  for (const [name,{geometry,color,matrices}] of batches) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
      color, metalness: color === metal || color === steel ? .56 : .09, roughness: .34,
    }));
    const mesh = new T.InstancedMesh(geometry,materials.get(color),matrices.length);
    matrices.forEach((matrix,i) => mesh.setMatrixAt(i,matrix));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    covers.add(mesh);
  }
  return covers;
}
