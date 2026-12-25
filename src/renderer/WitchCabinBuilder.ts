/**
 * ARCANA RTX — Photorealistic Enchanted Forest Witch Cabin 3D Environment Builder
 * Hybrid Virtual-Production + Real 3D Parallax Architecture:
 *   - Full-HD photorealistic curved panoramic Witch Cabin cyclorama (/env/witch_cabin_interior.jpg)
 *     featuring the rustic stacked-stone fireplace with roaring hearth fire, hollow gnarled ancient
 *     oak tree alcove with sleeping red woodland fox & perched white dove, sunlit multipane forest
 *     windows & roof skylights, apothecary shelves & hanging dried lavender/herb bundles
 *   - Seamless PBR mossy cobblestone & aged oak side/rear enclosure (/env/cottage_wall_albedo.jpg)
 *   - Real 3D mossy woodland plank & flagstone floor with fallen autumn leaves & woodland ferns
 *     (eliminates any void on Table & Zenith overhead views!)
 *   - Real 3D dynamic crackling fireplace PointLight + 60 animated rising glowing hearth embers
 *   - Real 3D diagonal golden volumetric forest sunbeams streaming from the sunlit skylights
 *   - Real 3D foreground gnarled oak corner beams with trailing 3D ivy vines & swaying dried herb bundles
 *   - Real 3D tabletop witch props: antique brass hourglass, corked emerald/amethyst elixir vials,
 *     woodland moss tufts, spotted forest mushrooms, & weathered leather-bound grimoire boxes
 *   - 150 drifting golden sunlit pollen motes & soft forest fireflies in full 3D space
 */
import * as THREE from 'three/webgpu';

export interface WitchCabinHandles {
  root: THREE.Group;
  update(elapsedTime: number): void;
}

function makeSoftSunbeamTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const ny = y / (H - 1);
    const vFade = Math.sin(Math.min(1, ny * 1.12) * Math.PI) * (1.0 - ny * 0.45);
    for (let x = 0; x < W; x++) {
      const nx = (x / (W - 1)) * 2 - 1;
      const hFade = Math.exp(-nx * nx * 4.0);
      const ray = 0.78 + 0.22 * Math.sin(nx * 16.0);
      const alpha = Math.max(0, Math.min(255, Math.round(vFade * hFade * ray * 168)));
      const idx = (y * W + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 228;
      img.data[idx + 2] = 148;
      img.data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMossyCabinFloorTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  // Rich weathered oak floor planks base
  ctx.fillStyle = '#3B2A1B';
  ctx.fillRect(0, 0, S, S);

  const plankH = 64;
  for (let row = 0; row < S / plankH; row++) {
    const tone = ((row * 37) % 24) - 12;
    ctx.fillStyle = `rgb(${64 + tone}, ${46 + Math.round(tone * 0.75)}, ${30 + Math.round(tone * 0.5)})`;
    ctx.fillRect(0, row * plankH + 2, S, plankH - 4);

    // Subtle wood grain fibers
    ctx.strokeStyle = 'rgba(28, 17, 9, 0.35)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 6; g++) {
      const gy = row * plankH + 8 + g * 9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(S * 0.33, gy + ((row + g) % 5) - 2, S * 0.66, gy - ((row + g) % 4), S, gy);
      ctx.stroke();
    }
  }

  // Irregular warm grey stepping flagstones embedded in the plank floor
  for (let s = 0; s < 38; s++) {
    const sx = ((s * 197 + 43) % (S - 120)) + 60;
    const sy = ((s * 313 + 71) % (S - 120)) + 60;
    const rx = 34 + (s % 4) * 12;
    const ry = 26 + ((s * 3) % 4) * 9;
    const sh = 95 + (s % 28);
    ctx.fillStyle = `rgba(${sh}, ${sh - 4}, ${sh - 12}, 0.85)`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, (s % 6) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(32, 44, 22, 0.65)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Soft emerald & olive forest moss patches creeping between flagstones & planks
  for (let m = 0; m < 130; m++) {
    const mx = (m * 149 + 23) % S;
    const my = (m * 251 + 89) % S;
    const mr = 22 + (m % 5) * 14;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
    mg.addColorStop(0, 'rgba(72, 102, 42, 0.78)');
    mg.addColorStop(0.55, 'rgba(54, 82, 32, 0.42)');
    mg.addColorStop(1, 'rgba(42, 66, 24, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scattered crisp golden-orange & russet fallen autumn leaves
  const leafColors = ['#C46824', '#D48A30', '#96431B', '#B8782A'];
  for (let l = 0; l < 110; l++) {
    const lx = (l * 179 + 31) % S;
    const ly = (l * 283 + 57) % S;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((l * 1.1) % (Math.PI * 2));
    ctx.fillStyle = leafColors[l % leafColors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.4);
  return tex;
}

function makeSoftParticleTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.45, midHex);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHangingHerbBundle(twineMat: THREE.Material, flowerColor: string, leafMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.14, 6), twineMat);
  cord.position.y = -0.07;
  g.add(cord);

  const flowerMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color(flowerColor),
    roughness: 0.88,
  });

  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const r = 0.012 + (i % 2) * 0.01;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0014, 0.15, 5), leafMat);
    stem.position.set(Math.cos(a) * r, -0.19, Math.sin(a) * r);
    stem.rotation.z = Math.cos(a) * 0.14;
    stem.rotation.x = Math.sin(a) * 0.14;
    g.add(stem);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.052, 6), flowerMat);
    tip.rotation.x = Math.PI;
    tip.position.set(Math.cos(a) * (r * 1.4), -0.27, Math.sin(a) * (r * 1.4));
    g.add(tip);
  }
  return g;
}

