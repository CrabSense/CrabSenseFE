import * as T from "three";
import { bin } from "../../../lib/boxPositions.js";
import { crabMaterial, cuticleTexture } from "./crab-material.js";
import { crabShapes } from "./crab-shapes.js";
import { crabPose, crabTraits } from "./crab-pose.js";
import { limbShapes, skeleton } from "./crab-rig.js";
import { appearanceId, hasLiveCrab, hasShell } from "./stock.js";

// The STL floor is 182.2 mm below the rim, plus a 2 mm floor plate.
// Match the rack and box origin, including the offset from the room floor.
const floorFromCenter = bin.height / 2 - 182.2 + 2;

export function buildCrabs(scene, locations, perMeter, detail = false) {
  const mm = perMeter / 1000;
  function prepare({ box,x,y,z,angle }) {
    const live = hasLiveCrab(box), shed = hasShell(box);
    if (!live && !shed) return [];
    const id = appearanceId(box);
    const traits = crabTraits(id);
    const tint = new T.Color(traits.pigment);
    const balance = new T.Color(0x8e8159);
    tint.setRGB(tint.r / balance.r, tint.g / balance.g, tint.b / balance.b);
    const base = new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(mm,mm,mm));
    base.setPosition(x * mm, (y + floorFromCenter) * mm + .002, z * mm);
    const crab = { id, traits, tint, base, stage: shed ? "soft" : "healthy", meal: null, rested: 0, shell: false };
    if (!shed) return [crab];
    const shell = { ...crab, shell: true };
    return live ? [crab, shell] : [shell];
  }
  const animals = locations.flatMap(prepare);
  if (!animals.length && !detail) return null;

  // Same articulated model as CrabSenseRAS3D, one shared rig per view.
  // Only the close-up needs the fine bristles and the cuticle texture.
  const rig = skeleton(detail);
  const shapes = crabShapes(detail);
  const texture = detail ? cuticleTexture() : null;
  const counts = new Map();
  const parts = rig.parts.filter(node => node !== rig.food);
  const pool = new Map();
  for (const node of parts) counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
  for (const [kind,count] of counts) {
    const geometry = shapes[kind];
    const total = count * (detail ? Math.max(2, animals.length) : animals.length);
    const material = crabMaterial(kind, detail, texture);
    geometry.setAttribute("variation", new T.InstancedBufferAttribute(new Float32Array(total * 2), 2));
    const mesh = new T.InstancedMesh(geometry, material, total);
    mesh.name = "crab-" + kind;
    mesh.castShadow = mesh.receiveShadow = detail;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    pool.set(kind, mesh);
  }

  const mirror = new T.Vector3(1,1,-1), mirrorLimb = new T.Vector3(-1,1,1);
  const rgb = new T.Color(), world = new T.Matrix4();
  function update(seconds, initial = false) {
    for (const mesh of pool.values()) mesh.count = 0;
    for (const animal of animals) {
      const pose = crabPose(animal, seconds);
      if (animal.stage === "soft") {
        // Separate the two silhouettes along the long axis of the STL tray.
        pose.z = -85;
        pose.shed.z = 72;
      }
      rig.poseAnimal(pose, seconds, animal.shell);
      for (const node of parts) {
        if (animal.shell && !node.exuvia) continue;
        const mesh = pool.get(node.kind);
        const i = mesh.count++;
        world.multiplyMatrices(animal.base, node.matrixWorld);
        if (node.mirrored) world.scale(limbShapes.has(node.kind) || node.kind === "scute" ? mirrorLimb : mirror);
        mesh.setMatrixAt(i, world);
        if (initial) {
          mesh.geometry.attributes.variation.setXY(i, animal.shell ? -1 : pose.molt, animal.traits.seed);
          mesh.setColorAt(i, rgb.copy(node.pigment).lerp(animal.tint, node.tintWeight));
        }
      }
    }
    for (const mesh of pool.values()) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(0, true);
  return {
    update,
    // Changing the inspected box reuses its high-detail meshes and texture.
    inspect(location) {
      if (!detail) return;
      animals.splice(0, animals.length, ...prepare(location));
      update(0, true);
      for (const mesh of pool.values()) {
        mesh.geometry.attributes.variation.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose: () => texture?.dispose(),
  };
}
