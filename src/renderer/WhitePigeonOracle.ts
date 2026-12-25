/**
 * ARCANA RTX — Animated 3D White Pigeon Oracle ("Colombe de Rhosgobel")
 * Modeled faithfully on the user's 3 real white pigeon reference photos:
 *   - Plump sculpted snow-white rounded breast, graceful tapered neck & smooth curved head
 *   - High-resolution soft-feather PBR texture (albedo + delicate feather bump/normal + silk sheen)
 *   - Glossy jet-black eyes with warm dusty-pink bare orbital rings & tiny catchlights
 *   - Articulated dusty-pink beak + characteristic powdery-pink heart-shaped cere
 *   - Layered overlapping sculpted wing feathers (left/right flap joints) & 7-feather fan tail
 *   - Articulated coral-pink scaly legs with 3 forward toes + 1 rear hallux & delicate pale claws
 *   - Organic bird animation state machine:
 *       * Idle: curious real-pigeon head saccades tracking cursor, gentle breathing, blinking, tail bob
 *       * Pick & Carry: hops/leans gracefully toward fan, grasps card edge in beak, flutters wings cleanly
 *       * Celebrate: joyful wing flutter + head bow on major / Carte Bleue reveals
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function buildFeatherPBRTextures(): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const S = 512;
  const alb = document.createElement('canvas');
  alb.width = S;
  alb.height = S;
  const ctx = alb.getContext('2d')!;

  const norm = document.createElement('canvas');
  norm.width = S;
  norm.height = S;
  const nCtx = norm.getContext('2d')!;

  const rgh = document.createElement('canvas');
  rgh.width = S;
  rgh.height = S;
  const rCtx = rgh.getContext('2d')!;

  // Warm snowy-white plumage base (slightly ivory in recesses so firelight & sunlight look velvety, never flat!)
  ctx.fillStyle = '#F7F4EE';
  ctx.fillRect(0, 0, S, S);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#B8B8B8';
  rCtx.fillRect(0, 0, S, S);

  // Overlapping soft scalloped contour feathers (real pigeon neck & breast texture)
  const rows = 36;
  const cols = 25;
  const rw = S / cols;
  const rh = S / rows;

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const cx = (c + (r % 2) * 0.5) * rw;
      const cy = r * rh;
      const tone = 245 + ((r * 7 + c * 13) % 7);

      // Soft shadowed feather scallop edge
      const g = ctx.createRadialGradient(cx, cy - rh * 0.15, rw * 0.1, cx, cy, rw * 0.68);
      g.addColorStop(0, `rgb(${tone}, ${tone - 2}, ${tone - 5})`);
      g.addColorStop(0.78, `rgb(${tone - 4}, ${tone - 5}, ${tone - 7})`);
      g.addColorStop(1, `rgba(${tone - 9}, ${tone - 11}, ${tone - 14}, 0.42)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw * 0.62, rh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate central barbule quill highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rh * 0.5);
      ctx.lineTo(cx, cy + rh * 0.65);
      ctx.stroke();

      // Corresponding normal-map scallop curvature
      const ng = nCtx.createLinearGradient(cx - rw * 0.5, cy - rh * 0.5, cx + rw * 0.5, cy + rh * 0.7);
      ng.addColorStop(0, 'rgb(112, 146, 250)');
      ng.addColorStop(0.5, 'rgb(128, 128, 255)');
      ng.addColorStop(1, 'rgb(144, 108, 242)');
      nCtx.fillStyle = ng;
      nCtx.beginPath();
      nCtx.ellipse(cx, cy, rw * 0.58, rh * 0.8, 0, 0, Math.PI * 2);
      nCtx.fill();

      // Satin barbule roughness variation
      rCtx.fillStyle = r % 2 === 0 ? '#AEAEAE' : '#BEBEBE';
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, rw * 0.52, rh * 0.72, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const albedo = new THREE.CanvasTexture(alb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);

  const normal = new THREE.CanvasTexture(norm);
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 2);

  const roughness = new THREE.CanvasTexture(rgh);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);

  return { albedo, normal, roughness };
}

/**
 * Builds a guaranteed watertight, closed-manifold sculpted plump white pigeon torso + smoothly
 * blended neck (zero open front seam, zero NaN vertices, faithful to the user's 3 real photos!).
 */
