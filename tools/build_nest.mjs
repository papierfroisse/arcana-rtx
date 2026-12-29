// Offline art source. Run with sharp installed, never loaded by the game.
import sharp from 'sharp';
const thread=['#322318','#57351d','#754728','#906034','#af7945','#c7925c','#544722','#564025'];
function nest(stage){
  let seed=217;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const pick=a=>a[Math.floor(rand()*a.length)];
  let s='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="400" viewBox="0 0 360 200"><defs><radialGradient id="shadow"><stop stop-color="#090300" stop-opacity=".95"/><stop offset="1" stop-opacity="0"/></radialGradient><linearGradient id="rim"><stop stop-color="#332018"/><stop offset=".55" stop-color="#140c09"/><stop offset="1" stop-color="#684026"/></linearGradient></defs><ellipse cx="176" cy="175" rx="164" ry="25" fill="url(#shadow)"/>';
  s+='<ellipse cx="180" cy="145" rx="122" ry="34" fill="url(#rim)"/>';
  function weave(front){
    for(let i=0;i<250;i++){
      const a=rand()*Math.PI+(front?0:Math.PI),r=98+rand()*43;
      const x=180+r*Math.cos(a),y=141+Math.sin(a)*31+rand()*13-9;
      const l=12+rand()*31,h=l*.29*Math.cos(a)/(Math.sin(a)||.1);
      const dy=Math.max(-11,Math.min(11,h))+(rand()-.5)*17;
      const ink=pick(thread),w=.55+rand()*2.2,bend=rand()*11-5;
      const path='M'+(x-l)+' '+(y-dy)+' Q'+x+' '+(y+bend)+' '+(x+l)+' '+(y+dy);
      s+='<path d="'+path+'" stroke="#110b06" opacity=".55" fill="none" stroke-width="'+(w+1)+'" transform="translate(0 1)"/><path d="'+path+'" stroke="'+ink+'" fill="none" stroke-width="'+w+'" opacity="'+(.44+rand()*.54)+'"/>';
    }
  }
  weave(false);
  function bird(x,y,scale,angle,c){
    s+='<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+scale+')">';
    const facet=(p,i)=>s+='<polygon points="'+p+'" fill="'+c[i]+'"/>';
    facet('0,-5 60,-83 27,-6',2);
    facet('10,-3 60,-83 36,-13',1);
    facet('12,0 -45,-55 -34,-51',1);
    facet('-45,-55 -62,-36 -36,-51',0);
    facet('-42,-52 -18,-2 10,0',2);
    facet('8,-3 94,-42 40,-2',1);
    facet('8,-3 94,-42 28,-14',0);
    facet('-20,-9 3,-26 42,-9 9,7',2);
    facet('-20,-9 3,-26 14,3',1);
    facet('-79,-77 13,-17 27,1',0);
    facet('-79,-77 -13,-6 27,1',1);
    facet('-79,-77 -13,-6 -23,-20',2);
    s+='</g>';
  }
  bird(139,144,.89,-9,['#eee2bf','#bc9a67','#78543b']);
  if(stage>=2)bird(252,145,.76,14,['#abc2bd','#587881','#2e4653']);
  if(stage>=3)bird(94,149,.68,-15,['#f6b789','#bd6541','#793625']);
  if(stage>=4)bird(194,126,1.24,4,['#faf0ce','#d3ac74','#856047']);
  if(stage>=5)bird(167,162,.73,-5,['#ffe8a4','#d79b3f','#845222']);
  weave(true);
  return Buffer.from(s+'</svg>');
}
const frames=[];
for(let i=1;i<=5;i++)frames.push({input:await sharp(nest(i)).resize(360,200).png().toBuffer(),top:(i-1)*200,left:0});
await sharp({create:{width:360,height:1000,channels:4,background:'#00000000'}}).composite(frames).webp({quality:76}).toFile('src/renderer/nest.webp');
