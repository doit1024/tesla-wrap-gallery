import { createShowroom } from './showroom.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { WRAPS, createWrapMaterial } from './wraps.js';
import { createAutomotiveStudioEnv } from './studioEnv.js';
import { BokehDoFPass, createOpticalCompositePass } from './postprocessing.js';
import { loadVehicleModel } from './vehicleLoader.js';
import { createCustomLiveryController } from './customLivery.js';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Critically damped spring (omega = 15): crisp, weighty, zero-overshoot settle
function stepSpring(pos, vel, target, dt) {
  const omega = 15;
  const diff = pos - target;
  const temp = vel + omega * diff;
  const exp = Math.exp(-omega * dt);
  return {
    position: target + (diff + temp * dt) * exp,
    velocity: (vel - omega * temp * dt) * exp,
  };
}

// Smooth transition curve from vertical rolling carousel to 3D isometric grid
function computeSlotLayout({
  mix,
  gridX,
  gridY,
  relative,
  gridRelative = relative,
  spacing,
  focusHeight = 5.4,
}) {
  if (mix === 0) {
    return { x: 0, y: -relative * spacing, scale: 1, grid: 0 };
  }
  const sx = smoothstep(0.02, 0.46, mix);
  const sy = smoothstep(0.46, 1.0, mix);
  const expandedSpacing = spacing + 1.4 * Math.sin(Math.PI * mix);
  let y = -gridRelative * expandedSpacing;
  if (mix < 0.16 && Math.abs(gridRelative - relative) > 0.5) {
    y =
      -relative * expandedSpacing -
      Math.sign(relative) * (focusHeight + 2 * spacing) * smoothstep(0, 0.16, mix);
  }
  return {
    x: gridX * sx,
    y: y * (1 - sy) + gridY * sy,
    scale: 1,
    grid: mix,
  };
}

const wrapIndex = (i, len) => ((i % len) + len) % len;
const shortestDelta = (i, cur, len) => i - cur - Math.round((i - cur) / len) * len;

/**
 * Build a soft contact shadow texture via offscreen Canvas (no expensive real-time ShadowMap).
 */
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.filter = 'blur(10px)';
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.roundRect(28, 28, 200, 72, 28);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