function buildSculptedPigeonTorsoGroup(featherMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  // Single continuous contour from belly to nape. Each section gives
  // height, lateral radius, front-to-back radius and forward shift in mm.
  const profile = [
    [0,0,0,-8],[6,24,35,-9],[17,41,57,-12],[34,53,76,-16],
    [53,57,88,-18],[67,55,83,-16],[82,48,69,-6],[98,39,51,7],
    [114,29,35,19],[128,24,27,25],[141,22,22,27],[150,18,18,27],[158,0,0,27],
  ];
  const curve = new THREE.CatmullRomCurve3(profile.map(([y,x,z])=>new THREE.Vector3(x,y,z)));
  const shift = new THREE.CatmullRomCurve3(profile.map(([y,,,d])=>new THREE.Vector3(d,y,0)));
  const geo = new THREE.SphereGeometry(1,48,48);
  const pos = geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=1-Math.floor(i/49)/48;
    const theta=(i%49)*Math.PI*2/48;
    const r=curve.getPoint(u);
    pos.setXYZ(i,-r.x*Math.cos(theta)*.001,r.y*.001,(r.z*Math.sin(theta)+shift.getPoint(u).x)*.001);
  }
  geo.computeVertexNormals();
  const breast=new THREE.Mesh(geo,featherMat);
  breast.castShadow=breast.receiveShadow=true;
  g.add(breast);

  return g;
}

/**
 * A single vane map used by all flight feathers. Coordinates run from
 * root (v=0) to tip (v=1), with a subtle rachis and slanted fine barbs.
 * No baked direct light or external asset is needed.
 */
function buildFlightFeatherMaterial(): THREE.MeshPhysicalNodeMaterial {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  const g=ctx.createLinearGradient(0,0,256,0);
  g.addColorStop(0,'#dcdad4');g.addColorStop(.15,'#eeece6');
  g.addColorStop(.48,'#fcfaf5');g.addColorStop(.51,'#e2dfd8');
  g.addColorStop(.56,'#f9f7f1');g.addColorStop(.88,'#f0eee9');g.addColorStop(1,'#d8d6d1');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,512);
  for(let n=0;n<150;n++){
    const y=n*3.7;
    ctx.strokeStyle=n%3===0?'rgba(130,123,114,.14)':'rgba(255,255,255,.25)';
    ctx.lineWidth=n%3===0?.85:1.2;
    ctx.beginPath();ctx.moveTo(0,y-32);ctx.quadraticCurveTo(85,y-12,128,y);
    ctx.quadraticCurveTo(178,y-12,256,y-32);ctx.stroke();
  }
  ctx.strokeStyle='rgba(255,255,255,.53)';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(128,500);ctx.lineTo(128,10);ctx.stroke();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshPhysicalNodeMaterial({
    map, color:0xffffff,roughness:.72,metalness:0,sheen:.55,sheenRoughness:.65,
    sheenColor:new THREE.Color('#faf3e6'),side:THREE.DoubleSide,vertexColors:true,
  });
}

/**
 * Thin sculpted feather, not an ellipsoid. A vane has a flattened convex
 * cross section, narrow root, broad middle, rounded tapered tip and a
 * tiny rachis ridge. The position callback wraps it around the wing.
 */
