import * as THREE from 'three';
import { createShellDepth, projectionFrame } from './liveryProjection.js';
import { LAYOUTS, detectLayout, templateShader } from './teslaTemplate.js';

export const FINISH_PRESETS = {
  gloss: {
    label: '亮光清漆',
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.0,
    envMapIntensity: 1.32,
  },
  matte: {
    label: '哑光缎面',
    metalness: 0.24,
    roughness: 0.46,
    clearcoat: 0.12,
    clearcoatRoughness: 0.46,
    iridescence: 0.0,
    envMapIntensity: 0.92,
  },
  liquid: {
    label: '液态金属',
    metalness: 0.88,
    roughness: 0.17,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    iridescence: 0.0,
    envMapIntensity: 1.5,
  },
  iridescent: {
    label: '虹彩珠光',
    metalness: 0.52,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 1.0,
    iridescenceIOR: 1.75,
    iridescenceThicknessRange: [180, 520],
    envMapIntensity: 1.4,
  },
};

export const PROJECTION_MODES = {
  side: 0,
  top: 1,
  triplanar: 2,
  template: 3,
};

/**
 * Built-in procedural Canvas liveries so users immediately see crisp
 * transparent decals, racing stripes, geometric camo, and forged carbon
 * before uploading their own images.
 */
function buildCyberSideTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 768;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Diagonal motorsport aero slashes (transparent background lets base paint show through)
  const drawSlash = (x, w, color, skew = 220) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, 768);
    ctx.lineTo(x + w, 768);
    ctx.lineTo(x + w + skew, 0);
    ctx.lineTo(x + skew, 0);
    ctx.closePath();
    ctx.fill();
  };

  drawSlash(420, 260, 'rgba(12, 16, 26, 0.92)');
  drawSlash(710, 68, '#00e5ff');
  drawSlash(808, 28, '#ff2a85');
  drawSlash(860, 140, 'rgba(15, 20, 32, 0.82)');
  drawSlash(1024, 18, '#00e5ff');

  // Sleek horizontal lower accent ribbon
  const grad = ctx.createLinearGradient(120, 0, 1850, 0);
  grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
  grad.addColorStop(0.18, '#00e5ff');
  grad.addColorStop(0.65, '#ff2a85');
  grad.addColorStop(1, 'rgba(255, 42, 133, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(140, 560, 1720, 22);

  // Sharp vector racing number & typography
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 132px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText('03', 515, 490);
  ctx.font = '700 44px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.letterSpacing = '10px';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('HIGHLAND // LAB', 1050, 485);
  ctx.restore();

  return { canvas: c, aspect: c.width / c.height };
}

function buildLeMansTopTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 2048;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Classic twin Le Mans stripes down center of hood & trunk
  const cx = c.width / 2;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 128, 0, 96, 2048);
  ctx.fillRect(cx + 32, 0, 96, 2048);

  // Motorsport red outer pinstripes
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(cx - 148, 0, 12, 2048);
  ctx.fillRect(cx + 136, 0, 12, 2048);

  return { canvas: c, aspect: c.width / c.height };
}

function buildUrbanCamoTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e6e8ec';
  ctx.fillRect(0, 0, 1024, 1024);

  // Deterministic pseudo-random angular splinter camo (Jon Olsson / GT3 style)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const palette = ['#17191e', '#525864', '#9aa1ad', '#d1d5dc', '#e11d48'];
  const weights = [0.34, 0.3, 0.22, 0.1, 0.04];

  const pickColor = () => {
    const r = rand();
    let acc = 0;
    for (let i = 0; i < palette.length; i++) {
      acc += weights[i];
      if (r <= acc) return palette[i];
    }
    return palette[0];
  };

  for (let i = 0; i < 64; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const size = 90 + rand() * 210;
    const angle = rand() * Math.PI * 2;
    const sides = 3 + Math.floor(rand() * 2);
    const col = pickColor();

    // Tile across edges for seamless tri-planar wrapping
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let k = 0; k < sides; k++) {
          const a = angle + (k / sides) * Math.PI * 2 + (k % 2 ? 0.35 : 0);
          const rad = size * (k % 2 ? 0.48 : 1.0);
          const px = x + ox + Math.cos(a) * rad;
          const py = y + oy + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  return { canvas: c, aspect: 1 };
}

function buildForgedCarbonTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 1024, 1024);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const w = 18 + rand() * 58;
    const h = 10 + rand() * 28;
    const angle = rand() * Math.PI;
    const lum = Math.floor(18 + rand() * 58);
    const col = `rgb(${lum}, ${lum + 2}, ${lum + 5})`;

    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        if (x + ox < -80 || x + ox > 1104 || y + oy < -80 || y + oy > 1104) continue;
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(angle);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, -h * 0.4);
        ctx.lineTo(w * 0.45, -h * 0.5);
        ctx.lineTo(w * 0.55, h * 0.35);
        ctx.lineTo(-w * 0.38, h * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  return { canvas: c, aspect: 1 };
}

export const LIVERY_PRESETS = {
  'cyber-stripe': {
    label: '赛博拉花',
    projection: 'side',
    baseColor: '#e8ecf2',
    finish: 'gloss',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    opacity: 1.0,
    repeat: false,
    build: buildCyberSideTexture,
  },
  'lemans-stripes': {
    label: '勒芒条纹',
    projection: 'top',
    baseColor: '#122952',
    finish: 'gloss',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    opacity: 1.0,
    repeat: false,
    build: buildLeMansTopTexture,
  },
  'urban-camo': {
    label: '几何迷彩',
    projection: 'triplanar',
    baseColor: '#cfd5dc',
    finish: 'matte',
    scale: 1.25,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    opacity: 1.0,
    repeat: true,
    build: buildUrbanCamoTexture,
  },
  'forged-carbon': {
    label: '锻造碳纤',
    projection: 'triplanar',
    baseColor: '#181a1f',
    finish: 'gloss',
    scale: 2.2,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    opacity: 1.0,
    repeat: true,
    build: buildForgedCarbonTexture,
  },
};

