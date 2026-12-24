import * as THREE from 'three';

export const CATEGORY_LABELS = {
  oem: '原厂车漆',
  gloss: '纯色亮光',
  matte: '哑光缎面',
  liquid: '液态金属',
  chameleon: '变色龙',
  custom: '自定义彩绘',
};

/**
 * 20 curated Tesla Model 3 finishes (19 wraps + 1 live Custom Studio = symmetric 4×5 / 5×4 grid):
 * - oem (8): Official Tesla factory paints (China / Global / Berlin / Juniper)
 * - gloss (3): Custom high-gloss solid wraps
 * - matte (3): Stealth matte & satin wraps
 * - liquid (2): High-metalness liquid metallic wraps
 * - chameleon (3): Thin-film iridescence + Fresnel view-angle color-flip wraps
 * - custom (1): Live interactive upload & projection studio
 */
export const WRAPS = [
  // === 特斯拉官方原厂车漆 (Official Tesla OEM Paints) ===
  {
    id: 'stealth-grey',
    name: '星空灰 Stealth Grey',
    category: 'oem',
    desc: '官方色号 PN01 · 深邃冷调金属灰，焕新 Model 3 标配原厂漆',
    swatch: 'linear-gradient(135deg, #5c6470 0%, #2a2f36 100%)',
    material: {
      color: '#3f454d',
      metalness: 0.65,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.35,
    },
  },
  {
    id: 'pearl-white',
    name: '珍珠白（多涂层）Pearl White',
    category: 'oem',
    desc: '官方色号 PPSW · 经典三层珠光白，强光下呈现温润珍珠光泽',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #dcdfe4 100%)',
    material: {
      color: '#eef0f2',
      metalness: 0.12,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      sheen: 0.4,
      sheenRoughness: 0.35,
      sheenColor: '#fffaf2',
      envMapIntensity: 1.15,
    },
  },
  {
    id: 'diamond-black',
    name: '星钻黑 Diamond Black',
    category: 'oem',
    desc: '官方色号 PBSB · 深邃镜面曜石黑，融入细腻星钻金属闪粉',
    swatch: 'linear-gradient(135deg, #2d3138 0%, #090a0d 100%)',
    material: {
      color: '#111317',
      metalness: 0.52,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      envMapIntensity: 1.45,
    },
  },
  {
    id: 'marine-blue',
    name: '深海蓝 / 海洋蓝 Deep Blue',
    category: 'oem',
    desc: '官方色号 PPSB · 沉稳深邃宝石蓝金属漆，暗部藏青、亮面湛蓝',
    swatch: 'linear-gradient(135deg, #244b96 0%, #0b1b3d 100%)',
    material: {
      color: '#152c5b',
      metalness: 0.58,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      envMapIntensity: 1.38,
    },
  },
  {
    id: 'quicksilver',
    name: '快银 Quicksilver',
    category: 'oem',
    desc: '官方色号 PN00 · 三层高金属度液态流动银，曲面明暗层次极强',
    swatch: 'linear-gradient(135deg, #eef2f7 0%, #7d8794 55%, #cfd5dd 100%)',
    material: {
      color: '#c4cbd4',
      metalness: 0.88,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      envMapIntensity: 1.5,
    },
  },
  {
    id: 'ultra-red',
    name: '烈焰红 Ultra Red',
    category: 'oem',
    desc: '官方色号 PR01 · 高饱和深邃三层金属红，暗部酒红、高光炽烈',
    swatch: 'linear-gradient(135deg, #c91828 0%, #6d0710 100%)',
    material: {
      color: '#9e0c18',
      metalness: 0.45,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.38,
    },
  },
  {
    id: 'glacier-blue',
    name: '冰河蓝 Glacier Blue',
    category: 'oem',
    desc: '官方色号 PB01 · 焕新系列清冷浅冰川金属蓝，通透高级冷色调',
    swatch: 'linear-gradient(135deg, #a8cae4 0%, #5c83a6 100%)',
    material: {
      color: '#7da2c2',
      metalness: 0.58,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      envMapIntensity: 1.35,
    },
  },
  {
    id: 'midnight-cherry',
    name: '午夜樱桃红 Midnight Cherry',
    category: 'oem',
    desc: '官方色号 PR00 · 柏林超级工厂专属高深度暗调樱桃金属红',
    swatch: 'linear-gradient(135deg, #7d112b 0%, #24030c 100%)',
    material: {
      color: '#4a0818',
      metalness: 0.62,
      roughness: 0.17,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45,
    },
  },

  // === 纯色亮光改色膜 (Gloss Solid Wraps) ===
  {
    id: 'miami-blue',
    name: 'Miami Blue 迈阿密蓝',
    category: 'gloss',
    desc: '保时捷同款高纯度素色亮光膜 · 零金属颗粒钢琴漆质感',
    swatch: 'linear-gradient(135deg, #16b8e0 0%, #007ca3 100%)',
    material: {
      color: '#00a3cc',
      metalness: 0.04,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      envMapIntensity: 1.25,
    },
  },
  {
    id: 'racing-green',
    name: 'British Racing Green 英国赛车绿',
    category: 'gloss',
    desc: '经典复古深祖母绿 · 深沉通透亮光改色膜',
    swatch: 'linear-gradient(135deg, #185e3d 0%, #092618 100%)',
    material: {
      color: '#0e3f27',
      metalness: 0.22,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.3,
    },
  },
  {
    id: 'chalk-ceramic',
    name: 'Chalk Ceramic 陶瓷水泥灰',
    category: 'gloss',
    desc: '温润高级素色亮面 · 细腻柔和的清漆高光倒影',
    swatch: 'linear-gradient(135deg, #e2e0da 0%, #b8b6af 100%)',
    material: {
      color: '#d4d1c9',
      metalness: 0.03,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      envMapIntensity: 1.15,
    },
  },

  // === 哑光 / 缎面 (Matte / Satin) ===
  {
    id: 'stealth-black',
    name: 'Satin Stealth Black 隐形黑武士',
    category: 'matte',
    desc: 'XPEL Stealth 哑光磨砂黑 · 低调丝绒漫反射勾勒车身肌肉线条',
    swatch: 'linear-gradient(135deg, #323539 0%, #111316 100%)',
    material: {
      color: '#1b1d20',
      metalness: 0.32,
      roughness: 0.44,
      clearcoat: 0.12,
      clearcoatRoughness: 0.46,
      envMapIntensity: 0.95,
    },
  },
  {
    id: 'matte-olive',
    name: 'Matte Tactical Olive 哑光战术绿',
    category: 'matte',
    desc: '军事风极低光泽哑光军绿 · 细腻雾面磨砂触感',
    swatch: 'linear-gradient(135deg, #5d6648 0%, #313825 100%)',
    material: {
      color: '#464f36',
      metalness: 0.16,
      roughness: 0.54,
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.85,
    },
  },
  {
    id: 'satin-nardo-grey',
    name: 'Satin Nardo Grey 哑光纳多灰',
    category: 'matte',
    desc: '经典德系性能灰缎面版 · 强对比腰线层次感',
    swatch: 'linear-gradient(135deg, #8b9196 0%, #585d63 100%)',
    material: {
      color: '#73787e',
      metalness: 0.24,
      roughness: 0.43,
      clearcoat: 0.14,
      clearcoatRoughness: 0.44,
      envMapIntensity: 0.95,
    },
  },

  // === 液态金属 (Liquid Metal) ===
  {
    id: 'liquid-champagne',
    name: 'Liquid Champagne Gold 液态香槟金',
    category: 'liquid',
    desc: '细腻电镀香槟钛金 · 兼具奢华金属光泽与克制高级感',
    swatch: 'linear-gradient(135deg, #f0dfc0 0%, #9c8258 55%, #d6bf96 100%)',
    material: {
      color: '#e0c697',
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    },
  },
  {
    id: 'liquid-sapphire',
    name: 'Liquid Midnight Blue 液态午夜蓝',
    category: 'liquid',
    desc: '深海电光金属蓝 · 高金属折射下的冷冽科技质感',
    swatch: 'linear-gradient(135deg, #3b7be8 0%, #091d4a 60%, #1d4da6 100%)',
    material: {
      color: '#2560c4',
      metalness: 0.86,
      roughness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    },
  },

  // === 变色龙 / 镭射 (Chameleon / Iridescent) ===
  {
    id: 'aurora-violet-teal',
    name: 'Aurora Flip 极光紫青变色龙',
    category: 'chameleon',
    desc: '正视深邃幻紫、侧视翻出极光翡翠青 · 左右旋转可见视角变色',
    swatch: 'linear-gradient(135deg, #7c3aed 0%, #06b6d4 52%, #ec4899 100%)',
    material: {
      color: '#5a32b8',
      metalness: 0.68,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 1.0,
      iridescenceIOR: 1.8,
      iridescenceThicknessRange: [180, 520],
      envMapIntensity: 1.45,
      flip: {
        midColor: '#00d9be',
        edgeColor: '#ec38a0',
        power: 1.7,
      },
    },
  },
  {
    id: 'cyber-sunset',
    name: 'Cyber Sunset 赛博日落变色龙',
    category: 'chameleon',
    desc: '酒红 → 熔岩金橙 → 霓虹品红三段视角随角异色',
    swatch: 'linear-gradient(135deg, #881337 0%, #f59e0b 52%, #a855f7 100%)',
    material: {
      color: '#8f1947',
      metalness: 0.72,
      roughness: 0.17,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      iridescence: 1.0,
      iridescenceIOR: 1.65,
      iridescenceThicknessRange: [220, 600],
      envMapIntensity: 1.45,
      flip: {
        midColor: '#f58420',
        edgeColor: '#9b4dff',
        power: 1.65,
      },
    },
  },
  {
    id: 'prism-opal',
    name: 'Prism Opal 激光白魅影',
    category: 'chameleon',
    desc: '冰晶珍珠白基底叠加全息彩虹薄膜干涉 · 曲面掠角泛出粉青虹彩',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #c4f1f9 45%, #fbcfe8 100%)',
    material: {
      color: '#e2e6ed',
      metalness: 0.45,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      iridescence: 1.0,
      iridescenceIOR: 1.5,
      iridescenceThicknessRange: [260, 680],
      envMapIntensity: 1.4,
      flip: {
        midColor: '#9ce7f5',
        edgeColor: '#f2a8d8',
        power: 2.4,
      },
    },
  },

  // === 自定义彩绘 / 上传贴图 (Custom Livery Studio) ===
  {
    id: 'custom-livery',
    name: 'Custom Studio 自定义彩绘',
    category: 'custom',
    desc: '支持上传本地 PNG/JPG 拉花或痛车贴图 · 自由切换侧身/机盖/满铺与膜层质感',
    swatch: 'conic-gradient(from 45deg, #00e5ff, #ff2a85, #f59e0b, #00e5ff)',
    isCustom: true,
    material: null,
  },
];

