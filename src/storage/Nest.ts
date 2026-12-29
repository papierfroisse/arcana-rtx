const key='squiky-nest-v1';
export const papers=['ivoire','bleu nuit','terre cuite','parchemin','or'] as const;
export const nestUrl=new URL('../renderer/nest.webp',import.meta.url).href;

// Only the last local calendar day and a bounded count are kept on this device.
export function visitNest(date:Date,store:Pick<Storage,'getItem'|'setItem'>){
  const day=date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
  let count=1;
  try{
    const previous=JSON.parse(store.getItem(key)??'null');
    if(Number.isInteger(previous?.day)&&Number.isInteger(previous?.count)&&
       previous.count>=1&&previous.count<=papers.length){
      if(previous.day===day||previous.count===papers.length)return previous.count as number;
      count=previous.count+1;
    }
  }catch{/* Corrupt or unavailable storage starts a fresh nest. */}
  try{store.setItem(key,JSON.stringify({day,count}))}catch{/* Storage is optional. */}
  return count;
}

let stage:number|undefined;
export function nestStage(){
  if(stage===undefined){
    try{stage=visitNest(new Date(),localStorage)}catch{stage=1}
  }
  return stage;
}

export function paintNest(ctx:CanvasRenderingContext2D,image:HTMLImageElement,stage:number,
  portrait:boolean,x:number,y:number,width:number,height:number){
  // On the stack of books in portrait, on the shelf in landscape.
  const w=width*(portrait?.204:.113),h=w*200/360;
  const left=x+width*(portrait?.657:.623)-w/2;
  const top=y+height*(portrait?.158:.166)-h*.89;
  ctx.save();
  ctx.globalAlpha=.96;
  ctx.drawImage(image,0,(stage-1)*200,360,200,left,top,w,h);
  ctx.restore();
}
