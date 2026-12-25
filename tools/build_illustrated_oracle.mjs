/**
 * Compile original illustrated sheets into production card textures.
 * Requires ImageMagick 7 and DejaVu Serif on the art workstation only.
 * Vite distributes the versioned WebPs; no art tooling on the VPS.
 * Generated source sheets are kept outside the public directory.
 */
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,statSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

const root=resolve(import.meta.dirname,'..');
const output=join(root,'assets/oracle-art');
const cards=JSON.parse(readFileSync(join(root,'src/data/decks/belline.json'),'utf8')).cards;
const sources=[
  {file:'oracle-sources-01.png',ids:['belline_01','belline_04','belline_05','belline_06']},
  {file:'oracle-sources-02.png',ids:['belline_07','belline_08','belline_09','belline_10']},
];
const W=580,H=980; // 58 x 98 mm exactly
const tmp=mkdtempSync(join(tmpdir(),'squiky-oracle-'));
const magick=(...args)=>execFileSync('magick',args,{stdio:['ignore','pipe','inherit']});
const font='DejaVu-Serif';
const ink='#4c3424',gold='#987849',light='#e9d8b8';
const webp=['-strip','-define','webp:method=6','-quality','85'];
mkdirSync(output,{recursive:true});
try {
  for(const s of sources){
    const sheet=join(root,'docs',s.file);
    const [sw,sh]=magick('identify','-format','%w %h',sheet).toString().trim().split(' ').map(Number);
    if(sw%2||sh%2||Math.abs(sw/sh-2/3)>.02)throw new Error('Expected an even portrait 2x2 sheet: '+s.file);
    const cw=sw/2,ch=sh/2;
    for(const [index,id] of s.ids.entries()){
      const card=cards.find(c=>c.id===id);
      if(!card)throw new Error('Unknown card '+id);
      const x=index%2*cw+2,y=Math.floor(index/2)*ch+2;
      const panel=join(tmp,id+'.png');
      // Keep every symbol inside the image. Remove only the two-pixel seams.
      magick(sheet,'-crop',`${cw-4}x${ch-4}+${x}+${y}`,'+repage','-resize','528x792!',panel);
      const planet=card.groupOrSuit==='Soleil';
      const decorations=[
        'fill none stroke #8b6940 stroke-width 2 roundrectangle 13,13 566,966 8,8',
        'stroke #b79b68 stroke-width 1 roundrectangle 18,18 561,961 6,6',
        'stroke #7d613d stroke-width 2 rectangle 24,52 555,847',
        'stroke #a78756 stroke-width 1 line 26,857 554,857',
        'line 95,935 244,935 line 336,935 485,935',
        'stroke #8b6940 stroke-width 1.5 path "M 262,935 Q 277,922 290,935 Q 303,948 318,935 Q 303,922 290,935 Q 277,948 262,935 Z"',
        'fill #8b6940 stroke none circle 290,935 293,935',
        'fill none stroke #8b6940 stroke-width 1.5 path "M 116,33 Q 182,24 252,33 M 328,33 Q 398,24 464,33"',
      ];
      if(planet)decorations.push('fill none stroke #7c592f stroke-width 2 circle 528,34 542,34','fill #7c592f stroke none circle 528,34 531,34');
      // Page grain is extremely subtle and independent of the illustrated motif.
      // Lettering is deterministic source data, never baked by a generative model.
      magick('-size',`${W}x${H}`,'xc:'+light,
        '-seed','53','-attenuate','0.16','+noise','Gaussian','-evaluate','multiply','0.995',
        panel,'-geometry','+26+54','-composite',
        '-draw',decorations.join(' '),
        '-font',font,'-fill',ink,'-stroke','none','-pointsize','27',
        '-gravity','NorthWest','-annotate','+39+16',card.displayNumeral,
        '-gravity','South','-pointsize',card.nameFr.length>15?'34':'39','-annotate','+0+65',card.nameFr,
        ...webp,join(output,id+'_albedo.webp'));
    }
  }
  // Matte printed ink: no artificial gilded metal channel or illustration relief.
  for(const [map,colour] of [['normal','#8080ff'],['orm','#ffe600']]){
    magick('-size','64x64','xc:'+colour,'-strip','-define','webp:lossless=true',join(output,'paper_'+map+'.webp'));
  }
  const ids=sources.flatMap(s=>s.ids);
  const bytes=[...ids.map(id=>id+'_albedo.webp'),'paper_normal.webp','paper_orm.webp'].reduce((sum,f)=>sum+statSync(join(output,f)).size,0);
  writeFileSync(join(output,'manifest.json'),JSON.stringify({version:1,edition:'L’Herbier solaire — Squiky',cards:ids,faceWidth:W,faceHeight:H,bytes},null,2)+'\n');
  magick('montage',...ids.map(id=>join(output,id+'_albedo.webp')),'-tile','4x2','-geometry','250x423+9+9','-background','#292920','-quality','91',join(root,'docs/oracle-herbier-solaire.jpg'));
  console.log(`${ids.length} cards, ${(bytes/1e6).toFixed(2)} MB lazy-loaded.`);
}finally{rmSync(tmp,{recursive:true,force:true});}
