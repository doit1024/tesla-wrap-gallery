// Tesla Paint Shop layouts: https://github.com/teslamotors/custom-wraps
// The third-party meshes have no factory UVs. Coordinates below are measured
// in a 512 px reference square (top-left origin), independent of PNG size.
export const LAYOUTS = [
  { id: 'model3-2024-base', label: 'Model 3 标准 / 高级版', vehicle: 'model-3' },
  { id: 'model3-2024-performance', label: 'Model 3 性能版', vehicle: 'model-3' },
  { id: 'modely-2025-premium', label: 'Model Y 高级版', vehicle: 'model-y' },
  { id: 'modely-2025-base', label: 'Model Y 标准版', vehicle: 'model-y' },
];

// Use multiple panel interiors AND gutters. A square logo alone is not an atlas.
// Fully black or sparse designs can always be assigned a layout manually.
export function detectLayout(image) {
  if (image.naturalWidth !== image.naturalHeight || image.naturalWidth < 512) return -1;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, 128, 128);
  const pixels = ctx.getImageData(0, 0, 128, 128).data;
  function ink(x, y) {
    const i = (Math.floor(y / 4) * 128 + Math.floor(x / 4)) * 4;
    return pixels[i + 3] > 100 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 9;
  }
  const hits = points => points.filter(([x, y]) => ink(x, y)).length;
  if (hits([[255, 255], [222, 244], [290, 220], [10, 10], [500, 490], [42, 96]]) > 1 ||
      hits([[92, 205], [418, 210], [246, 114], [80, 312], [422, 308], [244, 33]]) < 5) return -1;
  if (hits([[26, 205], [484, 202], [250, 356], [210, 462], [288, 454]]) >= 3) {
    return ink(252, 62) ? 0 : 1;
  }
  return hits([[56, 222], [455, 228], [58, 321], [452, 316], [53, 468]]) >= 2 ? 2 : 3;
}

