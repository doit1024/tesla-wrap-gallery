import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

function classifyHighlandRole(name, x, y, z, nx, ny) {
  let role = name;

  if (name === 'Geohoodsub00021Mtl' || name === 'Georimblurlfsub01Mtl') {
    role = 'exterior_paint';
  }
  if (name === 'Georimblurlfsub021Mtl') {
    role = 'wheel_finish';
  }
  if (name === 'Ln7Mtl') {
    if (z < -1.75 && y > 0.45 && y < 0.95) role = 'headlight_led';
    else if (z > -0.6) role = 'interior_leather';
  }
  if (name === 'Geodoorl2intsub651Mtl') role = 'interior_leather';
  if (name === 'Geodoorlintsub400251Mtl') role = 'dashboard';
  if (name === 'Geocockpithrsub1031Mtl') role = 'carpet';
  if (name === 'Geocockpithrsub000921Mtl') role = 'display';

  if (
    /Georimblurlfsub01/.test(name) &&
    Math.abs(x) < 0.63 &&
    z > -0.55 &&
    z < 1.07 &&
    y > 0.32 &&
    y < 1.03
  ) {
    role = 'interior_leather';
  }

  if (/window|extwindow|Geodoorl2sub31|Geodoorr2sub31/i.test(name)) {
    role = z < -1.7 && y > 0.5 && y < 0.82 ? 'lamp_lens' : 'glass';
  }
  if (name === 'Ln12Mtl') role = 'taillight_led';
  if (/Tire1/.test(name)) role = 'tire_rubber';

  // Separate wheel rims that share the body material
  const isWheelRegion =
    (/Tire1|Georimblurlfsub021/.test(name) || (/Georimblurlfsub01/.test(name) && y < 0.68)) &&
    Math.abs(x) > 0.68 &&
    Math.min(Math.abs(z + 1.49), Math.abs(z - 1.385)) < 0.44;

  if (isWheelRegion && role === 'exterior_paint') {
    role = 'wheel_finish';
  }

  // Separate dashboard top & inner cabin faces that share the outer shell material
  if (
    role === 'exterior_paint' &&
    ny > 0.35 &&
    y > 0.72 &&
    y < 1.12 &&
    z > -0.8 &&
    z < 0.2 &&
    Math.abs(x) < 0.78
  ) {
    role = 'dashboard';
  }

  if (
    role === 'exterior_paint' &&
    Math.abs(x) < 0.84 &&
    y > 0.24 &&
    y < 1.34 &&
    z > -0.98 &&
    z < 1.45 &&
    !(ny > 0.4 && y > 0.7)
  ) {
    const facesOut = Math.sign(x) * nx > 0.35 && Math.abs(x) > 0.7 && Math.abs(ny) < 0.45;
    if (!facesOut) {
      if (y < 0.55) role = 'carpet';
      else if (y > 1.14) role = 'headliner';
      else if (z < -0.05 && y < 1.08) role = 'dashboard';
      else role = 'interior_leather';
    }
  }

  return role;
}

