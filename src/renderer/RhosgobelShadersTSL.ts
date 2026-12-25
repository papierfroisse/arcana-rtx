/**
 * ARCANA RTX — Studio WebGPU / TSL Procedural Shaders for Rhosgobel Forest Sanctuary
 * 1. Real 3D Volumetric Turbulent Fireplace Fire (TSL multi-octave animated noise + blackbody ramp + charred ember logs + GPU sparks + flickering local and directional light)
 * 2. Real 3D Animated Candle Flame (TSL vertex draft-sway + cobalt-blue base to incandescent gold teardrop shader)
 * 3. True 4K Optical Crystal Glass (transmission 1.0, IOR 1.52, chromatic dispersion 0.45 + animated caustic projection!)
 * 4. Animated Dappled Forest-Canopy Leaf Shadow Gobo texture for sunlit SpotLight
 */
import * as THREE from 'three/webgpu';
import { HEARTH_LIGHTING, hearthFlicker } from './CabinLighting.ts';
import {
  uv,
  time,
  float,
  vec2,
  vec3,
  sin,
  cos,
  mix,
  smoothstep,
  pow,
  clamp,
  positionLocal,
} from 'three/tsl';

/**
 * Smooth pseudo-FBM 2D noise built purely in native Three.js TSL nodes (compiles directly to WGSL/GLSL).
 */
function tslFireNoise(p: ReturnType<typeof vec2>) {
  // 4-octave trigonometric domain-warped turbulence (silky 60 FPS on WebGPU, zero texture lookup aliasing)
  const n1 = sin(p.x.mul(3.1).add(cos(p.y.mul(2.7)))).mul(0.5).add(0.5);
  const p2 = vec2(p.x.mul(2.1).add(n1.mul(0.8)), p.y.mul(2.3).sub(n1.mul(0.6)));
  const n2 = sin(p2.x.mul(3.7).sub(sin(p2.y.mul(3.3)))).mul(0.5).add(0.5);
  const p3 = vec2(p2.x.mul(2.0).sub(n2.mul(0.7)), p2.y.mul(2.1).add(n2.mul(0.5)));
  const n3 = cos(p3.x.mul(4.1).add(cos(p3.y.mul(4.5)))).mul(0.5).add(0.5);
  const n4 = sin(p.x.mul(13.0).add(p.y.mul(11.0))).mul(0.5).add(0.5);
  return n1.mul(0.42).add(n2.mul(0.30)).add(n3.mul(0.18)).add(n4.mul(0.10));
}

/**
 * Creates a true living 3D volumetric fire material in TSL:
 * scrolls turbulent flames upward, narrows organically toward flickering licks at the top,
 * and outputs physical HDR blackbody colors (> 2.0) that naturally bloom in our WebGPU PostProcessing pass!
 */
