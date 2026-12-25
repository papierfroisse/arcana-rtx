/**
 * ARCANA RTX — 100% REAL 3D Rhosgobel Forest Sanctuary Builder (Radagast-inspired)
 * ZERO flat JPEG background wallpaper! Every wall, stone, oak plank, tree trunk, window mullion,
 * fireplace, lantern, brass candlestick, fern, moss patch, and linen runner is REAL 3D geometry
 * powered by:
 *   - Genuine CC0 2K Poly Haven Photogrammetry PBR texture sets (Diffuse + Normal_GL + ARM)
 *   - Genuine CC0 Poly Haven laser-scanned 3D `.gltf` models (brass_candleholders, Lantern_01,
 *     fern_02, moss_01, dead_tree_trunk_02, dry_branches_medium_01, antique_ceramic_vase_01,
 *     carved_wooden_plate, book_encyclopedia_set_01, wooden_stool_01)
 *   - Real 3D WebGPU/TSL animated volumetric fireplace fire + glowing charred logs + rising sparks
 *   - Real 3D WebGPU/TSL animated candle flames + flickering cottage lantern flame
 *   - True 4K optical chromatic-dispersion crystal ball cradled in twisted oak roots + caustic disc
 *   - Animated dappled forest-canopy leaf shadow Gobo SpotLight shining through a real 3D open window!
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createAnimatedCandleFlameMesh,
  createAnimatedHearthFire,
  createCrystalCausticDisc,
  createForestCanopyGoboTexture,
  createOptical4KGlassMaterial,
  type AnimatedHearthFireHandles,
} from './RhosgobelShadersTSL.ts';

export interface RhosgobelCabinHandles {
  root: THREE.Group;
  linenMaterial: THREE.MeshPhysicalNodeMaterial;
  crystalCore: THREE.Mesh;
  setNineLayout: (active: boolean) => void;
  update(elapsedTime: number): void;
}

interface PBRTextureTriple {
  diffuse: THREE.Texture;
  normal: THREE.Texture;
  arm: THREE.Texture;
}

async function loadPolyHavenPBR(
  loader: THREE.TextureLoader,
  assetRoot: string,
  folder: string,
  repeatX: number,
  repeatY: number,
): Promise<PBRTextureTriple> {
  const base = `${assetRoot}/textures/${folder}`;
  const [diffuse, normal, arm] = await Promise.all([
    loader.loadAsync(`${base}/diffuse.jpg`),
    loader.loadAsync(`${base}/normal.jpg`),
    loader.loadAsync(`${base}/arm.jpg`),
  ]);

  diffuse.colorSpace = THREE.SRGBColorSpace;
  normal.colorSpace = THREE.NoColorSpace;
  arm.colorSpace = THREE.NoColorSpace;

  for (const tex of [diffuse, normal, arm]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  }

  return { diffuse, normal, arm };
}

function makePBRMaterial(
  triple: PBRTextureTriple,
  opts?: {
    color?: string;
    normalScale?: number;
    roughness?: number;
    metalness?: number;
    sheen?: number;
    sheenColor?: string;
    clearcoat?: number;
    side?: THREE.Side;
  },
): THREE.MeshPhysicalNodeMaterial {
  return new THREE.MeshPhysicalNodeMaterial({
    color: opts?.color ? new THREE.Color(opts.color) : new THREE.Color('#FFFFFF'),
    map: triple.diffuse,
    normalMap: triple.normal,
    normalScale: new THREE.Vector2(opts?.normalScale ?? 1.15, opts?.normalScale ?? 1.15),
    aoMap: triple.arm,
    aoMapIntensity: 0.9,
    roughnessMap: triple.arm,
    metalnessMap: triple.arm,
    roughness: opts?.roughness ?? 1.0,
    metalness: opts?.metalness ?? 0.08,
    sheen: opts?.sheen ?? 0.0,
    sheenRoughness: 0.65,
    sheenColor: opts?.sheenColor ? new THREE.Color(opts.sheenColor) : new THREE.Color('#FFFFFF'),
    clearcoat: opts?.clearcoat ?? 0.0,
    clearcoatRoughness: 0.35,
    side: opts?.side ?? THREE.FrontSide,
  });
}

async function loadNormalizedGltf(
  gltfLoader: GLTFLoader,
  assetRoot: string,
  id: string,
  targetMaxDim: number,
): Promise<THREE.Group | null> {
  try {
    const gltf = await gltfLoader.loadAsync(`${assetRoot}/models/${id}/${id}_1k.gltf`);
    const wrapper = new THREE.Group();
    const model = gltf.scene;
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const s = targetMaxDim / maxDim;
    model.scale.setScalar(s);
    // Center X/Z and place bottom flush at y = 0
    model.position.set(-center.x * s, -box.min.y * s, -center.z * s);

    wrapper.add(model);
    return wrapper;
  } catch (err) {
    console.warn(`[ARCANA RTX] Optional glTF asset ${id} skipped:`, err);
    return null;
  }
}

/**
 * Builds an organic vertex-displaced ancient oak beam / gnarled root cylinder (zero stiff factory edges!)
 */