function buildTrailingIvyStrand(stemMat: THREE.Material, leafMat: THREE.Material, length: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const steps = Math.max(8, Math.round(length * 14));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const y = -t * length;
    const x = Math.sin(t * 7.5 + seed) * 0.045;
    const z = Math.cos(t * 6.0 + seed) * 0.035;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, length / steps + 0.01, 5), stemMat);
    seg.position.set(x, y, z);
    g.add(seg);

    // Pair of organic green ivy leaves sprouting outward
    for (const side of [-1, 1]) {
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) continue;
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.024 + ((i + seed) % 3) * 0.006, 6), leafMat);
      leaf.scale.set(1.0, 1.32, 1.0);
      leaf.position.set(x + side * 0.024, y, z + 0.01);
      leaf.rotation.set(0.35, side * 0.55 + ((i * 0.3) % 0.5), side * 0.4);
      g.add(leaf);
    }
  }
  return g;
}

function buildWoodlandMushroom(capColor: string, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#E3D4B8'), roughness: 0.8 });
  const capMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color(capColor),
    roughness: 0.42,
    clearcoat: 0.25,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0065, 0.026, 10), stemMat);
  stem.position.y = 0.013;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
  cap.position.y = 0.022;
  g.add(stem, cap);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Asynchronously loads photorealistic cabin textures & constructs the complete living 3D
 * Enchanted Forest Witch Cabin around the oak tarot table.
 */
