// Shared timing keeps the throat motion aligned with the synthetic call.
export const cooNotes=[
  {offset:0,dur:.24,fStart:420,fPeak:515},
  {offset:.28,dur:.16,fStart:465,fPeak:430},
  {offset:.48,dur:.34,fStart:445,fPeak:485},
];
export function throatPulse(time:number){
  for(const note of cooNotes){
    const u=(time-note.offset)/note.dur;
    if(u>=0&&u<=1)return Math.sin(Math.PI*u)**2;
  }
  return 0;
}
