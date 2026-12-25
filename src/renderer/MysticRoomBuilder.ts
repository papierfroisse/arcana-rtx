/**
 * ARCANA RTX — 19th-Century Parisian Esoteric Salon 3D Environment Builder
 * Cinematic warm-candlelight vs. cool-moonlight chiaroscuro parlor:
 *   - Damask baroque indigo/gold wallpaper + dark carved walnut wainscot paneling
 *   - Tall Gothic lancet stained-glass window with luminous Full Moon, starry sky & feathered soft moonlight beams
 *   - Two carved mahogany bookcases stocked with ribbed leather-bound grimoires, glowing elixir vials & brass astrolabes
 *   - Sinusoidal pleated deep burgundy velvet drapes with gold braided tiebacks & brass rod
 *   - Visible glowing antique brass wall sconces flanking the window casting warm amber pools onto walls & spines
 *   - Herringbone oak parquet floor & rich Persian medallion rug beneath the octagonal tarot table
 *   - Sculpted low-profile antique Victorian oval-medallion seer chair (never obstructs the moonlit window!)
 *   - Floating slow golden dust motes drifting through the candlelight & moonbeams
 *   - Detailed tabletop antique brass hourglass & gold-tooled velvet tarot keepsake boxes
 */
import * as THREE from 'three/webgpu';

export interface MysticRoomHandles {
  root: THREE.Group;
  dustPoints: THREE.Points;
  dustBasePositions: Float32Array;
  sconceLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }>;
  moonShafts: THREE.Mesh[];
  update(elapsedTime: number): void;
}

function makeDamaskWallTextures(): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const S = 512;
  const alb = document.createElement('canvas');
  alb.width = S;
  alb.height = S;
  const ctx = alb.getContext('2d')!;

  const rgh = document.createElement('canvas');
  rgh.width = S;
  rgh.height = S;
  const rCtx = rgh.getContext('2d')!;

  // Deep Parisian midnight plum-indigo damask base
  ctx.fillStyle = '#120E1F';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, S, S);

  for (let x = 0; x < S; x += 64) {
    ctx.fillStyle = 'rgba(26, 18, 44, 0.6)';
    ctx.fillRect(x, 0, 26, S);
  }

  const drawMotif = (target: CanvasRenderingContext2D, color: string, lw: number) => {
    target.strokeStyle = color;
    target.fillStyle = color;
    target.lineWidth = lw;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = col * 128 + (row % 2) * 64 + 32;
        const cy = row * 128 + 64;
        target.beginPath();
        target.moveTo(cx, cy - 42);
        target.quadraticCurveTo(cx + 26, cy - 16, cx + 34, cy);
        target.quadraticCurveTo(cx + 26, cy + 16, cx, cy + 42);
        target.quadraticCurveTo(cx - 26, cy + 16, cx - 34, cy);
        target.quadraticCurveTo(cx - 26, cy - 16, cx, cy - 42);
        target.stroke();

        target.beginPath();
        target.arc(cx, cy, 7, 0, Math.PI * 2);
        target.fill();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          target.beginPath();
          target.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
          target.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
          target.stroke();
        }
      }
    }
  };

  drawMotif(ctx, 'rgba(186, 146, 74, 0.30)', 2.0);
  drawMotif(rCtx, '#525252', 3.0);

  const albedo = new THREE.CanvasTexture(alb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(7, 2);

  const roughness = new THREE.CanvasTexture(rgh);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(7, 2);

  return { albedo, roughness };
}

function makeMoonlitWindowTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 896;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Deep indigo nocturnal Paris sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#091433');
  sky.addColorStop(0.45, '#162C5E');
  sky.addColorStop(0.8, '#1B2D52');
  sky.addColorStop(1, '#0F1830');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft silvery full moon centered cleanly at 44% height (shines cleanly below top HUD on BOTH Desktop & Mobile!)
  const mx = W * 0.50;
  const my = H * 0.44;
  const halo = ctx.createRadialGradient(mx, my, 28, mx, my, 245);
  halo.addColorStop(0, 'rgba(246, 250, 255, 0.98)');
  halo.addColorStop(0.18, 'rgba(195, 224, 255, 0.72)');
  halo.addColorStop(0.46, 'rgba(92, 142, 232, 0.28)');
  halo.addColorStop(1, 'rgba(14, 26, 58, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Wispy silver clouds drifting past the moon
  ctx.fillStyle = 'rgba(18, 30, 62, 0.36)';
  ctx.beginPath();
  ctx.ellipse(mx - 80, my + 48, 125, 22, -0.08, 0, Math.PI * 2);
  ctx.ellipse(mx + 90, my - 38, 110, 18, 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Crisp luminous Full Moon disc with subtle lunar maria
  ctx.fillStyle = '#F4F8FF';
  ctx.beginPath();
  ctx.arc(mx, my, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(148, 170, 208, 0.30)';
  ctx.beginPath();
  ctx.arc(mx - 15, my - 10, 17, 0, Math.PI * 2);
  ctx.arc(mx + 18, my + 12, 13, 0, Math.PI * 2);
  ctx.arc(mx - 4, my + 20, 10, 0, Math.PI * 2);
  ctx.fill();

  // Distant twinkling midnight stars
  for (let i = 0; i < 75; i++) {
    const sx = ((i * 97 + 17) % (W - 44)) + 22;
    const sy = ((i * 173 + 29) % (H - 180)) + 24;
    if (Math.hypot(sx - mx, sy - my) < 70) continue;
    const sr = i % 4 === 0 ? 2.4 : 1.25;
    ctx.fillStyle = 'rgba(232, 244, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle silhouetted Parisian Mansard rooftops & spire along bottom sill
  ctx.fillStyle = '#090D1A';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.78);
  ctx.lineTo(W * 0.18, H * 0.72);
  ctx.lineTo(W * 0.32, H * 0.77);
  ctx.lineTo(W * 0.44, H * 0.74);
  ctx.lineTo(W * 0.50, H * 0.64); // Distant Gothic spire
  ctx.lineTo(W * 0.56, H * 0.74);
  ctx.lineTo(W * 0.74, H * 0.71);
  ctx.lineTo(W * 0.86, H * 0.76);
  ctx.lineTo(W, H * 0.73);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Delicate leaded diamond stained-glass mullions
  ctx.strokeStyle = 'rgba(12, 10, 18, 0.58)';
  ctx.lineWidth = 4;
  for (let d = -H; d < W + H; d += 62) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + H * 0.42, H);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d - H * 0.42, H);
    ctx.stroke();
  }

  // Sculpted Gothic iron arch & rose tracery (framing the full moon!)
  ctx.strokeStyle = '#110D18';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Horizontal transoms & vertical mullion below the rose
  ctx.beginPath();
  ctx.moveTo(W / 2, H * 0.62);
  ctx.lineTo(W / 2, H);
  ctx.moveTo(0, H * 0.62);
  ctx.lineTo(W, H * 0.62);
  ctx.stroke();

  // Circular Gothic rose tracery centered directly around the glowing Full Moon!
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(mx, my, 146, 0, Math.PI * 2);
  ctx.stroke();

  // Outer gold-tinted stained-glass accent border
  ctx.strokeStyle = 'rgba(218, 174, 88, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(mx, my, 134, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftLightShaftTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Smooth horizontal bell curve * smooth vertical taper -> ZERO hard polygon edges!
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const ny = y / (H - 1); // 0 = top near window, 1 = bottom near table
    const vFade = Math.sin(Math.min(1, ny * 1.15) * Math.PI) * (1.0 - ny * 0.55);
    for (let x = 0; x < W; x++) {
      const nx = (x / (W - 1)) * 2 - 1; // -1..1
      const hFade = Math.exp(-nx * nx * 4.2);
      const streak = 0.8 + 0.2 * Math.sin(nx * 14.0);
      const alpha = Math.max(0, Math.min(255, Math.round(vFade * hFade * streak * 175)));
      const idx = (y * W + x) * 4;
      img.data[idx] = 145;
      img.data[idx + 1] = 190;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeParquetFloorTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#24140C';
  ctx.fillRect(0, 0, S, S);

  const plankW = 32;
  const plankH = 128;
  for (let row = 0; row < S / plankW; row++) {
    for (let col = 0; col < S / plankW; col++) {
      const shade = ((row * 13 + col * 29) % 16) - 8;
      ctx.fillStyle = `rgb(${46 + shade}, ${26 + Math.round(shade * 0.6)}, ${16 + Math.round(shade * 0.4)})`;
      if ((row + col) % 2 === 0) {
        ctx.fillRect(col * plankW + 1, row * plankW + 1, plankW - 2, plankH / 2 - 2);
      } else {
        ctx.fillRect(col * plankW + 1, row * plankW + 1, plankH / 2 - 2, plankW - 2);
      }
    }
  }

  ctx.strokeStyle = 'rgba(12, 6, 3, 0.62)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= S; i += plankW) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makePersianRugTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#40111E';
  ctx.fillRect(0, 0, S, S);

  const rings: Array<[number, string, number]> = [
    [244, '#AA7934', 14],
    [224, '#19274C', 18],
    [204, '#D6AE52', 5],
    [176, '#5D1A2A', 18],
    [144, '#1F2F56', 16],
    [110, '#C89B44', 4],
  ];
  for (const [r, col, w] of rings) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(228, 188, 98, 0.56)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    ctx.beginPath();
    ctx.moveTo(S / 2 + Math.cos(a) * 114, S / 2 + Math.sin(a) * 114);
    ctx.lineTo(S / 2 + Math.cos(a) * 200, S / 2 + Math.sin(a) * 200);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildArmillaryProp(brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.016, 16), brassMat);
  base.position.y = 0.008;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.055, 10), brassMat);
  stem.position.y = 0.038;
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0045, 8, 28), brassMat);
  r1.position.y = 0.095;
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0038, 8, 28), brassMat);
  r2.position.y = 0.095;
  r2.rotation.y = Math.PI / 3;
  r2.rotation.x = 0.45;
  const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0032, 8, 24), brassMat);
  r3.position.y = 0.095;
  r3.rotation.x = Math.PI / 2.2;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), brassMat);
  core.position.y = 0.095;
  g.add(base, stem, r1, r2, r3, core);
  return g;
}