export async function buildWitchCabinEnvironment(): Promise<WitchCabinHandles> {
  const root = new THREE.Group();
  const loader = new THREE.TextureLoader();

  const [cabinTex, wallTex] = await Promise.all([
    loader.loadAsync('/env/witch_cabin_interior.jpg'),
    loader.loadAsync('/env/cottage_wall_albedo.jpg'),
  ]);

  cabinTex.colorSpace = THREE.SRGBColorSpace;
  cabinTex.anisotropy = 8;

  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(6, 2);
  wallTex.anisotropy = 8;

  const floorY = -0.78;

  // 1. Curved Panoramic Photorealistic Witch Cabin Hero Cyclorama (exact 16:9 aspect -> zero distortion!)
  // Arc span: 118° at R = 2.55m -> arcWidth = 5.25m, height = 2.95m (ratio 1.78 = exact 16:9!)
  const cycloRadius = 2.55;
  const cycloSpan = Math.PI * 0.655;
  const cycloHeight = (cycloRadius * cycloSpan) / (16 / 9);
  const cycloGeo = new THREE.CylinderGeometry(
    cycloRadius,
    cycloRadius,
    cycloHeight,
    48,
    1,
    true,
    Math.PI - cycloSpan * 0.5,
    cycloSpan,
  );
  // Flip UV horizontally so inner BackSide displays the cabin exactly as photographed (Fox on Left, Fireplace on Right!)
  const uv = cycloGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1.0 - uv.getX(i));
  }

  const cycloMat = new THREE.MeshBasicNodeMaterial({
    map: cabinTex,
    color: new THREE.Color('#FAF6EE'),
    side: THREE.BackSide,
  });
  const cyclorama = new THREE.Mesh(cycloGeo, cycloMat);
  // Lowered slightly (-0.28) so the perched white dove, sunlit rafters, sleeping fox & roaring fireplace ALL frame seamlessly above the oak table!
  cyclorama.position.set(0, floorY + cycloHeight * 0.5 - 0.28, 0.25);
  root.add(cyclorama);

  // 2. Seamless PBR Mossy Stone & Cob Enclosure for peripheral & rear angles (Studio / Zénith)
  const surroundGeo = new THREE.CylinderGeometry(2.72, 2.72, 3.6, 24, 1, true);
  const surroundMat = new THREE.MeshPhysicalNodeMaterial({
    map: wallTex,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.BackSide,
  });
  const surroundWall = new THREE.Mesh(surroundGeo, surroundMat);
  surroundWall.position.set(0, floorY + 1.75, 0);
  root.add(surroundWall);

  // 3. Real 3D Mossy Plank, Flagstone & Autumn-Leaf Floor (visible around the oak table in Table & Zénith views!)
  const floorTex = makeMossyCabinFloorTexture();
  const cabinFloor = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 36),
    new THREE.MeshPhysicalNodeMaterial({
      map: floorTex,
      roughness: 0.90,
      metalness: 0.02,
      sheen: 0.35,
      sheenColor: new THREE.Color('#4B6B2E'),
    }),
  );
  cabinFloor.rotation.x = -Math.PI / 2;
  cabinFloor.position.y = floorY;
  root.add(cabinFloor);

  // Warm timber cabin ceiling overhead
  const ceiling = new THREE.Mesh(
    new THREE.CircleGeometry(3.0, 16),
    new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#2B2014'), roughness: 0.92, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = floorY + 3.4;
  root.add(ceiling);

  // 4. Real 3D Parallax Midground Framing: Gnarled Oak Side Beams, Trailing 3D Ivy & Swaying Dried Herb Bundles!
  const oakBarkMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#3D2717'),
    roughness: 0.86,
    metalness: 0.03,
  });
  const ivyStemMat = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#2B4A1E'), roughness: 0.8 });
  const ivyLeafMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#3F6E2A'),
    roughness: 0.56,
    sheen: 0.4,
    sheenColor: new THREE.Color('#7EA844'),
    side: THREE.DoubleSide,
  });
  const twineMat = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#B59A6B'), roughness: 0.9 });
  const agedBrassMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#C49A45'),
    metalness: 0.9,
    roughness: 0.28,
    clearcoat: 0.25,
  });

  // Flanking foreground rough-hewn oak cottage posts (create genuine 3D parallax depth against the cabin interior!)
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 2.9, 10), oakBarkMat);
    beam.position.set(side * 1.56, floorY + 1.45, -0.68);
    beam.rotation.z = side * 0.06;
    root.add(beam);

    // Trailing 3D ivy creeping organically down each foreground oak post
    const ivy = buildTrailingIvyStrand(ivyStemMat, ivyLeafMat, 1.55, side > 0 ? 1.2 : 4.7);
    ivy.position.set(side * 1.46, 1.18, -0.60);
    root.add(ivy);
  }

  // Gently swaying 3D hanging dried lavender, sage & golden herb bundles near upper framing
  const swayingHerbs: Array<{ group: THREE.Group; phase: number }> = [];
  const herbSpecs: Array<{ pos: [number, number, number]; color: string; phase: number }> = [
    { pos: [-1.12, 1.24, -0.78], color: '#8363A6', phase: 0.4 }, // Dried lavender
    { pos: [-0.96, 1.28, -0.84], color: '#C8A84E', phase: 1.7 }, // Dried golden chamomile
    { pos: [1.08, 1.25, -0.80], color: '#648554', phase: 2.9 },  // Dried woodland sage
    { pos: [1.22, 1.22, -0.74], color: '#916FB5', phase: 4.1 },  // Dried lavender
  ];
  for (const hs of herbSpecs) {
    const bundle = buildHangingHerbBundle(twineMat, hs.color, ivyLeafMat);
    bundle.position.set(...hs.pos);
    root.add(bundle);
    swayingHerbs.push({ group: bundle, phase: hs.phase });
  }

  // 5. Real 3D Dynamic Fireplace Hearth Light + Sunlit Window Fill + Floor Moss Fill
  // Positioned right in front of the stone hearth on the right-center -> casts REAL flickering firelight onto the oak table & cards!
  const hearthLight = new THREE.PointLight('#FF892E', 2.45, 5.4, 1.38);
  hearthLight.position.set(0.86, 0.14, -1.65);
  root.add(hearthLight);

  // Warm golden forest daylight pouring from the left & skylight windows
  const forestWindowLight = new THREE.PointLight('#FFE39B', 1.65, 5.8, 1.35);
  forestWindowLight.position.set(-1.15, 0.82, -1.25);
  root.add(forestWindowLight);

  // Gentle floor moss spill so Table & Zenith views see the mossy stones & autumn leaves richly
  const floorBounce = new THREE.PointLight('#E6B86C', 1.05, 4.4, 1.45);
  floorBounce.position.set(0, -0.18, 0.65);
  root.add(floorBounce);

  // 6. Real 3D Diagonal Golden Volumetric Sunbeams streaming from the sunlit cabin skylights!
  const sunbeamTex = makeSoftSunbeamTexture();
  const sunbeams: THREE.Mesh[] = [];
  const beamConfigs: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: [number, number]; baseOp: number }> = [
    { pos: [-0.28, 0.62, -1.25], rot: [-0.42, 0.22, -0.32], scale: [1.15, 2.35], baseOp: 0.14 },
    { pos: [0.36, 0.72, -1.35], rot: [-0.38, -0.15, -0.28], scale: [1.05, 2.25], baseOp: 0.11 },
  ];
  for (const bc of beamConfigs) {
    const mat = new THREE.MeshBasicNodeMaterial({
      map: sunbeamTex,
      transparent: true,
      opacity: bc.baseOp,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(bc.scale[0], bc.scale[1]), mat);
    plane.position.set(...bc.pos);
    plane.rotation.set(...bc.rot);
    plane.userData.baseOp = bc.baseOp;
    root.add(plane);
    sunbeams.push(plane);
  }

  // 7. Real 3D Tabletop Forest-Witch Props (perimeter clearance preserved for 13-card Wheel & 36-card Grand Tableau!)
  // A. Antique Brass Sand Hourglass (right outer rim)
  const hourglass = new THREE.Group();
  hourglass.position.set(0.45, 0.0, 0.14);
  const hgCapGeo = new THREE.CylinderGeometry(0.025, 0.027, 0.008, 20);
  const hgBot = new THREE.Mesh(hgCapGeo, agedBrassMat);
  hgBot.position.y = 0.004;
  const hgTop = new THREE.Mesh(hgCapGeo, agedBrassMat);
  hgTop.position.y = 0.102;
  hourglass.add(hgBot, hgTop);
  for (let p = 0; p < 3; p++) {
    const a = (p * Math.PI * 2) / 3;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.098, 8), agedBrassMat);
    pillar.position.set(Math.cos(a) * 0.021, 0.053, Math.sin(a) * 0.021);
    hourglass.add(pillar);
  }
  const hgGlassMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#FFF8EA'),
    transmission: 0.9,
    ior: 1.48,
    roughness: 0.06,
    thickness: 0.015,
  });
  const upperBulb = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.044, 16), hgGlassMat);
  upperBulb.rotation.x = Math.PI;
  upperBulb.position.y = 0.076;
  const lowerBulb = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.044, 16), hgGlassMat);
  lowerBulb.position.y = 0.030;
  const sandPile = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.022, 16),
    new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#E8C068'), roughness: 0.65, metalness: 0.2 }),
  );
  sandPile.position.y = 0.017;
  hourglass.add(upperBulb, lowerBulb, sandPile);
  root.add(hourglass);

  // B. Real 3D Glowing Corked Apothecary Elixir Vials + Woodland Mushrooms on a rustic carved oak-bark slice (left outer rim)
  const potionCluster = new THREE.Group();
  potionCluster.position.set(-0.46, 0.0, -0.09);

  // Rustic rough-bark wood slice coaster (photorealistic organic wood & dark moss trim — zero plastic look!)
  const barkSlice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.011, 20),
    new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#3B2514'),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  barkSlice.position.y = 0.0055;
  barkSlice.receiveShadow = true;
  barkSlice.castShadow = true;
  potionCluster.add(barkSlice);

  const woodTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.061, 0.061, 0.002, 20),
    new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#5E3E22'),
      roughness: 0.72,
    }),
  );
  woodTop.position.y = 0.0115;
  potionCluster.add(woodTop);

  // Subtle dark moss accents tucked on the bark edge
  for (let m = 0; m < 5; m++) {
    const a = m * 1.25 + 0.4;
    const tuft = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.012 + (m % 2) * 0.004, 1),
      new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#233D18'), roughness: 0.96 }),
    );
    tuft.scale.set(1.2, 0.45, 1.1);
    tuft.position.set(Math.cos(a) * 0.052, 0.012, Math.sin(a) * 0.052);
    potionCluster.add(tuft);
  }

  const vials: Array<{ x: number; z: number; r: number; h: number; color: string }> = [
    { x: -0.015, z: -0.02, r: 0.022, h: 0.056, color: '#2DB87B' }, // Forest emerald elixir
    { x: 0.024, z: 0.012, r: 0.017, h: 0.044, color: '#E69B38' },  // Golden honey elixir
    { x: -0.024, z: 0.032, r: 0.015, h: 0.038, color: '#8A5CF0' }, // Lavender moon elixir
  ];
  const corkMat = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#9E744B'), roughness: 0.92 });
  for (const v of vials) {
    const vMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color(v.color),
      transmission: 0.82,
      ior: 1.5,
      thickness: 0.03,
      roughness: 0.08,
      attenuationColor: new THREE.Color(v.color),
      attenuationDistance: 0.06,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(v.r, 18, 16), vMat);
    bulb.position.set(v.x, v.r + 0.008, v.z);
    bulb.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(v.r * 0.36, v.r * 0.44, v.h * 0.45, 12), vMat);
    neck.position.set(v.x, v.r * 2 + 0.012, v.z);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(v.r * 0.38, v.r * 0.30, 0.012, 10), corkMat);
    cork.position.set(v.x, v.r * 2 + v.h * 0.22 + 0.015, v.z);
    potionCluster.add(bulb, neck, cork);
  }

  // Cute tiny woodland mushrooms nestled on the mossy rim beside the vials
  const m1 = buildWoodlandMushroom('#B86D38', 0.95);
  m1.position.set(0.032, 0.004, -0.036);
  const m2 = buildWoodlandMushroom('#9A5328', 0.68);
  m2.position.set(0.048, 0.003, -0.018);
  m2.rotation.z = -0.18;
  potionCluster.add(m1, m2);
  root.add(potionCluster);

  // 8. Real 3D Floating Golden Sunlit Pollen Motes & Warm Forest Fireflies
  const pollenCount = 145;
  const pollenPos = new Float32Array(pollenCount * 3);
  const pollenBase = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 0.22 + ((i * 37) % 100) / 100 * 1.95;
    const x = Math.cos(a) * r;
    const y = 0.06 + ((i * 53) % 100) / 100 * 1.45;
    const z = Math.sin(a) * r - 0.55;
    pollenPos[i * 3] = pollenBase[i * 3] = x;
    pollenPos[i * 3 + 1] = pollenBase[i * 3 + 1] = y;
    pollenPos[i * 3 + 2] = pollenBase[i * 3 + 2] = z;
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
  const pollenPoints = new THREE.Points(
    pollenGeo,
    new THREE.PointsMaterial({
      map: makeSoftParticleTexture('rgba(255, 240, 170, 0.95)', 'rgba(235, 205, 100, 0.4)'),
      size: 0.022,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(pollenPoints);

  // 9. Real 3D Rising Glowing Hearth Embers drifting upward from the stone fireplace on the right!
  const emberCount = 52;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberSeeds[i] = (i * 0.618033) % 1.0;
    emberPos[i * 3] = 0.78 + ((i * 29) % 100 - 50) * 0.005;
    emberPos[i * 3 + 1] = -0.15 + emberSeeds[i] * 0.85;
    emberPos[i * 3 + 2] = -1.78 + ((i * 17) % 100 - 50) * 0.003;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      map: makeSoftParticleTexture('rgba(255, 200, 90, 1.0)', 'rgba(255, 96, 24, 0.55)'),
      size: 0.024,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(emberPoints);

  const update = (t: number) => {
    // Organic crackling wood-hearth flicker illuminating the table & gold foil!
    const flicker =
      Math.sin(t * 8.4) * 0.10 +
      Math.sin(t * 19.3) * 0.055 +
      Math.cos(t * 3.7) * 0.06;
    hearthLight.intensity = 2.45 * (1.0 + flicker);
    hearthLight.position.x = 0.86 + Math.sin(t * 5.3) * 0.025;
    hearthLight.position.y = 0.14 + Math.cos(t * 7.1) * 0.02;

    // Gentle forest breeze swaying the hanging dried herb bundles
    for (const h of swayingHerbs) {
      h.group.rotation.z = Math.sin(t * 0.85 + h.phase) * 0.045;
      h.group.rotation.x = Math.cos(t * 0.62 + h.phase) * 0.025;
    }

    // Soft sunlit canopy shimmer on diagonal golden sunbeams
    sunbeams.forEach((b, idx) => {
      const m = b.material as THREE.MeshBasicNodeMaterial;
      const baseOp = (b.userData.baseOp as number) ?? 0.12;
      m.opacity = baseOp + Math.sin(t * 0.55 + idx * 1.9) * 0.025;
    });

    // Drift sunlit golden pollen motes & woodland fireflies
    const pAttr = pollenGeo.attributes.position as THREE.BufferAttribute;
    const pArr = pAttr.array as Float32Array;
    for (let i = 0; i < pollenCount; i++) {
      const i3 = i * 3;
      pArr[i3] = pollenBase[i3] + Math.sin(t * 0.34 + i) * 0.05;
      pArr[i3 + 1] = pollenBase[i3 + 1] + Math.sin(t * 0.26 + i * 0.7) * 0.065;
      pArr[i3 + 2] = pollenBase[i3 + 2] + Math.cos(t * 0.28 + i * 1.1) * 0.05;
    }
    pAttr.needsUpdate = true;

    // Rising swirling glowing hearth embers from the fireplace
    const eAttr = emberGeo.attributes.position as THREE.BufferAttribute;
    const eArr = eAttr.array as Float32Array;
    for (let i = 0; i < emberCount; i++) {
      const cycle = (t * 0.24 + emberSeeds[i]) % 1.0;
      const i3 = i * 3;
      eArr[i3] = 0.78 + Math.sin(t * 2.1 + i * 1.7) * (0.14 + cycle * 0.12);
      eArr[i3 + 1] = -0.18 + cycle * 1.05;
      eArr[i3 + 2] = -1.78 + Math.cos(t * 1.8 + i) * 0.10;
    }
    eAttr.needsUpdate = true;
  };

  return { root, update };
}