/**
 * Create a MeshPhysicalMaterial configured for a wrap preset.
 * Chameleon wraps additionally inject a smooth view-dependent Fresnel
 * 3-stop color-flip shader into MeshPhysicalMaterial for unmistakable
 * color shifting across curved body panels.
 */
export function createWrapMaterial(wrap) {
  const cfg = wrap.material;
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(cfg.color),
    metalness: cfg.metalness,
    roughness: cfg.roughness,
    clearcoat: cfg.clearcoat ?? 0,
    clearcoatRoughness: cfg.clearcoatRoughness ?? 0.06,
    iridescence: cfg.iridescence ?? 0,
    iridescenceIOR: cfg.iridescenceIOR ?? 1.3,
    iridescenceThicknessRange: cfg.iridescenceThicknessRange ?? [100, 400],
    sheen: cfg.sheen ?? 0,
    sheenRoughness: cfg.sheenRoughness ?? 0.4,
    sheenColor: cfg.sheenColor ? new THREE.Color(cfg.sheenColor) : new THREE.Color('#ffffff'),
    envMapIntensity: cfg.envMapIntensity ?? 1.2,
  });

  if (cfg.flip) {
    const midCol = new THREE.Color(cfg.flip.midColor);
    const edgeCol = new THREE.Color(cfg.flip.edgeColor);
    const power = cfg.flip.power ?? 2.0;

    mat.customProgramCacheKey = () => `chameleon-flip-${wrap.id}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFlipMid = { value: midCol };
      shader.uniforms.uFlipEdge = { value: edgeCol };
      shader.uniforms.uFlipPower = { value: power };

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uFlipMid;
          uniform vec3 uFlipEdge;
          uniform float uFlipPower;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec3 flipViewDir = normalize(vViewPosition);
          float flipNdotV = clamp(abs(dot(normalize(normal), flipViewDir)), 0.0, 1.0);
          float flipT = pow(1.0 - flipNdotV, uFlipPower);
          vec3 flipBlend = flipT < 0.55
            ? mix(diffuseColor.rgb, uFlipMid, smoothstep(0.05, 0.55, flipT))
            : mix(uFlipMid, uFlipEdge, smoothstep(0.50, 0.98, flipT));
          diffuseColor.rgb = mix(diffuseColor.rgb, flipBlend, 0.85);`
        );
    };
  }

  return mat;
}