function buildBookcase(woodMat: THREE.Material, brassMat: THREE.Material, seedOffset: number): THREE.Group {
  const group = new THREE.Group();

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.35, 0.04), woodMat);
  backPanel.position.set(0, 1.175, -0.14);
  group.add(backPanel);

  const sideGeo = new THREE.BoxGeometry(0.06, 2.35, 0.32);
  const leftSide = new THREE.Mesh(sideGeo, woodMat);
  leftSide.position.set(-0.53, 1.175, 0);
  const rightSide = new THREE.Mesh(sideGeo, woodMat);
  rightSide.position.set(0.53, 1.175, 0);
  group.add(leftSide, rightSide);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.11, 0.40), woodMat);
  crown.position.set(0, 2.36, 0.02);
  group.add(crown);

  const bookColors = ['#3E1018', '#142442', '#133226', '#422915', '#241436', '#501D14', '#1D222E'];
  const bookMats = bookColors.map(
    (hex) =>
      new THREE.MeshPhysicalNodeMaterial({
        color: new THREE.Color(hex),
        roughness: 0.68,
        metalness: 0.05,
        clearcoat: 0.12,
      }),
  );

  const vialColors = [new THREE.Color('#28A88A'), new THREE.Color('#7C4DFF'), new THREE.Color('#E09C3E')];

  const shelfHeights = [0.22, 0.66, 1.10, 1.54, 1.96];
  shelfHeights.forEach((sy, sIdx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.036, 0.30), woodMat);
    shelf.position.set(0, sy, 0);
    group.add(shelf);

    let cursorX = -0.47;
    let bIdx = 0;
    while (cursorX < 0.40) {
      const hash = (sIdx * 31 + bIdx * 17 + seedOffset * 13) % 100;
      const bw = 0.030 + (hash % 5) * 0.0085;
      const bh = 0.21 + ((hash * 3) % 7) * 0.023;
      const bd = 0.185 + (hash % 4) * 0.015;

      // Occasional mystical curio: brass celestial armillary sphere OR glowing apothecary vial!
      if (hash % 13 === 0 && cursorX > -0.34 && cursorX < 0.30) {
        if ((sIdx + seedOffset) % 2 === 0) {
          const armillary = buildArmillaryProp(brassMat);
          armillary.position.set(cursorX + 0.075, sy + 0.018, 0.02);
          group.add(armillary);
        } else {
          const vCol = vialColors[(sIdx + bIdx) % vialColors.length];
          const vialMat = new THREE.MeshPhysicalNodeMaterial({
            color: vCol,
            transmission: 0.72,
            roughness: 0.1,
            ior: 1.48,
            thickness: 0.04,
          });
          const body = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 16), vialMat);
          body.position.set(cursorX + 0.06, sy + 0.055, 0.02);
          const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.036, 12), vialMat);
          neck.position.set(cursorX + 0.06, sy + 0.10, 0.02);
          const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.016, 10), brassMat);
          cork.position.set(cursorX + 0.06, sy + 0.122, 0.02);
          group.add(body, neck, cork);
        }
        cursorX += 0.15;
        bIdx++;
        continue;
      }

      const bMat = bookMats[(hash + sIdx) % bookMats.length];
      const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      book.position.set(cursorX + bw / 2, sy + 0.018 + bh / 2, 0.01);
      if (hash % 10 === 0) book.rotation.z = 0.055;
      group.add(book);

      // Twin antique leather spine gold ribs
      const bandTop = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.002, 0.008, 0.006), brassMat);
      bandTop.position.set(cursorX + bw / 2, sy + 0.018 + bh * 0.78, 0.01 + bd / 2);
      const bandBot = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.002, 0.006, 0.006), brassMat);
      bandBot.position.set(cursorX + bw / 2, sy + 0.018 + bh * 0.24, 0.01 + bd / 2);
      group.add(bandTop, bandBot);

      cursorX += bw + 0.004;
      bIdx++;
    }
  });

  return group;
}

