import {cpSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync,statSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const from='../dist', to='www';
const files=['assets','mobile-art','oracle-art','env','pbr_pilots/manifest_pbr.json','rhosgobel/compact',
  ...readdirSync(from).filter(f=>f.endsWith('.webp'))];
for(const file of [...files,'refuge-wide.webp','refuge-tall.webp','rhosgobel/compact/manifest.json']){
  if(!existsSync(join(from,file)))throw Error('Missing built asset: '+file);
}
const html=readFileSync(join(from,'index.html'),'utf8').replace('<html lang','<html data-assets="compact" lang');
if(!html.includes('data-assets="compact"'))throw Error('Mobile asset mode missing');
rmSync(to,{recursive:true,force:true});
mkdirSync(to);
for(const file of files)cpSync(join(from,file),join(to,file),{recursive:true,filter:f=>!f.endsWith('.map')});
writeFileSync(join(to,'index.html'),html);
execFileSync(process.execPath,['../tools/verify_mobile_build.mjs',to],{stdio:'inherit'});
const bytes=readdirSync(to,{recursive:true}).reduce((n,f)=>{const s=statSync(join(to,f));return n+(s.isFile()?s.size:0)},0);
console.log('Android web assets (MiB):',(bytes/1048576).toFixed(2));
if(bytes>32*1048576)throw Error('Mobile asset budget exceeded');
