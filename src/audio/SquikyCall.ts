// Synthetic call, kept only until the recordings are decoded.
export const cooNotes=[
  {offset:0,dur:.24,fStart:420,fPeak:515},
  {offset:.28,dur:.16,fStart:465,fPeak:430},
  {offset:.48,dur:.34,fStart:445,fPeak:485},
];
/** Real pigeon coos cut from one recording (credits: assets/sons/CREDITS.md).
 * Loudness of each take, one value every TAKE_STEP seconds: the throat follows it. */
export const TAKE_STEP=.05;
const takes:readonly (readonly number[])[]=[
  [0.1,0.2,0.25,0.38,0.49,0.37,0.5,0.7,0.74,0.8,1.0,1.0,0.8,0.57,0.38,0.45,0.03],
  [0.06,0.2,0.22,0.38,0.27,0.37,0.57,0.56,0.78,0.83,1.0,0.98,0.92,0.74,0.5,0.34,0.37,0.02],
  [0.08,0.18,0.26,0.18,0.25,0.41,0.47,0.65,0.78,0.81,0.88,0.89,1.0,0.93,0.86,0.7,0.36,0.22,0.07,0.01],
  [0.1,0.16,0.18,0.24,0.38,0.53,0.62,0.62,0.7,0.91,1.0,0.99,0.78,0.75,0.74,0.74,0.52,0.31,0.15,0.02],
  [0.17,0.27,0.24,0.35,0.52,0.68,0.75,0.83,0.86,1.0,0.88,0.86,0.84,0.74,0.5,0.32,0.35,0.06],
];
export const takeUrls=takes.map((_,i)=>`/sons/roucoulement-${i+1}.mp3`);
let current=-1;
/** Next take, never the same twice in a row. -1 means the synthetic call. */
export function nextTake(ready:readonly boolean[]):number {
  const free=takes.map((_,i)=>i).filter(i=>ready[i]),fresh=free.filter(i=>i!==current);
  const pool=fresh.length?fresh:free;
  return current=pool.length?pool[Math.floor(Math.random()*pool.length)]!:-1;
}
export function throatPulse(time:number){
  const take=takes[current];
  if(take){
    const at=time/TAKE_STEP-.5,i=Math.floor(at),u=at-i;
    return (take[i]??0)*(1-u)+(take[i+1]??0)*u;
  }
  for(const note of cooNotes){
    const u=(time-note.offset)/note.dur;
    if(u>=0&&u<=1)return Math.sin(Math.PI*u)**2;
  }
  return 0;
}
