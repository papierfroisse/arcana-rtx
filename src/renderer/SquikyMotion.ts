/**
 * Squiky's performance, independent of Three.js and the divination RNG.
 * This controls idle and reactive gestures at the current world anchor.
 * Angles are radians, offsets metres in model space.
 */
export interface GazePoint { x: number; y: number; z: number }
export interface GazeAnchor extends GazePoint { yaw:number }
/** A moving or inspected object needs continuous tracking; a resting
 * selection is an invitation to look, not a command to stare forever. */
export type GazeMode = 'live' | 'passive';
export interface SquikyPose {
  bodyYaw: number; bodyPitch: number; bodyRoll: number; bodyLift: number;
  breastBreath: number; headYaw: number; headPitch: number; headRoll: number;
  headLift: number; headReach: number; leftWing: number; rightWing: number;
  /** Both wings unfolded: the gust, a happy flap, a big shake. */
  wingOpen: number; wingLift: number; wingTip: number;
  /** One wing stretched down and back: -1 the left one, 1 the right one. */
  stretch: number;
  tailPitch: number; tailFan: number; tailYaw: number; jaw: number; blink: number; blinkRight: number; ruffle: number; bellyRuffle: number; preen: number;
}

export const SQUIKY_PERCH = { x: -.134, y: .002, z: -.326, yaw: .78, scale: 1.3 } as const;
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const smooth = (t: number) => { const x = clamp(t, 0, 1); return x*x*(3-2*x); };
const pulse = (t: number) => t<=0||t>=1?0:Math.pow(Math.sin(Math.PI*t),2);
const damp = (a: number,b: number,k: number,dt: number) => b+(a-b)*Math.exp(-k*dt);
const mix = (a: number,b: number,t: number) => a+(b-a)*t;
// Independent rise, observation and return beats, with zero speed at joins.
const held=(k:number,rise:number,end:number)=>smooth(k/rise)*(1-smooth((k-end)/(1-end)));
function lidClosure(age:number,depth:number):number{
  if(age<0||age>=.205)return 0;
  return depth*(age<.065?smooth(age/.065):age<.085?1:1-smooth((age-.085)/.12));
}
type Gesture = 'none'|'sweep' | 'joy' | 'nod' | 'delight' | 'study';

/** The gust that turns every card: seconds after the gesture starts. */
export const SWEEP_TIME=1.15,SWEEP_BEAT=.44;
const SWEEP_ANGLE=.42;
/** Wing opening from 0 to 1: slow raise, fast beat, lighter second beat. */
export function sweepWings(s:number):number {
  if(s<=0||s>=SWEEP_TIME)return 0;
  if(s<.34)return smooth(s/.34);
  if(s<SWEEP_BEAT+.02)return 1-.86*smooth((s-.34)/(SWEEP_BEAT+.02-.34));
  if(s<.66)return .14+.52*smooth((s-SWEEP_BEAT-.02)/(.66-SWEEP_BEAT-.02));
  if(s<.78)return .66-.52*smooth((s-.66)/.12);
  return .14*(1-smooth((s-.78)/(SWEEP_TIME-.78)));
}

/** Three happy flaps on the spot; each downstroke lands on a clap. */
export const JOY_TIME=1.25,JOY_CLAPS=[.30,.54,.78] as const;
const joyLift=(s:number)=>.40+.30*Math.cos((s-JOY_CLAPS[0])/.24*Math.PI*2+Math.PI*.55);
/** Seconds of one slow wing stretch, and how it looks to an idle clock. */
export const STRETCH_TIME=2.5;
/** Ease towards a target at a bounded speed: an interrupted wing folds, it never snaps. */
const slew=(a:number,target:number,up:number,down:number,dt:number)=>
  target>a?Math.min(target,a+dt/up):Math.max(target,a-dt/down);