function makeEmptyTexture() {
  const data = new Uint8Array([0, 0, 0, 0]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a live-updatable MeshPhysicalMaterial + controller for custom liveries & user uploads.
 * Projects artwork using canonical local-space coordinates (independent of messy Sketchfab UVs):
 * - Mode 0 (side): side-profile orthogonal projection with automatic left/right mirroring
 * - Mode 1 (top): hood decal or full-length racing stripes
 * - Mode 2 (triplanar): three-axis tiling across exposed bodywork
 * - Mode 3 (template): approximate Tesla Paint Shop panel layout
 */
export function createCustomLiveryController(onChange = () => {}) {
  const emptyTex = makeEmptyTexture();
  const shell = createShellDepth();
  let currentTex = null;

  const state = {
    presetId: 'cyber-stripe',
    customFileName: null,
    vehicle: 'model-3',
    side: 0,
    layout: 0,
    projection: 'side',
    baseColor: '#e8ecf2',
    finish: 'gloss',
    scale: 1.0,
    offsetX: 0.0,
    offsetY: 0.0,
    rotation: 0.0, // degrees
    opacity: 1.0,
    repeat: false,
    aspect: 2.66,
  };

  const uniforms = {
    uDecalSide: { value: 0 },
    uLayout: { value: 0 },
    uShellDepth: { value: shell.texture },
    uPanel: { value: new THREE.Vector4() },
    uFrame: { value: new THREE.Vector3() },
    uRacing: { value: false },
    uLiveryMap: { value: emptyTex },
    uHasMap: { value: 0.0 },
    uProjMode: { value: 0 },
    uScale: { value: 1.0 },
    uOffset: { value: new THREE.Vector2(0, 0) },
    uRotation: { value: 0.0 },
    uOpacity: { value: 1.0 },
    uRepeat: { value: 0.0 },
    uAspect: { value: 2.66 },
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(state.baseColor),
    ...FINISH_PRESETS.gloss,
  });

  mat.customProgramCacheKey = () => 'tesla-custom-livery-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCarLocalPos;
        varying vec3 vCarLocalNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCarLocalPos = position;
        vCarLocalNormal = normalize(normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uDecalSide;
        uniform sampler2D uShellDepth;
        uniform vec4 uPanel; // belt height, outer width, hood centre Z and minimum height
        uniform vec3 uFrame; // projection centre and fitted image height
        uniform bool uRacing;
        uniform sampler2D uLiveryMap;
        uniform float uHasMap;
        uniform float uProjMode;
        uniform float uScale;
        uniform vec2 uOffset;
        uniform float uRotation;
        uniform float uOpacity;
        uniform float uRepeat;
        uniform float uAspect;
        varying vec3 vCarLocalPos;
        varying vec3 vCarLocalNormal;

        ${templateShader}

        // Atlas camera depth runs from 3 to -3 metres relative to the model centre.
        float visiblePaint(vec2 tileCenter, vec2 plane, float distanceOut) {
          vec2 uv = tileCenter + plane / vec2(10.0, 5.0);
          float first = 3.0 - texture2D(uShellDepth, uv).r * 6.0;
          return 1.0 - smoothstep(0.010, 0.024, first - distanceOut);
        }

        vec2 liveryUv(vec2 delta) {
          float c = cos(uRotation);
          float s = sin(uRotation);
          vec2 uv = mat2(c, -s, s, c) * delta / uScale;
          return uv / vec2(uAspect, 1.0) + 0.5;
        }

        vec4 sampleLivery(vec2 delta) {
          vec2 uv = liveryUv(delta);
          vec4 col = texture2D(uLiveryMap, uv);
          if (uRepeat < 0.5) {
            vec2 edge = min(uv, 1.0 - uv);
            vec2 fade = smoothstep(vec2(0.0), max(fwidth(uv), vec2(0.0001)), edge);
            col.a *= fade.x * fade.y;
          }
          return col;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uHasMap > 0.5) {
          vec3 n = normalize(vCarLocalNormal);
          vec3 p = vCarLocalPos;
          float side = p.x < 0.0 ? -1.0 : 1.0;
          float end = p.z < 0.0 ? -1.0 : 1.0;
          vec3 q = p - vec3(0.0, 0.8, 0.0);
          float sideDepth = visiblePaint(vec2(0.5 + 0.25 * side, 0.75),
                                         vec2(-side * p.z, q.y), abs(p.x));
          float topDepth = visiblePaint(vec2(0.25, 0.25), p.zx, q.y);
          // The supplied meshes share paint with the black B-pillar trim.
          bool pillar = p.y > uPanel.x + 0.07 && p.y < uPanel.x + 0.45
                     && p.z > 0.0 && p.z < 0.50 && abs(p.x) < 0.88;
          bool interior = abs(p.x) < 0.67 && p.z > -1.15 && p.z < 1.42
                       && p.y > uPanel.x - 0.09;
          if (pillar || interior) diffuseColor.rgb = vec3(0.012);
          vec4 liverySample;

          if (uProjMode < 0.5) {
            // The two doors share a physical anchor. Only the artwork's reading
            // direction changes across the car, never the anchor or the offsets.
            vec2 delta = (p.zy - uFrame.xy) * vec2(-side, 1.0);
            liverySample = sampleLivery(delta / uFrame.z);
            if (side * uDecalSide < 0.0) liverySample.a = 0.0;
            float outer = smoothstep(uPanel.y - 0.23, uPanel.y - 0.16, abs(p.x))
                        * (1.0 - smoothstep(uPanel.y, uPanel.y + 0.015, abs(p.x)));
            float belt = uPanel.x + 0.045 * p.z;
            float belowWindows = 1.0 - smoothstep(belt - 0.015, belt, p.y);
            liverySample.a *= sideDepth * outer * belowWindows * smoothstep(0.32, 0.64, side * n.x);
          } else if (uProjMode < 1.5) {
            // Upright from the front of the car. Only the racing preset runs
            // over the whole length, including the rear deck.
            vec2 delta = (p.xz - uFrame.xy) * vec2(-1.0, 1.0);
            liverySample = sampleLivery(delta / uFrame.z);
            float hood = (1.0 - smoothstep(0.49, 0.52, abs(p.z - uPanel.z)))
                       * (1.0 - smoothstep(0.61, 0.67, abs(p.x)));
            liverySample.a *= topDepth * smoothstep(0.45, 0.72, n.y)
                            * smoothstep(uPanel.w, uPanel.w + 0.04, p.y)
                            * (uRacing ? 1.0 : hood);
          } else {
            float endDepth = visiblePaint(vec2(0.75 + 0.125 * end, 0.25),
                                          vec2(end * p.x, q.y), abs(p.z));
            float shell = max(max(sideDepth, topDepth), endDepth);
            if (uProjMode > 2.5) {
              vec2 uv = templatePixel(p, n) / 512.0;
              // Adjacent islands must not bleed together at sharp UV seams.
              liverySample = textureLod(uLiveryMap, vec2(uv.x, 1.0-uv.y), 0.0);
              liverySample.a *= shell;
            } else {
              vec3 w = pow(abs(n), vec3(4.0));
              w /= max(0.0001, w.x + w.y + w.z);
              vec4 cx = sampleLivery(vec2(-side * p.z, q.y) / 1.75 - uOffset);
              vec4 cy = sampleLivery(vec2(-p.x, p.z) / 1.75 - uOffset);
              vec4 cz = sampleLivery(vec2(end * p.x, q.y) / 1.75 - uOffset);
              vec3 contrib = w * vec3(cx.a, cy.a, cz.a);
              float alpha = dot(contrib, vec3(1.0));
              vec3 rgb = (cx.rgb * contrib.x + cy.rgb * contrib.y + cz.rgb * contrib.z);
              liverySample = vec4(rgb / max(alpha, 0.0001), alpha * shell);
            }
          }

          float blendAlpha = (pillar || interior) ? 0.0 : clamp(liverySample.a * uOpacity, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, liverySample.rgb, blendAlpha);
        }`
      );
  };

  function setTexture(tex, aspect) {
    if (currentTex && currentTex !== emptyTex) {
      currentTex.dispose();
    }
    currentTex = tex;
    if (tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      uniforms.uLiveryMap.value = tex;
      uniforms.uHasMap.value = 1.0;
      state.aspect = aspect || 1;
      uniforms.uAspect.value = state.aspect;
    } else {
      uniforms.uLiveryMap.value = emptyTex;
      uniforms.uHasMap.value = 0.0;
    }
  }

  function syncFrame() {
    const { panel, center, imageHeight, racing } = projectionFrame(state.vehicle, state);
    uniforms.uPanel.value.set(panel.belt, panel.maxX, panel.hoodZ, panel.hoodY);
    uniforms.uFrame.value.set(...center, imageHeight);
    uniforms.uRacing.value = racing;
    uniforms.uLayout.value = state.layout;
    uniforms.uDecalSide.value = state.side;
    const mismatch = state.projection === 'template' && LAYOUTS[state.layout].vehicle !== state.vehicle;
    uniforms.uHasMap.value = currentTex && !mismatch ? 1 : 0;
  }

  function setVehicle(renderer, template) {
    state.vehicle = template.id;
    if (state.projection !== 'template' || !state.customFileName) {
      state.layout = LAYOUTS.findIndex(item => item.vehicle === state.vehicle);
    }
    shell.render(renderer, template.root);
    syncFrame();
  }

  function syncUniforms() {
    syncFrame();
    const wrap = state.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (currentTex && currentTex.wrapS !== wrap) {
      currentTex.wrapS = currentTex.wrapT = wrap;
      currentTex.needsUpdate = true;
    }
    uniforms.uProjMode.value = PROJECTION_MODES[state.projection] ?? 0;
    uniforms.uScale.value = state.scale;
    uniforms.uOffset.value.set(state.offsetX, state.offsetY);
    uniforms.uRotation.value = THREE.MathUtils.degToRad(state.rotation);
    uniforms.uOpacity.value = state.opacity;
    uniforms.uRepeat.value = state.repeat ? 1.0 : 0.0;

    mat.color.set(state.baseColor);
    const finishCfg = FINISH_PRESETS[state.finish] || FINISH_PRESETS.gloss;
    mat.metalness = finishCfg.metalness;
    mat.roughness = finishCfg.roughness;
    mat.clearcoat = finishCfg.clearcoat;
    mat.clearcoatRoughness = finishCfg.clearcoatRoughness;
    mat.iridescence = finishCfg.iridescence ?? 0;
    if (finishCfg.iridescenceIOR) mat.iridescenceIOR = finishCfg.iridescenceIOR;
    if (finishCfg.iridescenceThicknessRange) {
      mat.iridescenceThicknessRange = finishCfg.iridescenceThicknessRange;
    }
    mat.envMapIntensity = finishCfg.envMapIntensity;
    onChange({ ...state });
  }

  function applyPreset(presetId) {
    const preset = LIVERY_PRESETS[presetId];
    if (!preset) return;
    const { canvas, aspect } = preset.build();
    const tex = new THREE.CanvasTexture(canvas);
    state.presetId = presetId;
    state.customFileName = null;
    state.projection = preset.projection;
    state.side = 0;
    state.baseColor = preset.baseColor;
    state.finish = preset.finish;
    state.scale = preset.scale;
    state.offsetX = preset.offsetX;
    state.offsetY = preset.offsetY;
    state.rotation = preset.rotation;
    state.opacity = preset.opacity;
    state.repeat = preset.repeat;
    setTexture(tex, aspect);
    syncUniforms();
  }

  async function loadUserFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('图片解码失败，请上传 PNG / JPG / WebP / SVG 格式'));
        el.src = url;
      });
      const tex = new THREE.Texture(img);
      tex.needsUpdate = true;
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      const wasPreset = Boolean(state.presetId);
      const detected = file.type === 'image/png' ? detectLayout(img) : -1;
      const replacingTemplate = state.projection === 'template' && state.customFileName;
      state.presetId = null;
      state.customFileName = file.name;
      if (detected >= 0) {
        state.layout = detected;
        state.projection = 'template';
      } else if (state.projection === 'template' && (replacingTemplate || w !== h || file.type !== 'image/png')) {
        state.projection = 'side';
      } else if (state.projection === 'triplanar' && wasPreset) {
        state.projection = 'side';
      }
      state.repeat = state.projection === 'triplanar' && state.repeat;
      state.scale = 1.0;
      state.offsetX = 0.0;
      state.offsetY = 0.0;
      state.rotation = 0.0;
      state.opacity = 1.0;
      setTexture(tex, w / Math.max(1, h));
      syncUniforms();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function clearImage() {
    state.presetId = null;
    state.customFileName = null;
    setTexture(null, 1);
    syncUniforms();
  }

  function update(patch) {
    Object.assign(state, patch);
    syncUniforms();
  }

  function resetTransform() {
    state.scale = 1.0;
    state.offsetX = 0.0;
    state.offsetY = 0.0;
    state.rotation = 0.0;
    state.opacity = 1.0;
    syncUniforms();
  }

  applyPreset('cyber-stripe');

  return {
    material: mat,
    shellDepth: shell.texture,
    setVehicle,
    getState: () => ({ ...state }),
    applyPreset,
    loadUserFile,
    clearImage,
    update,
    resetTransform,
  };
}
