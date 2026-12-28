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
  {file:'oracle-sources-03.png',ids:['belline_02','belline_03','belline_11','belline_12']},
  {file:'oracle-sources-04.png',ids:['belline_13','belline_14','belline_15','belline_16']},
  {file:'oracle-sources-05.png',ids:['belline_17','belline_18','belline_19','belline_20']},
  {file:'oracle-sources-06.png',ids:['belline_21','belline_22','belline_23','belline_24']},
  {file:'oracle-sources-07.png',ids:['belline_25','belline_26','belline_27','belline_28'],inset:[6,9]},
  {file:'oracle-sources-08.png',ids:['belline_29','belline_30','belline_31','belline_32'],inset:[6,9]},
  {file:'oracle-sources-09.png',ids:['belline_33','belline_34','belline_35','belline_36'],inset:[6,9]},
  {file:'oracle-sources-10.png',ids:['belline_37','belline_38','belline_39','belline_40'],inset:[6,9]},
  {file:'oracle-sources-11.png',ids:['belline_41','belline_42','belline_43','belline_44'],inset:[6,9]},
];
const W=580,H=980; // 58 x 98 mm exactly
// Faces composed elsewhere, kept in the manifest as they are.
const EXTRA=Array.from({length:22},(_,i)=>'marseille_'+String(i).padStart(2,'0'));
const FACE_OVERRIDES=Object.fromEntries(EXTRA.map(id=>[id,[528,960]]));
// --from=7 rebuilds only the sheets from number 7 on.
const from=Number((process.argv.find(a=>a.startsWith('--from='))||'').slice(7))||1;
const tmp=mkdtempSync(join(tmpdir(),'squiky-oracle-'));
const magick=(...args)=>execFileSync('magick',args,{stdio:['ignore','pipe','inherit']});
const font='DejaVu-Serif';
const ink='#4c3424',gold='#987849',light='#e9d8b8';
const webp=['-strip','-define','webp:method=6','-quality','85'];
mkdirSync(output,{recursive:true});
try {
  for(const s of sources.slice(from-1)){
    const sheet=join(root,'docs',s.file);
    const [sw,sh]=magick('identify','-format','%w %h',sheet).toString().trim().split(' ').map(Number);
    if(sw%2||sh%2||Math.abs(sw/sh-2/3)>.02)throw new Error('Expected an even portrait 2x2 sheet: '+s.file);
    const cw=sw/2,ch=sh/2;
    for(const [index,id] of s.ids.entries()){
      const card=cards.find(c=>c.id===id);
      if(!card)throw new Error('Unknown card '+id);
      const [ix,iy]=s.inset||[2,2];
      const x=index%2*cw+ix,y=Math.floor(index/2)*ch+iy;
      const panel=join(tmp,id+'.png');
      // Keep every symbol inside the image. Remove only the seams.
      magick(sheet,'-crop',`${cw-2*ix}x${ch-2*iy}+${x}+${y}`,'+repage','-resize','528x792!',panel);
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
      if(card.groupOrSuit==='Soleil')decorations.push('fill none stroke #7c592f stroke-width 2 circle 528,34 542,34','fill #7c592f stroke none circle 528,34 531,34');
      if(card.groupOrSuit==='Lune')decorations.push('fill none stroke #7c592f stroke-width 1.8 path "M 534,20 C 518,20 511,38 526,46 C 529,47 533,47 536,45 C 524,42 520,32 534,20 Z"');
      if(card.groupOrSuit==='Mercure')decorations.push('fill none stroke #7c592f stroke-width 1.8 circle 528,34 536,34 path "M 519,18 Q 520,27 528,27 Q 536,27 537,18" line 528,42 528,50 line 522,46 534,46');
      if(card.groupOrSuit==='Vénus')decorations.push('fill none stroke #7c592f stroke-width 1.8 circle 528,27 536,27 line 528,35 528,50 line 522,43 534,43');
      if(card.groupOrSuit==='Mars')decorations.push('fill none stroke #7c592f stroke-width 1.8 circle 525,38 533,38 line 531,32 539,24 path "M 531,23 L 540,23 L 540,32"');
      if(card.groupOrSuit==='Jupiter')decorations.push('fill none stroke #7c592f stroke-width 1.8 path "M 519,25 Q 521,18 527,20 Q 532,24 527,32 Q 524,38 518,42 L 539,42" line 533,20 533,50');
      if(card.groupOrSuit==='Saturne')decorations.push('fill none stroke #7c592f stroke-width 1.8 line 523,18 523,43 line 517,24 530,24 path "M 523,33 Q 529,27 533,31 Q 537,37 532,42 Q 529,46 534,50"');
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
  // La Carte Bleue vient de tools/build_carte_bleue.py.
  const ids=['belline_00',...sources.flatMap(s=>s.ids)].sort();
  const all=[...ids,...EXTRA];
  const bytes=[...all.map(id=>id+'_albedo.webp'),'paper_normal.webp','paper_orm.webp'].reduce((sum,f)=>sum+statSync(join(output,f)).size,0);
  writeFileSync(join(output,'manifest.json'),JSON.stringify({version:1,edition:'L’Herbier des astres — Squiky',cards:all,faceWidth:W,faceHeight:H,bytes,sourceSheets:sources.map(s=>({file:s.file,quadrants:s.ids})),provenance:'Illustrations originales générées par IA (ImageGen pour les planches 1 à 6, Canva pour les suivantes, Figma pour le Marseille), composition typographique Squiky ; Carte Bleue dessinée par le code ; motifs traditionnels réinterprétés.',faceOverrides:FACE_OVERRIDES},null,2)+'\n');
  magick('montage','-font',font,...ids.map(id=>join(output,id+'_albedo.webp')),'-tile','8x','-geometry','200x338+8+8','-background','#292920','-quality','91',join(root,'docs/oracle-herbier-des-astres.jpg'));
  console.log(`${ids.length} cards, ${(bytes/1e6).toFixed(2)} MB lazy-loaded.`);
}finally{rmSync(tmp,{recursive:true,force:true});}
