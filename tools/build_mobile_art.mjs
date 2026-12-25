/**
 * Generate transfer-sized derivatives of existing artwork, not new illustrations.
 * Run with ImageMagick 7 on the art workstation. Generated files are versioned;
 * building/deploying the game does not require ImageMagick.
 */
import { mkdir, readFile, stat, writeFile, rm } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const assets=resolve(dirname(fileURLToPath(import.meta.url)),'../assets');
const output=join(assets,'mobile-art');
const sourceManifest=JSON.parse(await readFile(join(assets,'pbr_pilots','manifest_pbr.json'),'utf8'));
await mkdir(output,{recursive:true});
await rm(join(output,'manifest.json'),{force:true});
execFileSync('magick',['-version'],{stdio:'ignore'});
let originalBytes=0,compactBytes=0;
const cards=[];
async function convert(source,target,size,lossless){
  const flags=lossless?['-define','webp:lossless=true','-quality','90']:['-define','webp:method=6','-quality','88'];
  execFileSync('magick',[source,'-resize',size+'x'+size+'>','-strip',...flags,target],{stdio:'inherit'});
  originalBytes+=(await stat(source)).size;
  compactBytes+=(await stat(target)).size;
}
for(const entry of sourceManifest.cards){
  if(!/^[a-z]+_\d{2}_[a-z0-9_]+$/.test(entry.cardId))continue;
  for(const [map,size] of [['albedo',900],['normal',640],['orm',640]]){
    await convert(join(assets,'pbr_pilots',entry.maps[map]),join(output,entry.cardId+'_'+map+'.webp'),size,map!=='albedo');
  }
  cards.push(entry.cardId);
}
await convert(join(assets,'env','enchanted_forest_vista.jpg'),join(output,'forest.webp'),1008,false);
const manifest={version:1,cards,originalBytes,compactBytes,forest:'forest.webp'};
await writeFile(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`${cards.length} card sets + forest: ${(originalBytes/1e6).toFixed(2)} MB -> ${(compactBytes/1e6).toFixed(2)} MB`);
