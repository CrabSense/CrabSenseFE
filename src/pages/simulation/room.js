import * as T from "three";
import { buildRacks } from "./rackFrame.js";
import { cutFloor } from "./ras/deck.js";
import { buildRas } from "./ras/scene.js";
import { buildRails } from "./cameraRail.js";
import { railFeed } from "./railFeed.js";
import { buildBoxes, boxPicker } from "./crabBoxes.js";
import { buildRackCovers } from "./rackCover.js";
import { buildCrabs } from "./crab/crabSchool.js";
import { hasLiveCrab, hasShell } from "./crab/stock.js";
import { boxLocations } from "../../lib/boxPositions.js";
import { clearance, planRacks } from "./rackPlan.js";
import { activeRacks, applyFloorPlan, roomSize } from "./floorPlan.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { hasDimensions } from "../../lib/areaDimensions";

// Keep the same scale as CrabSenseRAS3D (40 cm = 1.05 scene units).
const perMeter = 1.05 / 0.4;

export function roomLayout(area, rows = [], saved, inventory = {}) {
  const measured = hasDimensions(area);
  const deck = measured
    ? { width: area.lengthMeters * perMeter, depth: area.widthMeters * perMeter }
    : { width: 11.66, depth: 9.695 };
  // Legacy areas have no measured ceiling. Keep their old preview unless a rack needs more space.
  const automatic = planRacks(rows, area.id, Math.round(deck.width / perMeter * 1000),
    Math.round(deck.depth / perMeter * 1000), measured ? Math.round(area.heightMeters * 1000) : 5000);
  const racks = measured ? applyFloorPlan(automatic, roomSize(area), activeRacks(rows, area.id), saved) : automatic;
  const ids = new Set([...racks.places.map(p => p.row), ...racks.outside, ...racks.missing].map(row => row.id));
  const boxes = (inventory.boxes ?? []).filter(box => ids.has(box.farmingRowId) && box.farmingAreaId === area.id);
  const railByRow = new Map((inventory.rails ?? []).filter(r => r.farmingAreaId === area.id && r.farmingRowId)
    .map(r => [r.farmingRowId, r]));
  racks.places = racks.places.map(place => ({ ...place, rail: railByRow.get(place.row.id) }));
  racks.railCount = racks.places.filter(place => place.rail).length;
  racks.boxes = boxLocations(racks.places, boxes);
  racks.stocked = racks.boxes.filter(p => hasLiveCrab(p.box));
  racks.unplaced = boxes.length - racks.boxes.length;
  const height = measured ? area.heightMeters * perMeter :
    Math.max(3.94, ...racks.places.map(({ frame }) => frame.height * perMeter / 1000 + 0.25));
  const span = Math.max(deck.width, deck.depth, height);
  // Only the decorative trim shrinks for very small rooms.
  const trimScale = Math.min(1, deck.width, deck.depth, height);
  const frame = new T.Box3(
    new T.Vector3(-deck.width / 2, -0.28 * trimScale, -deck.depth / 2),
    new T.Vector3(deck.width / 2, measured ? height + 0.035 * trimScale : Math.max(4.908, height + 0.035), deck.depth / 2),
  );
  return { deck, height, trimScale, frame, measured, span, racks, vertices: inventory.vertices, railModel: inventory.railModel };
}

function texture(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function mesh(parent, geometry, material, x, y, z) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = !material.transparent;
  parent.add(part);
  return part;
}

function box(parent, material, x, y, z, w, h, d, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d);
  return mesh(parent, geometry, material, x, y, z);
}