export class SquikyMotion {
  readonly pose: SquikyPose = {
    bodyYaw: 0, bodyPitch: 0, bodyRoll: 0, bodyLift: 0, breastBreath: 0,
    headYaw: -.35, headPitch: -.10, headRoll: -.08, headLift: 0, headReach: 0,
    leftWing: 0, rightWing: 0, wingOpen:0, wingLift:0, wingTip:0, stretch:0, tailPitch: 0, tailFan: 0, tailYaw: 0, jaw: 0, blink: 0, blinkRight:0,ruffle:0,bellyRuffle:0,preen:0,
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
  private nextPeek = 2.85;
  private peekStart = -10;
  private peekSide = -1;
  private peekDuration = 1.3;
  private nextGlance = .2;
  private glanceYaw = .16;
  private glanceRoll = -.10;
  private nextBlink = 1.9;
  private blinkStart = -10;
  private blinkDepth = 1;
  private blinkCount=0;
  private secondBlink = -10;
  private blinkLag = .012;
  private nextPreen = 11;
  private preenStart = -10;
  private preenSide: -1|1 = -1;
  private nextRuffle=5.8;
  private ruffleStart=-10;
  private joyStart=-10;
  private joyOpen=0;
  private nextStretch=17;
  private stretchStart=-10;
  private stretchSide:-1|1=1;
  private stretchOpen=0;
  private ruffleCount=0;
  private shakeOpen=0;
  private readonly passivePoint:GazePoint={x:0,y:0,z:0};
  private passiveValid=false;
  private passiveLooking=false;
  private passiveSwitch=0;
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
    // The next paper takes precedence over any previous reveal response.
    // The filtered channels decay rather than snapping to zero.
    if(this.gesture!=='sweep')this.gesture='none';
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
  /** She opens her wings and flaps on the spot, happy to see you. */
  joy():void{
    if(this.gesture==='sweep')return;
    this.gesture='none';this.react('joy');this.joyStart=this.time;
  }
  /** Wings up, one strong beat at SWEEP_BEAT, a smaller one, then folded. */
  sweep():void{this.gesture='none';this.react('sweep');}

  resetAttention():void {
    this.gazeUntil=this.time;
    this.watchActualUntil=this.time;
    this.gesture='none';
    this.preenStart=-10;
    this.ruffleStart=-10;
    this.stretchStart=-10;
    this.joyOpen=this.stretchOpen=this.shakeOpen=0;
    this.nextStretch=this.time+17;
    this.pose.tailFan=this.pose.tailYaw=0;
    this.nextRuffle=this.time+5.8;
    this.nextPreen=this.time+10;
    this.passiveValid=false;
    this.passiveLooking=false;
    this.nextGlance=this.time;
    this.peekStart=-10;
    this.nextPeek=this.time+2.85;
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
    this.ruffleStart = -10;
    this.nextRuffle = this.time + 5.8;
    this.nextPreen = this.time + 8 + this.random()*6;
  }

  private react(kind: Exclude<Gesture,'none'>): void {
    // A special reveal can supersede an ordinary nod, but a burst of cards
    // must not repeatedly restart the same movement before it finishes.
    if (this.gesture === 'delight' || this.gesture === 'sweep' || this.gesture === 'joy' || this.gesture === kind) return;
    this.gesture = kind;
    this.gestureStart = this.time;
    this.preenStart = -10;
    this.ruffleStart = -10;
  }

  private focusPassive(card:GazePoint|null,mode:GazeMode,t:number,busy:boolean):GazePoint|null{
    if(!card||mode==='live'){
      this.passiveValid=false;
      return card;
    }
    const p=this.passivePoint;
    if(!this.passiveValid||Math.hypot(card.x-p.x,card.y-p.y,card.z-p.z)>.018){
      Object.assign(p,card);this.passiveValid=true;this.passiveLooking=true;
      this.passiveSwitch=t+2.7+this.random()*.85;
    }
    if(busy){
      this.passiveLooking=true;this.passiveSwitch=Math.max(this.passiveSwitch,t+1.4);
    }else if(t>=this.passiveSwitch){
      this.passiveLooking=!this.passiveLooking;
      this.passiveSwitch=t+(this.passiveLooking?.85+this.random()*.55:7.8+this.random()*4.6);
    }
    return this.passiveLooking?card:null;
  }

  update(delta: number, viewer: GazePoint, card: GazePoint | null, anchor:GazeAnchor=SQUIKY_PERCH,mode:GazeMode='live',reducedMotion=false): SquikyPose {
    const dt = clamp(Number.isFinite(delta) ? delta : 0, 0, .05);
    this.time += dt;
    const t = this.time, p = this.pose;
    const tracking = t < this.gazeUntil;
    const restingFocus=this.focusPassive(card,mode,t,tracking);
    const attentive = tracking || restingFocus !== null;
    if (tracking) {
      // Follow the same ease-in/ease-out flight and arch as the card mesh.
      const k = this.trackDuration === 0 ? 1 : clamp((t-this.trackStart)/this.trackDuration,0,1);
      const ease = k < .5 ? 2*k*k : 1-2*(1-k)*(1-k);
      this.focus.x = mix(this.origin.x,this.destination.x,ease);
      this.focus.y = mix(this.origin.y,this.destination.y,ease) + Math.sin(k*Math.PI)*this.trackHeight;
      this.focus.z = mix(this.origin.z,this.destination.z,ease);
    }
    const target = tracking ? (card&&t<this.watchActualUntil?card:this.focus) : restingFocus ?? viewer;
    if (attentive || this.gesture !== 'none' || reducedMotion) {
      this.preenStart = -10;
      this.ruffleStart = -10;
      this.nextPreen = Math.max(this.nextPreen,t+8);
      this.nextRuffle = Math.max(this.nextRuffle,t+3.8);
      this.stretchStart=-10;
      this.nextStretch=Math.max(this.nextStretch,t+7);
    } else if(t>=this.nextStretch&&t-this.preenStart>2.4&&t-this.ruffleStart>1.4) {
      // One wing at a time, never the same twice, like any rested pigeon.
      this.stretchStart=t;this.stretchSide=this.stretchSide===1?-1:1;
      this.nextStretch=t+26+this.random()*18;
      this.nextPreen=Math.max(this.nextPreen,t+STRETCH_TIME+2.2);
      this.nextRuffle=Math.max(this.nextRuffle,t+STRETCH_TIME+.5);
    } else if (t >= this.nextPreen) {
      this.preenStart=t;
      this.nextPreen=t+12+this.random()*8;
      this.nextRuffle=Math.max(this.nextRuffle,t+4);
    }else if(t>=this.nextRuffle&&t-this.preenStart>2.05){
      this.ruffleStart=t;this.ruffleCount++;this.nextRuffle=t+9+this.random()*7;
    }
    // Look at the viewer with one eye. Leave a quiet beat around grooming
    // and feather shakes, and relinquish the neck as soon as paper moves.
    if(attentive || reducedMotion || this.gesture!=='none' ||
       t-this.preenStart<2.25 || t-this.stretchStart<STRETCH_TIME+.2 || t-this.ruffleStart<1.25){
      this.peekStart=-10;
      this.nextPeek=Math.max(this.nextPeek,t+2.1);
    }else if(t>=this.nextPeek && Math.min(this.nextPreen,this.nextRuffle,this.nextStretch)>t+1.75){
      this.peekStart=t;
      this.peekSide*=-1;
      this.peekDuration=1.15+.38*this.random();
      this.nextPeek=t+7+4*this.random();
      this.nextGlance=t+this.peekDuration+.16;
    }
    const peekK=clamp((t-this.peekStart)/this.peekDuration,0,1);
    const peek=held(peekK,.17,.61);
    const lean=held(peekK,.34,.65);
    const easeBack=pulse((peekK-.62)/.38);
    if (t >= this.nextGlance || attentive !== this.attentionWasActive) {
      this.nextGlance=t+1.1+this.random()*1.9;
      // A lateral-eyed pigeon alternates a small oblique glance, rather
      // than staring straight down its beak like a person.
      this.glanceYaw=(this.random()-.5)*(attentive?.24:.68);
      // A glance tilts in the same direction as the lateral head turn.
      this.glanceRoll=clamp(-this.glanceYaw*.34+(this.random()-.5)*.11,-.16,.16);
    }
    this.attentionWasActive=attentive;

    const dx=target.x-anchor.x, dz=target.z-anchor.z;
    const relativeYaw=Math.atan2(dx,dz)-anchor.yaw;
    const yaw=Math.atan2(Math.sin(relativeYaw),Math.cos(relativeYaw));
    const pitch=clamp(Math.atan2(anchor.y+.202-target.y,Math.max(.09,Math.hypot(dx,dz))),-.38,.60);
    let nod=0, delight=0, study=0, flutter=0, jaw=0, wings=0,tip=0, brace=0, open=0;
    if (this.gesture !== 'none') {
      const duration=this.gesture==='sweep'?SWEEP_TIME:this.gesture==='joy'?JOY_TIME:this.gesture==='delight' ? 1.12 : this.gesture==='study' ? .92 : .64;
      const k=clamp((t-this.gestureStart)/duration,0,1);
      if(this.gesture==='nod') nod=held(k,.28,.46);
      else if(this.gesture==='study')study=held(k,.28,.68);
      else if(this.gesture==='sweep'){
        const s=t-this.gestureStart;
        wings=sweepWings(s);
        // The hand trails the arm: it whips down last.
        tip=sweepWings(Math.max(.001,s-.045));
        open=smooth(s/.24)*(1-smooth((s-.84)/(SWEEP_TIME-.84)));
        // She rises with the wings and leans into the beat.
        brace=wings-.9*pulse((s-SWEEP_BEAT+.08)/.4);
      }
      else if(this.gesture==='joy')delight=.6*held(k,.2,.7);
      else {
        delight=held(k,.38,.63);
        // Lift the folded feathers, then two brief asymmetric shakes.
        flutter=delight*(.24+.105*Math.sin(k*Math.PI*6));
        jaw=delight*Math.max(0,Math.sin(k*Math.PI*4))*.13;
      }
      if(k>=1)this.gesture='none';
    }
    if(reducedMotion){nod*=.4;study*=.5;delight*=.25;flutter*=.25;jaw*=.25;wings*=.12;brace*=.12;open=0;}
    const preenK=clamp((t-this.preenStart)/2.05,0,1);
    const preen=held(preenK,.26,.72);
    const nibble=preen*(.5+.5*Math.sin(preenK*Math.PI*14));
    const ruffleK=clamp((t-this.ruffleStart)/.82,0,1);
    const ruffle=pulse(ruffleK);
    // Every other shake is a big one: the wings come off the flanks, still
    // gathered, for a half-unfolded wing would show gaps between its feathers.
    const joyful=this.gesture==='joy'&&t-this.joyStart<JOY_TIME-.36;
    const shaking=this.ruffleCount%2===0&&this.ruffleStart>0&&ruffleK<.62;
    const stretching=this.stretchStart>0&&t-this.stretchStart<STRETCH_TIME-.75;
    this.joyOpen=reducedMotion?0:slew(this.joyOpen,joyful?1:0,.22,.34,dt);
    this.shakeOpen=reducedMotion?0:slew(this.shakeOpen,shaking?1:0,.22,.34,dt);
    this.stretchOpen=reducedMotion?0:slew(this.stretchOpen,stretching?1:0,.85,this.stretchStart>0?.75:.36,dt);
    const flap=smooth(this.joyOpen),ajar=.12*smooth(this.shakeOpen),sum=open+flap+ajar;
    // Low while opening and folding, so the vanes gather along the flank.
    const wave=(s:number)=>mix(.12,joyLift(s),flap);
    const joyS=t-this.joyStart,rattle=.24+.13*Math.sin(ruffleK*Math.PI*10);
    p.wingOpen=Math.max(open,flap,ajar);
    p.wingLift=sum>0?(open*wings+flap*wave(joyS)+ajar*rattle)/sum:0;
    p.wingTip=sum>0?(open*(wings>0?tip:wings)+flap*wave(joyS-.04)+ajar*rattle)/sum:0;
    const stretch=smooth(this.stretchOpen);
    p.stretch=stretch*this.stretchSide;
    // Quiet, slightly irregular inhalation/exhalation, not a constant
    // scaling of the whole bird. The rig uses this only on the chest.
    const breath=Math.sin(t*2.7+Math.sin(t*.51)*.24)*.5+Math.sin(t*1.35)*.15;
    if(preenK>=1&&this.preenStart>=0){this.preenStart=-10;this.preenSide=this.preenSide===-1?1:-1;}
    const bodyYaw=clamp(yaw*.13,-.11,.11);
    const bodyPitch=nod*.055+delight*.035+preen*.06-brace*.13+flap*(-.05+.05*joyLift(joyS))+stretch*.05;
    const bodyRoll=Math.sin(t*.87)*.018-preen*this.preenSide*.055+stretch*this.stretchSide*.06+ruffle*.018*Math.sin(ruffleK*Math.PI*8);
    const studySide=dx<0?-1:1;
    const headYaw=mix(clamp(yaw-bodyYaw+mix(this.glanceYaw,this.peekSide*.48,peek)+study*studySide*.12,-1.03,1.03),this.preenSide*1.42,preen);
    const headPitch=mix(pitch-bodyPitch+nod*.12+study*.05,.53+.07*nibble,preen);
    const headRoll=mix(mix(this.glanceRoll,-this.peekSide*.34,lean)+.018*Math.sin(t*2.1)+study*studySide*.19,this.preenSide*.25,preen);
    // Keep feet planted; neck extension / balance are independent of torso.
    p.bodyYaw=damp(p.bodyYaw,bodyYaw,6,dt);
    p.bodyPitch=damp(p.bodyPitch,bodyPitch,10,dt);
    p.bodyRoll=damp(p.bodyRoll,bodyRoll,6,dt);
    p.bodyLift=damp(p.bodyLift,breath*.0008+delight*.0025+wings*.006+flap*.006*(1-joyLift(joyS)),wings||flap?18:8,dt);
    p.breastBreath=damp(p.breastBreath,breath*.020+delight*.012+.007*easeBack,7,dt);
    p.headYaw=damp(p.headYaw,headYaw,16,dt);
    p.headPitch=damp(p.headPitch,headPitch,15,dt);
    p.headRoll=damp(p.headRoll,headRoll,12,dt);
    p.headLift=damp(p.headLift,-.0035*nod+.0032*delight-.002*study-.005*preen-.004*lean+.004*stretch,12,dt);
    p.headReach=damp(p.headReach,.005*nod+.002*delight+.003*study-.006*preen+.010*lean,14,dt);
    const shake=ruffle*(.04+.026*Math.sin(ruffleK*Math.PI*8));
    p.leftWing=damp(p.leftWing,flutter+preen*(this.preenSide>0?.075:.03)+shake,14,dt);
    p.rightWing=damp(p.rightWing,flutter*.84+preen*(this.preenSide<0?.075:.03)+shake*.83,14,dt);
    // The beat is a crisp curve: damping would swallow it.
    if(wings>0){p.leftWing=Math.max(p.leftWing,wings*SWEEP_ANGLE);p.rightWing=Math.max(p.rightWing,wings*SWEEP_ANGLE*.96);}
    const shrug=smooth(this.shakeOpen);
    if(shrug>0){p.leftWing=Math.max(p.leftWing,shrug*(.46+.15*Math.sin(ruffleK*Math.PI*10)));p.rightWing=Math.max(p.rightWing,shrug*(.46+.15*Math.sin(ruffleK*Math.PI*10-.7)));}
    // A small fan follows the shoulder shake, then closes more slowly.
    // While preening, the tail balances the turn towards one wing.
    const settle=held(clamp((t-this.ruffleStart-.12)/.98,0,1),.29,.40);
    const fan=Math.max(settle,.36*preen,wings,.8*flap,.7*stretch);
    p.tailFan=reducedMotion?0:damp(p.tailFan,fan,fan>p.tailFan?16:10,dt);
    p.tailYaw=reducedMotion?0:damp(p.tailYaw,this.preenSide*(.095*preen+.043*settle)+.10*stretch*this.stretchSide,9,dt);
    p.tailPitch=damp(p.tailPitch,-bodyPitch*.65+.073*settle+Math.sin(t*1.8)*.020+ruffle*.036*Math.sin(ruffleK*Math.PI*4),9,dt);
    p.jaw=damp(p.jaw,jaw+preen*.05*nibble,15,dt);
    // A shake starts at the collar and reaches the belly 145 ms later.
    // Sample the same clock so skipped frames and interruptions need no queue.
    const response=.45*delight+.24*easeBack;
    p.ruffle=damp(p.ruffle,ruffle+response,13,dt);
    p.bellyRuffle=damp(p.bellyRuffle,pulse((t-this.ruffleStart-.145)/.82)+response,13,dt);
    p.preen=damp(p.preen,preen*this.preenSide,15,dt);

    if(t>=this.nextBlink) {
      this.blinkStart=t;
      // The first blink always closes fully. Occasional shallow or double
      // blinks break a mechanical repeating rhythm; the lids are independent.
      this.blinkDepth=this.blinkCount++>0&&this.random()<.17?.62:1;
      this.secondBlink=this.random()<.23?t+.28:-10;
      this.blinkLag=(this.random()-.5)*.026+.012;
      this.nextBlink=t+2.7+this.random()*3.0;
    }
    p.blink=Math.max(lidClosure(t-this.blinkStart,this.blinkDepth),lidClosure(t-this.secondBlink,1));
    p.blinkRight=Math.max(lidClosure(t-this.blinkStart-this.blinkLag,this.blinkDepth),lidClosure(t-this.secondBlink-this.blinkLag,1));
    return p;
  }
}