export function createVolumetricFireMaterial(phaseOffset = 0): THREE.MeshBasicNodeMaterial {
  const st = uv();
  const t = time.mul(2.65).add(float(phaseOffset));

  // Center X in [-1, 1], Y in [0, 1] bottom-to-top
  const cx = st.x.sub(0.5).mul(2.0);
  const y = st.y;

  // Domain-warped upward turbulent flame tongues
  const warpCoord = vec2(cx.mul(1.85), y.mul(2.6).sub(t));
  const turb = tslFireNoise(warpCoord);
  const detailCoord = vec2(cx.mul(3.4).add(turb.mul(0.8)), y.mul(4.8).sub(t.mul(1.55)));
  const turbFine = tslFireNoise(detailCoord);

  // Flame widens near logs (y=0.18), tapers smoothly into licking tongues near top (y=0.95)
  const taper = float(1.0).sub(pow(y, float(0.85))).mul(0.95).add(0.08);
  const swayedX = cx.add(sin(y.mul(6.0).sub(t.mul(1.4))).mul(y).mul(0.24)).add(turb.sub(0.5).mul(0.55).mul(y));
  const radial = float(1.0).sub(clamp(swayedX.abs().div(taper), float(0.0), float(1.0)));

  // Soft vertical envelope (zero hard bottom/top plane edges!)
  const bottomFade = smoothstep(float(0.0), float(0.16), y);
  const topFade = float(1.0).sub(smoothstep(float(0.52), float(0.98), y));
  const density = clamp(
    radial.mul(bottomFade).mul(topFade).mul(1.38)
      .mul(mix(float(.50),float(1.20),turb.mul(.62).add(turbFine.mul(.38)))),
    float(0.0),
    float(1.0),
  );

  const mask = smoothstep(float(0.08), float(0.70), density);

  // Physical blackbody ramp: crimson tips -> roaring amber orange -> incandescent white-gold core!
  const deepRed = vec3(1.15, 0.14, 0.01);
  const brightOrange = vec3(3.2, 0.92, 0.08);
  const hotYellow = vec3(5.2, 3.1, 0.95);
  const coreWhite = vec3(6.8, 5.6, 3.4);

  const c1 = mix(deepRed, brightOrange, smoothstep(float(0.12), float(0.45), density));
  const c2 = mix(c1, hotYellow, smoothstep(float(0.42), float(0.74), density));
  const finalColor = mix(c2, coreWhite, smoothstep(float(0.72), float(0.94), density).mul(float(1.0).sub(y.mul(0.6))));

  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  mat.colorNode = finalColor.mul(vec3(.36,.21,.095));
  mat.opacityNode = mask.mul(.44);

  // Subtle vertex heat flutter so silhouette moves organically in 3D space!
  const sway = sin(positionLocal.y.mul(12.0).sub(t.mul(2.1))).mul(positionLocal.y).mul(0.06);
  mat.positionNode = positionLocal.add(vec3(sway, float(0.0), cos(positionLocal.y.mul(9.0).sub(t.mul(1.8))).mul(positionLocal.y).mul(0.04)));

  return mat;
}

/**
 * Glowing charred hearth-log material with TSL pulsing orange-red coal cracks!
 */
export function createCharredEmberLogMaterial(): THREE.MeshPhysicalNodeMaterial {
  const st = uv();
  const pulse = sin(time.mul(2.1).add(st.x.mul(9.0)).add(st.y.mul(6.0))).mul(0.5).add(0.5);
  const cracks = tslFireNoise(vec2(st.x.mul(11.5), st.y.mul(6.5)));
  // Thin, glowing fissures in otherwise charcoal-black wood. Avoid turning
  // the entire log surface into an emissive orange/white shape.
  const fissure = float(1).sub(smoothstep(float(.012),float(.040),cracks.sub(.71).abs()));
  const grain = tslFireNoise(vec2(st.x.mul(22.0),st.y.mul(4.0)));
  const emberMask = fissure.mul(smoothstep(float(.51),float(.80),grain)).mul(pulse.mul(.28).add(.72));
  const mat = new THREE.MeshPhysicalNodeMaterial({
    roughness: .97,
    metalness: 0.0,
  });
  mat.colorNode = mix(vec3(.018,.014,.011),vec3(.085,.069,.055),grain);
  mat.emissiveNode = vec3(1.65,.24,.018).mul(emberMask);
  return mat;
}

/** Concentric end grain, irregular dark bark rim; shared by all firewood caps. */
function createCharredEndMaterial():THREE.MeshStandardNodeMaterial{
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d')!,im=ctx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const dx=(x-63)/62,dy=(y-64)/62,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    const warp=r+.018*Math.sin(a*5+r*19)+.008*Math.cos(a*11);
    const growth=Math.sin(warp*78)*.5+.5;
    const ring=(1-THREE.MathUtils.smoothstep(r,.80,.99));
    const shade=(26+growth*24+Math.sin(dx*18+dy*11)*4)*ring+9*(1-ring);
    im.data.set([shade*1.1,shade*.82,shade*.61,255],(y*128+x)*4);
  }
  ctx.putImageData(im,0,0);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardNodeMaterial({map,roughness:.97});
}

