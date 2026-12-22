import * as T from "three";
import { bin } from "../../lib/boxPositions.js";
import { hasShell } from "./crab/stock.js";

const blue = new T.Color(0x1164aa), amber = new T.Color(0xff9824);
const boxColor = box => box && hasShell(box) ? amber : blue;

// Normalised vertices from Crab_set_1box_1napv3.stl in the original simulation.
// The first 6,438 triangles are the separate perforated acrylic door.
const paneEnd = 6438 * 9;
let cached;

export async function loadBoxModel(signal) {
  if (cached) return cached;
  const res = await fetch(new URL("./crab-box.bin", import.meta.url), { signal });
  if (!res.ok) throw new Error("Không tải được mẫu hộp.");
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength !== 469152) throw new Error("Mẫu hộp không đúng định dạng.");
  cached = new Float32Array(bytes);
  return cached;
}

export function buildBoxes(scene, locations, vertices, perMeter) {
  if (!locations.length || !vertices) return [];
  const mm = perMeter / 1000;
  const parts = [false, true].map(door => {
    const geometry = new T.BufferGeometry();
    const points = door ? vertices.subarray(0, paneEnd) : vertices.subarray(paneEnd);
    geometry.setAttribute("position", new T.BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    const material = door
      ? new T.MeshPhongMaterial({ color: 0xbbeaff, specular: 0xffffff, shininess: 105,
        transparent: true, depthWrite: false, opacity: .32, side: T.DoubleSide, forceSinglePass: true })
      : new T.MeshStandardMaterial({ roughness: .42, metalness: .025, side: T.DoubleSide });
    const mesh = new T.InstancedMesh(geometry, material, locations.length);
    mesh.name = door ? "Box doors" : "Crab boxes";
    mesh.receiveShadow = mesh.castShadow = !door;
    scene.add(mesh);
    return mesh;
  });
  const placement = new T.Object3D();
  placement.scale.set(bin.width * mm, bin.height * mm, bin.depth * mm);
  locations.forEach(({ x, y, z, angle, box }, index) => {
    placement.rotation.y = angle;
    placement.position.set(x * mm, y * mm + .002, z * mm);
    placement.updateMatrix();
    parts.forEach(mesh => mesh.setMatrixAt(index, placement.matrix));
    parts[0].setColorAt(index, boxColor(box));
  });
  return parts;
}

export function boxPicker(canvas, camera, meshes, locations, select, draw, canPick = () => true) {
  if (!meshes.length || !select) return null;
  let start, previous;
  const caster = new T.Raycaster();
  const highlight = new T.Color(0x0aa595);
  function clear() {
    start = null;
    if (previous === undefined) return;
    meshes[0].setColorAt(previous, boxColor(locations[previous].box));
    meshes[0].instanceColor.needsUpdate = true;
    previous = undefined;
  }
  const press = event => {
    start = canPick() && event.isPrimary && event.button === 0 ? event : null;
  };
  const release = event => {
    if (event.pointerId !== start?.pointerId || Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY) > 5) return;
    const rect = canvas.getBoundingClientRect();
    const p = new T.Vector2((event.clientX - rect.left) * 2 / rect.width - 1, 1 - (event.clientY - rect.top) * 2 / rect.height);
    caster.setFromCamera(p, camera);
    caster.near = camera.near;
    const index = caster.intersectObjects(meshes, false)[0]?.instanceId;
    clear();
    if (index !== undefined) {
      meshes[0].setColorAt(index, highlight);
      meshes[0].instanceColor.needsUpdate = true;
      previous = index;
    }
    select(locations[index] ?? null);
    draw();
  };
  canvas.addEventListener("pointerdown", press);
  canvas.addEventListener("pointerup", release);
  return {
    clear,
    dispose() {
      canvas.removeEventListener("pointerdown", press);
      canvas.removeEventListener("pointerup", release);
    },
  };
}