export async function initTeslaGallery(
  canvas,
  {
    onActiveChange,
    onGridChange,
    onStudioChange,
    onVehicleChange,
    onStudioTap,
    initialId,
    initialVehicle = 'model-3',
  }
) {
  let activeVehicleId = initialVehicle === 'model-y' ? 'model-y' : 'model-3';
  const initialTemplate = await loadVehicleModel(activeVehicleId);
  let carBottomY = initialTemplate.bottomOffsetY;

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const isCompact = matchMedia('(max-width: 760px)').matches;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;

  // Scene & Automotive Studio Environment
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fafafa');
  scene.environment = createAutomotiveStudioEnv(renderer);
  scene.environmentIntensity = 0.92;

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 600);

  // Studio 3-point lighting rig (complementing the softbox PMREM)
  scene.add(new THREE.HemisphereLight('#f6f8fc', '#5c6068', 0.85));

  const keyLight = new THREE.DirectionalLight('#fff6ee', 1.85);
  keyLight.position.set(-4.5, 9.5, -8.5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#eef4ff', 0.75);
  fillLight.position.set(6.5, 4.5, -6.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#dcebff', 0.75);
  rimLight.position.set(5.5, 6.0, 8.5);
  scene.add(rimLight);

  // Post-processing pipeline (Render -> Physical Bokeh DoF -> ACES Output -> Optical Dispersion + Pure #fafafa + Shadows)
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { samples: 2 })
  );
  composer.addPass(new RenderPass(scene, camera));

  const dofPass = new BokehDoFPass(scene, camera);
  dofPass.uniforms.fStop.value = 5.6;
  composer.addPass(dofPass);
  composer.addPass(new OutputPass());

  const compositePass = createOpticalCompositePass();
  composer.addPass(compositePass);

  // Build 20 car containers (19 wrap presets + 1 live custom livery studio car)
  // sharing all underlying BufferGeometries, swapping ONLY `exterior_paint`!
  const wraps = WRAPS;
  let customLiveryReady = false;
  const customLivery = createCustomLiveryController(() => {
    if (customLiveryReady) requestRender();
  });
  const stage = createShowroom(renderer, scene, customLivery);
  const wrapMaterials = wraps.map((w) =>
    w.isCustom ? customLivery.material : createWrapMaterial(w)
  );

  const cars = wraps.map((wrap, index) => {
    const outer = new THREE.Group();
    outer.userData.index = index;
    const pivot = new THREE.Group();
    // Rotate so length is along X and front faces LEFT (matching muni.gallery's hero orientation)
    pivot.rotation.y = -Math.PI / 2;
    outer.add(pivot);
    outer.userData.pivot = pivot;
    outer.visible = false;
    scene.add(outer);
    return outer;
  });

  // Offscreen instanced contact shadows (ultra-fast, smooth fade in both focus & grid views)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const shadowInstanced = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    shadowMat,
    wraps.length
  );
  shadowInstanced.frustumCulled = false;

  const shadowScene = new THREE.Scene();
  shadowScene.add(shadowInstanced);

  const shadowTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  compositePass.uniforms.tShadow.value = shadowTarget.texture;

  const shadowDummy = new THREE.Object3D();
  const shadowRotX = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    Math.PI / 2
  );

  let shadowScaleX = 5.3;
  let shadowScaleZ = 2.4;

  function mountVehicleTemplate(template) {
    customLivery.setVehicle(renderer, template);
    stage.mount(template);
    carBottomY = template.bottomOffsetY;
    shadowScaleX = Math.max(template.size.z, template.size.x) * 1.12;
    shadowScaleZ = Math.min(template.size.z, template.size.x) * 1.16;

    for (let index = 0; index < cars.length; index++) {
      const outer = cars[index];
      const pivot = outer.userData.pivot;
      pivot.clear();

      const cloned = template.root.clone(true);
      cloned.position.set(-template.center.x, -template.center.y, -template.center.z);
      pivot.add(cloned);

      const paintMat = wrapMaterials[index];
      cloned.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.carIndex = index;
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) =>
            m?.name === 'exterior_paint' ? paintMat : m
          );
        } else if (obj.material?.name === 'exterior_paint') {
          obj.material = paintMat;
        }
      });
    }
  }

  mountVehicleTemplate(initialTemplate);

  // Gallery state
  const CUSTOM_INDEX = wraps.findIndex((w) => w.isCustom);
  const PRESET_COUNT = CUSTOM_INDEX >= 0 ? CUSTOM_INDEX : wraps.length;

  const initIsCustom = initialId === wraps[CUSTOM_INDEX]?.id;
  const startIdx = initIsCustom
    ? 0
    : Math.max(
        0,
        wraps.slice(0, PRESET_COUNT).findIndex((w) => w.id === initialId)
      );
  let activePos = startIdx;
  let targetPos = startIdx;
  let velocity = 0;

  // Interactive 360-degree horizontal orbit yaw & optional inspection pitch in Focus View
  const DEFAULT_HERO_YAW = 0.34;
  const DEFAULT_HERO_PITCH = -0.14;
  let orbitYaw = DEFAULT_HERO_YAW;
  let targetOrbitYaw = DEFAULT_HERO_YAW;
  let orbitPitch = DEFAULT_HERO_PITCH;
  let targetOrbitPitch = DEFAULT_HERO_PITCH;

  // Immersive solo Custom Studio state (hides all other cars, enables full 3D orbit + zoom)
  let isStudioMode = initIsCustom;
  let studioMix = initIsCustom ? 1 : 0;
  let targetStudioMix = initIsCustom ? 1 : 0;
  let studioZoom = 1.0;
  let targetStudioZoom = 1.0;
  let studioDrawerOpen = initIsCustom;

  // Layout parameters (computed responsively in handleResize)
  let spacing = 2.05;
  let focusHeight = 5.4;
  let gridHeight = 20;
  let cols = 5;
  let rows = 3;

  // Grid transition state
  let gridMix = 0;
  let targetGridMix = 0;
  let isGridMode = false;
  let gridAnchor = startIdx;

  // Hover & Category highlight state
  let hoveredIndex = -1;
  let activeCategory = 'all';
  const hoverWeights = new Float32Array(wraps.length);

  // Animation loop state (strict on-demand rendering — zero idle GPU usage!)
  let rafId = 0;
  let lastTime = 0;
  let paused = false;
  let drag = null;
  let lastReportedIdx = -1;
  let reportTimer = 0;
  let wheelSnapTimer = 0;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function updateLayoutAndTransforms() {
    const roundedTarget = isStudioMode
      ? CUSTOM_INDEX
      : wrapIndex(Math.round(targetPos), PRESET_COUNT);
    const centerSlot = Math.min(
      wraps.length - 1,
      Math.floor((rows - 1) / 2) * cols + Math.floor(cols / 2)
    );

    const slotFor = (i) => {
      const slot = wrapIndex(i - gridAnchor + centerSlot, wraps.length);
      const row = Math.floor(slot / cols);
      const col = slot % cols;
      const itemsInRow = Math.min(cols, wraps.length - row * cols);
      return {
        slot,
        x: ((itemsInRow - 1) / 2 - col) * 5.85,
        y: ((rows - 1) / 2 - row) * 3.15 - gridHeight * 0.012,
      };
    };

    const activeSlot = slotFor(roundedTarget);
    // In immersive solo studio mode, gently offset the solo car toward screen-left (+X)
    // when the right-hand studio drawer is open on desktop so it feels balanced and centered.
    const soloOffsetX =
      studioDrawerOpen && canvas.clientWidth > 960 ? 0.62 * studioMix * (1 - gridMix) : 0;

    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const isCustomCar = i === CUSTOM_INDEX;
      const slotInfo = slotFor(i);

      // Hide all non-custom cars cleanly in Immersive Studio Mode;
      // hide the custom car in normal Focus Carousel (it lives in Solo Studio & 4x4 Grid).
      if (isCustomCar) {
        const enteringOrInStudio = isStudioMode || studioMix > 0.001;
        const customVisible = enteringOrInStudio ? gridMix > 0.001 || studioMix > 0.001 : gridMix > 0.16;
        car.visible = customVisible;
        if (!customVisible) {
          shadowDummy.scale.setScalar(0);
          shadowDummy.updateMatrix();
          shadowInstanced.setMatrixAt(i, shadowDummy.matrix);
          continue;
        }

        const hover = hoverWeights[i] * gridMix;
        const gridRotX = -0.50 - 0.03 * hover;
        const gridRotY = 0.52 - 0.09 * hover;
        const gridRotZ = 0.09;

        if (enteringOrInStudio) {
          // Smooth glide between grid slot and solo studio center
          const soloScale = THREE.MathUtils.lerp(0.86, 1.0, smoothstep(0.0, 0.85, studioMix));
          const scale = THREE.MathUtils.lerp(soloScale, 1.0, gridMix) * (1 + 0.05 * hover);
          const x = THREE.MathUtils.lerp(soloOffsetX, slotInfo.x, gridMix);
          const y = THREE.MathUtils.lerp(0, slotInfo.y, gridMix);
          car.position.set(x, y, 0);
          car.rotation.set(
            THREE.MathUtils.lerp(orbitPitch, gridRotX, gridMix),
            THREE.MathUtils.lerp(orbitYaw, gridRotY, gridMix),
            THREE.MathUtils.lerp(0, gridRotZ, gridMix)
          );
          car.scale.setScalar(scale);
        } else {
          // Closing grid onto a preset car: sweep custom car cleanly off-screen away from center
          // so it NEVER passes through or overlaps the selected car at (0, 0)!
          const exitDir = slotInfo.slot < activeSlot.slot ? 1 : -1;
          const exitY = exitDir * (focusHeight + spacing * 2.2);
          const sx = smoothstep(0.02, 0.46, gridMix);
          const sy = smoothstep(0.46, 1.0, gridMix);
          const x = slotInfo.x * sx;
          const y = THREE.MathUtils.lerp(exitY, slotInfo.y, sy);
          const scale = smoothstep(0.16, 0.55, gridMix) * (1 + 0.05 * hover);
          car.position.set(x, y, 0);
          car.rotation.set(
            THREE.MathUtils.lerp(-Math.PI / 2, gridRotX, gridMix),
            gridRotY * gridMix,
            gridRotZ * gridMix
          );
          car.scale.setScalar(scale);
        }

        const s = car.scale.x;
        shadowDummy.scale.set(shadowScaleX * s, shadowScaleZ * s, 1);
        shadowDummy.position
          .set(0, (carBottomY - 0.03) * s, 0)
          .applyQuaternion(car.quaternion)
          .add(car.position);
        shadowDummy.quaternion.copy(car.quaternion).multiply(shadowRotX);
        shadowDummy.updateMatrix();
        shadowInstanced.setMatrixAt(i, shadowDummy.matrix);
        continue;
      }

      // Preset cars (0 .. PRESET_COUNT - 1)
      const rel = shortestDelta(i, activePos, PRESET_COUNT);
      const layout = computeSlotLayout({
        mix: gridMix,
        gridX: slotInfo.x,
        gridY: slotInfo.y,
        relative: rel,
        gridRelative: slotInfo.slot - activeSlot.slot + Math.round(targetPos) - activePos,
        spacing,
        focusHeight,
      });

      // In immersive studio mode (when not in grid), completely hide all other cars!
      const hiddenByStudio = gridMix < 0.001 && studioMix > 0.72;
      const isVisible = !hiddenByStudio && (gridMix > 0 || Math.abs(rel) < 1.9);
      car.visible = isVisible;

      if (!isVisible) {
        shadowDummy.scale.setScalar(0);
        shadowDummy.updateMatrix();
        shadowInstanced.setMatrixAt(i, shadowDummy.matrix);
        continue;
      }

      const matchesCat = activeCategory === 'all' || wraps[i].category === activeCategory;
      const catScale = gridMix > 0.05 && !matchesCat ? THREE.MathUtils.lerp(1, 0.84, gridMix) : 1;

      const absRel = Math.min(1, Math.abs(rel));
      const flipCurve = absRel * absRel * (3 - 2 * absRel);

      // Smoothly sweep non-custom cars out of frame vertically during studio transition
      const studioSweepY =
        gridMix < 0.01 && studioMix > 0.001
          ? (rel >= 0 ? -1 : 1) * focusHeight * 1.15 * smoothstep(0, 0.75, studioMix)
          : 0;
      car.position.set(layout.x, layout.y + studioSweepY, 0);

      const hover = hoverWeights[i] * gridMix;
      const heroWeight = 1 - smoothstep(0.05, 0.6, absRel);
      const baseFocusRotX = DEFAULT_HERO_PITCH - flipCurve * (Math.PI / 2 - 0.16);
      const focusRotX = THREE.MathUtils.lerp(baseFocusRotX, orbitPitch, heroWeight);
      const focusRotY = orbitYaw * heroWeight;
      const focusRotZ = 0;

      const gridRotX = -0.50 - 0.03 * hover;
      const gridRotY = 0.52 - 0.09 * hover;
      const gridRotZ = 0.09;

      car.rotation.set(
        THREE.MathUtils.lerp(focusRotX, gridRotX, layout.grid),
        THREE.MathUtils.lerp(focusRotY, gridRotY, layout.grid),
        THREE.MathUtils.lerp(focusRotZ, gridRotZ, layout.grid)
      );

      const studioFadeScale = gridMix < 0.01 ? 1 - 0.25 * studioMix : 1;
      const s = layout.scale * catScale * studioFadeScale * (1 + 0.05 * hover);
      car.scale.setScalar(s);

      shadowDummy.scale.set(shadowScaleX * s, shadowScaleZ * s, 1);
      shadowDummy.position
        .set(0, (carBottomY - 0.03) * s, 0)
        .applyQuaternion(car.quaternion)
        .add(car.position);
      shadowDummy.quaternion.copy(car.quaternion).multiply(shadowRotX);
      shadowDummy.updateMatrix();
      shadowInstanced.setMatrixAt(i, shadowDummy.matrix);
    }

    // Contact shadow softly present under focus/solo car AND stronger in grid view
    shadowInstanced.visible = true;
    shadowMat.opacity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.11, 0.14, studioMix),
      0.20,
      gridMix
    );
    shadowInstanced.instanceMatrix.needsUpdate = true;

    const liveIdx = isStudioMode
      ? CUSTOM_INDEX
      : wrapIndex(Math.round(activePos), PRESET_COUNT);
    if (liveIdx !== lastReportedIdx) {
      lastReportedIdx = liveIdx;
      onActiveChange?.(wraps[liveIdx], liveIdx, wraps.length);
    }
  }

  function renderFrame() {
    const soloHeight = focusHeight * (0.94 / studioZoom);
    const activeFocusHeight = THREE.MathUtils.lerp(focusHeight, soloHeight, studioMix);
    const viewHeight = THREE.MathUtils.lerp(activeFocusHeight, gridHeight, gridMix);
    camera.fov = THREE.MathUtils.lerp(24, 8, gridMix);
    camera.updateProjectionMatrix();
    camera.position.set(
      0,
      0,
      -viewHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    );
    camera.lookAt(0, 0, 0);

    dofPass.uniforms.focalLength.value = camera.getFocalLength();
    // In solo studio mode, stop down aperture slightly so the entire car stays crisp from bumper to bumper
    const focusFStop = THREE.MathUtils.lerp(isCompact ? 9 : 5.2, 11, studioMix);
    dofPass.uniforms.fStop.value = THREE.MathUtils.lerp(focusFStop, 16, gridMix);

    updateLayoutAndTransforms();

    dofPass.uniforms.focusDistance.value = -camera.position.z;
    const focusDisp = THREE.MathUtils.lerp(isCompact ? 0.0012 : 0.0032, 0.0008, studioMix);
    compositePass.uniforms.dispersionStrength.value = THREE.MathUtils.lerp(
      focusDisp,
      0.0003,
      gridMix
    );
    compositePass.uniforms.shadowStrength.value = 1.0;

    // Render offscreen contact shadows
    renderer.setRenderTarget(shadowTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(shadowScene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);

    composer.render();
  }

  function tick(now) {
    rafId = 0;
    if (paused || document.hidden) return;
    const dt = Math.min((now - (lastTime || now - 16.7)) / 1000, 0.05);
    lastTime = now;

    if (!drag || drag.axis !== 'y') {
      const next = stepSpring(activePos, velocity, targetPos, dt);
      activePos = next.position;
      velocity = next.velocity;
      if (
        reducedMotion.matches ||
        (Math.abs(targetPos - activePos) < 5e-4 && Math.abs(velocity) < 0.01)
      ) {
        activePos = targetPos;
        velocity = 0;
      }
    }

    // Smooth horizontal 360° orbit yaw & pitch damping
    const yawDiff = targetOrbitYaw - orbitYaw;
    orbitYaw = reducedMotion.matches
      ? targetOrbitYaw
      : orbitYaw + yawDiff * (1 - Math.exp(-dt * 12));
    if (Math.abs(yawDiff) < 5e-4) orbitYaw = targetOrbitYaw;

    const pitchDiff = targetOrbitPitch - orbitPitch;
    orbitPitch = reducedMotion.matches
      ? targetOrbitPitch
      : orbitPitch + pitchDiff * (1 - Math.exp(-dt * 10));
    if (Math.abs(pitchDiff) < 5e-4) orbitPitch = targetOrbitPitch;

    // Smooth focus <-> grid morph
    const gDiff = targetGridMix - gridMix;
    gridMix = reducedMotion.matches
      ? targetGridMix
      : gridMix + gDiff * (1 - Math.exp(-dt * 7.2));
    if (Math.abs(gDiff) < 5e-4) gridMix = targetGridMix;

    // Smooth carousel <-> immersive solo studio morph
    const sDiff = targetStudioMix - studioMix;
    studioMix = reducedMotion.matches
      ? targetStudioMix
      : studioMix + sDiff * (1 - Math.exp(-dt * 8.5));
    if (Math.abs(sDiff) < 5e-4) studioMix = targetStudioMix;

    // Smooth solo studio zoom damping
    const zDiff = targetStudioZoom - studioZoom;
    studioZoom = reducedMotion.matches
      ? targetStudioZoom
      : studioZoom + zDiff * (1 - Math.exp(-dt * 11));
    if (Math.abs(zDiff) < 5e-4) studioZoom = targetStudioZoom;

    // Smooth grid hover lift
    let hoverAnimating = false;
    for (let i = 0; i < hoverWeights.length; i++) {
      const targetH = i === hoveredIndex ? 1 : 0;
      const d = targetH - hoverWeights[i];
      if (reducedMotion.matches || Math.abs(d) < 0.001) {
        hoverWeights[i] = targetH;
      } else {
        hoverWeights[i] += d * (1 - Math.exp(-dt * 14));
        hoverAnimating = true;
      }
    }

    const sweeping = stage.enabled && stage.pose(now,orbitYaw,orbitPitch,studioZoom);
    if (!stage.enabled) renderFrame();

    const stillMoving = sweeping ||
      ((!drag || drag.axis !== 'y') && (activePos !== targetPos || velocity !== 0)) ||
      orbitYaw !== targetOrbitYaw ||
      orbitPitch !== targetOrbitPitch ||
      gridMix !== targetGridMix ||
      studioMix !== targetStudioMix ||
      studioZoom !== targetStudioZoom ||
      hoverAnimating;

    if (stillMoving) requestRender();
  }

  function requestRender() {
    if (!rafId && !paused && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function clearWheelSnap() {
    clearTimeout(wheelSnapTimer);
    wheelSnapTimer = 0;
  }

  function resetOrbitYawShortest() {
    const twoPi = Math.PI * 2;
    orbitYaw =
      DEFAULT_HERO_YAW +
      ((((orbitYaw - DEFAULT_HERO_YAW + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI);
    targetOrbitYaw = DEFAULT_HERO_YAW;
    targetOrbitPitch = DEFAULT_HERO_PITCH;
  }

  function setViewAngle(yaw, pitch = DEFAULT_HERO_PITCH) {
    const twoPi = Math.PI * 2;
    orbitYaw = yaw + ((((orbitYaw - yaw + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI);
    targetOrbitYaw = yaw;
    targetOrbitPitch = pitch;
    requestRender();
  }

  function goToPosition(pos, initVel = 0) {
    clearWheelSnap();
    const changingCar = Math.round(pos) !== Math.round(targetPos);
    if (Math.abs(pos - activePos) > 4 || gridMix === 1) {
      activePos = pos - Math.sign(pos - activePos) * (gridMix === 1 ? 0 : 1);
    }
    if (changingCar) resetOrbitYawShortest();
    targetPos = pos;
    velocity = initVel;
    requestRender();
  }

  function setStudio(enable) {
    clearWheelSnap();
    const next = Boolean(enable);
    if (next && isGridMode) {
      isGridMode = false;
      targetGridMix = 0;
      onGridChange?.(false);
    }
    isStudioMode = next;
    targetStudioMix = next ? 1 : 0;
    targetStudioZoom = 1.0;
    drag = null;
    hoveredIndex = -1;
    velocity = 0;
    if (next) {
      resetOrbitYawShortest();
      studioDrawerOpen = true;
    } else {
      resetOrbitYawShortest();
    }
    onStudioChange?.(isStudioMode);
    requestRender();
  }

  function setStudioDrawerOpen(open) {
    studioDrawerOpen = Boolean(open);
    requestRender();
  }

  function goToIndex(idx) {
    if (idx === CUSTOM_INDEX) {
      setStudio(true);
      return;
    }
    if (isStudioMode) setStudio(false);
    const shortestTarget = idx + Math.round((targetPos - idx) / PRESET_COUNT) * PRESET_COUNT;
    goToPosition(shortestTarget);
    if (isGridMode) setGrid(false);
  }

  function setGrid(enable) {
    clearWheelSnap();
    isGridMode = Boolean(enable);
    drag = null;
    hoveredIndex = -1;
    velocity = 0;
    targetPos = Math.round(targetPos);
    if (isGridMode && gridMix === 0) {
      gridAnchor = isStudioMode ? CUSTOM_INDEX : wrapIndex(targetPos, PRESET_COUNT);
    }
    if (isGridMode && isStudioMode) {
      isStudioMode = false;
      targetStudioMix = 0;
      targetStudioZoom = 1.0;
      onStudioChange?.(false);
    }
    if (!isGridMode) {
      resetOrbitYawShortest();
    }
    targetGridMix = isGridMode ? 1 : 0;
    onGridChange?.(isGridMode);
    requestRender();
  }

  function setCategory(cat) {
    activeCategory = cat;
    if (isStudioMode && cat !== 'custom') {
      setStudio(false);
    }
    if (cat !== 'all' && cat !== 'custom') {
      const currentWrap = wraps[wrapIndex(Math.round(targetPos), PRESET_COUNT)];
      if (currentWrap.category !== cat && !isGridMode) {
        const firstIdx = wraps.slice(0, PRESET_COUNT).findIndex((w) => w.category === cat);
        if (firstIdx !== -1) goToIndex(firstIdx);
      }
    }
    requestRender();
  }

  function handleResize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    const dpr = Math.min(devicePixelRatio, w < 700 ? 2 : 1.5, Math.sqrt(3e6 / (w * h)));
    renderer.setPixelRatio(dpr);
    composer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    shadowTarget.setSize(
      Math.min(768, Math.round(w / 2)),
      Math.min(768, Math.round(h / 2))
    );

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // Responsive framing calibrated to 2024 Model 3 Highland (~4.72m long)
    focusHeight = Math.max(5.6 / camera.aspect / 0.78, 5.5);
    spacing = focusHeight * (w < 700 ? 0.39 : 0.44);

    cols = Math.max(2, Math.min(5, Math.round(Math.sqrt((wraps.length * camera.aspect * 3.15) / 5.85))));
    rows = Math.ceil(wraps.length / cols);
    gridHeight = Math.max(rows * 3.15, (cols * 5.85) / camera.aspect) * (w < 700 ? 1.24 : 1.16);

    requestRender();
  }

  function firstHit(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointerNdc, camera);
    const visibleCars = cars.filter((c) => c.visible);
    return raycaster.intersectObjects(visibleCars, true)[0];
  }

  function pickCarAt(clientX, clientY) {
    let obj = firstHit(clientX, clientY)?.object;
    while (obj && obj.userData.carIndex === undefined) obj = obj.parent;
    return obj?.userData.carIndex ?? -1;
  }

  // Wheel:
  // - Immersive Studio Mode: smoothly zoom in / out on the solo car
  // - Focus Carousel: Digital-Crown detented continuous scrolling
  //   • First step triggers crisply at 38px (one light swipe or 1 wheel notch never bounces back)
  //   • Continuing to scroll smoothly advances 1 car per detent (~180px / 180ms cadence)
  //   • Weak decaying trackpad inertia tail (<14px & decelerating) is ignored so stops are crisp
  let wheelAccum = 0;
  let wheelActiveGesture = false;
  let wheelStepDir = 0;
  let wheelLastStepTime = 0;
  let wheelLastEventTime = 0;
  let wheelLastAbs = 0;
  let wheelUnlockTimer = 0;
  const FIRST_STEP_PX = 38;
  const CONTINUOUS_STEP_PX = 175;
  const CONTINUOUS_MIN_MS = 185;

  function resetWheelGesture() {
    clearTimeout(wheelUnlockTimer);
    wheelUnlockTimer = 0;
    wheelAccum = 0;
    wheelActiveGesture = false;
    wheelStepDir = 0;
    wheelLastAbs = 0;
  }

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || drag || isGridMode || Math.abs(gridMix - targetGridMix) > 0.08)
        return;
      if (!e.deltaX && !e.deltaY) return;
      const primary = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;

      if (isStudioMode) {
        const zoomFactor = Math.exp(-primary * 0.0012);
        targetStudioZoom = THREE.MathUtils.clamp(targetStudioZoom * zoomFactor, 0.72, 1.48);
        requestRender();
        return;
      }

      const px =
        primary * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      const absPx = Math.abs(px);
      const dir = Math.sign(px);
      if (!dir) return;

      const now = performance.now();
      const dt = now - wheelLastEventTime;
      wheelLastEventTime = now;

      // End gesture cleanly after 160ms of silence
      clearTimeout(wheelUnlockTimer);
      wheelUnlockTimer = setTimeout(resetWheelGesture, 160);

      // Pause or direction change starts a fresh responsive gesture
      if (dt > 160 || (wheelStepDir !== 0 && dir !== wheelStepDir)) {
        wheelActiveGesture = false;
        wheelAccum = 0;
      }

      const isDecayingTail = wheelActiveGesture && absPx < 14 && absPx <= wheelLastAbs + 1;
      wheelLastAbs = absPx;
      if (isDecayingTail) return;

      const isDiscreteMouse = e.deltaMode === 1 || (absPx >= 85 && dt >= 40);
      const sinceStep = now - wheelLastStepTime;

      if (!wheelActiveGesture) {
        // First detent of a gesture: low threshold so light swipes never fail to switch
        wheelAccum += px;
        if (Math.abs(wheelAccum) >= FIRST_STEP_PX) {
          const stepDir = Math.sign(wheelAccum);
          wheelActiveGesture = true;
          wheelStepDir = stepDir;
          wheelLastStepTime = now;
          wheelAccum = 0;
          goToPosition(Math.round(targetPos) + stepDir);
        }
        return;
      }

      // Already inside a continuous scroll gesture:
      // Wait for minimum readable cadence, then allow smooth continuous stepping!
      const minMs = isDiscreteMouse ? 110 : CONTINUOUS_MIN_MS;
      const stepThreshold = isDiscreteMouse ? 80 : CONTINUOUS_STEP_PX;

      if (sinceStep < minMs) {
        // Cap pre-accumulation during cooldown so heavy flicks stay rhythmic, not runaway
        wheelAccum = THREE.MathUtils.clamp(wheelAccum + px * 0.35, -stepThreshold * 0.65, stepThreshold * 0.65);
        return;
      }

      wheelAccum += px;
      if (Math.abs(wheelAccum) >= stepThreshold) {
        const stepDir = Math.sign(wheelAccum);
        wheelStepDir = stepDir;
        wheelLastStepTime = now;
        wheelAccum = 0;
        goToPosition(Math.round(targetPos) + stepDir);
      }
    },
    { passive: true }
  );

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (stage.enabled && e.key === 'Escape') return;
    if (e.key === 'Escape' && isStudioMode) {
      e.preventDefault();
      setStudio(false);
      return;
    }
    if (e.key === 'Escape' && isGridMode) {
      e.preventDefault();
      setGrid(false);
      return;
    }
    if (gridMix !== targetGridMix) return;
    if (e.target.closest('button, a, input')) return;

    if (isStudioMode) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        targetOrbitYaw += 0.45;
        requestRender();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        targetOrbitYaw -= 0.45;
        requestRender();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch - 0.16, -1.25, 0.08);
        requestRender();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch + 0.16, -1.25, 0.08);
        requestRender();
      }
      return;
    }

    if (e.key === 'Enter' && isGridMode) {
      e.preventDefault();
      setGrid(false);
    } else if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      goToPosition(targetPos + (isGridMode ? cols : 1));
    } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      goToPosition(targetPos - (isGridMode ? cols : 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (isGridMode) goToPosition(targetPos + 1);
      else {
        targetOrbitYaw += 0.55;
        requestRender();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (isGridMode) goToPosition(targetPos - 1);
      else {
        targetOrbitYaw -= 0.55;
        requestRender();
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToPosition(targetPos - wrapIndex(targetPos, PRESET_COUNT));
    } else if (e.key === 'End') {
      e.preventDefault();
      goToPosition(targetPos - wrapIndex(targetPos, PRESET_COUNT) + PRESET_COUNT - 1);
    }
  });

  // Pointer gestures:
  // - Immersive Studio Mode: free 2-axis 3D orbit (yaw + pitch)!
  // - Focus view: horizontal drag -> 360° orbit inspection; vertical drag -> switch wrap!
  // - Grid view: hover highlights car, click zooms into selected wrap
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false || drag || Math.abs(gridMix - targetGridMix) > 0.08)
      return;
    clearWheelSnap();
    canvas.setPointerCapture(e.pointerId);
    velocity = 0;
    if (!isGridMode && !isStudioMode) targetPos = activePos;
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: e.timeStamp,
      startPos: activePos,
      startYaw: targetOrbitYaw,
      startPitch: targetOrbitPitch,
      velocityY: 0,
      distance: 0,
      axis: isStudioMode ? 'orbit3d' : null,
      pxPerCar: (canvas.clientHeight * spacing) / focusHeight,
    };
  });

  function updateDrag(e) {
    if (!drag || e.pointerId !== drag.id || isGridMode) return;
    const events = e.getCoalescedEvents?.() || [];
    for (const ev of events.length ? events : [e]) {
      const dtMs = ev.timeStamp - drag.lastTime;
      if (dtMs > 0) {
        const vy = (drag.lastY - ev.clientY) / dtMs;
        drag.velocityY += (vy - drag.velocityY) * (1 - Math.exp(-dtMs / 40));
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        drag.lastTime = ev.timeStamp;
      }
    }

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.distance = Math.max(drag.distance, Math.hypot(dx, dy));

    if (drag.axis === 'orbit3d') {
      targetOrbitYaw = drag.startYaw + dx * 0.0085;
      targetOrbitPitch = THREE.MathUtils.clamp(drag.startPitch - dy * 0.0055, -1.25, 0.08);
      requestRender();
      return;
    }

    if (!drag.axis && drag.distance > 6) {
      drag.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      if (drag.axis === 'y' && Math.abs(targetOrbitYaw - DEFAULT_HERO_YAW) > 0.01) {
        resetOrbitYawShortest();
      }
    }

    if (drag.axis === 'x') {
      targetOrbitYaw = drag.startYaw + dx * 0.0085;
      requestRender();
    } else if (drag.axis === 'y') {
      activePos = drag.startPos + (drag.startY - e.clientY) / drag.pxPerCar;
      targetPos = activePos;
      requestRender();
    }
  }

  canvas.addEventListener('pointermove', (e) => updateDrag(e), { passive: true });

  // Grid hover picking
  canvas.addEventListener('pointermove', (e) => {
    if (!isGridMode || gridMix !== 1 || drag || e.pointerType === 'touch') return;
    const idx = pickCarAt(e.clientX, e.clientY);
    if (idx !== hoveredIndex) {
      hoveredIndex = idx;
      if (idx !== -1) {
        onActiveChange?.(wraps[idx], idx, wraps.length);
      } else {
        const cur = wrapIndex(Math.round(targetPos), wraps.length);
        onActiveChange?.(wraps[cur], cur, wraps.length);
      }
      requestRender();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (hoveredIndex !== -1) {
      hoveredIndex = -1;
      requestRender();
    }
  });

  function endDrag(e, canceled = false) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!canceled) updateDrag(e);
    const prev = drag;
    drag = null;

    const totalDist = Math.max(
      prev.distance,
      Math.hypot(e.clientY - prev.startY, e.clientX - prev.startX)
    );

    if (isStudioMode && !isGridMode && !canceled && totalDist < 7) {
      const hit = firstHit(e.clientX, e.clientY);
      if (hit?.object.material === customLivery.material) {
        onStudioTap?.(hit.object.worldToLocal(hit.point), hit.normal ?? hit.face.normal);
      }
    } else if (!isStudioMode && !canceled && totalDist < 7) {
      const idx = pickCarAt(e.clientX, e.clientY);
      if (idx !== -1) {
        goToIndex(idx);
      } else if (!isGridMode) {
        goToPosition(Math.round(activePos));
      }
    } else if (!isStudioMode && !isGridMode && prev.axis === 'y') {
      const releaseVel = canceled
        ? 0
        : Math.max(-4, Math.min(4, (prev.velocityY * 1000) / prev.pxPerCar)) *
          Math.exp(-Math.max(0, e.timeStamp - prev.lastTime) / 80);
      const baseIndex = Math.round(prev.startPos);
      const moved = activePos - baseIndex;
      let nextTarget;
      if (Math.abs(moved) >= 0.75) {
        // Deliberate multi-car slow drag lands cleanly where released
        nextTarget = Math.round(activePos);
      } else if (Math.abs(moved) >= 0.2 || Math.abs(releaseVel) >= 0.45) {
        // Crisp single-car flick or partial drag always commits cleanly to ±1 car
        const dir = Math.sign(Math.abs(moved) >= 0.08 ? moved : releaseVel);
        nextTarget = baseIndex + dir;
      } else {
        nextTarget = baseIndex;
      }
      goToPosition(nextTarget, releaseVel * 0.45);
    }

    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  }

  canvas.addEventListener('pointerup', (e) => endDrag(e, false));
  canvas.addEventListener('pointercancel', (e) => endDrag(e, true));
  canvas.addEventListener('lostpointercapture', () => {
    if (drag) {
      drag = null;
      if (!isGridMode) goToPosition(Math.round(activePos));
    }
  });

  // Double-click resets 360° orbit yaw, pitch & zoom back to hero 3/4 angle
  canvas.addEventListener('dblclick', () => {
    if (!isGridMode) {
      resetOrbitYawShortest();
      targetStudioZoom = 1.0;
      requestRender();
    }
  });

  // Visibility / lifecycle pause
  function pause() {
    clearWheelSnap();
    if (!drag) targetPos = Math.round(activePos);
    paused = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
  }

  function resume() {
    paused = false;
    requestRender();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else resume();
  });

  customLiveryReady = true;
  new ResizeObserver(handleResize).observe(canvas);
  handleResize();
  renderFrame();

  let vehicleSwitchSeq = 0;

  async function setVehicle(vehicleId) {
    const targetId = vehicleId === 'model-y' ? 'model-y' : 'model-3';
    if (targetId === activeVehicleId) return activeVehicleId;
    const seq = ++vehicleSwitchSeq;
    onVehicleChange?.(targetId, true);
    const template = await loadVehicleModel(targetId);
    if (seq !== vehicleSwitchSeq) return activeVehicleId;
    activeVehicleId = targetId;
    mountVehicleTemplate(template);
    requestRender();
    onVehicleChange?.(activeVehicleId, false);
    return activeVehicleId;
  }

  // Report initial wrap metadata
  const initReportIdx = isStudioMode ? CUSTOM_INDEX : startIdx;
  const initWrap = wraps[initReportIdx];
  lastReportedIdx = initReportIdx;
  onActiveChange?.(initWrap, initReportIdx, wraps.length);
  onStudioChange?.(isStudioMode);
  onVehicleChange?.(activeVehicleId, false);

  return {
    setGrid,
    setStudio,
    setStudioDrawerOpen,
    setCategory,
    setVehicle,
    goToIndex,
    setViewAngle,
    customLivery,
    showStage(enable) {
      stage.enabled=enable;
      if(enable){
        if(!isStudioMode)setStudio(true);
        targetStudioZoom=1;
        setViewAngle(.43,-.17);
      }
      requestRender();
    },
    paintStage(canvas,animate=true,fromWhite=false) {
      stage.setArtwork(canvas,animate && !reducedMotion.matches,fromWhite);
      requestRender();
    },
    photograph(opts) {
      const idx = isStudioMode ? CUSTOM_INDEX : wrapIndex(Math.round(activePos), PRESET_COUNT);
      const material = stage.enabled ? undefined : wrapMaterials[idx];
      try { return stage.capture({ ...opts, material }); }
      finally { requestRender(); }
    },
    pause,
    resume,
    getGrid: () => isGridMode,
    getStudio: () => isStudioMode,
    getVehicle: () => activeVehicleId,
  };
}