function buildVane(
  length: number,width: number, surface:(u:number,v:number,w:number)=>THREE.Vector3,
  seed: number,
): THREE.BufferGeometry {
  const along=18,across=8;
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<=along;i++){
    const t=i/along;
    // Rapid broadening at the buried quill, then narrowing toward the tip.
    const taper=Math.max(.018,Math.pow(Math.sin(Math.PI*t),.47)*(.9+.15*t));
    for(let j=0;j<=across;j++){
      const acrossU=j/across, v=acrossU*2-1;
      const p=surface(t*length,v*width*.5*taper,t);
      positions.push(p.x,p.y,p.z);uv.push(acrossU,t);
      const edge=1-.065*Math.pow(Math.abs(v),4);
      const root=.91+.09*Math.min(1,t*3.5);
      const shade=edge*root*(.965+.035*Math.sin(seed*3.7));
      colors.push(shade,shade,shade);
      if(i<along&&j<across){
        const k=i*(across+1)+j;
        indices.push(k,k+1,k+across+1,k+1,k+across+2,k+across+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function buildSculptedWing(side:-1|1,bodyMat:THREE.Material,vaneMat:THREE.Material):THREE.Group {
  const wing=new THREE.Group();
  // A continuous folded shoulder volume, with flight feathers following its
  // surface instead of protruding as a collection of separate round shapes.
  const shell=new THREE.SphereGeometry(1,28,20);
  const a=shell.attributes.position;
  for(let n=0;n<a.count;n++){
    const x=a.getX(n),y=a.getY(n),z=a.getZ(n);
    const depth=.030+.031*z;
    a.setXYZ(n,side*(.004+x*.020),y*.035-.007+z*.016,z*.083-.026);
    // Keep trailing portion slimmer, naturally following the rump.
    if(z<0)a.setX(n,a.getX(n)*(.94+depth*2));
  }
  if(side===-1){
    const idx=shell.index!;
    for(let n=0;n<idx.count;n+=3){
      const t=idx.getX(n+1);idx.setX(n+1,idx.getX(n+2));idx.setX(n+2,t);
    }
  }
  shell.computeVertexNormals();
  const shoulder=new THREE.Mesh(shell,bodyMat);
  shoulder.castShadow=shoulder.receiveShadow=true;wing.add(shoulder);
  const plumes:THREE.BufferGeometry[]=[];
  const surfaceX=(y:number,z:number)=>{
    const u=(z+.026)/.083;
    const v=(y+.007-u*.016)/.035;
    return .004+.020*Math.sqrt(Math.max(0,1-u*u-v*v));
  };
  const plume=(y0:number,z0:number,y1:number,z1:number,width:number,level:number,seed:number)=>{
    const dy=y1-y0,dz=z1-z0,L=Math.hypot(dy,dz);
    const ny=-dz/L,nz=dy/L;
    plumes.push(buildVane(L,width,(_u,v,t)=>{
      const y=y0+dy*t+ny*v, z=z0+dz*t+nz*v;
      const root=-.0038*(1-Math.min(1,t*4));
      const camber=.0015*Math.sin(Math.PI*t)*(1-Math.pow(Math.abs(v)/(width*.5),2));
      return new THREE.Vector3(side*(surfaceX(y,z)+level+root+camber),y,z);
    },seed));
  };
  // Long primaries, laid side by side toward the tail. The lower tips step
  // progressively rather than making an arbitrary fan hanging off the body.
  for(let f=0;f<8;f++){
    const t=f/7;
    plume(-.026+.037*t,.031-.021*t,-.041+.026*t,-.069-.049*t,.017,.0018,f);
  }
  // Secondary coverts hide the quills of the flight feathers.
  for(let f=0;f<7;f++){
    const t=f/6;
    plume(.020+.005*Math.sin(t*Math.PI),.042-.076*t,-.016+.006*t,-.016-.067*t,.020,.0030,10+f);
  }
  // Shorter overlapping scapulars on the curved shoulder.
  for(let f=0;f<6;f++){
    const t=f/5;
    plume(.032-.007*t,.036-.071*t,.009-.002*t,.003-.067*t,.018,.0041,19+f);
  }
  const combined=mergeGeometries(plumes);
  for(const geo of plumes)geo.dispose();
  if(combined){
    const mesh=new THREE.Mesh(combined,vaneMat);
    mesh.castShadow=mesh.receiveShadow=true;wing.add(mesh);
  }
  return wing;
}

/** Folded tail rectrices taper behind the rounded rump, sitting above the tabletop. */
function buildTail(vaneMat:THREE.Material):THREE.Mesh {
  const feathers:THREE.BufferGeometry[]=[];
  for(let f=-4;f<=4;f++){
    const L=.090-Math.abs(f)*.004;
    feathers.push(buildVane(L,.022,(u,v,t)=>new THREE.Vector3(
      f*.004+f*.004*t+v,
      -.018*t + .0021*Math.sin(t*Math.PI)*(1-Math.abs(v)/.011) + .002*(4-Math.abs(f))/4,
      -u,
    ),30+f));
  }
  const geo=mergeGeometries(feathers)!;
  for(const g of feathers)g.dispose();
  const tail=new THREE.Mesh(geo,vaneMat);
  tail.castShadow=tail.receiveShadow=true;
  return tail;
}

/** Curved profile of the pointed pale pink bill, with a round base and gently hooked tip. */
function buildBeak(upper:boolean):THREE.BufferGeometry {
  const shape=new THREE.SphereGeometry(1,24,14);
  const p=shape.attributes.position;
  for(let n=0;n<p.count;n++){
    const z=p.getZ(n);
    const t=(z+1)*.5;
    const width=(upper?.0055:.0047)*(1-.42*t);
    const h=(upper?.0058:.0034)*(1-.30*t);
    p.setXYZ(n,p.getX(n)*width,p.getY(n)*h-.003*t*t,z*.0105);
  }
  shape.computeVertexNormals();
  return shape;
}

function buildPinkPigeonLeg(legMat: THREE.Material, clawMat: THREE.Material, featherMat: THREE.Material): THREE.Group {
  const leg = new THREE.Group();

  // Soft white feathered thigh drumstick rooted solidly UP inside the lower belly (zero gap!)
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.007, 0.036, 12), featherMat);
  thigh.position.y = -0.004;
  leg.add(thigh);

  // Slender rose-pink tarsus
  const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0034, 0.034, 10), legMat);
  tarsus.position.set(0, -0.039, -0.002);
  tarsus.rotation.x = 0.14;
  tarsus.castShadow = true;
  leg.add(tarsus);

  // 3 forward coral-pink toes + 1 rear hallux gripping the oak tabletop
  const toeAngles = [-0.46, 0.0, 0.46];
  const toeLens = [0.022, 0.028, 0.022];
  toeAngles.forEach((ang, idx) => {
    const tl = toeLens[idx];
    const toeGroup = new THREE.Group();
    toeGroup.position.set(0, -0.055, 0.001);
    toeGroup.rotation.y = ang;

    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.0023, 0.0018, tl, 8), legMat);
    toe.rotation.x = Math.PI / 2;
    toe.position.z = tl * 0.5;
    toeGroup.add(toe);

    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0017, 0.006, 6), clawMat);
    claw.rotation.x = Math.PI * 0.56;
    claw.position.set(0, -0.001, tl + 0.0025);
    toeGroup.add(claw);

    leg.add(toeGroup);
  });

  // Rear hallux toe
  const rearToe = new THREE.Mesh(new THREE.CylinderGeometry(0.0021, 0.0016, 0.015, 8), legMat);
  rearToe.rotation.x = Math.PI / 2;
  rearToe.position.set(0, -0.055, -0.008);
  leg.add(rearToe);

  return leg;
}

