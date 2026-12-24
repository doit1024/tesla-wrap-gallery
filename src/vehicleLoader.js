import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { loadModel3Highland } from './highlandLoader.js';

export const VEHICLES = {
  'model-3': {
    id: 'model-3',
    label: 'Model 3',
    fullName: '2024 Tesla Model 3 Highland',
  },
  'model-y': {
    id: 'model-y',
    label: 'Model Y',
    fullName: '2025 Tesla Model Y Juniper',
  },
};

function styleJuniperMaterial(mat, role) {
  mat.side = THREE.FrontSide;
  if (role === 'wheel_finish') {
    mat.color.set('#282c34');
    mat.metalness = 0.88;
    mat.roughness = 0.25;
    mat.envMapIntensity = 1.15;
  } else if (role === 'tire_rubber') {
    mat.color.set('#1a1c20');
    mat.metalness = 0;
    mat.roughness = 0.92;
    mat.envMapIntensity = 0.22;
  } else if (role === 'glass') {
    mat.color.set('#0c141d');
    mat.transparent = true;
    mat.opacity = 0.72;
    mat.metalness = 0.08;
    mat.roughness = 0.04;
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.03;
    mat.envMapIntensity = 1.4;
  } else if (role === 'signature_led') {
    // Iconic Model Y Juniper full-width front DRL lightbar
    mat.color.set('#ffffff');
    mat.emissive = new THREE.Color('#eef6ff');
    mat.emissiveIntensity = 1.65;
    mat.roughness = 0.12;
    mat.transparent = false;
    mat.opacity = 1;
  } else if (role === 'taillight_led') {
    // Iconic Model Y Juniper indirect full-width rear lightbar
    mat.color.set('#cc1020');
    mat.emissive = new THREE.Color('#eb1528');
    mat.emissiveIntensity = 1.7;
    mat.roughness = 0.18;
    mat.transparent = false;
    mat.opacity = 1;
  } else if (role === 'satin_trim') {
    mat.color.set('#1b1e23');
    mat.metalness = 0.22;
    mat.roughness = 0.42;
    mat.envMapIntensity = 0.72;
  } else if (role === 'brake_caliper') {
    mat.color.set('#96111c');
    mat.metalness = 0.42;
    mat.roughness = 0.3;
    mat.envMapIntensity = 0.95;
  } else if (role === 'brake_rotor') {
    mat.color.set('#8f96a0');
    mat.metalness = 0.9;
    mat.roughness = 0.36;
    mat.envMapIntensity = 1.0;
  }
}

async function loadModelYJuniper() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/juniper/model.glb`);
  gltf.scene.updateMatrixWorld(true);

  const cleanGroup = new THREE.Group();
  const sharedMaterials = new Map();

  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const role = origMat?.name || 'satin_trim';

    // Bake world transform into geometry so canonical local-space coordinates
    // (front = -Z, ground = Y=0, length = 4.79m) align cleanly with Custom Livery projection
    const geo = obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();

    let mat = sharedMaterials.get(role);
    if (!mat) {
      mat = new THREE.MeshPhysicalMaterial();
      if (origMat) THREE.MeshStandardMaterial.prototype.copy.call(mat, origMat);
      mat.name = role;
      if (role !== 'exterior_paint') {
        styleJuniperMaterial(mat, role);
      }
      sharedMaterials.set(role, mat);
    }

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${obj.name}_${role}`;
    cleanGroup.add(mesh);
  });

  const box = new THREE.Box3().setFromObject(cleanGroup);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  return {
    id: 'model-y',
    root: cleanGroup,
    center,
    size,
    bottomOffsetY: box.min.y - center.y,
  };
}

const vehicleCache = new Map();

/**
 * Loads and caches a normalized Tesla vehicle template ('model-3' or 'model-y').
 * Subsequent switches between cached models resolve instantaneously.
 */
export async function loadVehicleModel(vehicleId = 'model-3') {
  const id = VEHICLES[vehicleId] ? vehicleId : 'model-3';
  if (!vehicleCache.has(id)) {
    const promise =
      id === 'model-y'
        ? loadModelYJuniper()
        : loadModel3Highland().then((res) => ({ ...res, id: 'model-3' }));
    vehicleCache.set(id, promise);
    promise.catch(() => vehicleCache.delete(id));
  }
  return vehicleCache.get(id);
}
