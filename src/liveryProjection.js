import * as THREE from 'three';

// Measurements in the baked model coordinates (metres, nose towards -Z).
// maxX excludes mirrors. doorY is the usable panel centre below the handles.
const PANELS = {
  'model-3': { doorY: 0.54, doorZ: -0.47, height: 0.50, belt: 0.89, maxX: 0.94, hoodZ: -1.73, hoodY: 0.58 },
  'model-y': { doorY: 0.66, doorZ: -0.44, height: 0.60, belt: 1.07, maxX: 0.98, hoodZ: -1.74, hoodY: 0.76 },
};

export function projectionFrame(vehicleId, state) {
  const panel = PANELS[vehicleId];
  const { aspect, presetId, projection, offsetX, offsetY } = state;
  const side = projection === 'side';
  const stripe = side && presetId === 'cyber-stripe';
  const racing = !side && presetId === 'lemans-stripes';
  // Move wide artwork towards the centre between the wheel arches.
  const height = Math.min(panel.height, 1.88 / aspect);
  const wide = THREE.MathUtils.smoothstep(height * aspect, 0.82, 1.88);
  const doorZ = stripe ? -0.05 : THREE.MathUtils.lerp(panel.doorZ, -0.05, wide);
  const anchor = side ? [doorZ, panel.doorY] : [0, racing ? 0 : panel.hoodZ];
  const span = side ? [vehicleId === 'model-y' ? 4.794 : 4.72, 1.2] : [-1.88, racing ? 4.8 : 1.2];
  const center = [anchor[0] + offsetX * span[0], anchor[1] + offsetY * span[1]];
  const imageHeight = side
    ? (stripe ? panel.height * 1.6 : height)
    : (racing ? 5.0 : Math.min(0.75, 1.18 / aspect));
  return { panel, center, imageHeight, racing, anchor, span };
}

// Invert the same projection used for rendering. Reject non-panel hits instead
// of projecting through the first surface onto the paint behind it.
export function placementAt(state, p, n) {
  if (!state.customFileName || state.repeat || !['side', 'top'].includes(state.projection)) return null;
  const panel = PANELS[state.vehicle];
  const x = Math.abs(p.x);
  const hood = Math.abs(p.z - panel.hoodZ) < 0.48 && x < 0.60 && n.y > 0.60 && p.y > panel.hoodY;
  const side = x > panel.maxX - 0.16 && x < panel.maxX && n.x * Math.sign(p.x) > 0.55
    && p.y < panel.belt + 0.045 * p.z - 0.015 && p.y > 0.18;
  if (!hood && !side) return null;
  const projection = hood ? 'top' : 'side';
  const { anchor, span } = projectionFrame(state.vehicle, { ...state, projection });
  const offsetX = ((hood ? p.x : p.z) - anchor[0]) / span[0];
  const offsetY = ((hood ? p.z : p.y) - anchor[1]) / span[1];
  return { projection, offsetX, offsetY, side: side && state.side ? Math.sign(p.x) : state.side };
}

// One depth atlas per active model. All parts, including glass, occlude the
// paint behind them. Five orthographic views share the same 4.9 mm texel size.
// Bottom row: top, front, rear. Top row: -X and +X sides.
export function createShellDepth() {
  const target = new THREE.WebGLRenderTarget(2048, 1024, {
    depthTexture: new THREE.DepthTexture(2048, 1024),
    format: THREE.RedFormat,
  });
  const scene = new THREE.Scene();
  scene.overrideMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const center = new THREE.Vector3(0, 0.8, 0);
  function render(renderer, root) {
    const oldTarget = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    const shell = root.clone(true);
    scene.add(shell);
    function view(x, y, width, dx, dy, dz) {
      const half = width === 1024 ? 2.5 : 1.25;
      const camera = new THREE.OrthographicCamera(-half, half, 1.25, -1.25, 0.1, 6.1);
      camera.position.set(dx, dy, dz).multiplyScalar(3.1).add(center);
      if (dy) camera.up.set(1, 0, 0);
      camera.lookAt(center);
      target.viewport.set(x, y, width, 512);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    }
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.clearDepth();
      view(0, 512, 1024, -1, 0, 0);
      view(1024, 512, 1024, 1, 0, 0);
      view(0, 0, 1024, 0, 1, 0);
      view(1024, 0, 512, 0, 0, -1);
      view(1536, 0, 512, 0, 0, 1);
    } finally {
      renderer.setRenderTarget(oldTarget);
      renderer.autoClear = autoClear;
      scene.remove(shell);
    }
  }
  return { render, texture: target.depthTexture };
}