function buildRoom(root, layout) {
  const { deck, measured, trimScale } = layout;
  const scene = new T.Group();
  scene.scale.setScalar(trimScale);
  root.add(scene);
  const w = deck.width / trimScale;
  const d = deck.depth / trimScale;
  const width = measured ? w - 0.046 : w - 0.36;
  const height = layout.height / trimScale;
  const steel = new T.MeshStandardMaterial({ color: 0x657f92, metalness: 0.62, roughness: 0.38 });
  const metal = new T.MeshStandardMaterial({ color: 0xafc3cc, metalness: 0.56, roughness: 0.34 });
  const finish = new T.MeshStandardMaterial({ color: 0xe3ebef, roughness: 0.91 });
  const trim = new T.MeshStandardMaterial({ color: 0xb7cbd2, metalness: 0.12, roughness: 0.69 });
  const wall = new T.Group();
  // The specified floor dimensions are interior dimensions. Keep wall thickness outside.
  wall.position.z = -d / 2;
  scene.add(wall);
  box(wall, finish, 0, height / 2, -0.075, width, height, 0.15, 0.019);
  for (let i = 1; i < 7; i++) {
    box(wall, trim, width * (i / 7 - 0.5), height / 2, 0.001, 0.013, height, 0.005);
  }
  for (const side of [-1, 1]) {
    box(wall, metal, side * (width / 2 - 0.013), height / 2, -0.072, 0.046, height, 0.185, 0.012);
  }
  box(wall, trim, 0, height, -0.065, width + 0.046, 0.065, 0.199, 0.012);
  box(wall, steel, 0, 0.072, 0.02, width, 0.144, 0.051);

  const edge = new T.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.48 });
  // Use square cells even for narrow rooms and keep the grid legible at large scales.
  const longSide = Math.max(deck.width, deck.depth);
  const cellMeters = 0.5 * 2 ** Math.ceil(Math.log2(longSide / perMeter / 15));
  const cells = measured ? longSide / (cellMeters * perMeter) : 20;
  const grid = texture(1024, (ctx, size) => {
    ctx.fillStyle = "#e5eef2";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#c3d5dc";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= cells; i++) {
      const v = i * size / cells;
      ctx.moveTo(v, 0);
      ctx.lineTo(v, size);
      ctx.moveTo(0, v);
      ctx.lineTo(size, v);
    }
    ctx.stroke();
  });
  grid.repeat.set(deck.width / longSide, deck.depth / longSide);
  if (!measured) grid.offset.y = (1 - d / w) / 2;
  const tile = new T.MeshStandardMaterial({ map: grid, roughness: 0.8 });
  const syncFloor = cutFloor(scene, w, d, {steel, edge}, tile, perMeter / 1000 / trimScale);
  const corner = new T.CylinderGeometry(0.053, 0.053, 0.02, 32);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      mesh(scene, corner, steel, x * (w / 2 - 0.16), 0.014, z * (d / 2 - 0.165));
    }
  }
  const shade = texture(128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#0a354c66");
    gradient.addColorStop(0.48, "#0b2b4642");
    gradient.addColorStop(1, "#10334500");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
  const shadow = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
  mesh(scene, new T.PlaneGeometry(w * 1.46, d * 1.65), shadow, 0, -0.455, 0).rotation.x = -Math.PI / 2;
  return {wall, syncFloor};
}

// Floor overlay for the plan view. One fill keeps shared aisles the same colour.
function buildRasZone(scene, ras) {
  const w = ras.rotated ? ras.depth : ras.width;
  const d = ras.rotated ? ras.width : ras.depth;
  const scale = perMeter / 1000;
  const map = texture(1024, (ctx, size) => {
    ctx.scale(size / w, size / d);
    ctx.fillStyle = "#fff1d5";
    ctx.fillRect(0, 0, w, d);
    ctx.strokeStyle = "#f5d7a2";
    ctx.lineWidth = 32;
    ctx.beginPath();
    for (let i = -d; i < w; i += 144) {
      ctx.moveTo(i, d);
      ctx.lineTo(i + d, 0);
    }
    ctx.stroke();
    ctx.strokeStyle = "#b97921";
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, w - 26, d - 26);
    ctx.translate(w / 2, d / 2);
    if (w < d) ctx.rotate(-Math.PI / 2);
    const fontSize = Math.min(215, Math.min(w, d) / 2.1, Math.max(w, d) / 3.5);
    ctx.fillStyle = "#fff6e5";
    ctx.fillRect(-fontSize * 1.42, -fontSize * .7, fontSize * 2.84, fontSize * 1.4);
    ctx.font = "bold " + fontSize + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#97530d";
    ctx.fillText("RAS", 0, 0);
  });
  const zone = mesh(scene, new T.PlaneGeometry(w * scale, d * scale),
    new T.MeshBasicMaterial({ map }), ras.x * scale, 0.009, ras.z * scale);
  zone.rotation.x = -Math.PI / 2;
  zone.castShadow = false;
  return zone;
}