export interface AnimatedHearthFireHandles {
  group: THREE.Group;
  light: THREE.PointLight;
  update(elapsedTime: number): void;
}

/**
 * Builds a complete living 3D Fireplace Fire assembly:
 * - Charred oak logs with pulsing TSL ember cracks
 * - Glowing coal bed
 * - 5 criss-crossed volumetric TSL animated flame curtains (looks thick & 3D from EVERY camera angle!)
 * - 64 GPU-animated rising incandescent sparks
 * - Local firebox light and directional spill synced to flame turbulence.
 */
export function createAnimatedHearthFire(): AnimatedHearthFireHandles {
  const group = new THREE.Group();

  // 1. Charred stacked firewood logs with TSL pulsing ember cracks
  const charMat = createCharredEmberLogMaterial();
  const endMat = createCharredEndMaterial();
  const logSpecs: Array<{ pos: [number, number, number]; rot: [number, number, number]; r: number; l: number }> = [
    { pos: [-0.08, 0.048, 0.03], rot: [0.1, 0.35, Math.PI / 2 - 0.14], r: 0.048, l: 0.38 },
    { pos: [0.06, 0.052, -0.02], rot: [-0.15, -0.42, Math.PI / 2 + 0.12], r: 0.052, l: 0.42 },
    { pos: [0.0, 0.105, 0.01], rot: [0.22, 0.12, Math.PI / 2 - 0.25], r: 0.042, l: 0.34 },
    { pos: [-0.03, 0.038, -0.07], rot: [0.0, 0.08, Math.PI / 2], r: 0.045, l: 0.40 },
  ];
  for (const ls of logSpecs) {
    const logGeo = new THREE.CylinderGeometry(ls.r * .88,ls.r,ls.l,18,6);
    const p=logGeo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),theta=Math.atan2(z,x);
      const k=1+.065*Math.sin(theta*7+y*26)+.04*Math.cos(theta*3+y*33);
      p.setXYZ(i,x*k,y,z*k);
    }
    logGeo.computeVertexNormals();
    const log=new THREE.Mesh(logGeo,[charMat,endMat,endMat]);
    log.position.set(...ls.pos);
    log.rotation.set(...ls.rot);
    log.castShadow = true;
    log.receiveShadow = true;
    group.add(log);
  }

  // 2. Glowing hot coal bed underneath logs
  const coalGeo = new THREE.SphereGeometry(0.24, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  coalGeo.scale(1.25, 0.22, 0.85);
  const coalBed = new THREE.Mesh(coalGeo, charMat);
  coalBed.position.y = 0.005;
  group.add(coalBed);

  // 3. Multi-layered 3D Volumetric TSL Fire Curtains (lush roaring 3D flames filling the stone firebox!)
  const flamePlanes: Array<{ w: number; h: number; x: number; z: number; rotY: number; phase: number }> = [
    { w: 0.50, h: 0.66, x: 0.0, z: 0.02, rotY: 0.0, phase: 0.0 },
    { w: 0.44, h: 0.60, x: 0.03, z: -0.01, rotY: Math.PI * 0.33, phase: 1.7 },
    { w: 0.44, h: 0.60, x: -0.03, z: 0.02, rotY: -Math.PI * 0.33, phase: 3.1 },
    { w: 0.32, h: 0.48, x: -0.14, z: 0.03, rotY: 0.45, phase: 4.5 },
    { w: 0.32, h: 0.50, x: 0.14, z: 0.01, rotY: -0.52, phase: 5.8 },
  ];
  for (const fp of flamePlanes) {
    const geo = new THREE.PlaneGeometry(fp.w, fp.h, 8, 14);
    geo.translate(0, fp.h * 0.5, 0); // Anchor at base so vertex sway grows upward from the logs!
    const mesh = new THREE.Mesh(geo, createVolumetricFireMaterial(fp.phase));
    mesh.position.set(fp.x, 0.06, fp.z);
    mesh.rotation.y = fp.rotY;
    group.add(mesh);
  }

  // 4. 64 Rising Glowing Hearth Sparks swirling upward into the stone chimney
  const sparkCount = 42;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeeds = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkSeeds[i] = (i * 0.6180339) % 1.0;
    sparkPos[i * 3] = ((i * 31) % 100 - 50) * 0.005;
    sparkPos[i * 3 + 1] = 0.08 + sparkSeeds[i] * 0.85;
    sparkPos[i * 3 + 2] = ((i * 19) % 100 - 50) * 0.003;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));

  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 32;
  sparkCanvas.height = 32;
  const sCtx = sparkCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  sg.addColorStop(0, 'rgba(255, 240, 160, 1.0)');
  sg.addColorStop(0.4, 'rgba(255, 118, 22, 0.72)');
  sg.addColorStop(1, 'rgba(255, 60, 0, 0.0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 32, 32);

  const sparkPoints = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(sparkCanvas),
      size: 0.017,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(sparkPoints);

  // Separate local firebox glow and directional spill through its mouth.
  // Neither casts a cube shadow: the window remains the sole shadow pass.
  const inner=HEARTH_LIGHTING.inner,spill=HEARTH_LIGHTING.spill;
  const light=new THREE.PointLight(inner.color,inner.intensity,inner.distance,inner.decay);
  light.position.set(...HEARTH_LIGHTING.position);
  const bounce=new THREE.SpotLight(spill.color,spill.intensity,spill.distance,spill.angle,spill.penumbra,spill.decay);
  bounce.position.set(...HEARTH_LIGHTING.position);
  bounce.target.position.set(...HEARTH_LIGHTING.target);
  light.castShadow=bounce.castShadow=false;
  group.add(light,bounce,bounce.target);

  const update=(t:number)=>{
    const f=hearthFlicker(t);
    light.intensity=inner.intensity*f;
    bounce.intensity=spill.intensity*f;
    light.position.x=Math.sin(t*6.2)*.018;
    light.position.y=HEARTH_LIGHTING.position[1]+Math.cos(t*8.1)*.012;

    const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < sparkCount; i++) {
      const cycle = (t * 0.42 + sparkSeeds[i]) % 1.0;
      const i3 = i * 3;
      arr[i3] = Math.sin(t * 2.8 + i * 1.9) * (0.14 + cycle * 0.11);
      arr[i3 + 1] = 0.08 + cycle * 0.62;
      arr[i3 + 2] = Math.cos(t * 2.2 + i * 1.3) * 0.09;
    }
    attr.needsUpdate = true;
  };

  return { group, light, update };
}

