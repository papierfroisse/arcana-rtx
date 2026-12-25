/**
 * Restores the exact tested cabin assets from the pinned GitHub Release.
 * No ImageMagick or Poly Haven network access is required.
 * Usage: node tools/restore_runtime_assets.mjs [--archive /path/to/pack.tar.gz]
 *        node tools/restore_runtime_assets.mjs --verify-only [--root dist/rhosgobel]
 */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { execFileSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(join(repo,'tools','runtime-assets-v1.json'),'utf8'));
const { values } = parseArgs({options:{
  archive:{type:'string'},
  root:{type:'string'},
  'verify-only':{type:'boolean',default:false},
}});
if(values.root && !values['verify-only']) throw new Error('--root requires --verify-only');
const target = values.root ? resolve(values.root) : join(repo,'assets','rhosgobel');

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function matches(file,expected) {
  try {
    const info = await stat(file);
    return info.isFile() && info.size === expected.bytes && await sha256(file) === expected.sha256;
  } catch (error) {
    if(error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}
async function verifyTree(root) {
  for(const entry of manifest.files){
    if(!await matches(join(root,entry.path),entry)) return entry.path;
  }
  return null;
}
const mismatch = await verifyTree(target);
if(!mismatch){
  console.log(`[assets] Verified ${manifest.files.length} files in ${target}`);
  process.exit(0);
}
if(values['verify-only']) throw new Error(`Missing or changed asset: ${mismatch}`);

const work = await mkdtemp(join(repo,'.runtime-assets-'));
try {
  const localArchive = values.archive ?? process.env.SQUIKY_ASSET_ARCHIVE;
  let archivePath;
  if(localArchive){
    archivePath = resolve(localArchive);
  }else{
    archivePath = join(work,manifest.archive.filename);
    console.log(`[assets] Downloading pinned release: ${manifest.url}`);
    const response = await fetch(manifest.url,{
      redirect:'follow',
      signal:AbortSignal.timeout(600_000),
      headers:{'User-Agent':'Squiky-Voyance-Asset-Restore/1.0'},
    });
    if(!response.ok || !response.body)throw new Error(`GitHub asset download returned HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body),createWriteStream(archivePath,{flags:'wx'}));
  }
  if(!await matches(archivePath,manifest.archive))throw new Error('Asset archive size or SHA-256 mismatch; nothing extracted.');
  console.log('[assets] Archive checksum OK; extracting');
  // The archive is verified against the pinned digest before tar handles it.
  execFileSync('tar',['-xzf',archivePath,'-C',work],{stdio:'inherit'});
  const extracted = join(work,'rhosgobel');
  const error = await verifyTree(extracted);
  if(error)throw new Error(`Invalid extracted asset: ${error}`);
  await mkdir(dirname(target),{recursive:true});
  // Keep old source assets outside Vite's public directory instead of deleting.
  let backup;
  try {
    await stat(target);
    backup = join(repo,`.rhosgobel-backup-${Date.now()}`);
    await rename(target,backup);
  }catch(error){
    if(error.code!=='ENOENT')throw error;
  }
  try{
    await rename(extracted,target);
  }catch(error){
    if(backup)await rename(backup,target);
    throw error;
  }
  if(backup)console.log(`[assets] Previous files preserved: ${backup}`);
  console.log(`[assets] Restored and verified ${manifest.files.length} files`);
} finally {
  await rm(work,{recursive:true,force:true});
}