function aisleGuide(scene, { deck, racks }) {
  const width = Math.round(deck.width * 1000 / perMeter);
  const depth = Math.round(deck.depth * 1000 / perMeter);
  const map = texture(1536, (ctx, size) => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / width, size / depth);
    ctx.beginPath();
    for (const { x, z, frame, rotated, opposite } of racks.places) {
      const shift = (opposite ? -1 : 1) * (frame.depth + clearance.aisle) / 2;
      const w = rotated ? clearance.aisle : frame.length;
      const d = rotated ? frame.length : clearance.aisle;
      ctx.rect(x + (rotated ? shift : 0) - w / 2, z + (rotated ? 0 : shift) - d / 2, w, d);
    }
    ctx.fillStyle = "#14b8a635";
    ctx.fill();
    ctx.strokeStyle = "#0d9488";
    ctx.lineWidth = 9;
    ctx.setLineDash([40, 26]);
    ctx.stroke();
    if (racks.places.length !== 1 || racks.ras) return;

    const { x, z, frame, rotated } = racks.places[0];
    const end = ((rotated ? depth : width) - frame.length) / 2;
    ctx.translate(x, z);
    ctx.setLineDash([]);
    ctx.strokeStyle = "#11685f";
    ctx.lineWidth = 7;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 70px Arial, sans-serif";
    function dimension(along, across, span, alongRack) {
      ctx.save();
      ctx.translate(rotated ? across : along, rotated ? along : across);
      ctx.save();
      if (alongRack === rotated) ctx.rotate(Math.PI / 2);
      const half = span / 2 - 6;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      for (const side of [-1, 1]) {
        ctx.moveTo(side * (half - 28), -20);
        ctx.lineTo(side * half, 0);
        ctx.lineTo(side * (half - 28), 20);
      }
      ctx.stroke();
      ctx.restore();
      const label = (span / 10).toLocaleString() + " cm";
      const labelWidth = ctx.measureText(label).width + 36;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-labelWidth / 2, -49, labelWidth, 98);
      ctx.fillStyle = "#105952";
      ctx.fillText(label, 0, 2);
      ctx.restore();
    }
    dimension(0, -(frame.depth + clearance.rear) / 2, clearance.rear, false);
    dimension(0, (frame.depth + clearance.aisle) / 2, clearance.aisle, false);
    for (const side of [-1, 1]) dimension(side * (frame.length + end) / 2, 0, end, true);
  });
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const guide = mesh(scene, new T.PlaneGeometry(deck.width, deck.depth), material, 0, 0.006, 0);
  guide.rotation.x = -Math.PI / 2;
  return guide;
}

function lightRoom(scene, { deck, height, span, measured }, preview) {
  const key = new T.DirectionalLight(0xfff6e6, 2.08);
  key.position.set(-4.9, 9.2, 5.8);
  key.castShadow = true;
  const extent = measured ? Math.hypot(deck.width, deck.depth, height) / 2 + 0.3 : Math.hypot(deck.width, deck.depth) / 2 + 0.5;
  if (measured) {
    key.target.position.set(0, height / 2, 0);
    key.position.setLength(span * 2).add(key.target.position);
    scene.add(key.target);
  }
  Object.assign(key.shadow.camera, {
    left: -extent, right: extent, top: extent, bottom: -extent, near: 0.001, far: Math.max(24, span * 4),
  });
  key.shadow.mapSize.setScalar(preview ? 512 : 2048);
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.00018;
  const rim = new T.DirectionalLight(0xc8e9ff, 1.42);
  rim.position.set(4, 4, -3);
  const front = new T.DirectionalLight(0xdff8ff, 0.65);
  front.position.set(7, 3, 6);
  scene.add(new T.HemisphereLight(0xf7fdff, 0xccdae7, 1.57), key, rim, front);
  return key;
}

