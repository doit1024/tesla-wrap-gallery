import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildJuniperTemplate } from '../src/vehicleLoader.js';

const file = await readFile(new URL('../public/models/juniper/model.glb', import.meta.url));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
const { root } = buildJuniperTemplate(scene);
root.updateMatrixWorld(true);

test('Juniper separates the lamp covers from opaque reflectors, housings and lights', () => {
  const materials = new Map(root.children.map(o => [o.material.name, o.material]));
  for (const key of ['signature_led', 'projector_led', 'lamp_housing', 'lamp_reflector', 'taillight_led']) {
    const mat = materials.get(key);
    assert.ok(mat, key);
    assert.equal(mat.transparent, false, key);
    assert.equal(mat.depthWrite, true, key);
    assert.equal(mat.opacity, 1, key);
    assert.equal(mat.emissive.getHex() !== 0, key.endsWith('_led'), key);
  }
  for (const key of ['glass', 'lamp_cover']) {
    const mat = materials.get(key);
    assert.ok(mat.transparent && mat.opacity < 1 && !mat.depthWrite, key);
  }
});

test('front rays through the light bar and both projectors stop before the wheels', () => {
  for (const side of [-1, 1]) {
    for (const [x, y, role] of [
      [0.02, 0.758, 'signature_led'], [0.50, 0.767, 'signature_led'],
      [0.73, 0.794, 'signature_led'], [0.78, 0.640, 'projector_led'],
      [0.67, 0.640, 'lamp_housing'], [0.84, 0.640, 'lamp_housing'],
    ]) {
      const ray = new Raycaster(new Vector3(side*x, y, -3), new Vector3(0, 0, 1));
      const hits = ray.intersectObject(root, true);
      assert.equal(hits[0].object.material.name, 'lamp_cover');
      const blocking = hits.find(hit => hit.object.material.depthWrite);
      assert.equal(blocking.object.material.name, role, 'x = ' + side*x);
      assert.ok(blocking.point.z < -1.86);
    }
  }
});