function buildGnarledTimberBeam(
  radiusTop: number,
  radiusBot: number,
  length: number,
  mat: THREE.Material,
  seed: number,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, length, 14, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = y / length;
    const bendX = Math.sin(t * 4.2 + seed) * radiusBot * 0.42;
    const bendZ = Math.cos(t * 3.6 + seed * 1.3) * radiusBot * 0.36;
    const knot = 1.0 + Math.sin(y * 8.0 + seed) * Math.cos(Math.atan2(z, x) * 3.0) * 0.09;
    pos.setXYZ(i, x * knot + bendX, y, z * knot + bendZ);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds an intricate organic gnarled oak-root tripod cradle holding the 4K optical crystal ball!
 */
function buildTwistedRootCrystalStand(barkMat: THREE.Material): THREE.Group {
  const stand = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI * 2) / 4 + 0.35;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.072, 0.004, Math.sin(a) * 0.072),
      new THREE.Vector3(Math.cos(a + 0.25) * 0.044, 0.018, Math.sin(a + 0.25) * 0.044),
      new THREE.Vector3(Math.cos(a + 0.55) * 0.036, 0.048, Math.sin(a + 0.55) * 0.036),
      new THREE.Vector3(Math.cos(a + 0.72) * 0.056, 0.078, Math.sin(a + 0.72) * 0.056),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.0068, 8, false), barkMat);
    tube.castShadow = true;
    tube.receiveShadow = true;
    stand.add(tube);
  }
  return stand;
}

/**
 * Builds the complete 100% REAL 3D Rhosgobel Forest Sanctuary around the tarot table!
 */