// Isolate the actual box and remove its cover for inspection, including lower tiers.
function closeUp(location, vertices) {
  const scene = new T.Scene();
  // Use the blue tray up close for contrast with the amber shed shell.
  const [body, door] = buildBoxes(scene, [{ ...location, box: null }], vertices, perMeter);
  body.castShadow = false;
  const crabs = buildCrabs(scene, [location], perMeter, true);
  const key = new T.DirectionalLight(0xfff3dd, 2.35);
  key.position.set(-.65, 2.5, .55);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1024);
  key.shadow.bias = -.00012;
  key.shadow.normalBias = .0006;
  Object.assign(key.shadow.camera, { left: -.52, right: .52, top: .62, bottom: -.62, near: 1, far: 4 });
  const fill = new T.DirectionalLight(0xd4e9ff, 1.2);
  fill.position.set(1,1,-1);
  scene.add(key,fill,new T.HemisphereLight(0xf6fcff,0xabbac7,1.6));
  return { scene, crabs, key, door };
}

function disposeScene(scene) {
  const resources = new Set();
  scene.traverse(part => {
    if (!part.isMesh && !part.isLine) return;
    if (part.isInstancedMesh) part.dispose();
    resources.add(part.geometry);
    for (const material of [part.material].flat()) {
      resources.add(material);
      if (material.map) resources.add(material.map);
    }
  });
  for (const resource of resources) resource.dispose();
}

