/** Artistic local-time palette. Values are linear RGB multipliers for the
 * blue-hour woodland and the window light. Midnight wraps to the first key. */
const keys=[
  // hour, forest red/green/blue, window red/green/blue, intensity
  [0, .13,.24,.63, .57,.71,1.12,.64],
  [5, .13,.24,.63, .57,.71,1.12,.64],
  [7, 3.8,1.45,1.08, 1.55,1.04,.87,1.04],
  [10, 2.45,2.1,1.57, 1.16,1.08,1.02,1.15],
  [15, 2.15,2.02,1.65, 1.08,1.06,1.02,1.13],
  [18, 4.65,1.19,.67, 1.66,.94,.71,.99],
  [20, 1,1,1, 1,1,1,1],
  [22, .13,.24,.63, .57,.71,1.12,.64],
] as const;

export function cabinHours(hour:number){
  const h=((hour%24)+24)%24;
  let i=0;
  while(i+1<keys.length&&keys[i+1]![0]<=h)i++;
  const a=keys[i]!,b=keys[i+1]??keys[0];
  const x=(h-a[0])/((b[0]||24)-a[0]),t=x*x*(3-2*x);
  const mix=(k:number)=>a[k]!+(b[k]!-a[k]!)*t;
  return {forest:[mix(1),mix(2),mix(3)] as const,light:[mix(4),mix(5),mix(6)] as const,power:mix(7)};
}

/** Check the wall clock on rendered frames. No background timers, texture
 * uploads or per-frame Date allocations while the user is playing. */
export function cabinClock(apply:(palette:ReturnType<typeof cabinHours>)=>void){
  let previous=-1;
  return (now=Date.now())=>{
    const minute=Math.floor(now/60000);
    if(minute===previous)return;
    previous=minute;
    const local=new Date(now);
    apply(cabinHours(local.getHours()+local.getMinutes()/60));
  };
}