function buildPleatedCurtain(velvetMat: THREE.Material, width: number, height: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height, 32, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const pinch = 1.0 - 0.28 * Math.exp(-Math.pow((y + 0.25) / 0.5, 2));
    const wave = Math.sin(x * 18.0) * 0.068 * pinch;
    pos.setZ(i, wave);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, velvetMat);
}

/**
 * Low-profile sculpted antique French Louis XV oval-medallion seer armchair.
 * Sits gracefully across the table WITHOUT obstructing the moonlit Gothic window behind it!
 */
function buildSculptedSeerChair(woodMat: THREE.Material, velvetMat: THREE.Material, brassMat: THREE.Material): THREE.Group {
  const chair = new THREE.Group();

  // Oval carved mahogany backrest frame (centered at y = 0.76 above floor -> y = -0.02 world, crest at +0.26m!)
  const ovalHoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 12, 32), woodMat);
  ovalHoop.scale.set(0.95, 1.18, 1.0);
  ovalHoop.position.set(0, 0.76, 0);
  chair.add(ovalHoop);

  // Tufted oval burgundy velvet medallion cushion recessed inside the carved wood hoop
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 28), velvetMat);
  cushion.rotation.x = Math.PI / 2;
  cushion.scale.set(0.94, 1.0, 1.16);
  cushion.position.set(0, 0.76, -0.005);
  chair.add(cushion);

  // Carved gilded crest jewel at top of the medallion arch
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), brassMat);
  crest.scale.set(1.4, 0.9, 0.5);
  crest.position.set(0, 1.06, 0.01);
  chair.add(crest);

  // Curved side stiles descending to the seat
  for (const side of [-1, 1]) {
    const stile = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10), woodMat);
    stile.position.set(side * 0.23, 0.36, 0.01);
    chair.add(stile);
  }

  return chair;
}

/**
 * Builds the complete atmospheric 19th-century Parisian occult parlor around the tarot table
 * plus detailed tabletop accessories (brass hourglass & gold-tooled tarot boxes).
 */