export function createRoomView(canvas, area, previewRenderer = null, layout = roomLayout(area), selectBox) {
  const preview = Boolean(previewRenderer);
  const { frame, span } = layout;
  const renderer = previewRenderer ?? new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(preview ? 1 : Math.min(window.devicePixelRatio, 1.65));
  Object.assign(renderer.shadowMap, {
    enabled: true, type: T.PCFSoftShadowMap, autoUpdate: false, needsUpdate: true,
  });
  const scene = new T.Scene();
  const {wall, syncFloor} = buildRoom(scene, layout);
  buildRacks(scene, layout.racks.places, perMeter);
  const railSystem = layout.racks.railCount ? buildRails(scene, layout.racks.places, layout.railModel, perMeter) : null;
  const rails = railSystem?.group;
  const bins = buildBoxes(scene, layout.racks.boxes, layout.vertices, perMeter);
  const covers = bins.length ? buildRackCovers(scene, layout.racks.boxes, perMeter) : null;
  const crabs = bins.length ? buildCrabs(scene, layout.racks.boxes, perMeter) : null;
  let session;
  let detail = null;
  let inspecting = false;
  let wideView = false;
  const zone = layout.racks.ras && buildRasZone(scene, layout.racks.ras);
  // Only CrabSense starts on its shared system. Keep the area cards at room scale.
  const startOnPlant = !preview && area.code === "AREA-A27" && layout.racks.places.length > 0;
  let waitingForPlant = false;
  function cancelAutoFrame() { waitingForPlant = false; }
  let ras, currentDiagram, rasTarget;
  function syncRas(diagram) {
    if (currentDiagram === diagram) return ras?.scaled ?? false;
    if (ras) {
      ras.root.removeFromParent();
      disposeScene(ras.root);
      ras = null;
    }
    currentDiagram = diagram;
    if (diagram?.nodes.length && diagram.areaId === area.id) {
      ras = buildRas(scene, diagram, layout, perMeter / 1000);
    }
    syncFloor(ras?.openings);
    if (zone) zone.visible = !ras;
    renderer.shadowMap.needsUpdate = true;
    // The diagram can arrive after the first draw. Never steal a manual view
    // or a rail inspection when the polling request completes.
    if (waitingForPlant && ras) reset();
    if (!preview) scheduleDraw();
    return ras?.scaled ?? false;
  }
  const key = lightRoom(scene, layout, preview);
  const distance = Math.max(20, span * 2);
  const camera = new T.OrthographicCamera(-6, 6, 4, -4, 0.01, distance * 2);
  const controls = new OrbitControls(camera, canvas);
  const picker = boxPicker(canvas, camera, bins, layout.racks.boxes, selectBox && (location => {
    if (location?.row.id && session?.scan.place.row.id === location.row.id) {
      picker.clear();
      session.scan.move(location.box.id);
    } else selectBox(location);
  }), scheduleDraw, () => !inspecting);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.14, enablePan: true,
    minZoom: 0.54, maxZoom: 8, zoomSpeed: 0.95,
    minPolarAngle: 0.002, maxPolarAngle: Math.PI * 0.487,
  });
  let pending = 0;
  let size;
  let framingPlant = false;
  let guide;
  let focusedRowId;
  let rackViewDirection;
  const viewDirection = new T.Vector3();
  let animation;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function draw() {
    pending = 0;
    controls.update();
    clearTimeout(animation);
    if (rackViewDirection) {
      // The close clipping plane is only for the head-on rack preset. Keeping it
      // while orbiting cuts the uprights and the opposite row into fragments.
      viewDirection.subVectors(camera.position, controls.target).normalize();
      const near = viewDirection.dot(rackViewDirection) > .995 ? distance - perMeter : .01;
      if (near !== camera.near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
    }
    // Keep the covered room and the area thumbnails still. Update exposed animals
    // at a lower rate than a single animal viewed close up.
    const moving = inspecting ? detail.crabs : session || !covers?.visible ? crabs : null;
    const animateWater = !inspecting && ras?.update;
    if (!preview && (moving || animateWater) && !reducedMotion.matches && !document.hidden) {
      const now = performance.now() / 1000;
      moving?.update(now);
      if (animateWater) ras.update(now);
      if (!session) animation = setTimeout(scheduleDraw, inspecting ? 33 : rasTarget ? 55 : 85);
    }
    if (inspecting) {
      renderer.shadowMap.needsUpdate = true;
      renderer.render(detail.scene, camera);
      return;
    }
    const showAisle = !preview && controls.getPolarAngle() < 0.06 && layout.racks.places.length > 0;
    if (showAisle && !guide) guide = aisleGuide(scene, layout);
    if (guide) guide.visible = showAisle;
    // Shadows can look like another frame across the marked walkway in plan view.
    key.shadow.intensity = showAisle ? 0 : 1;
    const visible = camera.position.z > controls.target.z;
    if (wall.visible !== visible) {
      wall.visible = visible;
      renderer.shadowMap.needsUpdate = true;
    }
    if (session && !document.hidden) {
      const active = session.update();
      animation = setTimeout(scheduleDraw, active ? 32 : 120);
    }
    renderer.render(scene, camera);
  }

  function watchRail(scan, output, onState, onCapture) {
    const head = railSystem?.cameras.get(scan.place.rail.id);
    if (!head || inspecting) return;
    const feed = railFeed(renderer, scene, head, output, [rails, covers, bins[1]]);
    let previous, lastTime;
    function update() {
      const now = performance.now();
      const dt = lastTime == null ? 0 : Math.min((now - lastTime) / 1000, .25);
      lastTime = now;
      const capture = scan.tick(dt);
      const { phase, paused } = scan.state;
      const running = !paused && (phase === "moving" || phase === "returning");
      head.pose(scan.position, running);
      feed.draw();
      if (previous !== scan.state) {
        previous = scan.state;
        onState(previous);
      }
      if (capture) onCapture(capture);
      return running || phase === "settling";
    }
    function stop() {
      if (session?.scan !== scan) return;
      session = null;
      feed.dispose();
      head.pose({ x: 0, z: 0 }, false);
      scheduleDraw();
    }
    session?.stop();
    session = { scan, update, stop };
    reset(false, scan.place);
    return stop;
  }

  function scheduleDraw() {
    if (!pending) pending = requestAnimationFrame(draw);
  }

  function resize() {
    const w = preview ? 540 : canvas.clientWidth;
    const h = preview ? 360 : canvas.clientHeight;
    if (!w || !h) return;
    const phone = w <= 600;
    const spare = phone ? 0 : 58;
    // On wide screens the room title and rack summary sit beside the plant.
    let upper, lower;
    if (preview) {
      upper = lower = 8;
    } else if (rasTarget) {
      upper = 70;
      lower = phone ? 64 : 24;
    } else if (framingPlant && w >= 900) {
      upper = lower = Math.min(48, h * .045);
    } else if (phone) {
      upper = inspecting && wideView ? 164 : 90;
      lower = session ? 62 : layout.racks.places.length ? 120 : 77;
    } else {
      upper = Math.max(86, Math.min(102, h * .123));
      lower = Math.min(115, h * .155);
    }
    const scale = Math.min((w - (phone ? 18 : 38) - spare) / size.x, Math.max(1, h - upper - lower) / size.y);
    const midX = (w - spare) / 2;
    const midY = (h + upper - lower) / 2;
    Object.assign(camera, {
      left: -midX / scale, right: (w - midX) / scale,
      top: midY / scale, bottom: (midY - h) / scale,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (preview) draw();
    else scheduleDraw();
  }

  function reset(top = false, place = null, rasSelection = null) {
    cancelAutoFrame();
    if (inspecting || place || rasSelection) picker?.clear();
    if (rasTarget || rasSelection) {
      rasTarget = ras?.focus(rasSelection);
      if (!rasSelection) rasTarget = null;
    }
    const plant = startOnPlant && ras && !top && !place && !inspecting && !rasSelection
      ? ras.overview() : null;
    framingPlant = Boolean(plant);
    const focus = rasTarget ?? plant;
    if (!inspecting) focusedRowId = place?.row.id;
    // Clear residual drag before moving to a preset.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    frame.getCenter(controls.target);
    const direction = top ? new T.Vector3(0, 1, 0.001) : new T.Vector3(2.65, 8.26, 14);
    camera.near = 0.01;
    rackViewDirection = null;
    if (inspecting) {
      controls.target.set(wideView ? 0 : .015 * perMeter, -.045 * perMeter, (wideView ? -.015 : -.034) * perMeter);
      if (!top) direction.set(.025,1,.36);
    } else if (focus) {
      focus.bounds.getCenter(controls.target);
      direction.copy(focus.direction);
    } else if (place) {
      const unit = perMeter / 1000;
      const sign = place.opposite ? -1 : 1;
      direction.set(place.rotated ? sign : 0, .16, place.rotated ? 0 : sign);
      controls.target.set(place.x * unit, place.frame.height * unit / 2, place.z * unit);
      // Clip the opposite rack across the aisle while viewing a rack from its front.
      camera.near = distance - perMeter;
      rackViewDirection = direction.clone().normalize();
    }
    camera.position.copy(controls.target).add(direction.setLength(distance));
    camera.zoom = 1;
    controls.update();
    camera.updateMatrixWorld();
    size = (focus?.bounds ?? frame).clone().applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3());
    if (plant) size.multiplyScalar(1.04);
    // Allow zooming all the way back out from the tighter home view.
    controls.minZoom = plant ? Math.min(.54, Math.min(size.x, size.y) / (2 * span)) : .54;
    if (rasTarget) size.multiplyScalar(1.2);
    if (inspecting) size.set((wideView ? .38 : .32) * perMeter, (wideView ? .42 : .27) * perMeter, 0);
    else if (place) size.set((place.frame.length + 300) * perMeter / 1000, (place.frame.height + 260) * perMeter / 1000, 0);
    resize();
  }

  if (preview) syncRas(layout.rasDiagram);
  reset();
  waitingForPlant = startOnPlant;
  const observer = new ResizeObserver(resize);
  if (!preview) {
    observer.observe(canvas);
    controls.addEventListener("start", cancelAutoFrame);
    controls.addEventListener("change", scheduleDraw);
    document.addEventListener("visibilitychange", scheduleDraw);
    reducedMotion.addEventListener("change", scheduleDraw);
  }
  return {
    reset,
    watchRail,
    setRailPosition(id, position, running = false) {
      const head = railSystem?.cameras.get(id);
      if (!head) return;
      head.setPositionKnown(Boolean(position));
      if (position) head.pose(position, running);
      renderer.shadowMap.needsUpdate = true;
      scheduleDraw();
    },
    inspectCrab(location) {
      if (!location) {
        if (!inspecting) return;
        inspecting = false;
        renderer.shadowMap.needsUpdate = true;
        reset(false, layout.racks.places.find(p => p.row.id === focusedRowId));
        return;
      }
      if (!layout.racks.boxes.includes(location)) return;
      wideView = hasShell(location.box) || !hasLiveCrab(location.box);
      const local = { box: location.box, x: 0, y: 0, z: 0, angle: 0 };
      if (!detail) detail = closeUp(local, layout.vertices);
      else detail.crabs.inspect(local);
      detail.door.visible = !wideView;
      focusedRowId = location.row.id;
      inspecting = true;
      reset();
    },
    get focusedRowId() { return focusedRowId; },
    setRailsVisible(visible) {
      if (!rails || rails.visible === visible) return;
      rails.visible = visible;
      renderer.shadowMap.needsUpdate = true;
      scheduleDraw();
    },
    setCoversVisible(visible) {
      if (!covers || covers.visible === visible) return;
      covers.visible = visible;
      renderer.shadowMap.needsUpdate = true;
      scheduleDraw();
    },
    syncRas,
    watchRasFlows(listener) { return ras?.watchFlows(listener); },
    applyRasReadings(readings, steps) {
      if (!ras || (!readings && !steps)) return;
      ras.applyReadings(readings, steps);
      scheduleDraw();
    },
    focusRas(selection) { if (!inspecting && !session) reset(false, null, selection); },
    focusRack(place) { reset(false, place); },
    zoom(factor) {
      cancelAutoFrame();
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
      scheduleDraw();
    },
    dispose() {
      session?.stop();
      picker?.dispose();
      clearTimeout(animation);
      document.removeEventListener("visibilitychange", scheduleDraw);
      reducedMotion.removeEventListener("change", scheduleDraw);
      observer.disconnect();
      cancelAnimationFrame(pending);
      controls.removeEventListener("start", cancelAutoFrame);
      controls.removeEventListener("change", scheduleDraw);
      controls.dispose();
      crabs?.dispose();
      disposeScene(scene);
      if (detail) {
        detail.crabs.dispose();
        detail.key.shadow.dispose();
        disposeScene(detail.scene);
      }
      key.shadow.dispose();
      if (!preview) {
        // The canvas keeps its context across stock refreshes. Textures from
        // the previous scene can leave flags incompatible with WebGL2 3D textures.
        const gl = renderer.getContext();
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        renderer.dispose();
      }
    },
  };
}

// Share one WebGL context across the entire overview, including legacy areas.
export function createRoomPreviews(areas, rows = [], layouts = new Map(), inventory) {
  const canvas = document.createElement("canvas");
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const byId = new Map();
  const cache = new Map();
  try {
    for (const area of areas) {
      const layout = roomLayout(area, rows, layouts.get(area.id), inventory);
      layout.rasDiagram = inventory?.rasByArea?.get(area.id);
      const key = JSON.stringify([layout.deck, layout.height, layout.measured, layout.racks.ras, layout.rasDiagram,
        layout.racks.boxes.map(({ x, y, z, angle, box }) => [x, y, z, angle, hasLiveCrab(box), hasShell(box)]),
        layout.racks.places.map(({ frame, x, z, rotated, opposite, rail }) =>
          [frame.tiers, frame.columns, x, z, rotated, opposite, rail?.id, rail?.offsetXmm, rail?.offsetYmm, rail?.offsetZmm])]);
      if (!cache.has(key)) {
        const view = createRoomView(canvas, area, renderer, layout);
        try {
          cache.set(key, canvas.toDataURL());
        } finally {
          view.dispose();
        }
      }
      byId.set(area.id, cache.get(key));
    }
    return byId;
  } finally {
    renderer.dispose();
  }
}
