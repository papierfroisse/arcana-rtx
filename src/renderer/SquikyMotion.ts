/**
 * Squiky's performance, independent of Three.js and the divination RNG.
 * This controls idle and reactive gestures at the current world anchor.
 * Angles are radians, offsets metres in model space.
 */
export interface GazePoint { x: number; y: number; z: number }
export interface GazeAnchor extends GazePoint { yaw:number }
export interface SquikyPose {
  bodyYaw: number; bodyPitch: number; bodyRoll: number; bodyLift: number;
  breastBreath: number; headYaw: number; headPitch: number; headRoll: number;
  headLift: number; headReach: number; leftWing: number; rightWing: number;
  tailPitch: number; jaw: number; blink: number;
}

export const SQUIKY_PERCH = { x: -.134, y: .002, z: -.326, yaw: .78, scale: 1.3 } as const;
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const smooth = (t: number) => { const x = clamp(t, 0, 1); return x*x*(3-2*x); };
const pulse = (t: number) => Math.pow(Math.sin(Math.PI*clamp(t, 0, 1)), 2);
const damp = (a: number,b: number,k: number,dt: number) => b+(a-b)*Math.exp(-k*dt);
const mix = (a: number,b: number,t: number) => a+(b-a)*t;
type Gesture = 'none' | 'nod' | 'delight' | 'study';

