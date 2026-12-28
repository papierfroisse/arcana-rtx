// Synthetic call, kept only until the recordings are decoded.
export const cooNotes=[
  {offset:0,dur:.24,fStart:420,fPeak:515},
  {offset:.28,dur:.16,fStart:465,fPeak:430},
  {offset:.48,dur:.34,fStart:445,fPeak:485},
];
/** `song` is Squiky herself, recorded at home: a soft note, the rolled « rrrr »,
 * then a falling one. `calm` is the long even coo of another pigeon.
 * See assets/sons/CREDITS.md. */
export type Mood='song'|'calm';
/** Loudness of each take, one value every TAKE_STEP seconds: the throat follows it. */
export const TAKE_STEP=.025;
const takes:Record<Mood,readonly (readonly number[])[]>={
  song:[
    [.01,.02,.05,.16,.15,.13,.16,.18,.25,.22,.26,.20,.42,.37,.16,.16,.06,.12,.12,.43,.10,.59,.11,1,.23,.71,.89,.71,.85,.10,.92,.14,.17,.14,.13,.13,.27,.62,.73,.58,.53,.59,.46,.47,.49,.54,.45,.12,.20,.17,.03,.01],
    [.01,.01,.09,.13,.12,.13,.14,.16,.17,.20,.18,.14,.46,.12,.08,.04,.08,.14,.16,.28,.37,.21,.52,.61,.06,1,.08,.93,.10,.77,.15,.11,.14,.11,.11,.11,.12,.39,.54,.49,.44,.45,.37,.37,.39,.42,.24,.13,.16,.04,.01],
    [.02,.04,.11,.13,.14,.14,.16,.14,.15,.19,.17,.33,.31,.04,.04,.04,.13,.13,.29,.28,.39,.13,.94,.13,1,.30,.69,.64,.15,.78,.15,.14,.11,.12,.12,.12,.30,.47,.58,.49,.46,.46,.41,.42,.42,.29,.14,.16,.07,.02,0],
    [.03,.04,.11,.29,.25,.20,.23,.23,.29,.25,.24,.20,.38,.29,.06,.04,.06,.19,.16,.31,.19,.43,.07,.80,.16,1,.24,.66,.83,.34,.98,.12,.78,.16,.11,.13,.11,.10,.08,.32,.60,.72,.71,.61,.55,.47,.62,.79,.42,.27,.18,.06,.02],
    [.02,.02,.08,.16,.13,.16,.16,.19,.21,.22,.23,.32,.35,.08,.20,.10,.15,.20,.43,.09,.61,.13,.90,.41,.07,1,.07,.94,.14,.61,.44,.14,.15,.12,.12,.12,.23,.46,.59,.56,.43,.44,.45,.60,.46,.21,.20,.14,.07,.02,0],
    [.01,.01,.08,.12,.12,.13,.13,.17,.17,.20,.24,.41,.13,.06,.03,.16,.19,.28,.33,.47,.12,.53,.76,.07,1,.09,.89,.25,.42,.59,.12,.16,.14,.14,.14,.18,.44,.55,.58,.41,.49,.42,.46,.55,.35,.16,.20,.08,.03,.01],
  ],
  calm:[
    [.04,.14,.19,.20,.22,.26,.33,.43,.52,.46,.33,.39,.48,.52,.71,.68,.78,.68,.75,.85,.99,1,.99,.99,.94,.62,.65,.46,.43,.32,.62,.16,.04,0],
    [.02,.08,.17,.21,.20,.25,.30,.45,.32,.20,.37,.36,.51,.61,.53,.58,.79,.77,.75,.91,1,.99,.97,.98,.99,.84,.82,.64,.51,.49,.37,.28,.52,.12,.03,.01],
    [.03,.10,.13,.22,.24,.28,.18,.18,.26,.24,.38,.43,.45,.48,.57,.70,.76,.79,.83,.78,.83,.91,.87,.89,1,.98,.93,.91,.92,.78,.75,.62,.40,.32,.26,.16,.09,.04,.01],
    [.07,.12,.13,.17,.20,.14,.24,.22,.33,.41,.50,.53,.59,.61,.59,.61,.64,.71,.80,.96,1,.95,.97,.95,.83,.69,.72,.73,.73,.71,.72,.72,.57,.44,.31,.31,.19,.07,.03,.01],
    [.11,.19,.27,.22,.18,.25,.25,.37,.42,.51,.60,.63,.67,.70,.77,.75,.78,.78,.81,1,.87,.72,.75,.81,.78,.76,.74,.60,.52,.40,.31,.28,.42,.16,.06,.05,.01],
  ],
};
export const takeUrls:Record<Mood,string[]>={
  song:takes.song.map((_,i)=>`/sons/squiky-${i+1}.mp3`),
  calm:takes.calm.map((_,i)=>`/sons/roucoulement-${i+1}.mp3`),
};
export const WING_URL='/sons/aile.mp3';
const last:Record<Mood,number>={song:-1,calm:-1};
let playing:readonly number[]|null=null;
/** Next take, never the same twice in a row. -1 means the synthetic call. */
export function nextTake(mood:Mood,ready:readonly boolean[]):number {
  const free=takes[mood].map((_,i)=>i).filter(i=>ready[i]),fresh=free.filter(i=>i!==last[mood]);
  const pool=fresh.length?fresh:free;
  const take=pool.length?pool[Math.floor(Math.random()*pool.length)]!:-1;
  last[mood]=take;playing=takes[mood][take]??null;
  return take;
}
export function throatPulse(time:number){
  if(playing){
    const at=time/TAKE_STEP-.5,i=Math.floor(at),u=at-i;
    return (playing[i]??0)*(1-u)+(playing[i+1]??0)*u;
  }
  for(const note of cooNotes){
    const u=(time-note.offset)/note.dur;
    if(u>=0&&u<=1)return Math.sin(Math.PI*u)**2;
  }
  return 0;
}
