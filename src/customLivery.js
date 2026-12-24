import * as THREE from 'three';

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
 * - Mode 1 (top): top-down projection across hood, roof pillars & rear deck
 * - Mode 2 (triplanar): smooth 3-axis seamless projection across the entire vehicle
 */
export function createCustomLiveryController(onChange = () => {}) {
  const emptyTex = makeEmptyTexture();
  let currentTex = null;

  const state = {
    presetId: 'cyber-stripe',
    customFileName: null,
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

  mat.customProgramCacheKey = () => 'tesla-custom-livery-v1';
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

        vec2 liveryTransformUv(vec2 baseUv, float regionAspect) {
          vec2 uv = baseUv - 0.5 - uOffset;
          float c = cos(uRotation);
          float s = sin(uRotation);
          // Rotate in metric-square space so non-square logos stay distortion-free
          uv.x *= regionAspect;
          uv = mat2(c, -s, s, c) * uv;
          uv /= max(0.08, uScale);
          uv.x /= max(0.08, uAspect);
          return uv + 0.5;
        }

        vec4 sampleLiveryClamped(vec2 uv) {
          if (uRepeat > 0.5) {
            return texture2D(uLiveryMap, fract(uv));
          }
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
            return vec4(0.0);
          }
          // Soft 1.5% anti-aliased border feather to avoid hard edge artifacts
          float edge = smoothstep(0.0, 0.012, uv.x) * smoothstep(0.0, 0.012, 1.0 - uv.x)
                     * smoothstep(0.0, 0.012, uv.y) * smoothstep(0.0, 0.012, 1.0 - uv.y);
          vec4 col = texture2D(uLiveryMap, uv);
          col.a *= edge;
          return col;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uHasMap > 0.5) {
          vec3 n = normalize(vCarLocalNormal);
          vec3 an = abs(n);
          vec4 liverySample = vec4(0.0);

          if (uProjMode < 0.5) {
            // Mode 0: Side profile projection (text & graphics read left-to-right on BOTH doors!)
            // Canonical Highland spans z in [-2.36, 2.36] (front = -Z), y in [0.0, 1.44]
            float sideMask = smoothstep(0.30, 0.62, an.x);
            float u = n.x >= 0.0
              ? (2.36 - vCarLocalPos.z) / 4.72
              : (vCarLocalPos.z + 2.36) / 4.72;
            float v = (vCarLocalPos.y - 0.10) / 1.18;
            vec2 uv = liveryTransformUv(vec2(u, v), 4.72 / 1.18);
            liverySample = sampleLiveryClamped(uv);
            liverySample.a *= sideMask;
          } else if (uProjMode < 1.5) {
            // Mode 1: Top projection (hood, roof edges, rear deck)
            float topMask = smoothstep(0.35, 0.68, n.y);
            float u = (vCarLocalPos.x + 0.94) / 1.88;
            float v = (-vCarLocalPos.z + 2.36) / 4.72;
            vec2 uv = liveryTransformUv(vec2(u, v), 1.88 / 4.72);
            liverySample = sampleLiveryClamped(uv);
            liverySample.a *= topMask;
          } else {
            // Mode 2: Full-body Tri-planar seamless projection
            vec3 w = pow(an, vec3(4.0));
            w /= max(0.0001, w.x + w.y + w.z);
            float tileUnit = 1.75;
            vec2 uvX = liveryTransformUv(vec2(vCarLocalPos.z, vCarLocalPos.y) / tileUnit + 0.5, 1.0);
            vec2 uvY = liveryTransformUv(vec2(vCarLocalPos.x, -vCarLocalPos.z) / tileUnit + 0.5, 1.0);
            vec2 uvZ = liveryTransformUv(vec2(vCarLocalPos.x, vCarLocalPos.y) / tileUnit + 0.5, 1.0);
            vec4 cX = sampleLiveryClamped(uvX);
            vec4 cY = sampleLiveryClamped(uvY);
            vec4 cZ = sampleLiveryClamped(uvZ);
            liverySample = cX * w.x + cY * w.y + cZ * w.z;
          }

          float blendAlpha = clamp(liverySample.a * uOpacity, 0.0, 1.0);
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
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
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

  function syncUniforms() {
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
      state.presetId = null;
      state.customFileName = file.name;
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

  // Initialize with the sleek Cyber Stripe side livery so the 16th car shines out of the box
  applyPreset('cyber-stripe');

  return {
    material: mat,
    getState: () => ({ ...state }),
    applyPreset,
    loadUserFile,
    clearImage,
    update,
    resetTransform,
  };
}
