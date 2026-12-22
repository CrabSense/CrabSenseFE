import * as T from "three";

// Reuse the room's WebGL context. The live picture comes from the physical
// lens transform, independently of the orbit view, zoom and window size.
export function railFeed(renderer, scene, head, output, hide) {
  const { width, height } = output;
  const lens = new T.PerspectiveCamera(34, width / height, .01, 2.65);
  const target = new T.WebGLRenderTarget(width, height, { colorSpace: T.SRGBColorSpace });
  const pixels = new Uint8Array(width * height * 4);
  const ctx = output.getContext("2d");
  const frame = ctx.createImageData(width, height);
  const masks = hide.filter(Boolean);

  function draw() {
    head.eye.getWorldPosition(lens.position);
    head.eye.getWorldQuaternion(lens.quaternion);
    const previous = renderer.getRenderTarget();
    const visible = masks.map(m => m.visible);
    const shadows = renderer.shadowMap.needsUpdate;
    try {
      // Keep the rail, lids and translucent panels in the overview only.
      masks.forEach(m => { m.visible = false; });
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, lens);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.needsUpdate = shadows;
      masks.forEach((m, i) => { m.visible = visible[i]; });
    }
    const stride = width * 4;
    for (let y = 0; y < height; y++) {
      frame.data.set(pixels.subarray(y * stride, (y + 1) * stride), (height - y - 1) * stride);
    }
    ctx.putImageData(frame, 0, 0);
  }

  return { draw, dispose: () => target.dispose() };
}
