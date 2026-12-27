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
export function nineSlot(index:number,m:CardMetrics) {
  const [jx,jz,yaw]=HAND[index]!;
  // Generous enough that even the tall Marseille corners never intersect.
  return {x:-.045+(index%3-1)*(m.width+.018)+jx,
    z:.025+(Math.floor(index/3)-1)*(m.height+.018)+jz,
    y:cardSurfaceY(m.thickness),yaw};
}
export const NINE_STACK={x:-.29,z:.105,yaw:.22} as const;
/** Cards are laid in reading order, 1 to 9. From the second row on, Squiky
 * steps on cards already laid, so her feet rise by a little over their paper. */
export function dealFootLift(slot:number):number {return slot<3?0:.001}