export class SquikyMotion {
  readonly pose: SquikyPose = {
    bodyYaw: 0, bodyPitch: 0, bodyRoll: 0, bodyLift: 0, breastBreath: 0,
    headYaw: -.35, headPitch: -.10, headRoll: -.08, headLift: 0, headReach: 0,
    leftWing: 0, rightWing: 0, tailPitch: 0, jaw: 0, blink: 0,
  };
  private time = 0;
  private gazeUntil = 0;
  private trackStart = 0;
  private trackDuration = 0;
  private trackHeight = .095;
  private watchActualUntil=0;
  private readonly origin: GazePoint = {x:0,y:0,z:0};
  private readonly destination: GazePoint = {x:0,y:0,z:0};
  private readonly focus: GazePoint = {x:0,y:0,z:0};
  private gesture: Gesture = 'none';
  private gestureStart = 0;
  private nextGlance = .2;
  private glanceYaw = .16;
  private glanceRoll = -.10;
  private nextBlink = 1.9;
  private blinkStart = -10;
  private nextPreen = 11;
  private preenStart = -10;
  private attentionWasActive = false;

  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random=random; }

  draw(from: GazePoint, to: GazePoint): void {
    // Replace the target, but do not restart an ongoing nod on rapid deals.
    this.track(from, to, .425, .55);
    this.react('nod');
  }

  /** Watch the paper lift first, then let reveal() perform the reaction. */
  watchFlip(point:GazePoint,duration:number):void{
    this.track(point,point,0,duration+.2,0);
    this.watchActualUntil=this.time+duration+.2;
  }

  reveal(point: GazePoint, special: boolean|'study' = false): void {
    this.track(point, point, 0, 1.15);
    this.react(special==='study'?'study':special?'delight':'nod');
  }

  /** A curious lateral glance when the player studies another revealed card. */
  study(point:GazePoint):void{
    this.track(point,point,0,.95);
    this.react('study');
  }

  celebrate(): void { this.react('delight'); }

  resetAttention():void {
    this.gazeUntil=this.time;
    this.watchActualUntil=this.time;
    this.gesture='none';
    this.preenStart=-10;
    this.nextPreen=this.time+10;
    this.nextGlance=this.time;
  }

  private track(from: GazePoint, to: GazePoint, duration: number, hold: number,height=.095): void {
    Object.assign(this.origin, from);
    Object.assign(this.destination, to);
    this.trackStart = this.time;
    this.trackDuration = duration;
    this.trackHeight=height;
    this.watchActualUntil=this.time;
    this.gazeUntil = this.time + duration + hold;
    this.preenStart = -10;
    this.nextPreen = this.time + 8 + this.random()*6;
  }

  private react(kind: Exclude<Gesture,'none'>): void {
    // A special reveal can supersede an ordinary nod, but a burst of cards
    // must not repeatedly restart the same movement before it finishes.
    if (this.gesture === 'delight' || this.gesture === kind) return;
    this.gesture = kind;
    this.gestureStart = this.time;
    this.preenStart = -10;
  }

  update(delta: number, viewer: GazePoint, card: GazePoint | null, anchor:GazeAnchor=SQUIKY_PERCH): SquikyPose {
    const dt = clamp(Number.isFinite(delta) ? delta : 0, 0, .05);
    this.time += dt;
    const t = this.time, p = this.pose;
    const tracking = t < this.gazeUntil;
    const attentive = tracking || card !== null;
    if (tracking) {
      // Follow the same ease-in/ease-out flight and arch as the card mesh.
      const k = this.trackDuration === 0 ? 1 : clamp((t-this.trackStart)/this.trackDuration,0,1);
      const ease = k < .5 ? 2*k*k : 1-2*(1-k)*(1-k);
      this.focus.x = mix(this.origin.x,this.destination.x,ease);
      this.focus.y = mix(this.origin.y,this.destination.y,ease) + Math.sin(k*Math.PI)*this.trackHeight;
      this.focus.z = mix(this.origin.z,this.destination.z,ease);
    }
    const target = tracking ? (card&&t<this.watchActualUntil?card:this.focus) : card ?? viewer;
    if (attentive) {
      this.preenStart = -10;
      this.nextPreen = Math.max(this.nextPreen,t+8);
    } else if (t >= this.nextPreen && this.gesture === 'none') {
      this.preenStart=t;
      this.nextPreen=t+12+this.random()*8;
    }
    if (t >= this.nextGlance || attentive !== this.attentionWasActive) {
      this.nextGlance=t+1.1+this.random()*1.9;
      // A lateral-eyed pigeon alternates a small oblique glance, rather
      // than staring straight down its beak like a person.
      this.glanceYaw=(this.random()-.5)*(attentive?.24:.68);
      this.glanceRoll=(this.random()-.5)*(attentive?.22:.30);
    }
    this.attentionWasActive=attentive;

    const dx=target.x-anchor.x, dz=target.z-anchor.z;
    const relativeYaw=Math.atan2(dx,dz)-anchor.yaw;
    const yaw=Math.atan2(Math.sin(relativeYaw),Math.cos(relativeYaw));
    const pitch=clamp(Math.atan2(anchor.y+.202-target.y,Math.max(.09,Math.hypot(dx,dz))),-.38,.60);
    let nod=0, delight=0, study=0, flutter=0, jaw=0;
    if (this.gesture !== 'none') {
      const duration=this.gesture==='delight' ? 1.12 : this.gesture==='study' ? .92 : .64;
      const k=clamp((t-this.gestureStart)/duration,0,1);
      if(this.gesture==='nod') nod=pulse(k);
      else if(this.gesture==='study')study=pulse(k);
      else {
        delight=pulse(k);
        flutter=delight*(.24+.12*Math.sin(k*Math.PI*6));
        jaw=delight*Math.max(0,Math.sin(k*Math.PI*4))*.16;
      }
      if(k>=1)this.gesture='none';
    }
    const preen=pulse((t-this.preenStart)/2.05);
    const breath=Math.sin(t*2.7)*.5+Math.sin(t*1.35)*.15;
    const bodyYaw=clamp(yaw*.13,-.11,.11);
    const bodyPitch=nod*.055+delight*.035+preen*.06;
    const bodyRoll=Math.sin(t*.87)*.018+preen*.055;
    const headYaw=mix(clamp(yaw-bodyYaw+this.glanceYaw,-1.03,1.03),-1.42,preen);
    const headPitch=mix(pitch-bodyPitch+nod*.12+study*.05,.58,preen);
    const headRoll=mix(this.glanceRoll+.025*Math.sin(t*2.1)+study*(dx<0?-.19:.19),-.25,preen);
    // Keep feet planted; neck extension / balance are independent of torso.
    p.bodyYaw=damp(p.bodyYaw,bodyYaw,6,dt);
    p.bodyPitch=damp(p.bodyPitch,bodyPitch,10,dt);
    p.bodyRoll=damp(p.bodyRoll,bodyRoll,6,dt);
    p.bodyLift=damp(p.bodyLift,breath*.0018+delight*.0025,8,dt);
    p.breastBreath=damp(p.breastBreath,breath*.014+delight*.018,7,dt);
    p.headYaw=damp(p.headYaw,headYaw,16,dt);
    p.headPitch=damp(p.headPitch,headPitch,15,dt);
    p.headRoll=damp(p.headRoll,headRoll,12,dt);
    p.headLift=damp(p.headLift,-.0035*nod+.0032*delight-.002*study-.005*preen,12,dt);
    p.headReach=damp(p.headReach,.005*nod+.002*delight+.003*study-.006*preen,14,dt);
    p.leftWing=damp(p.leftWing,flutter+preen*.03,14,dt);
    p.rightWing=damp(p.rightWing,flutter*.84+preen*.075,14,dt);
    p.tailPitch=damp(p.tailPitch,-bodyPitch*.65+Math.sin(t*1.8)*.020,9,dt);
    p.jaw=damp(p.jaw,jaw+preen*.05*Math.max(0,Math.sin(t*21)),15,dt);

    if(t>=this.nextBlink) {
      this.blinkStart=t;
      this.nextBlink=t+2.7+this.random()*3.0;
    }
    const b=t-this.blinkStart;
    p.blink=b<.065 ? smooth(b/.065) : b<.085 ? 1 : 1-smooth((b-.085)/.115);
    return p;
  }
}
