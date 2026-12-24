import * as THREE from 'three';

/**
 * Balanced automotive photography studio environment baked into a PMREM cubemap.
 * Tuned so:
 * - Matte/Satin dark wraps stay genuinely deep & stealthy (never washed out to grey)
 * - Gloss paints get crisp white overhead highlight ribbons with rich saturated shadows
 * - Liquid metal wraps get dramatic high-contrast silver/chrome reflection bands
 * - Chameleon wraps show vivid view-angle iridescence across hoods & curved doors
 */
export function createAutomotiveStudioEnv(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#c8ced8');

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // Mid-tone studio dome so specular ribbons pop cleanly against calm reflections
  const room = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({
      color: '#b8c0cc',
      side: THREE.BackSide,
    })
  );
  room.scale.set(36, 24, 36);
  room.position.set(0, 5, 0);
  envScene.add(room);

  // Darker matte studio floor for authentic lower-body contrast
  const floor = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({
      color: '#2e333c',
    })
  );
  floor.scale.set(34, 0.2, 34);
  floor.position.set(0, -5.2, 0);
  envScene.add(floor);

  const addPanel = (pos, rot, scale, color, intensity = 1) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
    });
    const mesh = new THREE.Mesh(boxGeo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    envScene.add(mesh);
  };

  // Overhead longitudinal key softbox (runs along car length -> classic hood/roof ribbon)
  addPanel([0, 12.2, 0], [0, 0, 0], [18, 0.2, 3.0], '#ffffff', 3.4);

  // Angled shoulder strips (crisp highlight along side character line)
  addPanel([0, 8.8, -8.5], [0.46, 0, 0], [18, 0.2, 2.0], '#f5f9ff', 2.6);
  addPanel([0, 8.8, 8.5], [-0.46, 0, 0], [18, 0.2, 2.0], '#fff7ef', 2.4);

  // Soft mid-brightness lateral fill walls (prevents dead black side doors on liquid metal)
  addPanel([0, 2.2, -14.8], [0, 0, 0], [22, 4.4, 0.2], '#dfe5ee', 1.45);
  addPanel([0, 2.2, 14.8], [0, 0, 0], [22, 4.4, 0.2], '#e4e2dc', 1.35);

  // End-wall accent strips (front nose & rear deck highlights)
  addPanel([-14.8, 3.8, 0], [0, Math.PI / 2, 0], [16, 4.5, 0.2], '#fff4e8', 1.9);
  addPanel([14.8, 3.8, 0], [0, Math.PI / 2, 0], [16, 4.5, 0.2], '#dceaff', 1.7);

  // Subtle dark horizon reflection strip near lower third for liquid metal definition
  addPanel([0, -2.0, -14.2], [0, 0, 0], [28, 1.8, 0.2], '#2c313b', 1.0);
  addPanel([0, -2.0, 14.2], [0, 0, 0], [28, 1.8, 0.2], '#2c313b', 1.0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.032, 0.1, 100).texture;

  envScene.traverse((obj) => {
    if (obj.isMesh) obj.material.dispose();
  });
  boxGeo.dispose();
  pmrem.dispose();

  return envTex;
}
