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
  const rows = 26;
  const cols = 18;
  const rw = S / cols;
  const rh = S / rows;

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const cx = (c + (r % 2) * 0.5) * rw;
      const cy = r * rh;
      const tone = 242 + ((r * 7 + c * 13) % 12);

      // Soft shadowed feather scallop edge
      const g = ctx.createRadialGradient(cx, cy - rh * 0.15, rw * 0.1, cx, cy, rw * 0.68);
      g.addColorStop(0, `rgb(${tone}, ${tone - 2}, ${tone - 5})`);
      g.addColorStop(0.78, `rgb(${tone - 8}, ${tone - 11}, ${tone - 15})`);
      g.addColorStop(1, `rgba(${tone - 22}, ${tone - 26}, ${tone - 32}, 0.55)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw * 0.62, rh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate central barbule quill highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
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
    [0,0,0,0],[6,26,38,-3],[17,42,58,-6],[34,54,75,-10],
    [53,58,87,-13],[67,57,84,-10],[82,53,73,-3],[98,45,56,8],
    [114,35,39,19],[128,29,30,25],[141,24,24,27],[150,19,19,27],[158,0,0,27],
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

function buildFeatherBlade(length: number, width: number, curveZ: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 4, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Clamp strictly to [0, 1] so Math.pow NEVER sees -1e-16 -> ZERO NaN boundingSphere errors!
    const t = THREE.MathUtils.clamp((y + length * 0.5) / length, 0, 1);
    const taper = Math.sin(Math.pow(t, 0.7) * Math.PI);
    pos.setX(i, x * Math.max(0.08, taper));
    const arch = Math.sin(t * Math.PI) * curveZ - x * x * 1.4;
    pos.setZ(i, arch);
  }
  geo.translate(0, -length * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedWing(side: -1 | 1, featherMat: THREE.Material): THREE.Group {
  const wing = new THREE.Group();

  // The supporting volume ends underneath the feathers, rather than hiding them.
  const covertGeo = new THREE.SphereGeometry(1, 18, 14);
  covertGeo.scale(0.018, 0.036, 0.069);
  const covert = new THREE.Mesh(covertGeo, featherMat);
  covert.position.set(side * 0.006, -0.010, -0.033);
  covert.rotation.x = -0.18;
  covert.castShadow = true;
  wing.add(covert);

  const plumes: THREE.BufferGeometry[] = [];
  const addPlume = (x: number, y: number, z: number, width: number, length: number, angle: number) => {
    const geo = new THREE.SphereGeometry(1, 12, 10);
    const pos = geo.attributes.position;
    // A rounded leading edge and tapered trailing tip. Closed volume avoids
    // double-sided paper artifacts while the bird moves.
    for(let i=0;i<pos.count;i++){
      const along = pos.getZ(i);
      const taper = .82 + along * .18;
      pos.setXYZ(i,pos.getX(i)*.0046,pos.getY(i)*width*taper,along*length);
    }
    geo.computeVertexNormals();
    geo.rotateX(angle);
    geo.translate(side*x,y,z);
    plumes.push(geo);
  };

  // Primaries run toward the tail. Secondary feathers follow the curve
  // of the wing and the shorter coverts overlap their roots like roof tiles.
  for(let f=0;f<7;f++){
    const t=f/6;
    addPlume(.017+.006*Math.sin(t*Math.PI),-.025+.027*t,-.067-.018*t,.011,.043+.011*t,-.20);
  }
  for(let row=0;row<2;row++){
    for(let f=0;f<6;f++){
      const t=f/5;
      const z=.012-.090*t-row*.007;
      const y=-.013+row*.023+.008*Math.sin(t*Math.PI);
      const x=.021+.012*Math.sin(t*Math.PI)-row*.004;
      addPlume(x,y,z,.014-row*.002,.033-row*.007,-.26);
    }
  }
  const combined = mergeGeometries(plumes);
  for(const geo of plumes) geo.dispose();
  if(combined){
    const layers=new THREE.Mesh(combined,featherMat);
    layers.castShadow=layers.receiveShadow=true;
    wing.add(layers);
  }

  return wing;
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
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: featherTex.roughness,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.95,
      sheenRoughness: 0.44,
      sheenColor: new THREE.Color('#FFF6E8'),
      side: THREE.DoubleSide,
    });

    const pinkBeakMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#E3A19A'),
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
    this.leftWing = buildSculptedWing(-1, featherMat);
    this.leftWing.position.set(-0.043, 0.061, 0.006);
    this.rightWing = buildSculptedWing(1, featherMat);
    this.rightWing.position.set(0.043, 0.061, 0.006);
    this.bodyPivot.add(this.leftWing, this.rightWing);

    // 7-feather sculpted white fan tail emerging cleanly from the rump
    this.tailGroup.position.set(0, 0.044, -0.074);
    for (let t = -3; t <= 3; t++) {
      const f = new THREE.Mesh(buildFeatherBlade(0.088 - Math.abs(t) * 0.006, 0.022, 0.004), featherMat);
      f.rotation.x = Math.PI * 0.36;
      f.rotation.z = t * 0.085;
      f.rotation.y = t * 0.05;
      f.castShadow = true;
      this.tailGroup.add(f);
    }
    this.bodyPivot.add(this.tailGroup);

    // Articulated Round Head seated snugly atop the tapered neck
    this.headGroup.position.set(0, 0.151, 0.029);
    this.headGroup.scale.setScalar(1.19);
    this.bodyPivot.add(this.headGroup);

    const skullGeo = new THREE.SphereGeometry(0.024, 22, 18);
    skullGeo.scale(0.92, 0.96, 1.12);
    const skull = new THREE.Mesh(skullGeo, featherMat);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Glossy dark pigeon eyes + warm pink orbital eye-rings + animated white eyelids
    const buildEye = (side: -1 | 1) => {
      const eg = new THREE.Group();
      eg.position.set(side * 0.0184, 0.0035, 0.014);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0056, 0.0014, 8, 18), eyeRingMat);
      ring.rotation.y = side * Math.PI * 0.42;
      eg.add(ring);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 16, 16), eyeMat);
      eg.add(orb);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(.0011, 8, 6), new THREE.MeshBasicNodeMaterial({color:0xffffff}));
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

    // Upper curved pink pigeon beak
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.021, 12), pinkBeakMat);
    upperBeak.rotation.x = Math.PI * 0.56;
    upperBeak.scale.set(0.88, 1.0, 0.78);
    upperBeak.position.set(0, -0.0022, 0.032);
    this.headGroup.add(upperBeak);

    // Articulated lower pink beak (opens gently when grasping a card or cooing!)
    this.lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.017, 10), pinkBeakMat);
    this.lowerBeak.rotation.x = Math.PI * 0.53;
    this.lowerBeak.scale.set(0.82, 1.0, 0.65);
    this.lowerBeak.position.set(0, -0.0055, 0.029);
    this.headGroup.add(this.lowerBeak);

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
      bodyYaw = .74 + this.desiredGazeYaw * .18;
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
    this.lowerBeak.rotation.x = Math.PI * 0.53 + beakOpen;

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
