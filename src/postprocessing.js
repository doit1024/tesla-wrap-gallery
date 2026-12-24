import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Physical thin-lens Bokeh Depth-of-Field Pass (inspired by muni.gallery).
 * - Renders depth with RGBADepthPacking
 * - Uses 16-sample deterministic Fibonacci sunflower aperture
 * - Depth-weighted rejection prevents background bleeding over sharp foreground edges
 * - Writes alpha = 0 for far background pixels so the final optical composite pass
 *   can preserve a pure #fafafa backdrop while keeping chromatic dispersion on car edges.
 */
export class BokehDoFPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.depthTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      blending: THREE.NoBlending,
      side: THREE.DoubleSide,
    });
    this.uniforms = {
      tColor: { value: null },
      tDepth: { value: this.depthTarget.texture },
      resolution: { value: new THREE.Vector2(1, 1) },
      nearClip: { value: camera.near },
      farClip: { value: camera.far },
      focusDistance: { value: 18 },
      focalLength: { value: camera.getFocalLength() },
      filmHeight: { value: camera.getFilmHeight() },
      fStop: { value: 5.6 },
      modelScale: { value: 0.12 },
      pixelRatio: { value: 1 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform vec2 resolution;
        uniform float nearClip, farClip, focusDistance, focalLength, filmHeight, fStop, modelScale, pixelRatio;
        varying vec2 vUv;

        float depthAt(vec2 uv) {
          float d = unpackRGBAToDepth(texture2D(tDepth, uv));
          return -perspectiveDepthToViewZ(d, nearClip, farClip);
        }

        float coc(float depth) {
          float subject = max(depth * modelScale * 1000.0, focalLength + 1.0);
          float focus = max(focusDistance * modelScale * 1000.0, focalLength + 1.0);
          float diameter = (focalLength * focalLength * (subject - focus)) /
            (fStop * subject * (focus - focalLength));
          float radius = diameter / filmHeight * resolution.y * 0.5;
          return sign(radius) * max(0.0, abs(radius) - 0.65 * pixelRatio);
        }

        void main() {
          float centreDepth = depthAt(vUv);
          vec3 original = texture2D(tColor, vUv).rgb;
          if (centreDepth > farClip * 0.995) {
            gl_FragColor = vec4(original, 0.0);
            return;
          }

          float centreCoC = coc(centreDepth);
          float radius = min(abs(centreCoC), 20.0 * pixelRatio);
          if (radius < 0.45 * pixelRatio) {
            gl_FragColor = vec4(original, 1.0);
            return;
          }

          vec3 total = original;
          float weights = 1.0;
          for (int i = 0; i < 16; i++) {
            float r = sqrt((float(i) + 0.5) / 16.0);
            float angle = float(i) * 2.3999632297;
            vec2 aperture = vec2(cos(angle), sin(angle)) * r;
            vec2 uv = clamp(vUv + aperture * radius / resolution, vec2(0.001), vec2(0.999));
            float sampleDepth = depthAt(uv);
            float weight = 1.0;
            if (centreCoC > 0.0) {
              weight *= smoothstep(centreDepth - 0.8, centreDepth - 0.12, sampleDepth);
            } else {
              weight *= 1.0 - smoothstep(centreDepth + 0.20, centreDepth + 1.0, sampleDepth);
            }
            weight *= mix(0.88, 1.1, r * r);
            total += texture2D(tColor, uv).rgb * weight;
            weights += weight;
          }
          vec3 blurred = total / weights;
          gl_FragColor = vec4(mix(original, blurred, smoothstep(0.45, 1.0, radius / pixelRatio)), 1.0);
        }
      `,
    });

    this.quad = new FullScreenQuad(this.material);
    this._clearColor = new THREE.Color();
  }

  render(renderer, writeBuffer, readBuffer) {
    const prevOverride = this.scene.overrideMaterial;
    const prevBg = this.scene.background;
    const prevAutoClear = renderer.autoClear;
    const prevClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this._clearColor);

    this.scene.overrideMaterial = this.depthMaterial;
    this.scene.background = null;
    renderer.autoClear = false;
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(this.depthTarget);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    this.scene.overrideMaterial = prevOverride;
    this.scene.background = prevBg;
    renderer.setClearColor(this._clearColor, prevClearAlpha);
    renderer.autoClear = prevAutoClear;

    this.uniforms.tColor.value = readBuffer.texture;
    this.uniforms.focalLength.value = this.camera.getFocalLength();
    this.uniforms.filmHeight.value = this.camera.getFilmHeight();
    this.uniforms.pixelRatio.value = renderer.getPixelRatio();

    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  setSize(width, height) {
    this.depthTarget.setSize(width, height);
    this.uniforms.resolution.value.set(width, height);
  }

  dispose() {
    this.depthTarget.dispose();
    this.depthMaterial.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}

/**
 * Optical finish pass: subtle radial chromatic dispersion, gentle vignette,
 * fine film grain, contact-shadow blending, and display-space pure #fafafa backdrop.
 */
export function createOpticalCompositePass() {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      tShadow: { value: null },
      shadowStrength: { value: 0 },
      dispersionStrength: { value: 0.0032 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tShadow;
      uniform float shadowStrength;
      uniform float dispersionStrength;
      varying vec2 vUv;

      void main() {
        vec2 radial = vUv - 0.5;
        float radiusSquared = dot(radial * 2.0, radial * 2.0);
        vec2 dispersion = radial * radiusSquared * dispersionStrength;

        vec4 red = texture2D(tDiffuse, clamp(vUv + dispersion, 0.001, 0.999));
        vec4 green = texture2D(tDiffuse, vUv);
        vec4 blue = texture2D(tDiffuse, clamp(vUv - dispersion, 0.001, 0.999));

        vec3 color = vec3(red.r, green.g, blue.b);

        // Subtle optical vignette & micro grain on car surface
        vec2 p = (vUv - 0.5) * 1.1;
        color *= 1.0 - dot(p, p) * 0.02;
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        color += grain * 0.0035;

        // Composite onto pure display-space #fafafa with soft contact shadows
        float shadow = texture2D(tShadow, vUv).a * shadowStrength;
        vec3 backdrop = vec3(250.0 / 255.0) * (1.0 - shadow);
        color = mix(backdrop, color, vec3(red.a, green.a, blue.a));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}
