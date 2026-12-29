import {summarizeFrames} from './QualityPolicy.ts';

export type Gesture='Mélange'|'Coupe'|'Distribution'|'Révélation'|'Tout révéler'|'Lecture';
type Row={phase:Gesture,profile:string,ms:number[],minPixels:number,maxPixels:number};

// Measure intervals between completed render calls. Neither GPU time nor display scanout.
export class PhoneTrace {
  private last:number|null=null;
  private rows:Row[]=[];
  private count=0;
  pause(){this.last=null;}
  reset(){this.pause();this.rows=[];this.count=0;}
  add(now:number,phase:Gesture|null,profile:string,pixels:number){
    const from=this.last;
    this.last=now;
    if(!phase||from===null||now<=from||this.count>=18000)return;
    let row=this.rows.find(r=>r.phase===phase&&r.profile===profile);
    if(!row){
      row={phase,profile,ms:[],minPixels:pixels,maxPixels:pixels};
      this.rows.push(row);
    }
    row.ms.push(now-from);
    row.minPixels=Math.min(row.minPixels,pixels);
    row.maxPixels=Math.max(row.maxPixels,pixels);
    this.count++;
  }
  describe(){
    const lines=['Squiky · cadence du moteur 3D'];
    if(!this.rows.length)lines.push('Lance un mélange puis laisse Squiky distribuer les cartes.');
    for(const {phase,profile,ms,minPixels,maxPixels} of this.rows){
      const {fps,p95,stalls}=summarizeFrames(ms)!;
      const duration=ms.reduce((a,b)=>a+b,0);
      lines.push('',phase+' · '+profile,
        Math.round(minPixels/1000)+'–'+Math.round(maxPixels/1000)+' kpx · '+ms.length+' intervalles · '+(duration/1000).toFixed(1)+' s',
        fps+' FPS · p95 '+p95+' ms · '+stalls+' pauses > 100 ms'+(ms.length<20?' · échantillon court':''));
    }
    if(this.count>=18000)lines.push('Limite atteinte. Relance la mesure.');
    return lines.join('\n');
  }
}