function styleHighlandMaterial(mat, role) {
  mat.side = THREE.FrontSide;
  if (['interior_leather', 'dashboard', 'carpet', 'headliner', 'display'].includes(role)) {
    mat.side = THREE.DoubleSide;
  }

  if (role === 'wheel_finish') {
    mat.color.set('#2b2f36');
    mat.metalness = 0.88;
    mat.roughness = 0.26;
    mat.envMapIntensity = 1.1;
  } else if (role === 'tire_rubber') {
    mat.color.set('#1b1d21');
    mat.metalness = 0;
    mat.roughness = 0.92;
    mat.envMapIntensity = 0.2;
  } else if (role === 'glass') {
    mat.color.set('#0e161f');
    mat.transparent = true;
    mat.opacity = 0.66;
    mat.metalness = 0.08;
    mat.roughness = 0.04;
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.03;
    mat.envMapIntensity = 1.35;
  } else if (role === 'lamp_lens') {
    mat.color.set('#d8e6f4');
    mat.transparent = true;
    mat.opacity = 0.32;
    mat.roughness = 0.05;
    mat.metalness = 0.1;
    mat.envMapIntensity = 1.25;
  } else if (role === 'headlight_led') {
    mat.color.set('#ffffff');
    mat.emissive = new THREE.Color('#eef6ff');
    mat.emissiveIntensity = 1.35;
    mat.roughness = 0.15;
  } else if (role === 'taillight_led') {
    mat.color.set('#b80c18');
    mat.emissive = new THREE.Color('#e01220');
    mat.emissiveIntensity = 1.5;
    mat.roughness = 0.2;
  } else if (role === 'interior_leather') {
    mat.color.set('#202226');
    mat.metalness = 0;
    mat.roughness = 0.62;
    mat.envMapIntensity = 0.3;
  } else if (role === 'dashboard' || role === 'carpet' || role === 'headliner') {
    mat.color.set('#181a1e');
    mat.metalness = 0;
    mat.roughness = 0.88;
    mat.envMapIntensity = 0.2;
  } else if (role === 'Geohoodsub00031Mtl' || role === 'Geodoorl2sub11Mtl') {
    mat.color.set('#1d1f24');
    mat.metalness = 0.3;
    mat.roughness = 0.35;
    mat.envMapIntensity = 0.8;
  }
}

/**
 * Loads the CC BY 4.0 2024 Tesla Model 3 Highland GLB (179,692 triangles),
 * normalizes it to canonical real-world scale (4.72 m length, front = -Z, ground = Y=0),
 * and partitions its fused shell once into clean semantic meshes so `exterior_paint`
 * can be swapped across all 15 wraps while sharing all underlying geometry buffers.
 */
export async function loadModel3Highland() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/highland/model.glb`);
  gltf.scene.updateMatrixWorld(true);

  // Measure raw bounds in world space
  const rawBox = new THREE.Box3().setFromObject(gltf.scene);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawCenter = rawBox.getCenter(new THREE.Vector3());

  // Normalize transform:
  // Raw model has length ~17.514 along +X (front is +X).
  // 1) Center X/Z and place tires at Y = 0
  // 2) Rotate +90deg around Y so front (+X) points along -Z
  // 3) Scale uniformly to exact 4.72 m length
  const scale = 4.72 / Math.max(rawSize.x, rawSize.z);
  const normMatrix = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
    .multiply(
      new THREE.Matrix4().makeTranslation(-rawCenter.x, -rawBox.min.y, -rawCenter.z)
    );

  const cleanGroup = new THREE.Group();
  const sharedMaterials = new Map();

  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const matName = origMat?.name || 'unknown';

    // Apply world + canonical Highland normalization before classifying triangles
    const geo = obj.geometry.clone();
    const fullMat = normMatrix.clone().multiply(obj.matrixWorld);
    geo.applyMatrix4(fullMat);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();

    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const index = geo.getIndex();
    const triCount = (index ? index.count : pos.count) / 3;

    const buckets = new Map();
    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const x = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
      const y = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
      const z = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;

      const nx = (norm.getX(i0) + norm.getX(i1) + norm.getX(i2)) / 3;
      const ny = (norm.getY(i0) + norm.getY(i1) + norm.getY(i2)) / 3;

      const role = classifyHighlandRole(matName, x, y, z, nx, ny);
      let arr = buckets.get(role);
      if (!arr) {
        arr = [];
        buckets.set(role, arr);
      }
      arr.push(i0, i1, i2);
    }

    for (const [role, ids] of buckets) {
      const key = `${matName}|${role}`;
      let mat = sharedMaterials.get(key);
      if (!mat) {
        mat = new THREE.MeshPhysicalMaterial();
        if (origMat) THREE.MeshStandardMaterial.prototype.copy.call(mat, origMat);
        mat.name = role;
        styleHighlandMaterial(mat, role);
        sharedMaterials.set(key, mat);
      }
      const partGeo = geo.clone();
      partGeo.setIndex(ids);
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.name = `${obj.name}_${role}`;
      cleanGroup.add(mesh);
    }

    geo.dispose();
  });

  const box = new THREE.Box3().setFromObject(cleanGroup);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  return {
    root: cleanGroup,
    center,
    size,
    bottomOffsetY: box.min.y - center.y,
  };
}