export const templateShader = /* glsl */ `
  uniform int uLayout;

  float unit(float x, float a, float b) {
    return clamp((x-a)/(b-a), 0.0, 1.0);
  }

  // UVs for one side, from the rocker up to the window line. Each door has
  // its own sloping seam. The rear arch cuts into the lower rear corner.
  vec2 sidePanel(vec3 p, bool sedan, bool standardY) {
    float t = unit(p.y, sedan ? 0.19 : 0.26, uPanel.x + 0.045*p.z);
    float split = (sedan ? 0.15 : 0.13) + 0.045*t;
    float start = sedan ? -1.05 : -1.02;
    float finish = mix(0.89, sedan ? 1.17 : 1.21, t);
    vec2 uv;
    if (p.z < start) {
      // Front wing: allow the bottom edge to rise above the wheel.
      float z = unit(p.z, -2.12, start);
      float arch = 1.0 - smoothstep(0.6, 1.0, z);
      float h = mix(t, unit(p.y, sedan ? 0.65 : 0.77, uPanel.x), arch);
      float x = sedan ? mix(111.0, 93.0, z) : (standardY ? 154.0 : mix(157.0, 138.0, z));
      float y = sedan ? mix(35.0, 140.0, z) : mix(78.0, standardY ? 158.0 : 164.0, z);
      float span = mix(15.0, 61.0, smoothstep(0.83, 1.0, z));
      uv = vec2(x - span*(1.0-h), y);
    } else if (p.z < split) {
      float z = unit(p.z, start, split);
      vec2 low = sedan ? vec2(51.0,162.0) : (standardY ? vec2(82.0,177.0) : vec2(57.0,177.0));
      vec2 high = sedan ? vec2(112.0,164.0) : (standardY ? vec2(146.0,180.0) : vec2(126.0,189.0));
      vec2 lowEnd = sedan ? vec2(48.0,270.0) : (standardY ? vec2(79.0,268.0) : vec2(44.0,277.0));
      vec2 highEnd = sedan ? vec2(113.0,275.0) : (standardY ? vec2(144.0,275.0) : vec2(115.0,292.0));
      uv = mix(mix(low, high, t), mix(lowEnd, highEnd, t), z);
    } else if (p.z < finish) {
      float z = unit(p.z, split, sedan ? 1.17 : 1.21);
      vec2 a = sedan ? vec2(48.0,280.0) : (standardY ? vec2(79.0,282.0) : vec2(43.0,289.0));
      vec2 b = sedan ? vec2(113.0,288.0) : (standardY ? vec2(143.0,290.0) : vec2(114.0,305.0));
      vec2 c = sedan ? vec2(49.0,331.0) : (standardY ? vec2(79.0,337.0) : vec2(38.0,348.0));
      vec2 d = sedan ? vec2(119.0,383.0) : (standardY ? vec2(151.0,368.0) : vec2(114.0,390.0));
      // Keep the fore/aft scale independent of height up to the wheel cutout.
      float seam = mix(a.y,b.y,t);
      uv.x = mix(mix(a.x,b.x,t), mix(c.x,d.x,t), z);
      uv.y = min(seam + z * (d.y-b.y), d.y);
      // Follow the diagonal edge around the arch without flattening rows.
      float edge = unit(uv.y,c.y,d.y);
      uv.x = max(uv.x, mix(c.x,d.x-4.0,edge));
    } else {
      float z = unit(p.z, finish, 2.13);
      if (sedan) {
        uv = mix(vec2(98.0,407.0), vec2(91.0,451.0), z);
        uv.x += (t-0.5)*31.0;
      } else {
        uv = mix(vec2(90.0,412.0), vec2(86.0,445.0), z);
        uv.x += (t-0.5)*19.0;
        if (standardY) uv += vec2(37.0,-18.0);
      }
    }
    if (p.x > 0.0) uv.x = 512.0 - uv.x;
    return uv;
  }

  vec2 templatePixel(vec3 p, vec3 n) {
    bool sedan = uLayout < 2;
    bool standardY = uLayout == 3;
    float ax = abs(p.x);
    float z = p.z;
    if (ax > uPanel.y && p.y > uPanel.x && z < -0.4 && z > -1.1) {
      // Mirror caps.
      float x = sedan ? 171.0 : (standardY ? 172.0 : 154.0);
      return vec2(p.x < 0.0 ? x : 512.0-x, (sedan ? 220.0 : 193.0) + 5.0*n.y);
    }
    float hoodT = unit(z, -2.24, -1.23);
    float hoodWidth = mix(0.49, 0.72, hoodT);
    if (z < -1.05 && z > -2.26 && ax < hoodWidth && n.y > 0.48 && p.y > uPanel.w) {
      float edge = ax / hoodWidth;
      float front = sedan ? 85.0 : (standardY ? 56.0 : 60.0);
      float back = sedan ? 180.0 : (standardY ? 141.0 : 151.0);
      float width = mix(sedan ? 36.0 : 41.0, sedan ? 69.0 : 61.0, hoodT);
      return vec2(256.0 + width*p.x/hoodWidth, mix(front+5.0*edge*edge, back+(standardY ? 5.0 : 12.0)*edge*edge, hoodT));
    }
    if (z < -2.10 || (z < -1.78 && n.z < -0.56)) {
      float t = unit(p.y, 0.18, sedan ? 0.64 : 0.82);
      float top = uLayout == 0 ? 59.0 : (uLayout == 1 ? 47.0 : 38.0);
      return vec2(256.0 + (sedan ? 122.0 : 103.0)*p.x, mix(20.0, top, t));
    }
    if (z > 1.76 && (ax < 0.71 || z > 2.08 || n.z > 0.59)) {
      float t = unit(p.y, 0.22, sedan ? 1.04 : 1.22);
      if (sedan) {
        if (t < 0.51) return vec2(256.0 + 130.0*p.x, mix(464.0,452.0,t/0.51));
        if (t < 0.72) return vec2(256.0 + 77.0*p.x, mix(413.0,398.0,(t-0.51)/0.21));
        return vec2(256.0 + 86.0*p.x, mix(378.0,341.0,unit(z,2.32,1.83)));
      }
      if (ax > 0.73 && t < 0.56) {
        float x = (standardY ? 91.0 : 51.0) + 8.0*t;
        return vec2(p.x < 0.0 ? x : 512.0-x, (standardY ? 449.0 : 487.0)-27.0*t);
      }
      float y = t < 0.66 ? mix(500.0,475.0,t/0.66) : mix(457.0,444.0,(t-0.66)/0.34);
      return vec2(256.0 + p.x*(t < 0.66 ? 62.0 : 87.0), y);
    }
    if (p.y > uPanel.x + 0.16 && z > -1.1 && z < 1.74) {
      float t = unit(z,-1.10,1.74);
      float x = sedan ? 134.0 : (standardY ? 192.0 : 177.0) + sin(t*3.14)*14.0;
      return vec2(p.x < 0.0 ? x : 512.0-x, mix(181.0,373.0,t));
    }
    if (sedan && p.y < 0.18 && abs(z) < 1.0) {
      return vec2(p.x < 0.0 ? 28.0 : 484.0, 259.0+95.0*z);
    }
    return sidePanel(p, sedan, standardY);
  }
`;