export function buildMysticParlorRoom(): MysticRoomHandles {
  const root = new THREE.Group();
  const sconceLights: MysticRoomHandles['sconceLights'] = [];
  const moonShafts: THREE.Mesh[] = [];

  const damask = makeDamaskWallTextures();
  const wallMat = new THREE.MeshPhysicalNodeMaterial({
    map: damask.albedo,
    roughnessMap: damask.roughness,
    roughness: 0.86,
    metalness: 0.14,
  });

  const darkWoodMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#21110A'),
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
  });

  const antiqueBrassMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#CFA54C'),
    metalness: 0.94,
    roughness: 0.24,
    clearcoat: 0.25,
  });

  const curtainVelvetMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#2A0918'),
    roughness: 0.90,
    sheen: 1.0,
    sheenRoughness: 0.44,
    sheenColor: new THREE.Color('#782247'),
    side: THREE.DoubleSide,
  });

  // 1. Octagonal Salon Walls + Carved Wainscot + Parquet Floor + Ornate Persian Rug
  const floorY = -0.78;
  const wallCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 3.6, 8, 1, true), wallMat);
  wallCyl.position.y = floorY + 1.8;
  wallCyl.rotation.y = Math.PI / 8;
  wallCyl.material.side = THREE.BackSide;
  root.add(wallCyl);

  const wainscot = new THREE.Mesh(
    new THREE.CylinderGeometry(2.81, 2.81, 0.98, 8, 1, true),
    new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#180D08'),
      roughness: 0.42,
      clearcoat: 0.3,
      side: THREE.BackSide,
    }),
  );
  wainscot.position.y = floorY + 0.49;
  wainscot.rotation.y = Math.PI / 8;
  root.add(wainscot);

  const rail = new THREE.Mesh(new THREE.TorusGeometry(2.79, 0.018, 10, 8), antiqueBrassMat);
  rail.rotation.x = Math.PI / 2;
  rail.rotation.z = Math.PI / 8;
  rail.position.y = floorY + 0.98;
  root.add(rail);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 32),
    new THREE.MeshPhysicalNodeMaterial({
      map: makeParquetFloorTexture(),
      roughness: 0.48,
      clearcoat: 0.24,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  root.add(floor);

  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.98, 48),
    new THREE.MeshPhysicalNodeMaterial({
      map: makePersianRugTexture(),
      roughness: 0.90,
      sheen: 0.58,
      sheenColor: new THREE.Color('#8A3446'),
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = floorY + 0.005;
  root.add(rug);

  const ceiling = new THREE.Mesh(
    new THREE.CircleGeometry(3.0, 8),
    new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color('#0E0918'), roughness: 0.88, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = floorY + 3.45;
  root.add(ceiling);

  // Subtle warm rug bounce lights (illuminates Persian carpet on Table & Zenith views without washing out shadows!)
  const rugFillBack = new THREE.PointLight('#D68438', 0.85, 4.0, 1.5);
  rugFillBack.position.set(0, -0.22, -0.98);
  root.add(rugFillBack);

  const rugFillFront = new THREE.PointLight('#C97832', 0.72, 3.8, 1.5);
  rugFillFront.position.set(0, -0.22, 0.92);
  root.add(rugFillFront);

  // 2. Hero Gothic Moonlit Stained-Glass Window (positioned so Full Moon shines unobstructed below top bar on Desktop & Mobile!)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0, floorY + 1.24, -2.42);

  const windowTex = makeMoonlitWindowTexture();
  const windowGlassMat = new THREE.MeshBasicNodeMaterial({
    map: windowTex,
    color: new THREE.Color(1.22, 1.38, 1.78),
  });
  const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.82), windowGlassMat);
  windowGroup.add(windowPane);

  // Carved gothic wood surround
  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.92, 0.14), darkWoodMat);
  frameLeft.position.set(-0.62, 0, 0.04);
  const frameRight = frameLeft.clone();
  frameRight.position.x = 0.62;
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.11, 0.16), darkWoodMat);
  frameTop.position.set(0, 0.95, 0.05);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.22), darkWoodMat);
  sill.position.set(0, -0.94, 0.07);
  windowGroup.add(frameLeft, frameRight, frameTop, sill);

  // Pleated burgundy velvet curtains parted gracefully to showcase the moonlit Gothic arch
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.25, 14), antiqueBrassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 1.02, 0.16);
  windowGroup.add(curtainRod);

  const curtainL = buildPleatedCurtain(curtainVelvetMat, 0.62, 2.30);
  curtainL.position.set(-0.84, -0.1, 0.18);
  const curtainR = buildPleatedCurtain(curtainVelvetMat, 0.62, 2.30);
  curtainR.position.set(0.84, -0.1, 0.18);
  windowGroup.add(curtainL, curtainR);

  // Soft feathered alpha-gradient moonlight beams (ZERO faceted polygon seams!)
  const shaftTex = makeSoftLightShaftTexture();
  for (let i = 0; i < 2; i++) {
    const sMat = new THREE.MeshBasicNodeMaterial({
      map: shaftTex,
      transparent: true,
      opacity: i === 0 ? 0.16 : 0.11,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const shaftPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.35 + i * 0.25, 2.15), sMat);
    shaftPlane.position.set(i === 0 ? -0.04 : 0.08, -0.18, 0.78 + i * 0.15);
    shaftPlane.rotation.x = -0.58;
    shaftPlane.rotation.y = i === 0 ? 0.12 : -0.16;
    windowGroup.add(shaftPlane);
    moonShafts.push(shaftPlane);
  }
  root.add(windowGroup);

  // Cool sapphire moonlight rim glow entering through the stained glass
  const windowMoonLight = new THREE.PointLight('#649BFF', 1.65, 5.8, 1.45);
  windowMoonLight.position.set(0, floorY + 1.55, -1.95);
  root.add(windowMoonLight);

  // 3. Carved Mahogany Bookcases stocked with ribbed grimoires, brass armillaries & elixir vials
  const leftBookcase = buildBookcase(darkWoodMat, antiqueBrassMat, 1);
  leftBookcase.position.set(-1.54, floorY, -1.56);
  leftBookcase.rotation.y = 0.56;
  root.add(leftBookcase);

  const rightBookcase = buildBookcase(darkWoodMat, antiqueBrassMat, 7);
  rightBookcase.position.set(1.54, floorY, -1.56);
  rightBookcase.rotation.y = -0.56;
  root.add(rightBookcase);

  // 4. Visible Glowing Antique Brass Wall Sconces framing the Gothic window & illuminating the bookcases!
  const sconcePlacements: Array<{ pos: [number, number, number]; rotY: number }> = [
    { pos: [-1.02, floorY + 1.16, -2.14], rotY: 0.20 },
    { pos: [1.02, floorY + 1.16, -2.14], rotY: -0.20 },
    { pos: [-2.18, floorY + 1.22, -0.52], rotY: 1.25 },
    { pos: [2.18, floorY + 1.22, -0.52], rotY: -1.25 },
  ];

  const sconceBulbMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(4.4, 2.4, 0.78),
  });

  sconcePlacements.forEach((sc, idx) => {
    const sg = new THREE.Group();
    sg.position.set(...sc.pos);
    sg.rotation.y = sc.rotY;

    const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.018, 16), antiqueBrassMat);
    backplate.rotation.x = Math.PI / 2;
    sg.add(backplate);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), antiqueBrassMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, -0.02, 0.07);
    sg.add(arm);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.018, 0.028, 16), antiqueBrassMat);
    cup.position.set(0, 0.01, 0.13);
    sg.add(cup);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), sconceBulbMat);
    flame.scale.set(0.85, 1.48, 0.85);
    flame.position.set(0, 0.055, 0.13);
    sg.add(flame);

    root.add(sg);

    // Focused warm amber pool (balanced intensity for rich chiaroscuro contrast!)
    const light = new THREE.PointLight('#FFA442', 1.35, 4.6, 1.55);
    const worldOffset = new THREE.Vector3(0, 0.08, 0.28).applyAxisAngle(new THREE.Vector3(0, 1, 0), sc.rotY);
    light.position.set(sc.pos[0] + worldOffset.x, sc.pos[1] + worldOffset.y, sc.pos[2] + worldOffset.z);
    root.add(light);

    sconceLights.push({ light, baseIntensity: 1.35, phase: idx * 1.93 });
  });

  // 5. Sculpted Low-Profile Antique Oval Medallion Seer Armchair (leaves the Gothic moonlit window open!)
  const seerChair = buildSculptedSeerChair(darkWoodMat, curtainVelvetMat, antiqueBrassMat);
  seerChair.position.set(0, floorY, -0.96);
  root.add(seerChair);

  // 6. Detailed Tabletop Props: Antique Brass Hourglass + Gold-Tooled Tarot Boxes
  const hourglass = new THREE.Group();
  hourglass.position.set(0.45, 0.0, 0.14);
  const hgCapGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.008, 20);
  const hgBot = new THREE.Mesh(hgCapGeo, antiqueBrassMat);
  hgBot.position.y = 0.004;
  const hgTop = new THREE.Mesh(hgCapGeo, antiqueBrassMat);
  hgTop.position.y = 0.104;
  hourglass.add(hgBot, hgTop);

  for (let p = 0; p < 3; p++) {
    const a = (p * Math.PI * 2) / 3;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.10, 8), antiqueBrassMat);
    pillar.position.set(Math.cos(a) * 0.022, 0.054, Math.sin(a) * 0.022);
    hourglass.add(pillar);
  }

  const hgGlassMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#FFF8EA'),
    transmission: 0.9,
    ior: 1.48,
    roughness: 0.06,
    thickness: 0.015,
  });
  const upperBulb = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.046, 16), hgGlassMat);
  upperBulb.rotation.x = Math.PI;
  upperBulb.position.y = 0.077;
  const lowerBulb = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.046, 16), hgGlassMat);
  lowerBulb.position.y = 0.031;
  hourglass.add(upperBulb, lowerBulb);

  const sandMat = new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color('#E8C068'),
    roughness: 0.65,
    metalness: 0.25,
  });
  const sandPile = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.024, 16), sandMat);
  sandPile.position.y = 0.018;
  hourglass.add(sandPile);
  root.add(hourglass);

  const boxPalettes = ['#11234D', '#4A1624', '#16362F'];
  boxPalettes.forEach((hex, idx) => {
    const bg = new THREE.Group();
    bg.position.set(-0.46 + (idx % 2) * 0.01, 0.015 + idx * 0.031, -0.09 + idx * 0.006);
    bg.rotation.y = 0.34 + idx * 0.12;

    const boxMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color(hex),
      roughness: 0.56,
      metalness: 0.1,
      sheen: 0.7,
      sheenColor: new THREE.Color('#D8B568'),
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.028, 0.124), boxMat);
    body.castShadow = true;
    body.receiveShadow = true;
    bg.add(body);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.024), antiqueBrassMat);
    clasp.position.set(0.04, 0, 0);
    const goldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.002, 0.114), antiqueBrassMat);
    goldBorder.position.set(0, 0.0145, 0);
    bg.add(clasp, goldBorder);
    root.add(bg);
  });

  // 7. Floating Golden Dust Motes drifting peacefully through candlelight & moonbeams
  const dustCount = 150;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBasePositions = new Float32Array(dustCount * 3);

  for (let i = 0; i < dustCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 0.25 + ((i * 37) % 100) / 100 * 1.95;
    const x = Math.cos(angle) * radius;
    const y = 0.08 + ((i * 53) % 100) / 100 * 1.45;
    const z = Math.sin(angle) * radius - 0.55;
    dustPositions[i * 3] = dustBasePositions[i * 3] = x;
    dustPositions[i * 3 + 1] = dustBasePositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = dustBasePositions[i * 3 + 2] = z;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 32;
  dustCanvas.height = 32;
  const dCtx = dustCanvas.getContext('2d')!;
  const dg = dCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  dg.addColorStop(0, 'rgba(255, 228, 154, 0.95)');
  dg.addColorStop(0.5, 'rgba(240, 198, 108, 0.35)');
  dg.addColorStop(1, 'rgba(240, 198, 108, 0.0)');
  dCtx.fillStyle = dg;
  dCtx.fillRect(0, 0, 32, 32);

  const dustMat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(dustCanvas),
    size: 0.020,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  const update = (t: number) => {
    for (const s of sconceLights) {
      s.light.intensity =
        s.baseIntensity * (1.0 + Math.sin(t * 5.2 + s.phase) * 0.07 + Math.cos(t * 11.7 + s.phase) * 0.03);
    }
    const posAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      arr[i3] = dustBasePositions[i3] + Math.sin(t * 0.28 + i) * 0.045;
      arr[i3 + 1] = dustBasePositions[i3 + 1] + Math.sin(t * 0.22 + i * 0.7) * 0.06;
      arr[i3 + 2] = dustBasePositions[i3 + 2] + Math.cos(t * 0.24 + i * 1.1) * 0.045;
    }
    posAttr.needsUpdate = true;

    moonShafts.forEach((m, idx) => {
      const mat = m.material as THREE.MeshBasicNodeMaterial;
      mat.opacity = (idx === 0 ? 0.15 : 0.10) + Math.sin(t * 0.45 + idx * 1.5) * 0.02;
    });
  };

  return { root, dustPoints, dustBasePositions, sconceLights, moonShafts, update };
}