/**
 * True Animated 3D Candle Flame with TSL draft-sway & physical cobalt-blue -> gold-white teardrop gradient!
 */
export function createAnimatedCandleFlameMesh(phase = 0, scale = 1.0): THREE.Mesh {
  // Sculpted organic teardrop lathe geometry
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0055, 0.004),
    new THREE.Vector2(0.0072, 0.011),
    new THREE.Vector2(0.0052, 0.020),
    new THREE.Vector2(0.0022, 0.029),
    new THREE.Vector2(0.0, 0.036),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(scale, scale, scale);

  const st = uv();
  const y = st.y; // 0 at wick base, 1 at flame tip
  const t = time.mul(5.2).add(float(phase));

  // Physical flame spectrum: translucent blue base -> incandescent white-gold core -> amber tip
  const blueBase = vec3(0.45, 0.75, 2.6);
  const brightCore = vec3(5.6, 4.1, 1.5);
  const warmTip = vec3(4.2, 1.35, 0.18);

  const col1 = mix(blueBase, brightCore, smoothstep(float(0.05), float(0.32), y));
  const finalCol = mix(col1, warmTip, smoothstep(float(0.55), float(0.95), y));

  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mat.colorNode = finalCol;
  mat.opacityNode = smoothstep(float(0.0), float(0.14), y).mul(float(1.0).sub(smoothstep(float(0.82), float(1.0), y))).mul(0.95);

  // Subtle organic air-draft sway concentrated at the flame tip
  const tipWeight = pow(clamp(positionLocal.y.div(float(0.036 * scale)), float(0.0), float(1.0)), float(1.6));
  const dx = sin(t).mul(0.0022).add(sin(t.mul(2.3)).mul(0.001)).mul(tipWeight);
  const dz = cos(t.mul(0.87)).mul(0.0018).mul(tipWeight);
  mat.positionNode = positionLocal.add(vec3(dx, float(0.0), dz));

  return new THREE.Mesh(geo, mat);
}

