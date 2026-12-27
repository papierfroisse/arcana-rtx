/** Physical units throughout: world space is metres, never display pixels. */
export const CARD_PAPER = .00035;
export const CLOTH_SURFACE = .0015;
export const CARD_CLEARANCE = .00025;
export interface CardMetrics {width:number;height:number;thickness:number}
export function cardMetrics(mm:readonly [number,number]):CardMetrics {
  return {width:mm[0]/1000,height:mm[1]/1000,thickness:CARD_PAPER};
}
export function cardSurfaceY(thickness:number):number {
  return CLOTH_SURFACE + CARD_CLEARANCE + thickness/2;
}
export function stackLayerY(depth:number,thickness:number):number {
  return cardSurfaceY(thickness)+depth*(thickness+.000035);
}
/** Deliberately subtle, stable hand-laid variation. No random frame-to-frame movement. */
const HAND = [
  [-.0018,.0012,-.024], [.0015,-.0017,.013], [.0019,.0007,.026],
  [.0003,.0018,.019], [-.0011,-.0009,-.009], [-.0017,.0014,-.015],
  [-.0021,-.0006,-.026], [.0007,.0012,.017], [.0014,-.0013,-.011],
] as const;
export function nineSlot(index:number,m:CardMetrics,gap=.018) {
  const [jx,jz,yaw]=HAND[index]!;
  // Generous enough that even the tall Marseille corners never intersect.
  return {x:-.045+(index%3-1)*(m.width+gap)+jx,
    z:.025+(Math.floor(index/3)-1)*(m.height+gap)+jz,
    y:cardSurfaceY(m.thickness),yaw};
}
export const NINE_STACK={x:-.29,z:.105,yaw:.22} as const;
/** Cards are laid in reading order, 1 to 9. From the second row on, Squiky
 * steps on cards already laid, so her feet rise by a little over their paper. */
export function dealFootLift(slot:number):number {return slot<3?0:.001}

export interface TableSlot {x:number;y:number;z:number;yaw:number}
export interface TablePlan {
  slots:TableSlot[];
  stack:{x:number;z:number;yaw:number};
  /** Aisle walked between the pile and the cards. */
  lane:number;
  footLift(slot:number):number;
}
/** Farthest back Squiky may stand: behind this line the cloth ends. */
export const CLOTH_BACK=-.40;
const REACH=.165,BACK_ROOT=-.345;
type Place=readonly [x:number,z:number,yaw?:number];
/** Centres of each spread around its own origin, from the real card size:
 * the same shapes as the tradition, laid as close as the paper allows. */
function shape(id:string,m:CardMetrics,portrait:boolean):Place[]|null {
  // A phone held upright has no width to spare: paper almost touches.
  const dx=m.width+(portrait?.010:.020),dz=m.height+(portrait?.012:.018);
  switch(id){
    case 'daily_single':return [[0,0]];
    case 'three_cards':return [[-dx,0],[0,0],[dx,0]];
    case 'french_cross':return [[-dx,0],[dx,0],[0,-dz],[0,dz],[0,0]];
    case 'oracle_ge_six':return [-1,1].flatMap(r=>[-1,0,1].map(c=>[c*dx,r*dz/2] as const));
    case 'celtic_cross':{
      // The crossing card lies sideways: the arms leave room for its length.
      const arm=(m.width+m.height)/2+.012,column=arm*2+.012,step=m.height+.014;
      // Upright, the staff is laid as a row under the cross: larger cards.
      if(portrait)return [[0,0],[0,0,-Math.PI/2],[0,dz],[-arm,0],[0,-dz],[arm,0],
        ...[-1.5,-.5,.5,1.5].map(k=>[k*dx,dz*2] as const)];
      const cx=-(column-arm)/2;
      return [[cx,0],[cx,0,-Math.PI/2],[cx,dz],[cx-arm,0],[cx,-dz],[cx+arm,0],
        ...[1.5,.5,-.5,-1.5].map(k=>[cx+column,k*step] as const)];
    }
    case 'horseshoe_pyramid':return [-3,-2,-1,0,1,2,3].map(i=>portrait
      ?[i*m.width*.64,-Math.abs(i)*(m.height+.014)] as const
      :[i*dx,-[0,.022,.062,.115][Math.abs(i)]!] as const);
    default:return null;
  }
}
/** Houses I to XII run anticlockwise around a square, or a wide rectangle on
 * a wide screen, from the left; the synthesis lies inside. */
const TALL=[[0,1],[0,2],[0,3],[1,3],[2,3],[3,3],[3,2],[3,1],[3,0],[2,0],[1,0],[0,0],[1.5,1.5]] as const;
const WIDE=[[0,1],[0,2],[1,2],[2,2],[3,2],[4,2],[4,1],[4,0],[3,0],[2,0],[1,0],[0,0],[2,1]] as const;
/** Spreads too large for Squiky, at real card size on a tight grid. */
export function largeGrid(id:string,index:number,m:CardMetrics,portrait:boolean):{x:number;z:number}|null {
  const gx=m.width+.008,gz=m.height+.008;
  if(id==='astrological_wheel'){
    const [c,r]=(portrait?TALL:WIDE)[index]!;
    return portrait?{x:(c-1.5)*gx,z:(r-1.5)*gz}:{x:(c-2)*(gx+.010),z:(r-1)*gz};
  }
  if(id==='grand_tableau')return {x:(index%9-4)*(m.width+.004),z:(Math.floor(index/9)-1.5)*gz};
  return null;
}
/** One table for every spread Squiky deals: cards, pile and aisle. */
export function tablePlan(id:string,m:CardMetrics,portrait:boolean):TablePlan|null {
  const y=cardSurfaceY(m.thickness);
  const nine=id==='box_of_nine';
  let slots:TableSlot[];
  if(nine)slots=Array.from({length:9},(_,i)=>nineSlot(i,m,portrait?.010:.018));
  else {
    const places=shape(id,m,portrait);
    if(!places)return null;
    const back=Math.min(...places.map(p=>p[1]));
    // The farthest row stays close enough for Squiky to stand on the cloth.
    const shift=Math.max(.02,BACK_ROOT+REACH+m.height/2-back);
    slots=places.map(([x,z,turn=0],i)=>({x:x-.045,z:z+shift,
      y:y+(turn?m.thickness+CARD_CLEARANCE:0),yaw:turn+HAND[i%9]![2]*.8}));
  }
  const left=Math.min(...slots.map(s=>s.x))-m.width/2;
  const front=Math.max(...slots.map(s=>s.z));
  if(portrait){
    const x=left-.016-m.width/2;
    return {slots,stack:{x,z:-.06,yaw:.06},lane:x+m.width+.022,footLift:slot=>slot?.001:0};
  }
  const stack=nine?NINE_STACK:{x:left-.10-m.width/2,z:Math.max(.105,front-.10),yaw:NINE_STACK.yaw};
  return {slots,stack,lane:stack.x+.028,footLift:nine?dealFootLift:slot=>slot?.001:0};
}
