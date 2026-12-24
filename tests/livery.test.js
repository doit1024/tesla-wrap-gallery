import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectionFrame, placementAt } from '../src/liveryProjection.js';

for (const vehicle of ['model-3', 'model-y']) {
  const state = { vehicle, customFileName: 'logo.png', projection: 'side', aspect: 1, offsetX: 0, offsetY: 0, side: 0 };
  test(vehicle + ' fits square and wide logos below the windows', () => {
    const frame = projectionFrame(vehicle, state);
    assert.ok(frame.center[0] < -0.3);
    assert.ok(frame.center[1] + frame.imageHeight / 2 < frame.panel.belt);
    const wide = projectionFrame(vehicle, { ...state, aspect: 8 });
    assert.ok(wide.imageHeight * 8 <= 1.88);
    assert.ok(Math.abs(wide.center[0]) < 0.1);
  });
  test(vehicle + ' maps clicks back to the exact door or hood coordinates', () => {
    for (const x of [-0.9, 0.9]) {
      const point = { x, y: 0.59, z: 0.61 };
      const patch = placementAt({ ...state, side: -1 }, point, { x: Math.sign(x), y: 0 });
      assert.equal(patch.side, Math.sign(x));
      const frame = projectionFrame(vehicle, { ...state, ...patch });
      assert.ok(Math.abs(frame.center[0] - point.z) < 1e-6);
      assert.ok(Math.abs(frame.center[1] - point.y) < 1e-6);
    }
    const hood = placementAt(state, { x: -0.11, y: 0.92, z: -1.6 }, { x: 0, y: 1 });
    assert.equal(hood.projection, 'top');
    assert.deepEqual(projectionFrame(vehicle, { ...state, ...hood }).center, [-0.11, -1.6]);
  });
  test(vehicle + ' ignores pillars, inside faces and templates', () => {
    const p = { x: 0.9, y: 0.6, z: 0.1 };
    assert.equal(placementAt(state, { ...p, y: 1.24 }, { x: 1 }), null);
    assert.equal(placementAt(state, p, { x: -1 }), null);
    assert.equal(placementAt({ ...state, projection: 'template' }, p, { x: 1 }), null);
  });
}
