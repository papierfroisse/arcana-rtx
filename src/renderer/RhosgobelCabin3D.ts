import {cabinClock} from './CabinHours.ts';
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
import {makeWindowIvy,makeMortar,makeFireDogs} from './CottageDetails.ts';
import {buildLinenRunnerGeometry,buildRunnerThreads} from './LinenRunner.ts';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createQuarriedStoneMaterial, makeStoneBlock, makeArchWedge, mergeArtBatch,
  makeBentTimber, makeCeramicBottle, makeHangingHerbs, makeTableHerbs, neutralizeTextile,
} from './CabinArtDetails.ts';
import { backWallPanels, CABIN_WALL, WINDOW_OPENING, WINDOW_KEY, windowRayAt, windowTarget, FIREPLACE, TABLE_CANDLE, CABIN_TABLE, candleOutput, candleFlicker } from './CabinLighting.ts';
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
  setNineLayout: (active: boolean,portrait?:boolean) => void;
  update(elapsedTime: number,wind?:number): void;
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
export async function buildRhosgobelCabin3D(assetRoot = '/rhosgobel', compactForest = false): Promise<RhosgobelCabinHandles> {
  const root = new THREE.Group();
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  const modelsTask = Promise.all([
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

  // 1. Load ALL 6 genuine CC0 Poly Haven 2K photogrammetry PBR texture triples + sunlit forest exterior in parallel!
  const [stonePBR, oakPBR, mantelOakPBR, linenPBR, barkPBR, groundPBR, plasterPBR, forestExtTex] = await Promise.all([
    loadPolyHavenPBR(texLoader, assetRoot, 'mossy_stone_wall', 2.4, 1.4),
    loadPolyHavenPBR(texLoader, assetRoot, 'oak_wood_planks', 1.7, 1.15),
    loadPolyHavenPBR(texLoader, assetRoot, 'oak_wood_planks', 0.9, 0.25),
    loadPolyHavenPBR(texLoader, assetRoot, 'rough_linen', 3.0, 2.2),
    loadPolyHavenPBR(texLoader, assetRoot, 'bark_brown_02', 1.5, 3.0),
    loadPolyHavenPBR(texLoader, assetRoot, 'forest_ground_04', 3.5, 3.5),
    loadPolyHavenPBR(texLoader, assetRoot, 'clay_plaster', 2.4, 1.6),
    texLoader.loadAsync('/woodland-dusk.webp').catch(()=>texLoader.loadAsync(compactForest?'/mobile-art/forest.webp':'/env/enchanted_forest_vista.jpg').catch(() => compactForest?texLoader.loadAsync('/env/enchanted_forest_vista.jpg').catch(()=>null):null)),
  ]);

  const stoneMat = makePBRMaterial(stonePBR, { normalScale: 1.45, roughness: 0.94, metalness: 0.02 });
  const quarriedStone = createQuarriedStoneMaterial();
  const oakMat = makePBRMaterial(oakPBR, { color: '#B49070', normalScale: 1.24, roughness: 0.79, metalness: 0.0, clearcoat: 0.035 });
  const mantelOakMat = makePBRMaterial(mantelOakPBR, { color: '#9B8C78', normalScale: 1.03, roughness: 0.85, metalness: 0.02 });
  const barkMat = makePBRMaterial(barkPBR, { color: '#BFA892', normalScale: 1.55, roughness: 0.94, metalness: 0.01 });
  const groundMat = makePBRMaterial(groundPBR, { normalScale: 1.35, roughness: 0.96, metalness: 0.0 });
  const plasterMat = makePBRMaterial(plasterPBR, { color: '#C9BEA8', normalScale: 1.1, roughness: 0.92, metalness: 0.01 });

  // Grounded natural herbalist woven moss-linen runner material (ZERO plastic!)
  const linenMaterial = makePBRMaterial({...linenPBR,diffuse:neutralizeTextile(linenPBR.diffuse)}, {
    color: '#797A5F',
    normalScale: 1.48,
    roughness: 0.96,
    metalness: 0.0,
    sheen: .13,
    sheenColor: '#A49A81',
  });

  // =========================================================================
  // 2. HERO FOREGROUND: REAL 3D WEATHERED OAK PLANK TAROT TABLE (1.56m x 1.14m)
  // Wide enough that Desktop & Mobile Portrait ALWAYS rest cleanly over rich 2K wood grain!
  // =========================================================================
  const tableGroup = new THREE.Group();
  const plankCount = 7;
  const planks:THREE.BufferGeometry[]=[];
  const tableW = CABIN_TABLE.halfWidth*2;
  const tableD = CABIN_TABLE.halfDepth*2;
  const plankD = tableD / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const pz = -tableD * 0.5 + (i + 0.5) * plankD;
    const hJitter = ((i * 19) % 5 - 2) * 0.0005;
    const plankGeo=new RoundedBoxGeometry(tableW,.056+hJitter,plankD-.0035,2,.0038);
    const uv=plankGeo.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setXY(n,uv.getX(n)+(i%3)*.06,(i+uv.getY(n))/plankCount);
    planks.push(plankGeo.translate(0,-.029+hJitter*.5,pz));
  }
  const tableTop=mergeArtBatch(planks,oakMat);
  tableTop.castShadow=true;
  tableGroup.add(tableTop);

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

  // Organic woven linen. The play surface is planar in metric coordinates;
  // the uneven hem and folds exist in geometry instead of a flat decal.
  linenMaterial.vertexColors=true;
  linenMaterial.side=THREE.DoubleSide;
  const linenRunner=new THREE.Mesh(buildLinenRunnerGeometry(),linenMaterial);
  linenRunner.name='Cabin.linenRunner';
  linenRunner.receiveShadow=true;
  linenRunner.castShadow=true;
  const sprig=makeTableHerbs();
  tableGroup.add(linenRunner,buildRunnerThreads(),sprig);
  // Broad textile occlusion from props. Restore the original dye when the
  // candle and crystal move out onto bare oak for wider layouts.
  const cloth=linenRunner.geometry.attributes;
  const originalDye=cloth.color.array.slice();
  function dressRunner(active:boolean){
    sprig.visible=active;
    for(let i=0;i<cloth.position.count;i++){
      const x=cloth.position.getX(i),z=cloth.position.getZ(i);
      const candleDistance=Math.hypot(x-candle.position.x,z-candle.position.z);
      const ballDistance=Math.hypot(x-.235,z+.255);
      const candleShade=.60*(1-THREE.MathUtils.smoothstep(candleDistance,.041,.096));
      const glassShade=.39*(1-THREE.MathUtils.smoothstep(ballDistance,.023,.09));
      const stemShade=.31*Math.exp(-(((x-.246)/.088)**2+((z-.125-(x-.246)*.68)/.036)**2));
      const weight=active?1-candleShade-glassShade-stemShade:1;
      cloth.color.setXYZ(i,originalDye[3*i]*weight,originalDye[3*i+1]*weight,originalDye[3*i+2]*weight);
    }
    cloth.color.needsUpdate=true;
  }
  root.add(tableGroup);

  // =========================================================================
  // 3. REAL 3D RHOSGOBEL CABIN ARCHITECTURE (ZERO FLAT JPEG WALL!)
  // =========================================================================
  const floorY = CABIN_WALL.bottom;
  const backZ = WINDOW_OPENING.z;

  // Real 3D mossy forest cottage floor (`forest_ground_04` 2K PBR)
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), groundMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = floorY;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Every shadow-casting panel of the back wall is described by the same
  // aperture as the window light. Interior side walls need only receive.
  const addWallSegment = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material, rotY = 0, casts=false) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w,h,WINDOW_OPENING.depth),mat);
    wall.position.set(x,y,z);
    wall.rotation.y=rotY;
    wall.receiveShadow=true;
    wall.castShadow=casts;
    root.add(wall);
  };
  for(const panel of backWallPanels()){
    addWallSegment(panel.right-panel.left,panel.top-panel.bottom,(panel.right+panel.left)/2,
      (panel.top+panel.bottom)/2,backZ,panel.surface==='stone'?stoneMat:plasterMat,0,true);
  }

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
  winGroup.position.set((WINDOW_OPENING.left+WINDOW_OPENING.right)/2,
    (WINDOW_OPENING.bottom+WINDOW_OPENING.top)/2,backZ+.02);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.075, 0.28), oakMat);
  sill.position.set(0, -0.57, 0.04);
  sill.castShadow=sill.receiveShadow=true;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.095, 0.26), oakMat);
  lintel.position.set(0, 0.57, 0.02);
  lintel.castShadow=lintel.receiveShadow=true;
  const mullionV = buildGnarledTimberBeam(0.022, 0.024, 1.12, barkMat, 1.4);
  mullionV.position.set(0, 0, 0);
  const mullionH = buildGnarledTimberBeam(0.020, 0.022, 1.24, barkMat, 3.8);
  mullionH.rotation.z = Math.PI / 2;
  mullionH.position.set(0, 0.04, 0);
  winGroup.add(sill, lintel, mullionV, mullionH);
  // Diamond glazing clipped to the actual opening, ending inside the frame.
  const lead = new THREE.MeshStandardNodeMaterial({color:0x544d40,metalness:.45,roughness:.65});
  const lattice:THREE.BufferGeometry[]=[];
  for(const sign of [-1,1]){
    for(let n=-5;n<=5;n++){
      const intercept=n*.205;
      const slope=sign*.47;
      const y0=Math.max(-.51,Math.min((-.61-intercept)/slope,(.61-intercept)/slope));
      const y1=Math.min(.52,Math.max((-.61-intercept)/slope,(.61-intercept)/slope));
      if(y1<=y0)continue;
      const p=new THREE.Vector3(intercept+slope*y0,y0,-.013),q=new THREE.Vector3(intercept+slope*y1,y1,-.013);
      const delta=q.clone().sub(p),g=new THREE.BoxGeometry(.0075,delta.length(),.010);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));
      g.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);
      lattice.push(g);
    }
  }
  const glazing=mergeArtBatch(lattice,lead);
  glazing.castShadow=true;winGroup.add(glazing);
  for(const x of [-.64,.64]){
    const jamb=new THREE.Mesh(new RoundedBoxGeometry(.078,1.14,.24,2,.006),mantelOakMat);
    jamb.position.set(x,0,.045);jamb.castShadow=jamb.receiveShadow=true;winGroup.add(jamb);
  }
  root.add(winGroup,makeWindowIvy());

  // Cool woodland at dusk, behind dimensional trunks and the lead lattice.
  const exteriorGroup = new THREE.Group();
  let forestTint:THREE.Color|undefined;
  if (forestExtTex) {
    forestExtTex.colorSpace = THREE.SRGBColorSpace;
    const forestBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 3.8),
      new THREE.MeshBasicNodeMaterial({ map: forestExtTex, color: new THREE.Color(.80, .96, 1.08) }),
    );
    forestTint=forestBackdrop.material.color;
    forestBackdrop.position.set(-1.72, .18, -4.45);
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
  // Raise the hearth seat just enough that the logs and opening remain visible
  // over the tabletop at the established low camera, without moving the camera.
  fireplaceGroup.position.set(...FIREPLACE.position);
  fireplaceGroup.rotation.y=FIREPLACE.yaw;
  const stones:THREE.BufferGeometry[]=[];
  const innerR=FIREPLACE.openingRadius,outerR=.43,springY=FIREPLACE.springY;
  let seed=1;
  // Foundation and slightly uneven hearth stones. Each exposed block is a
  // volume, with narrow recessed joints instead of a pattern baked on a plane.
  for(let i=0;i<5;i++){
    stones.push(makeStoneBlock(.222,.12,.62,(i-2)*.226,.07,.08,seed++));
  }
  for(const side of [-1,1]){
    for(let row=0;row<3;row++){
      const y=.174+row*.085;
      stones.push(makeStoneBlock(.244,.083,.46,side*.437,y,.045,seed++));
    }
    // Outer shoulder stones support the stone arch.
    for(let row=0;row<3;row++){
      const y=.405+row*.105;
      const span=Math.sqrt(Math.max(0,outerR*outerR-(y-springY)*(y-springY)));
      const start=Math.max(.31,span+.010);
      const width=.57-start;
      if(width>.065)stones.push(makeStoneBlock(width-.009,.097,.40,side*(start+width/2),y,.055,seed++));
    }
  }
  // Individually bevelled true voussoirs around the semicircular opening.
  const segments=11;
  for(let i=0;i<segments;i++){
    const a=i/segments*Math.PI+.014,b=(i+1)/segments*Math.PI-.014;
    stones.push(makeArchWedge(a,b,innerR,outerR,springY,.245,seed++));
  }
  const front=mergeArtBatch(stones,quarriedStone);
  front.castShadow=true;fireplaceGroup.add(front);

  const mortar=new THREE.MeshStandardNodeMaterial({color:0x49443a,roughness:1});
  // Recessed mortar surround backs the real separated blocks. The actual
  // arched void stays open; there are no accidental black gaps in the joints.
  const surround=new THREE.Shape();
  surround.moveTo(-.575,.102);surround.lineTo(.575,.102);
  surround.lineTo(.575,.817);surround.lineTo(-.575,.817);surround.closePath();
  const hole=new THREE.Path();
  hole.moveTo(-innerR,.124);hole.lineTo(-innerR,springY);
  hole.absarc(0,springY,innerR,Math.PI,0,true);
  hole.lineTo(innerR,.124);hole.closePath();
  surround.holes.push(hole);
  const backing=new THREE.Mesh(new THREE.ExtrudeGeometry(surround,{depth:.085,bevelEnabled:false,curveSegments:18}),mortar);
  backing.position.z=.025;backing.receiveShadow=true;fireplaceGroup.add(backing);
  // Deep dark firebox, with soot on actual brick courses at the rear.
  const back=new THREE.Mesh(new THREE.BoxGeometry(.79,.70,.09),mortar);
  back.position.set(0,.41,-.245);back.receiveShadow=true;fireplaceGroup.add(back);
  const firebricks:THREE.BufferGeometry[]=[];
  for(let row=0;row<7;row++){
    for(let col=0;col<4;col++){
      const x=-.30+col*.194+(row%2)*.028;
      firebricks.push(makeStoneBlock(.184,.075,.075,x,.17+row*.080,-.184,seed++,true));
    }
  }
  const lining=mergeArtBatch(firebricks,quarriedStone);
  fireplaceGroup.add(lining);
  // Return walls and dark recessed ceiling; the arch shields their edges.
  for(const side of [-1,1]){
    const wall=new THREE.Mesh(new RoundedBoxGeometry(.11,.54,.56,2,.01),mortar);
    wall.position.set(side*.342,.41,.035);wall.receiveShadow=true;fireplaceGroup.add(wall);
  }
  const roof=new THREE.Mesh(new THREE.BoxGeometry(.84,.15,.46),mortar);
  roof.position.set(0,.785,.02);fireplaceGroup.add(roof);
  // Oak lintel, structural chimney above it, rough real relief on lower stack.
  const mantel=new THREE.Mesh(new RoundedBoxGeometry(1.23,.105,.48,2,.012),mantelOakMat);
  mantel.position.set(0,.861,.115);mantel.castShadow=mantel.receiveShadow=true;
  fireplaceGroup.add(mantel);
  const chimney=new THREE.Mesh(new THREE.CylinderGeometry(.33,.57,1.63,4),stoneMat);
  chimney.rotation.y=Math.PI/4;chimney.scale.set(1.25,1,.75);
  chimney.position.set(0,1.73,0);chimney.receiveShadow=true;fireplaceGroup.add(chimney);

  const hearthFire:AnimatedHearthFireHandles=createAnimatedHearthFire();
  hearthFire.group.position.set(0,.14,.015);
  hearthFire.group.scale.set(.91,.70,.91);
  fireplaceGroup.add(hearthFire.group,makeFireDogs());
  root.add(fireplaceGroup);

  // =========================================================================
  // 5. TRUE 4K OPTICAL CRYSTAL BALL (CHROMATIC DISPERSION + ROOT CRADLE + CAUSTIC DISC)
  // =========================================================================
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0.235, 0.0, -0.255);

  crystalGroup.add(buildTwistedRootCrystalStand(barkMat));
  crystalGroup.add(createCrystalCausticDisc());

  const opticalGlassMat = createOptical4KGlassMaterial('#FAF8F2', 0.065);
  const crystalSphere = new THREE.Mesh(new THREE.SphereGeometry(0.062, 40, 32), opticalGlassMat);
  crystalSphere.position.y = 0.095;
  crystalSphere.castShadow = false; // Glass should not cast an opaque black shadow.
  crystalGroup.add(crystalSphere);

  // Subtle mystical inner shimmer core (very delicate so optical refraction & dispersion shine clearly!)
  const crystalCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 24, 24),
    new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color(.85, .72, .48),
      transparent: true,
      opacity: 0.012,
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
  ] = await modelsTask;

  const candleFlickerLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];

  // A single short beeswax candle in a turned brass saucer.
  const candle=new THREE.Group();
  candle.position.set(...TABLE_CANDLE.position);
  const brass=new THREE.MeshStandardNodeMaterial({color:0xc38d48,metalness:.86,roughness:.31});
  const wax=new THREE.MeshPhysicalNodeMaterial({color:0xeeb671,roughness:.63,emissive:0x321503,clearcoat:.06,clearcoatRoughness:.62});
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
  const waxParts:THREE.BufferGeometry[]=[waxShape];
  const poolGeo=new THREE.LatheGeometry(
    [[0,.009],[.034,.009],[.043,.010],[.044,.013],[.032,.016],[0,.016]]
    .map(([r,y])=>new THREE.Vector2(r,y)),44);
  const waxPool=poolGeo.attributes.position;
  for(let i=0;i<waxPool.count;i++){
    const x=waxPool.getX(i),z=waxPool.getZ(i),theta=Math.atan2(z,x);
    const w=1+.09*Math.sin(theta*5+.6)+.045*Math.sin(theta*11);
    waxPool.setXYZ(i,x*w,waxPool.getY(i),z*w);
  }
  poolGeo.computeVertexNormals();waxParts.push(poolGeo);
  for(const [angle,length,offset] of [[.45,.055,.12],[1.45,.034,-.14],[2.12,.071,.09],
      [3.3,.048,-.1],[4.4,.030,.15],[5.3,.062,-.08]]){
    const pts:Array<THREE.Vector3>=[];
    for(let i=0;i<5;i++){
      const t=i/4,a=angle+offset*Math.sin(t*2.7),r=.0309+.0036*Math.sin(t*Math.PI*.85);
      pts.push(new THREE.Vector3(r*Math.cos(a),.098-length*t,r*Math.sin(a)));
    }
    const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.0020,7,false);
    const tip=new THREE.SphereGeometry(.0025,10,8);
    tip.scale(1,1.65,1).translate(pts[4]!.x,pts[4]!.y,pts[4]!.z);
    waxParts.push(geo,tip);
  }
  const pillar=mergeArtBatch(waxParts,wax);
  pillar.castShadow=true;
  const waxVertices=pillar.geometry.attributes.position;
  const honey=new Float32Array(waxVertices.count*3);
  for(let i=0;i<waxVertices.count;i++){
    const crown=THREE.MathUtils.smoothstep(waxVertices.getY(i),.04,.101);
    honey.set([.83+.17*crown,.69+.31*crown,.55+.40*crown],i*3);
  }
  wax.vertexColors=true;
  pillar.geometry.setAttribute('color',new THREE.BufferAttribute(honey,3));
  const wick=new THREE.Mesh(new THREE.CylinderGeometry(.0011,.0015,.008,8),
    new THREE.MeshStandardNodeMaterial({color:'#302017',roughness:1}));
  wick.rotation.z=.16;wick.position.set(.0008,.094,0);
  const flame=createAnimatedCandleFlameMesh(.31,1.35);
  flame.position.y=TABLE_CANDLE.flameY;
  const cl=new THREE.PointLight(TABLE_CANDLE.color,TABLE_CANDLE.intensity,TABLE_CANDLE.distance,TABLE_CANDLE.decay);
  cl.position.set(0,TABLE_CANDLE.lightY,.003);
  // Local halo follows the flame even with postprocessing off. Depth-tested
  // so cards and Squiky can occlude it without a second full-screen pass.
  const haloCanvas=document.createElement('canvas');
  haloCanvas.width=haloCanvas.height=96;
  const paint=haloCanvas.getContext('2d')!;
  const falloff=paint.createRadialGradient(48,48,0,48,48,48);
  for(const [at,alpha] of [[0,1],[.13,.64],[.32,.21],[.66,.047],[1,0]]){
    falloff.addColorStop(at,'rgba(255,255,255,'+alpha+')');
  }
  paint.fillStyle=falloff;paint.fillRect(0,0,96,96);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({
    map:new THREE.CanvasTexture(haloCanvas),color:0xffa348,blending:THREE.AdditiveBlending,
    depthWrite:false,transparent:true,opacity:.36,toneMapped:false,
  }));
  halo.position.y=TABLE_CANDLE.flameY+.021;
  halo.scale.set(.144,.169,1);
  candle.add(dish,pillar,wick,flame,halo,cl);
  root.add(candle);


  // Recessed apothecary shelves. Deep backing and asymmetric curved timber
  // give the room architectural layering behind Squiky rather than a flat wall.
  const shelfBackMat=new THREE.MeshPhysicalNodeMaterial({
    color:'#706458',map:neutralizeTextile(mantelOakPBR.diffuse),normalMap:mantelOakPBR.normal,
    normalScale:new THREE.Vector2(.65,.65),roughness:.95,
  });
  const shelfBoards=Array.from({length:6},(_,i)=>
    new RoundedBoxGeometry(.137,.94,.055,2,.003).translate(-.265+i*.138,.20,-1.828));
  const shelves=mergeArtBatch([-.14,.122,.39,.66].map(height=>
    new RoundedBoxGeometry(.82,.048,.29,2,.005).translate(.085,height,-1.69)),mantelOakMat);
  shelves.castShadow=true;
  root.add(mergeArtBatch(shelfBoards,shelfBackMat),shelves);
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  root.add(makeBentTimber([V(-.39,-.64,-1.72),V(-.34,-.21,-1.64),V(-.42,.16,-1.61),V(-.29,.50,-1.67),V(-.13,.91,-1.82)],.095,.055,barkMat,3));
  root.add(makeBentTimber([V(.51,-.66,-1.73),V(.53,-.25,-1.65),V(.47,.13,-1.65),V(.54,.43,-1.70),V(.56,.91,-1.76)],.084,.055,barkMat,7));
  if(booksGltf){
    const stack=booksGltf.clone();
    stack.position.set(-.12,-.115,-1.67);stack.rotation.y=-.10;root.add(stack);
    const smallBooks=booksGltf.clone();smallBooks.scale.multiplyScalar(.73);
    smallBooks.rotation.y=.12;smallBooks.position.set(.26,.145,-1.68);root.add(smallBooks);
  }
  if(vaseGltf){
    const small=vaseGltf.clone();small.scale.multiplyScalar(.68);
    small.position.set(.25,-.115,-1.67);root.add(small);
  }
  root.add(makeMortar());
  for(const [x,y,r,h,clr] of [
    [-.18,.145,.041,.148,'#8e7960'],[-.081,.146,.031,.119,'#5d6e65'],
    [-.11,.415,.051,.157,'#777263'],
    [.09,.415,.042,.118,'#735849'],[.28,.415,.036,.16,'#a18c6a'],
  ] as const){
    const bottle=makeCeramicBottle(r,h,clr,x*12);bottle.position.set(x,y,-1.62);root.add(bottle);
  }
  if(fernGltf){
    const fern=fernGltf.clone();fern.position.set(-.31,-.117,-1.61);
    fern.scale.multiplyScalar(.46);root.add(fern);
  }
  for(const [x,y,z,length,seed] of [[-.20,.677,-1.53,.39,2],[.02,.675,-1.54,.28,3],[.37,.674,-1.54,.33,4]]){
    const herbs=makeHangingHerbs(length,seed);herbs.position.set(x,y,z);root.add(herbs);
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
    booksGltf.position.set(0.24, .916, 0.16);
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
      [0.02, .92, 0.22, 0.6, 0.55],           // Moss tucked on fireplace mantel (local to fireplace!)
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
  const goboTex=createForestCanopyGoboTexture();
  const forestSunSpot=new THREE.SpotLight(WINDOW_KEY.color,WINDOW_KEY.intensity,
    WINDOW_KEY.distance,WINDOW_KEY.angle,WINDOW_KEY.penumbra,WINDOW_KEY.decay);
  forestSunSpot.position.set(...WINDOW_KEY.position);
  forestSunSpot.target.position.set(...WINDOW_KEY.target);
  forestSunSpot.map=goboTex;
  // One shadow pass only, now genuinely passing through the mullions and
  // aperture instead of shining through the wall above it.
  forestSunSpot.castShadow=true;
  const shadowSize=compactForest?1024:2048;
  forestSunSpot.shadow.mapSize.set(shadowSize,shadowSize);
  forestSunSpot.shadow.camera.near=.12;
  forestSunSpot.shadow.camera.far=WINDOW_KEY.distance;
  forestSunSpot.shadow.bias=-.00015;
  forestSunSpot.shadow.normalBias=.0011;
  forestSunSpot.shadow.intensity=.87;
  root.add(forestSunSpot,forestSunSpot.target);

  // Fine motes restricted to the window beam, not glitter across the room.
  const dustCount=64;
  const dustPos=new Float32Array(dustCount*3);
  const dustBase=new Float32Array(dustCount*3);
  for(let i=0;i<dustCount;i++){
    const z=-1.82+((i*37)%dustCount)/(dustCount-1)*1.51;
    const [x,y]=windowRayAt(z);
    const a=i*2.39996,r=.09+((i*13)%31)/31*.17;
    dustPos[i*3]=dustBase[i*3]=x+Math.cos(a)*r;
    dustPos[i*3+1]=dustBase[i*3+1]=Math.max(.06,y+Math.sin(a)*r);
    dustPos[i*3+2]=dustBase[i*3+2]=z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 32;
  dustCanvas.height = 32;
  const dCtx = dustCanvas.getContext('2d')!;
  const dg = dCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dg.addColorStop(0, 'rgba(220, 237, 247, 0.82)');
  dg.addColorStop(0.5, 'rgba(188, 210, 221, 0.25)');
  dg.addColorStop(1, 'rgba(188, 210, 221, 0.0)');
  dCtx.fillStyle = dg;
  dCtx.fillRect(0, 0, 32, 32);

  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(dustCanvas),
      size: 0.008,
      transparent: true,
      opacity: 0.40,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(dustPoints);

  const forestBase=forestTint?.clone(),sunBase=forestSunSpot.color.clone();
  const clock=cabinClock(({forest,light,power})=>{
    if(forestBase&&forestTint)forestTint.setRGB(...forest).multiply(forestBase);
    forestSunSpot.color.setRGB(...light).multiply(sunBase);
    forestSunSpot.intensity=WINDOW_KEY.intensity*power;
  });
  const update = (t: number,wind=0) => {
    clock();
    // 1. Update live 3D volumetric fireplace fire, embers & dynamic shadow-casting firelight!
    hearthFire.update(t);

    // 2. Gentle candle & lantern light flicker
    for (const c of candleFlickerLights) {
      c.light.intensity=c.base*candleFlicker(t,c.phase);
    }

    // The lathe starts at the wick. Only the table candle catches the gust.
    flame.rotation.z=.49*wind;
    flame.scale.y=1-.18*Math.abs(wind);
    halo.position.x=cl.position.x=-.012*wind;
    cl.intensity=TABLE_CANDLE.intensity*candleOutput(t,wind);
    halo.material.opacity=.36*cl.intensity/TABLE_CANDLE.intensity;
    // 3. Subtle wind sway on dappled oak-leaf canopy shadows streaming onto the table!
    forestSunSpot.target.position.set(...windowTarget(t));

    // 4. Slow peaceful drift of sunlit woodland pollen motes
    const pAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    const arr = pAttr.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      arr[i3] = dustBase[i3] + Math.sin(t * 0.32 + i) * 0.017;
      arr[i3 + 1] = dustBase[i3 + 1] + Math.sin(t * 0.24 + i * 0.7) * 0.022;
      arr[i3 + 2] = dustBase[i3 + 2] + Math.cos(t * 0.26 + i * 1.1) * 0.018;
    }
    pAttr.needsUpdate = true;
  };

  let lastLayout='';
  const setNineLayout = (active: boolean,portrait=false) => {
    const layout=active?(portrait?'vertical':'horizontal'):'wide';
    if(lastLayout===layout)return;
    lastLayout=layout;
    if (active) {
      crystalGroup.position.set(.235,0,-.255);
      candle.position.set(...(portrait?TABLE_CANDLE.portraitPosition:TABLE_CANDLE.position));
    } else {
      crystalGroup.position.set(.58,0,-.28);
      candle.position.set(...TABLE_CANDLE.widePosition);
    }
    dressRunner(active);
  };
  return { root, linenMaterial, crystalCore, update, setNineLayout };
}