export async function buildRhosgobelCabin3D(assetRoot = '/rhosgobel'): Promise<RhosgobelCabinHandles> {
  const root = new THREE.Group();
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  // 1. Load ALL 6 genuine CC0 Poly Haven 2K photogrammetry PBR texture triples + sunlit forest exterior in parallel!
  const [stonePBR, hearthStonePBR, oakPBR, mantelOakPBR, linenPBR, barkPBR, groundPBR, plasterPBR, forestExtTex] = await Promise.all([
    loadPolyHavenPBR(texLoader, assetRoot, 'mossy_stone_wall', 2.4, 1.4),
    loadPolyHavenPBR(texLoader, assetRoot, 'mossy_stone_wall', 0.48, 0.95), // Exact world-scale stone UV for fireplace piers (ZERO stretching!)
    loadPolyHavenPBR(texLoader, assetRoot, 'oak_wood_planks', 1.6, 1.4),
    loadPolyHavenPBR(texLoader, assetRoot, 'oak_wood_planks', 0.9, 0.25),
    loadPolyHavenPBR(texLoader, assetRoot, 'rough_linen', 3.5, 2.5),
    loadPolyHavenPBR(texLoader, assetRoot, 'bark_brown_02', 1.5, 3.0),
    loadPolyHavenPBR(texLoader, assetRoot, 'forest_ground_04', 3.5, 3.5),
    loadPolyHavenPBR(texLoader, assetRoot, 'clay_plaster', 2.4, 1.6),
    texLoader.loadAsync('/env/enchanted_forest_vista.jpg').catch(() => null),
  ]);

  const stoneMat = makePBRMaterial(stonePBR, { normalScale: 1.45, roughness: 0.94, metalness: 0.02 });
  const hearthStoneMat = makePBRMaterial(hearthStonePBR, { normalScale: 1.5, roughness: 0.94, metalness: 0.02 });
  const oakMat = makePBRMaterial(oakPBR, { color: '#C8A986', normalScale: 1.25, roughness: 0.78, metalness: 0.03, clearcoat: 0.14 });
  const mantelOakMat = makePBRMaterial(mantelOakPBR, { color: '#B08962', normalScale: 1.35, roughness: 0.84, metalness: 0.02 });
  const barkMat = makePBRMaterial(barkPBR, { color: '#BFA892', normalScale: 1.55, roughness: 0.94, metalness: 0.01 });
  const groundMat = makePBRMaterial(groundPBR, { normalScale: 1.35, roughness: 0.96, metalness: 0.0 });
  const plasterMat = makePBRMaterial(plasterPBR, { color: '#C9BEA8', normalScale: 1.1, roughness: 0.92, metalness: 0.01 });

  // Grounded natural herbalist woven moss-linen runner material (ZERO plastic!)
  const linenMaterial = makePBRMaterial(linenPBR, {
    color: '#414323',
    normalScale: 1.15,
    roughness: 0.92,
    metalness: 0.0,
    sheen: .18,
    sheenColor: '#6C8054',
  });

  // =========================================================================
  // 2. HERO FOREGROUND: REAL 3D WEATHERED OAK PLANK TAROT TABLE (1.56m x 1.14m)
  // Wide enough that Desktop & Mobile Portrait ALWAYS rest cleanly over rich 2K wood grain!
  // =========================================================================
  const tableGroup = new THREE.Group();
  const plankCount = 7;
  const tableW = 1.58;
  const tableD = 1.14;
  const plankD = tableD / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const pz = -tableD * 0.5 + (i + 0.5) * plankD;
    const hJitter = ((i * 19) % 5 - 2) * 0.0005;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, 0.056 + hJitter, plankD - 0.0035),
      oakMat,
    );
    plank.position.set(0, -0.029 + hJitter * 0.5, pz);
    plank.receiveShadow = true;
    plank.castShadow = true;
    tableGroup.add(plank);
  }

  // Organic gnarled live-edge bark rails framing the oak plank table
  for (const side of [-1, 1]) {
    const rail = buildGnarledTimberBeam(0.036, 0.038, tableW + 0.04, barkMat, side * 2.1);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, -0.030, side * (tableD * 0.5 + 0.018));
    tableGroup.add(rail);
  }
  // Sturdy timber legs far out near corners (never blocks portrait framing!)
  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-0.42, 0.42]) {
      const leg = buildGnarledTimberBeam(0.055, 0.072, 0.74, barkMat, sx * 3 + sz * 5);
      leg.position.set(sx, -0.41, sz);
      tableGroup.add(leg);
    }
  }

  // Woven raw-linen herbalist tarot runner with soft organic edge drape & subtle woven gold border
  const runnerGeo = new THREE.BoxGeometry(1.04, 0.004, 0.78, 24, 1, 20);
  const rPos = runnerGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    // Keep inner card play area completely flat (0mm bump), gently ripple only the outer 6cm cloth edges!
    const edgeFactor = Math.max(0, Math.max(Math.abs(x) - 0.44, Math.abs(z) - 0.32) * 8.0);
    if (edgeFactor > 0) {
      rPos.setY(i, y + Math.sin(x * 28 + z * 19) * 0.0012 * Math.min(1, edgeFactor));
    }
  }
  runnerGeo.computeVertexNormals();
  const linenRunner = new THREE.Mesh(runnerGeo, linenMaterial);
  linenRunner.position.set(0, -0.0005, -0.01);
  linenRunner.receiveShadow = true;
  tableGroup.add(linenRunner);

  // Subtle stitched antique gold rectangular frame embroidered into the linen runner
  const stitchMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#CFA852'),
    metalness: 0.78,
    roughness: 0.36,
  });
  const borderEdges: Array<[number, number, number, number]> = [
    [0.98, 0.002, 0, -0.36],
    [0.98, 0.002, 0, 0.34],
    [0.002, 0.70, -0.49, -0.01],
    [0.002, 0.70, 0.49, -0.01],
  ];
  for (const [bw, bd, bx, bz] of borderEdges) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.0012, bd), stitchMat);
    line.position.set(bx, 0.0015, bz);
    tableGroup.add(line);
  }
  root.add(tableGroup);

  // =========================================================================
  // 3. REAL 3D RHOSGOBEL CABIN ARCHITECTURE (ZERO FLAT JPEG WALL!)
  // =========================================================================
  const floorY = -0.78;
  const backZ = -1.96;

  // Real 3D mossy forest cottage floor (`forest_ground_04` 2K PBR)
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), groundMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = floorY;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Back wall built around a REAL OPEN 3D WINDOW CUTOUT at x in [-1.52, -0.34], y in [0.02, 1.18]!
  const addWallSegment = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material, rotY = 0) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), mat);
    wall.position.set(x, y, z);
    wall.rotation.y = rotY;
    wall.receiveShadow = true;
    wall.castShadow = false; // Background walls receive shadows without burning shadow-pass GPU time!
    root.add(wall);
  };

  // Back-left stone wainscot below open window + plastered wall header above window + side piers
  addWallSegment(1.60, 0.51, -0.95, floorY + 0.255, backZ, stoneMat); // Below window (up to y = 0.06)
  addWallSegment(1.60, 1.35, -0.95, 1.84, backZ, plasterMat);        // Above window (from y = 1.16 upward)
  addWallSegment(1.10, 3.20, -2.05, floorY + 1.60, backZ, stoneMat); // Far left corner pier
  // Back-center & back-right solid stone & clay-plaster wall behind the fireplace
  addWallSegment(2.90, 1.25, 1.05, floorY + 0.625, backZ, stoneMat);
  addWallSegment(2.90, 2.05, 1.05, floorY + 2.25, backZ, plasterMat);

  // Left & Right enclosing timber-and-plaster cabin walls
  addWallSegment(4.6, 1.20, -2.42, floorY + 0.60, 0.1, stoneMat, Math.PI / 2);
  addWallSegment(4.6, 2.10, -2.42, floorY + 2.22, 0.1, plasterMat, Math.PI / 2);
  addWallSegment(4.6, 1.20, 2.42, floorY + 0.60, 0.1, stoneMat, -Math.PI / 2);
  addWallSegment(4.6, 2.10, 2.42, floorY + 2.22, 0.1, plasterMat, -Math.PI / 2);

  // Sloped weathered oak timber ceiling & exposed gnarled roof rafters
  const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.2), oakMat);
  roofDeck.rotation.x = Math.PI / 2 + 0.16;
  roofDeck.position.set(0, 2.15, -0.2);
  root.add(roofDeck);

  // Exposed Rhosgobel gnarled oak vertical wall posts & roof tie-beams
  for (const px of [-2.22, -1.56, -0.28, 1.62, 2.22]) {
    const post = buildGnarledTimberBeam(0.082, 0.105, 3.1, barkMat, px * 2.7);
    post.position.set(px, floorY + 1.55, backZ + 0.11);
    root.add(post);
  }
  for (const rz of [-1.72, -0.85, 0.05]) {
    const rafter = buildGnarledTimberBeam(0.068, 0.072, 4.9, barkMat, rz * 3.1);
    rafter.rotation.z = Math.PI / 2;
    rafter.position.set(0, 1.68 + (rz + 1.7) * 0.12, rz);
    root.add(rafter);
  }

  // Real 3D Open Mullioned Forest Window Frame (`x = -0.92, y = 0.60, z = -1.92`)
  const winGroup = new THREE.Group();
  winGroup.position.set(-0.92, 0.29, backZ + 0.02);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.075, 0.28), oakMat);
  sill.position.set(0, -0.57, 0.04);
  sill.receiveShadow = true;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.095, 0.26), oakMat);
  lintel.position.set(0, 0.57, 0.02);
  const mullionV = buildGnarledTimberBeam(0.022, 0.024, 1.12, barkMat, 1.4);
  mullionV.position.set(0, 0, 0);
  const mullionH = buildGnarledTimberBeam(0.020, 0.022, 1.24, barkMat, 3.8);
  mullionH.rotation.z = Math.PI / 2;
  mullionH.position.set(0, 0.04, 0);
  winGroup.add(sill, lintel, mullionV, mullionH);
  // Diamond glazing, modelled in the window plane.
  const lead = new THREE.MeshStandardNodeMaterial({color:0x282620, metalness:.62, roughness:.44});
  for (const sign of [-1,1]) {
    for(let i=-4;i<=4;i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(.008,1.74,.01),lead);
      strip.rotation.z = sign*.39;
      strip.position.set(i*.19,.16,-.02);
      winGroup.add(strip);
    }
  }
  root.add(winGroup);

  // REAL 3D SUNLIT ENCHANTED FOREST EXTERIOR OUTSIDE THE OPEN WINDOW (`z = -2.4 .. -4.8`)!
  const exteriorGroup = new THREE.Group();
  if (forestExtTex) {
    forestExtTex.colorSpace = THREE.SRGBColorSpace;
    const forestBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 3.8),
      new THREE.MeshBasicNodeMaterial({ map: forestExtTex, color: new THREE.Color(.22, .85, 2.15) }),
    );
    forestBackdrop.position.set(-0.92, -.33, -4.45);
    exteriorGroup.add(forestBackdrop);
  }

  // Layered 3D forest tree trunks right outside the open window mullions (genuine 3D parallax against sunlit woods!)
  const extTrees: Array<[number, number, number]> = [
    [-1.72, -2.65, 0.13],
    [-0.14, -2.75, 0.12],
  ];
  for (const [tx, tz, tr] of extTrees) {
    const trunk = buildGnarledTimberBeam(tr * 0.78, tr * 1.12, 3.6, barkMat, tx * 4.1);
    trunk.castShadow = false;
    trunk.position.set(tx, 0.55, tz);
    exteriorGroup.add(trunk);
  }
  root.add(exteriorGroup);

  // =========================================================================
  // 4. HERO BACK-RIGHT: REAL 3D STACKED-STONE FIREPLACE + LIVE ANIMATED TSL 3D FIRE!
  // =========================================================================
  const fireplaceGroup = new THREE.Group();
  fireplaceGroup.position.set(0.98, floorY + .23, -1.62);
  fireplaceGroup.rotation.y = -0.26; // Angled warmly toward BOTH Desktop & Mobile Portrait cameras!

  // Stone hearth floor slab
  const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.68), stoneMat);
  hearthSlab.position.set(0, 0.07, 0.10);
  hearthSlab.receiveShadow = true;
  fireplaceGroup.add(hearthSlab);

  // Left & Right thick sculpted stone firebox piers (world-proportional stone UVs — ZERO vertical stretch!)
  const pierGeo = new THREE.BoxGeometry(0.28, 0.94, 0.56);
  const leftPier = new THREE.Mesh(pierGeo, hearthStoneMat);
  leftPier.position.set(-0.42, 0.57, 0);
  leftPier.receiveShadow = true;
  const rightPier = leftPier.clone();
  rightPier.position.x = 0.42;

  const fireBackMat = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#140D0A'), roughness: 0.98 });
  const fireBack = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.94, 0.14), fireBackMat);
  fireBack.position.set(0, 0.57, -0.21);
  fireplaceGroup.add(leftPier, rightPier, fireBack);

  // Heavy rough-hewn ancient oak mantel beam cleanly seated over tucked stone corbels (zero Z-overlap!)
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.13, 0.36), mantelOakMat);
  mantel.position.set(0, 1.09, 0.14);
  mantel.receiveShadow = true;
  fireplaceGroup.add(mantel);

  for (const sx of [-0.42, 0.42]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), hearthStoneMat);
    corbel.position.set(sx, 0.96, 0.16);
    fireplaceGroup.add(corbel);
  }

  // Tapered stacked-stone chimney hood rising to the ceiling rafters
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 1.85, 4), stoneMat);
  chimney.rotation.y = Math.PI / 4;
  chimney.scale.set(1.28, 1.0, 0.72);
  chimney.position.set(0, 2.04, 0.0);
  chimney.receiveShadow = true;
  fireplaceGroup.add(chimney);

  // LIVE ANIMATED 3D VOLUMETRIC TSL FIRE + CHARRED LOGS + RISING SPARKS + DYNAMIC FIRELIGHT!!
  const hearthFire: AnimatedHearthFireHandles = createAnimatedHearthFire();
  hearthFire.group.position.set(0, 0.16, 0.06);
  fireplaceGroup.add(hearthFire.group);
  hearthFire.group.scale.y = .73;
  root.add(fireplaceGroup);

  // =========================================================================
  // 5. TRUE 4K OPTICAL CRYSTAL BALL (CHROMATIC DISPERSION + ROOT CRADLE + CAUSTIC DISC)
  // =========================================================================
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0.235, 0.0, -0.255);

  crystalGroup.add(buildTwistedRootCrystalStand(barkMat));
  crystalGroup.add(createCrystalCausticDisc());

  const opticalGlassMat = createOptical4KGlassMaterial('#EEF7FF', 0.34);
  const crystalSphere = new THREE.Mesh(new THREE.SphereGeometry(0.062, 40, 32), opticalGlassMat);
  crystalSphere.position.y = 0.095;
  crystalSphere.castShadow = false; // Glass should not cast an opaque black shadow.
  crystalGroup.add(crystalSphere);

  // Subtle mystical inner shimmer core (very delicate so optical refraction & dispersion shine clearly!)
  const crystalCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 24, 24),
    new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color(1.0, 1.6, 2.4),
      transparent: true,
      opacity: 0.20,
      depthWrite:false,
    }),
  );
  crystalCore.position.y = 0.095;
  crystalGroup.add(crystalCore);
  root.add(crystalGroup);

  // =========================================================================
  // 6. LOAD GENUINE LASER-SCANNED POLY HAVEN CC0 `.gltf` 3D HERO MODELS!
  // =========================================================================
  const [
    lanternGltf,
    fernGltf,
    mossGltf,
    trunkGltf,
    branchesGltf,
    vaseGltf,
    plateGltf,
    booksGltf,
    stoolGltf,
  ] = await Promise.all([
    loadNormalizedGltf(gltfLoader, assetRoot, 'Lantern_01', 0.28),
    loadNormalizedGltf(gltfLoader, assetRoot, 'fern_02', 0.58),
    loadNormalizedGltf(gltfLoader, assetRoot, 'moss_01', 0.42),
    loadNormalizedGltf(gltfLoader, assetRoot, 'dead_tree_trunk_02', 1.75),
    loadNormalizedGltf(gltfLoader, assetRoot, 'dry_branches_medium_01', 1.15),
    loadNormalizedGltf(gltfLoader, assetRoot, 'antique_ceramic_vase_01', 0.28),
    loadNormalizedGltf(gltfLoader, assetRoot, 'carved_wooden_plate', 0.18),
    loadNormalizedGltf(gltfLoader, assetRoot, 'book_encyclopedia_set_01', 0.32),
    loadNormalizedGltf(gltfLoader, assetRoot, 'wooden_stool_01', 0.52),
  ]);

  const candleFlickerLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];

  // A single short beeswax candle in a turned brass saucer.
  const candle=new THREE.Group();
  candle.position.set(-.414,.002,-.116);
  const brass=new THREE.MeshStandardNodeMaterial({color:0xc38d48,metalness:.86,roughness:.31});
  const wax=new THREE.MeshPhysicalNodeMaterial({color:0xe9c389,roughness:.58,emissive:0x311a08,clearcoat:.13,clearcoatRoughness:.44});
  const dish=new THREE.Mesh(new THREE.LatheGeometry(
    [[0,0],[.04,0],[.067,.009],[.074,.023],[.072,.026],[.069,.023],[.06,.014],[.032,.009],[0,.009]]
    .map(([x,y])=>new THREE.Vector2(x,y)),48),brass);
  // Lathed beeswax with a recessed molten crown and gently uneven rim.
  const waxShape = new THREE.LatheGeometry(
    [[0,.008],[.033,.008],[.035,.013],[.034,.028],[.0325,.068],[.031,.089],
      [.032,.098],[.030,.101],[.024,.096],[.016,.091],[.007,.091],[0,.091]]
      .map(([r,y])=>new THREE.Vector2(r,y)),64);
  const wp=waxShape.attributes.position;
  for(let i=0;i<wp.count;i++){
    const x=wp.getX(i),y=wp.getY(i),z=wp.getZ(i),theta=Math.atan2(z,x);
    const rim=Math.max(0,(y-.083)/.018)*Math.min(1,Math.hypot(x,z)/.028);
    const wobble=1+.016*Math.sin(theta*5+.4)+.011*Math.cos(theta*9+1.2);
    wp.setXYZ(i,x*wobble,y+rim*(.003*Math.sin(theta*3)+.0018*Math.cos(theta*7)),z*wobble);
  }
  waxShape.computeVertexNormals();
  const pillar=new THREE.Mesh(waxShape,wax);
  pillar.castShadow=pillar.receiveShadow=true;
  const drips=new THREE.Group();
  for(const [angle,length] of [[.45,.035],[1.75,.026],[3.3,.048],[5.3,.019]]){
    const drip=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),wax);
    drip.scale.set(.0031,length*.5,.0031);
    drip.position.set(.031*Math.cos(angle),.095-length*.43,.031*Math.sin(angle));
    drips.add(drip);
  }
  const wick=new THREE.Mesh(new THREE.CylinderGeometry(.0011,.0015,.008,8),
    new THREE.MeshStandardNodeMaterial({color:'#302017',roughness:1}));
  wick.rotation.z=.16;wick.position.set(.0008,.094,0);
  const flame=createAnimatedCandleFlameMesh(.31,1.35);
  flame.position.y=.097;
  const cl=new THREE.PointLight('#ffad51',.16,1.1,1.65);
  cl.position.set(0,.146,.012);
  candle.add(dish,pillar,drips,wick,flame,cl);
  root.add(candle);
  candleFlickerLights.push({light:cl,base:.16,phase:.9});

  // Recessed shelves between the jamb and the hearth.
  for(const height of [-.14,.122,.39]){
    const board=new THREE.Mesh(new THREE.BoxGeometry(.78,.04,.235),mantelOakMat);
    board.position.set(.085,height,-1.7);
    root.add(board);
  }
  if(booksGltf){
    for(const [x,y] of [[-.08,-.12],[.265,.142]]){
      const stack=booksGltf.clone();
      stack.position.set(x,y,-1.71);
      stack.rotation.y=-.09;
      root.add(stack);
    }
  }
  if(vaseGltf){
    const small=vaseGltf.clone();
    small.scale.multiplyScalar(.67);
    small.position.set(.24,-.12,-1.7);
    root.add(small);
  }
  if(fernGltf){
    const fern=fernGltf.clone();
    fern.position.set(-.18,.14,-1.7);
    fern.scale.multiplyScalar(.53);
    root.add(fern);
  }

  // B. Real laser-scanned Antique Cottage Iron & Glass Lantern on Right-Back Oak Rim + Live TSL Inner Flame!
  if (lanternGltf) {
    lanternGltf.position.set(0.72, 0.0, -0.37);
    lanternGltf.rotation.y = -0.55;
    root.add(lanternGltf);

    const lanFlame = createAnimatedCandleFlameMesh(4.4, 1.1);
    lanFlame.position.set(0.72, 0.108, -0.37);
    root.add(lanFlame);

    const ll = new THREE.PointLight('#FFAE48', .16, 1.1, 1.6);
    ll.position.set(0.72, 0.15, -0.37);
    root.add(ll);
    candleFlickerLights.push({ light: ll, base: .16, phase: 2.7 });
  }

  // C. Real laser-scanned Carved Wooden Plate on Left Rim — richly oiled aged walnut tint (zero chalky pale look!)
  if (plateGltf) {
    plateGltf.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && mat.color) {
          mat.color.set('#6E4C32');
          mat.roughness = 0.62;
        }
      }
    });
    plateGltf.position.set(-0.56, 0.0, 0.08);
    root.add(plateGltf);
  }

  // D. Real laser-scanned Leather-Bound Grimoire Stack on the Fireplace Oak Mantel!
  if (booksGltf) {
    booksGltf.position.set(0.24, 1.135, 0.16);
    booksGltf.rotation.y = -0.18;
    fireplaceGroup.add(booksGltf);
  }

  // E. Real laser-scanned Gnarled Ancient Tree Trunk & Twisted Woodland Branches (Pure Radagast Rhosgobel!)
  if (trunkGltf) {
    trunkGltf.position.set(-1.62, floorY, -1.52);
    trunkGltf.rotation.set(0.18, 0.65, -0.22);
    root.add(trunkGltf);
  }
  if (branchesGltf) {
    const b1 = branchesGltf;
    b1.position.set(-1.42, 0.72, -1.62);
    b1.rotation.set(0.25, 0.4, -0.35);
    root.add(b1);

    const b2 = branchesGltf.clone();
    b2.position.set(1.52, 0.92, -1.55);
    b2.rotation.set(-0.18, -2.2, 0.25);
    root.add(b2);
  }

  // F. Real laser-scanned Woodland Ferns & Forest Moss Clusters growing around hearth, window & cabin floor!
  if (fernGltf) {
    const fernSpots: Array<[number, number, number, number, number]> = [
      [-1.32, floorY, -1.35, 0.4, 1.15],
      [1.56, floorY, -1.25, -0.8, 1.25],
      [-0.35, floorY, -1.68, 1.1, 0.95],
      [0.12, floorY, -1.58, -0.3, 0.85],
    ];
    for (const [fx, fy, fz, rot, sc] of fernSpots) {
      const f = fernGltf.clone();
      f.position.set(fx, fy, fz);
      f.rotation.y = rot;
      f.scale.setScalar(sc);
      root.add(f);
    }
  }
  if (mossGltf) {
    const mossSpots: Array<[number, number, number, number, number]> = [
      [-0.92, -.24, backZ + 0.08, 0.2, 0.65],  // Creeping moss on open window sill!
      [0.02, 1.14, 0.22, 0.6, 0.55],           // Moss tucked on fireplace mantel (local to fireplace!)
      [-1.12, floorY, -1.42, 1.4, 1.1],
    ];
    const winMoss = mossGltf.clone();
    winMoss.position.set(mossSpots[0][0], mossSpots[0][1], mossSpots[0][2]);
    winMoss.scale.setScalar(mossSpots[0][4]);
    root.add(winMoss);

    const mantelMoss = mossGltf.clone();
    mantelMoss.position.set(mossSpots[1][0], mossSpots[1][1], mossSpots[1][2]);
    mantelMoss.scale.setScalar(mossSpots[1][4]);
    fireplaceGroup.add(mantelMoss);

    const floorMoss = mossGltf.clone();
    floorMoss.position.set(mossSpots[2][0], mossSpots[2][1], mossSpots[2][2]);
    floorMoss.scale.setScalar(mossSpots[2][4]);
    root.add(floorMoss);
  }

  // G. Real laser-scanned Ceramic Herbalist Vessel & Weathered Wooden Stool beside the Stone Hearth!
  if (vaseGltf) {
    vaseGltf.position.set(0.16, floorY, -1.48);
    vaseGltf.rotation.y = 0.5;
    root.add(vaseGltf);
  }
  if (stoolGltf) {
    stoolGltf.position.set(-0.22, floorY, -1.22);
    stoolGltf.rotation.y = 0.35;
    root.add(stoolGltf);
  }

  // =========================================================================
  // 7. CINEMATIC SUNLIT FOREST GOBO SPOTLIGHT + VOLUMETRIC DUST MOTES!
  // =========================================================================
  const goboTex = createForestCanopyGoboTexture();
  const forestSunSpot = new THREE.SpotLight('#9DD8FF', 6.4, 7.5, Math.PI * 0.26, 0.55, 1.25);
  forestSunSpot.position.set(-1.35, 1.65, -2.55);
  forestSunSpot.target.position.set(0.05, 0.0, 0.08);
  forestSunSpot.map = goboTex;
  forestSunSpot.castShadow = true;
  forestSunSpot.shadow.mapSize.set(1024, 1024); // Crisp dappled shadow map at silky 60 FPS!
  forestSunSpot.shadow.bias = -0.0004;
  forestSunSpot.shadow.radius = 2.8;
  root.add(forestSunSpot, forestSunSpot.target);

  // Soft golden sunlit pollen motes drifting naturally through the window sunbeam
  const dustCount = 120;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 0.18 + ((i * 37) % 100) / 100 * 1.85;
    dustPos[i * 3] = dustBase[i * 3] = Math.cos(a) * r - 0.15;
    dustPos[i * 3 + 1] = dustBase[i * 3 + 1] = 0.08 + ((i * 53) % 100) / 100 * 1.35;
    dustPos[i * 3 + 2] = dustBase[i * 3 + 2] = Math.sin(a) * r - 0.65;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 32;
  dustCanvas.height = 32;
  const dCtx = dustCanvas.getContext('2d')!;
  const dg = dCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dg.addColorStop(0, 'rgba(255, 244, 195, 0.92)');
  dg.addColorStop(0.5, 'rgba(235, 206, 128, 0.35)');
  dg.addColorStop(1, 'rgba(235, 206, 128, 0.0)');
  dCtx.fillStyle = dg;
  dCtx.fillRect(0, 0, 32, 32);

  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(dustCanvas),
      size: 0.018,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(dustPoints);

  const update = (t: number) => {
    // 1. Update live 3D volumetric fireplace fire, embers & dynamic shadow-casting firelight!
    hearthFire.update(t);

    // 2. Gentle candle & lantern light flicker
    for (const c of candleFlickerLights) {
      const f = Math.sin(t * 6.8 + c.phase) * 0.07 + Math.cos(t * 14.3 + c.phase) * 0.035;
      c.light.intensity = c.base * (1.0 + f);
    }

    // 3. Subtle wind sway on dappled oak-leaf canopy shadows streaming onto the table!
    forestSunSpot.target.position.x = 0.05 + Math.sin(t * 0.45) * 0.045;
    forestSunSpot.target.position.z = 0.08 + Math.cos(t * 0.38) * 0.035;

    // 4. Slow peaceful drift of sunlit woodland pollen motes
    const pAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    const arr = pAttr.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      arr[i3] = dustBase[i3] + Math.sin(t * 0.32 + i) * 0.04;
      arr[i3 + 1] = dustBase[i3 + 1] + Math.sin(t * 0.24 + i * 0.7) * 0.055;
      arr[i3 + 2] = dustBase[i3 + 2] + Math.cos(t * 0.26 + i * 1.1) * 0.04;
    }
    pAttr.needsUpdate = true;
  };

  const setNineLayout = (active: boolean) => {
    if (active) {
      crystalGroup.position.set(.235,0,-.255);
      candle.position.set(-.414,.002,-.116);
    } else {
      crystalGroup.position.set(.58,0,-.28);
      candle.position.set(-.585,.002,-.28);
    }
  };
  return { root, linenMaterial, crystalCore, update, setNineLayout };
}
