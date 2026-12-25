/**
 * ARCANA RTX — Real 32-bit Photogrammetry HDRI Loader for Three.js WebGPU
 * Loads the genuine CC0 Poly Haven 2K 32-bit `.hdr` sunlit woodland environment map
 * (`/rhosgobel/hdri/autumn_forest_02.hdr`) via `RGBELoader` and filters it asynchronously
 * with WebGPU `PMREMGenerator.fromSceneAsync()` so crystal glass, chromatic dispersion,
 * antique brass, weathered oak, and gold-foiled cards reflect authentic real-world HDR light!
 */
import * as THREE from 'three/webgpu';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export async function createMysticSalonEnvironment(
  renderer: THREE.WebGPURenderer,
  compact = false,
): Promise<THREE.Texture> {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#221E16');

  let loadedRealHdr = false;
  if (!compact) try {
    const rgbe = new RGBELoader();
    const hdrTex = await rgbe.loadAsync('/rhosgobel/hdri/autumn_forest_02.hdr');
    hdrTex.mapping = THREE.EquirectangularReflectionMapping;
    hdrTex.minFilter = THREE.LinearFilter;
    hdrTex.magFilter = THREE.LinearFilter;
    hdrTex.needsUpdate = true;

    // Wrap the real 32-bit equirectangular HDRI on a sky sphere inside envScene for WebGPU PMREM filtering!
    const skySphere = new THREE.Mesh(
      new THREE.SphereGeometry(14, 36, 24),
      new THREE.MeshBasicNodeMaterial({
        map: hdrTex,
        side: THREE.BackSide,
      }),
    );
    skySphere.rotation.y = Math.PI * 0.35;
    envScene.add(skySphere);
    loadedRealHdr = true;
  } catch (err) {
    console.warn('[ARCANA RTX] Real HDRI load fallback to studio orbs:', err);
  }

  // The window occupies a large solid angle in the cabin's reflection environment.
  const windowMat = new THREE.MeshBasicNodeMaterial({color:new THREE.Color(1.3,2.7,4.3),side:THREE.DoubleSide});
  for (const x of [-.24,.24]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(.4,1.08),windowMat);
    pane.position.set(x-1.6,.58,-1.7);
    pane.rotation.y=.4;
    envScene.add(pane);
  }

  // Layer warm indoor hearth-fire & beeswax candle HDR specular accents so gold foil & crystal catch fiery glints!
  const warmOrbs: Array<[number, number, number, number]> = [
    [3.2, 0.55, -2.6, 8.5],  // Rhosgobel stone fireplace hearth glow
    [-2.8, 0.5, -1.8, 5.4],  // Left brass candleholders
    [2.6, 0.45, -1.5, 5.2],  // Right cottage lantern
    [0.0, 3.2, -0.5, loadedRealHdr ? 1.8 : 3.2], // Soft skylight overhead
  ];

  for (const [x, y, z, power] of warmOrbs) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 16),
      new THREE.MeshBasicNodeMaterial({
        color: new THREE.Color(power, power * 0.62, power * 0.22),
      }),
    );
    orb.position.set(x, y, z);
    envScene.add(orb);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = await pmrem.fromSceneAsync(envScene, 0.04);
  pmrem.dispose();

  return envRT.texture;
}