type PigeonActionState = 'idle' | 'approach_card' | 'peck_card' | 'carry_back' | 'celebrate';

export class WhitePigeonOracle {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly shadow: THREE.Mesh;
  private readonly headGroup = new THREE.Group();
  private readonly lowerBeak: THREE.Mesh;
  private readonly leftWing: THREE.Group;
  private readonly rightWing: THREE.Group;
  private readonly tailGroup = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftEyelid: THREE.Mesh;
  private readonly rightEyelid: THREE.Mesh;

  // Perch anchor on the far edge of the Rhosgobel oak tarot table (facing the user!)
  private readonly homePos = new THREE.Vector3(-0.134, 0.002, -0.326);
  private readonly currentPos = new THREE.Vector3(-0.134, 0.002, -0.326);
  private readonly targetWorldPos = new THREE.Vector3(-0.134, 0.002, -0.326);

  // State machine for organic, crisp, non-clipping pigeon card-picking choreography
  private action: PigeonActionState = 'idle';
  private actionTimer = 0;
  private actionDuration = 0.5;
  private targetCardPos = new THREE.Vector3(0, 0.01, 0.1);
  private targetSlotPos = new THREE.Vector3(0, 0.01, 0.0);

  // Curious bird head-saccade tracking
  private gazeYaw = 0;
  private gazePitch = 0;
  private gazeRoll = 0;
  private desiredGazeYaw = 0;
  private desiredGazePitch = 0.08;
  private desiredGazeRoll = 0;
  private nextSaccadeTime = 0.6;
  private nextBlinkTime = 2.4;
  private blinkProgress = 0;

