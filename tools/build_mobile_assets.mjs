/**
 * Generate an optional lightweight cabin profile from the existing CC0 source assets.
 * Requires ImageMagick 7 (magick on PATH). Originals stay untouched.
 * node tools/build_mobile_assets.mjs
 */
import { mkdir, readdir, copyFile, stat, writeFile, rm } from 'node:fs/promises';
import { join, dirname, relative, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const base = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/rhosgobel');
const output = join(base, 'compact');
const marker = join(output, 'manifest.json');
const models = ['Lantern_01','fern_02','moss_01','dead_tree_trunk_02','dry_branches_medium_01','antique_ceramic_vase_01','carved_wooden_plate','book_encyclopedia_set_01','wooden_stool_01'];
const textures = ['mossy_stone_wall','oak_wood_planks','rough_linen','bark_brown_02','forest_ground_04','clay_plaster'];
await mkdir(output,{recursive:true});
await rm(marker,{force:true}); // Profile becomes selectable only after a successful build.
execFileSync('magick',['-version'],{stdio:'ignore'});
let originalBytes=0,compactBytes=0,files=0;
async function processDir(dir) {
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const source=join(dir,entry.name);
    if(entry.isDirectory()) {await processDir(source);continue;}
    const rel=relative(base,source);
    const target=join(output,rel);
    await mkdir(dirname(target),{recursive:true});
    const ext=extname(source).toLowerCase();
    if(ext==='.jpg'||ext==='.jpeg'){
      const important=/oak_wood_planks|rough_linen/.test(rel);
      const size=important?1024:768;
      // Preserve three channels in normal/ARM maps; don't apply a color-space conversion.
      execFileSync('magick',[source,'-resize',size+'x'+size+'>','-strip','-sampling-factor','4:4:4','-quality',important?'87':'82',target],{stdio:'inherit'});
    }else{
      await copyFile(source,target);
    }
    originalBytes+=(await stat(source)).size;
    compactBytes+=(await stat(target)).size;
    files++;
  }
}
for(const t of textures)await processDir(join(base,'textures',t));
for(const m of models)await processDir(join(base,'models',m));
await writeFile(marker,JSON.stringify({version:1,files,originalBytes,compactBytes},null,2)+'\n');
console.log(`${files} files: ${(originalBytes/1e6).toFixed(2)} MB -> ${(compactBytes/1e6).toFixed(2)} MB`);
