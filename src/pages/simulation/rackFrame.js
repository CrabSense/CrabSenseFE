import * as T from "three";
import { rack } from "../../lib/rowFrame.js";

// One instanced batch per finish. Dimensions are millimetres in each rack's local space.
export function buildRacks(scene, places, perMeter) {
  if (!places.length) return;
  const finishes = [0x819eae, 0x355467, 0x183a4d, 0xc4d4db, 0x078b82, 0x293a43];
  const [alloy, steel, groove, edge, teal, rubber] = finishes.map(() => []);
  const batches = [alloy, steel, groove, edge, teal, rubber];
  const part = new T.Object3D();
  const root = new T.Object3D();
  function bar(batch, x, y, z, width, height, depth, rotation = 0) {
    part.position.set(x, y, z);
    part.rotation.z = rotation;
    part.scale.set(width, height, depth);
    part.updateMatrix();
    batch.push(new T.Matrix4().multiplyMatrices(root.matrix, part.matrix));
  }

  const unit = perMeter / 1000;
  root.scale.setScalar(unit);
  for (const { frame, x, z, rotated, opposite } of places) {
    root.position.set(x * unit, 0.002, z * unit);
    root.rotation.y = (rotated ? Math.PI / 2 : 0) + (opposite ? Math.PI : 0);
    root.updateMatrix();
    const { length, height, depth, tiers, columns } = frame;
    const a = length / 2 - 40, b = depth / 2 - 40;
    const signs = [-1, 1];
    for (const side of signs) {
      for (const face of signs) {
        const px = side * a, pz = face * b;
        bar(rubber, px, 12, pz, 80, 24, 80);
        bar(steel, px, 41, pz, 53, 34, 53);
        bar(alloy, px, (height + 46) / 2, pz, 40, height - 62, 40);
        bar(groove, px, height / 2 + 26, pz + face * 20, 7, height - 80, 1);
        bar(teal, px, height - 6, pz, 45, 12, 45);
      }
      bar(steel, side * a, 110, 0, 32, 36, 2 * b - 40);
      // Side braces and an X at the back leave the front open below the first tier.
      const brace = new T.Object3D();
      brace.position.set(side * a, 425, 0);
      brace.rotation.set(0, Math.PI / 2, side * Math.atan2(600, 2 * b - 40), "YXZ");
      brace.scale.set(Math.hypot(600, 2 * b - 40), 22, 18);
      brace.updateMatrix();
      alloy.push(new T.Matrix4().multiplyMatrices(root.matrix, brace.matrix));
      bar(steel, 0, 419, -b + 10 * side, Math.hypot(2 * a, 610), 22, 14,
        side * Math.atan2(610, 2 * a));
    }
    bar(steel, 0, 110, -b, 2 * a, 36, 30);
    for (let i = 0; i < tiers; i++) {
      const y = rack.firstShelf + i * rack.rise;
      for (const side of signs) {
        bar(steel, 0, y - 23, side * b, 2 * a - 40, 46, 38);
        bar(edge, 0, y - 4, side * (b + 19), 2 * a - 40, 6, 2);
        bar(alloy, 0, y - 14, side * 143, 2 * a - 36, 28, 34);
        bar(steel, side * a, y - 20, 0, 40, 40, 2 * b - 40);
        bar(teal, side * a, y - 23, b + 24, 48, 54, 8);
        for (const offset of [10, 36]) bar(edge, side * a, y - offset, b + 29, 9, 9, 3);
      }
      // Supports at the column boundaries show all empty bays without rendering bins.
      for (let j = 0; j <= columns; j++) {
        const px = (j - columns / 2) * (rack.boxWidth + rack.gap);
        bar(alloy, px, y - 12, 0, 14, 24, 2 * b - 38);
        bar(edge, px, y - 23, b + 20, 8, 16, 2);
      }
    }
  }

  const geometry = new T.BoxGeometry();
  batches.forEach((matrices, i) => {
    const material = new T.MeshStandardMaterial({
      color: finishes[i], roughness: i === 5 ? 0.85 : 0.36, metalness: i < 4 ? 0.48 : 0.08,
    });
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });
}
