import {preview} from 'vite';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('./phone-bench.html',import.meta.url));
const build=JSON.parse(await readFile('dist/build-info.json','utf8'));
await preview({
  preview:{host:'127.0.0.1',port:4187,strictPort:true,open:false},
  plugins:[{name:'squiky-test-local',configurePreviewServer(s){
    s.middlewares.use('/bench.html',(_req,res)=>{
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end(html);
    });
  }}],
});
console.log('Squiky',build.buildId,'http://127.0.0.1:4187/bench.html');