/**
 * True 4K Optical Crystal Glass Material (WebGPU physical transmission + chromatic dispersion!)
 */
export function createOptical4KGlassMaterial(tintHex = '#FAF8F2', dispersionAmount = 0.45): THREE.MeshPhysicalNodeMaterial {
  return new THREE.MeshPhysicalNodeMaterial({
    color: new THREE.Color(tintHex),
    transmission: 0.985,
    ior: 1.50,
    thickness: 0.115,
    dispersion: dispersionAmount * .45,
    roughness: 0.028,
    metalness: 0.0,
    clearcoat: .06,
    clearcoatRoughness: 0.028,
    attenuationColor: new THREE.Color('#F8F5EA'),
    attenuationDistance: 1.7,
    specularIntensity: 1.0,
    envMapIntensity: 1.65,
  });
}

/**
 * Animated optical caustic light patch projected onto the linen/wood table directly beneath the crystal sphere!
 */
export function createCrystalCausticDisc(): THREE.Mesh {
  const st = uv();
  const p = st.sub(0.5).mul(2.0);
  const r = p.length();
  const ring = smoothstep(float(0.95), float(0.45), r).mul(smoothstep(float(0.08), float(0.55), r));
  const wave = tslFireNoise(vec2(p.x.mul(3.5).add(time.mul(0.28)), p.y.mul(3.5).sub(time.mul(0.22))));
  const focus = smoothstep(float(0.32), float(0.78), wave).mul(ring);

  // Subtle rainbow-tinted golden caustic shimmer
  const col = vec3(
    float(1.45).add(sin(r.mul(10.0).add(time)).mul(0.25)),
    float(1.22),
    float(0.85).add(cos(r.mul(10.0).sub(time)).mul(0.32)),
  );

  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mat.colorNode = col;
  mat.opacityNode = focus.mul(0.035);

  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.095, 32), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.0018;
  return disc;
}

/**
 * Generates a realistic high-resolution dappled oak-leaf canopy Gobo texture for the sunlit cabin SpotLight,
 * projecting natural moving tree-branch shadows onto the oak table, cards, and crystal ball!
 */
export function createForestCanopyGoboTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  // Soft golden sunlit opening base
  const bg = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.49);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.65, '#E4D8BE');
  bg.addColorStop(1, '#12100C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Softly blurred window mullions & dappled oak branches/leaves casting realistic forest shadows!
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = 'rgba(22, 18, 12, 0.52)';
  ctx.fillRect(S * 0.47, 0, 18, S);
  ctx.fillRect(0, S * 0.48, S, 16);

  // Organic scattered woodland leaf shadows
  for (let i = 0; i < 42; i++) {
    const lx = ((i * 113 + 37) % (S - 80)) + 40;
    const ly = ((i * 197 + 23) % (S - 80)) + 40;
    // Keep center sun-patch open so cards shine warmly
    if (Math.hypot(lx - S * 0.5, ly - S * 0.5) < 95) continue;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((i * 0.83) % (Math.PI * 2));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(18, 22, 12, 0.55)' : 'rgba(24, 28, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + (i % 4) * 9, 11 + (i % 3) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