  constructor() {
    const featherTex = buildFeatherPBRTextures();
    const featherMat = new THREE.MeshPhysicalNodeMaterial({
      map: featherTex.albedo,
      normalMap: featherTex.normal,
      normalScale: new THREE.Vector2(0.27, 0.27),
      roughnessMap: featherTex.roughness,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.56,
      sheenRoughness: 0.44,
      sheenColor: new THREE.Color('#FFF6E8'),
      side: THREE.DoubleSide,
    });

    const vaneMat = buildFlightFeatherMaterial();
    const pinkBeakMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#D89C94'),
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });

    const cereMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#EED1CC'),
      roughness: 0.62,
    });

    const pinkLegMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#D3727E'),
      roughness: 0.58,
      clearcoat: 0.15,
    });

    const clawMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#DFCFC2'),
      roughness: 0.4,
    });

    const eyeMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#090709'),
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.8,
    });

    const eyeRingMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#CFA2A0'),
      roughness: 0.65,
    });

    // Legs rooted solidly inside the lower belly (y = 0.056 -> thighs penetrate belly at y = 0.070, toes kiss table at y = 0.001!)
    this.leftLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    this.leftLeg.position.set(-0.021, 0.056, 0.002);
    this.rightLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    this.rightLeg.position.set(0.021, 0.056, 0.002);
    this.root.add(this.leftLeg, this.rightLeg);

    // Body pivot lowered to y = 0.034 so the plump belly wraps seamlessly around the feathered thighs (ZERO gap!)
    this.bodyPivot.position.set(0, 0.024, 0);
    this.root.add(this.bodyPivot);

    // Watertight sculpted plump white torso + seamless curved neck
    const torso = buildSculptedPigeonTorsoGroup(featherMat);
    torso.scale.set(1.08,1.02,1.08);
    this.bodyPivot.add(torso);

    // Left & Right sculpted feathered wings tucked naturally along flanks
    this.leftWing = buildSculptedWing(-1, featherMat, vaneMat);
    this.leftWing.position.set(-0.043, 0.067, 0.006);
    this.rightWing = buildSculptedWing(1, featherMat, vaneMat);
    this.rightWing.position.set(0.043, 0.067, 0.006);
    this.bodyPivot.add(this.leftWing, this.rightWing);

    this.tailGroup.position.set(0,0.036,-0.096);
    this.tailGroup.add(buildTail(vaneMat));
    this.bodyPivot.add(this.tailGroup);

    // Articulated Round Head seated snugly atop the tapered neck
    this.headGroup.position.set(0, 0.151, 0.029);
    this.headGroup.scale.setScalar(1.16);
    this.bodyPivot.add(this.headGroup);

    const skullGeo = new THREE.SphereGeometry(0.024, 32, 24);
    skullGeo.scale(0.92, 0.96, 1.12);
    const skull = new THREE.Mesh(skullGeo, featherMat);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Glossy dark pigeon eyes + warm pink orbital eye-rings + animated white eyelids
    const buildEye = (side: -1 | 1) => {
      const eg = new THREE.Group();
      eg.position.set(side * 0.0184, 0.0035, 0.014);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0056, 0.00085, 8, 20), eyeRingMat);
      ring.rotation.y = side * Math.PI * 0.42;
      eg.add(ring);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 16, 16), eyeMat);
      eg.add(orb);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(.00075, 8, 6), new THREE.MeshBasicNodeMaterial({color:0xffffff}));
      glint.position.set(side*.003, .0025, .0043);
      eg.add(glint);

      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.0057, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        featherMat,
      );
      lid.rotation.x = -Math.PI * 0.55; // Open by default
      lid.visible = false;
      eg.add(lid);

      this.headGroup.add(eg);
      return lid;
    };
    this.leftEyelid = buildEye(-1);
    this.rightEyelid = buildEye(1);

    // Signature soft powdery-pink heart-shaped cere at top of beak
    for (const s of [-1, 1]) {
      const cere = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 10, 10), cereMat);
      cere.scale.set(0.95, 0.72, 1.15);
      cere.position.set(s * 0.0032, 0.0018, 0.0245);
      this.headGroup.add(cere);
    }

    // Two anatomically tapered bill volumes with a dark narrow seam between.
    const upperBeak = new THREE.Mesh(buildBeak(true), pinkBeakMat);
    upperBeak.position.set(0,-.0005,.033);
    upperBeak.castShadow=true;
    this.headGroup.add(upperBeak);
    this.lowerBeak = new THREE.Mesh(buildBeak(false), pinkBeakMat);
    this.lowerBeak.position.set(0,-.006,.032);
    this.headGroup.add(this.lowerBeak);
    const nostrilMat=new THREE.MeshBasicNodeMaterial({color:'#8c625f'});
    for(const side of [-1,1]){
      const nostril=new THREE.Mesh(new THREE.SphereGeometry(.00085,8,6),nostrilMat);
      nostril.scale.set(.45,.7,1.3);
      nostril.position.set(side*.0038,.0016,.0282);
      this.headGroup.add(nostril);
    }

    // Slight natural warm-white size scaling (~24cm real domestic pigeon height on the oak table)
    this.root.scale.setScalar(1.3);
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d')!;
    const shade=ctx.createRadialGradient(48,48,0,48,48,48);
    shade.addColorStop(0,'rgba(9,5,3,.8)');
    shade.addColorStop(.45,'rgba(9,5,3,.47)');
    shade.addColorStop(1,'rgba(9,5,3,0)');
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,96,96);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(.21,.29),
      new THREE.MeshBasicNodeMaterial({map:new THREE.CanvasTexture(canvas), transparent:true, depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2;
    this.root.add(this.shadow);
    this.root.position.copy(this.homePos);
  }

  /**
   * Called whenever a card is drawn: the white pigeon eagerly hops forward, leans down to pick
   * the card in its pink beak with a crisp wing-flutter, follows it to its slot, then settles home!
   */
  public triggerCardPick(cardWorldPos: THREE.Vector3, slotWorldPos: THREE.Vector3): void {
    this.targetCardPos.copy(cardWorldPos);
    this.targetSlotPos.copy(slotWorldPos);
    this.action = 'approach_card';
    this.actionTimer = 0;
    this.actionDuration = 0.24;

    // Step forward slightly toward the card while staying strictly clear of spread cards!
    const stepX = THREE.MathUtils.clamp(cardWorldPos.x * 0.45, -0.22, 0.22);
    this.targetWorldPos.set(stepX, 0.0, -0.25);
  }

  /**
   * Joyful proud wing-flutter & gentle coo bow on major/favorable card reveals or Carte Bleue!
   */
  public triggerCelebrate(): void {
    if (this.action !== 'idle') return;
    this.action = 'celebrate';
    this.actionTimer = 0;
    this.actionDuration = 0.95;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public update(dt: number, elapsed: number, pointerWorldFocus: THREE.Vector3 | null): void {
    if (!this.root.visible) return;
    this.actionTimer += dt;

    let bodyBow = 0;
    let wingSpread = 0;
    let wingFlap = 0;
    let hopY = 0;
    let beakOpen = 0;
    let bodyYaw = .85;

    if (this.action === 'idle') {
      // Smooth return to perch home position
      this.currentPos.lerp(this.homePos, 1 - Math.exp(-dt * 5.0));

      // Authentic bird head saccades (curious pigeon tilts toward pointer / hovered card!)
      if (elapsed > this.nextSaccadeTime) {
        this.nextSaccadeTime = elapsed + 0.55 + Math.random() * 1.15;
        if (pointerWorldFocus) {
          const dx = pointerWorldFocus.x - this.currentPos.x;
          const dz = pointerWorldFocus.z - this.currentPos.z;
          this.desiredGazeYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.15, dz)), -0.68, 0.68);
          this.desiredGazePitch = 0.14 + Math.random() * 0.08;
          this.desiredGazeRoll = (Math.random() - 0.5) * 0.24; // Signature curious pigeon head tilt!
        } else {
          this.desiredGazeYaw = (Math.random() - 0.5) * 0.55;
          this.desiredGazePitch = 0.05 + Math.random() * 0.12;
          this.desiredGazeRoll = (Math.random() - 0.5) * 0.2;
        }
      }

      // Gentle chest breathing & subtle tail counterweight
      this.bodyPivot.position.y = 0.024 + Math.sin(elapsed * 2.4) * 0.002;
      bodyYaw = .90 + this.desiredGazeYaw * .15;
      this.tailGroup.rotation.x = Math.sin(elapsed * 1.8) * 0.035;
    } else if (this.action === 'approach_card') {
      const p = Math.min(1, this.actionTimer / this.actionDuration);
      this.currentPos.lerp(this.targetWorldPos, 1 - Math.exp(-dt * 14));
      hopY = Math.sin(p * Math.PI) * 0.026; // Cute dainty bird hop!
      wingSpread = Math.sin(p * Math.PI) * 0.35;
      bodyBow = p * 0.28;
      const dx = this.targetCardPos.x - this.currentPos.x;
      const dz = this.targetCardPos.z - this.currentPos.z;
      bodyYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.1, dz)), -0.75, 0.75);
      this.desiredGazeYaw = 0;
      this.desiredGazePitch = 0.35;
      this.desiredGazeRoll = 0.08;

      if (p >= 1) {
        this.action = 'peck_card';
        this.actionTimer = 0;
        this.actionDuration = 0.34;
      }
    } else if (this.action === 'peck_card') {
      const p = Math.min(1, this.actionTimer / this.actionDuration);
      const peckCurve = Math.sin(p * Math.PI);
      // Graceful forward peck + pink beak grasp + joyful wing lift!
      bodyBow = 0.28 + peckCurve * 0.34;
      beakOpen = peckCurve * 0.28;
      wingSpread = 0.25 + peckCurve * 0.55;
      wingFlap = Math.sin(p * Math.PI * 3.0) * 0.35;
      const dx = this.targetSlotPos.x - this.currentPos.x;
      const dz = this.targetSlotPos.z - this.currentPos.z;
      bodyYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.1, dz)), -0.7, 0.7);
      this.desiredGazePitch = 0.22 - peckCurve * 0.1;

      if (p >= 1) {
        this.action = 'carry_back';
        this.actionTimer = 0;
        this.actionDuration = 0.42;
      }
    } else if (this.action === 'carry_back') {
      const p = Math.min(1, this.actionTimer / this.actionDuration);
      this.currentPos.lerp(this.homePos, 1 - Math.exp(-dt * 9.0));
      hopY = Math.sin(p * Math.PI) * 0.018;
      wingSpread = (1 - p) * 0.28;
      bodyBow = (1 - p) * 0.16;
      if (p >= 1) {
        this.action = 'idle';
        this.actionTimer = 0;
      }
    } else if (this.action === 'celebrate') {
      const p = Math.min(1, this.actionTimer / this.actionDuration);
      const env = Math.sin(p * Math.PI);
      // Graceful double wing flutter + gentle coo head-nod!
      wingSpread = env * 0.36;
      wingFlap = Math.sin(p * Math.PI * 5.0) * 0.24 * env;
      bodyBow = Math.sin(p * Math.PI * 2.0) * 0.12;
      beakOpen = Math.max(0, Math.sin(p * Math.PI * 3.0)) * 0.14;
      hopY = Math.max(0, Math.sin(p * Math.PI * 2.0)) * 0.012;
      if (p >= 1) {
        this.action = 'idle';
        this.actionTimer = 0;
      }
    }

    // Apply smooth crisp bird kinematics
    this.root.position.set(this.currentPos.x, this.currentPos.y + hopY, this.currentPos.z);
    this.shadow.position.y = (.0026-this.root.position.y)/this.root.scale.y;
    this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, bodyYaw, 1 - Math.exp(-dt * 9.0));

    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, bodyBow, 1 - Math.exp(-dt * 12.0));

    // Snappy natural bird head tracking
    const headLerp = 1 - Math.exp(-dt * 16.0);
    this.gazeYaw = THREE.MathUtils.lerp(this.gazeYaw, this.desiredGazeYaw, headLerp);
    this.gazePitch = THREE.MathUtils.lerp(this.gazePitch, this.desiredGazePitch, headLerp);
    this.gazeRoll = THREE.MathUtils.lerp(this.gazeRoll, this.desiredGazeRoll, headLerp);
    this.headGroup.rotation.set(this.gazePitch - .16, this.gazeYaw - this.root.rotation.y * .72, this.gazeRoll - .17);

    // Articulated lower pink beak
    this.lowerBeak.rotation.x = beakOpen;

    // Articulated flapping wings
    const wingLerp = 1 - Math.exp(-dt * 14.0);
    this.leftWing.rotation.z = THREE.MathUtils.lerp(this.leftWing.rotation.z, -(wingSpread + wingFlap), wingLerp);
    this.rightWing.rotation.z = THREE.MathUtils.lerp(this.rightWing.rotation.z, wingSpread + wingFlap, wingLerp);
    this.leftWing.rotation.y = THREE.MathUtils.lerp(this.leftWing.rotation.y, -wingSpread * 0.32, wingLerp);
    this.rightWing.rotation.y = THREE.MathUtils.lerp(this.rightWing.rotation.y, wingSpread * 0.32, wingLerp);

    // Leg tuck on hop
    const legSwing = hopY * 14.0;
    this.leftLeg.rotation.x = legSwing;
    this.rightLeg.rotation.x = -legSwing * 0.6;

    // Natural eye blinking every 2.5–5 seconds
    if (elapsed > this.nextBlinkTime) {
      this.blinkProgress = 1.0;
      this.nextBlinkTime = elapsed + 2.6 + Math.random() * 2.8;
    }
    if (this.blinkProgress > 0) {
      this.blinkProgress = Math.max(0, this.blinkProgress - dt * 7.5);
      const lidClose = Math.sin(this.blinkProgress * Math.PI);
      const rot = -Math.PI * 0.55 + lidClose * 0.92;
      this.leftEyelid.visible = this.rightEyelid.visible = lidClose > .45;
      this.leftEyelid.rotation.x = rot;
      this.rightEyelid.rotation.x = rot;
    }
  }
}
