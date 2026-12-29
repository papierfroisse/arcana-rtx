// Device descriptors reproduce layout and touch only. Never publish host FPS as phone FPS.
import {chromium,devices} from 'playwright';
import {preview} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const names={galaxy:'Galaxy S9+',pixel:'Pixel 5',se:'iPhone SE',iphone:'iPhone 13'};
const id=process.argv[2];
assert.ok(Object.hasOwn(names,id),'Profil inconnu');
const device=devices[names[id]];
const landscape=devices[names[id]+' landscape'];
assert.ok(device?.hasTouch&&landscape);
const out='qa-mobile/'+id;
await mkdir(out,{recursive:true});
const report={simulation:true,profile:names[id],engine:'Chromium / SwiftShader',
  build:JSON.parse(await readFile('dist/build-info.json','utf8')).buildId,
  dpr:device.deviceScaleFactor,steps:[],errors:[]};
let server,browser,page;
async function capture(step){
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const state=await page.evaluate(()=>{
    const v=document.querySelector('#viewport');
    return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,
      backend:v.dataset.renderBackend,placed:v.dataset.placedCards,revealed:v.dataset.revealedCards};
  });
  state.step=step;
  report.steps.push(state);
  const png=await page.screenshot({path:out+'/'+step+'.png',timeout:30000});
  if(step==='01-portrait'){
    // Check the central table away from menus, even if the backend appears ready.
    state.brightPixels=await page.evaluate(async data=>{
      const img=new Image();
      img.src='data:image/png;base64,'+data;
      await img.decode();
      const c=document.createElement('canvas').getContext('2d');
      const w=img.naturalWidth,h=img.naturalHeight;
      c.drawImage(img,w*.25,h*.35,w*.5,h*.22,0,0,64,64);
      const rgba=c.getImageData(0,0,64,64).data;
      let lit=0;
      for(let i=0;i<rgba.length;i+=4)if(Math.max(rgba[i],rgba[i+1],rgba[i+2])>40)lit++;
      return lit;
    },png.toString('base64'));
    assert.ok(state.brightPixels>100,'Image presque noire');
  }
  assert.equal(state.backend,'WebGL2','Perte du rendu WebGL2');
  assert.ok(state.overflow<=1,'Débordement horizontal');
}
async function checkRevealButton(){
  const button=page.locator('#btn-reveal-all-fast');
  await button.waitFor();
  const result=await button.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {width:r.width,height:r.height,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
      reachable:el.contains(top)&&!el.disabled};
  });
  report.steps.at(-1).revealButton=result;
  assert.ok(result.inside&&result.reachable,'Tout révéler hors écran ou couvert au centre');
}
try{
  server=await preview({preview:{host:'127.0.0.1',port:4179,strictPort:true}});
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  page=await browser.newPage({...device,locale:'fr-FR',reducedMotion:'no-preference'});
  page.setDefaultTimeout(150000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+new URL(r.url()).pathname)});
  const tap=s=>page.locator(s).tap();
  const wait=s=>page.locator(s).waitFor();
  await page.goto('http://127.0.0.1:4179/?gpu=webgl2&perf=1');
  await wait('body[data-render-state="ready"] [data-day]');
  await capture('01-portrait');
  await tap('#btn-settings');
  for(const mode of ['dry','sound','quiet']){
    await tap('[data-rain="'+mode+'"]');
    await wait('[data-rain="'+mode+'"][aria-pressed="true"]');
  }
  await capture('02-reglages');
  await tap('#settings-dialog .close-btn');
  await tap('[data-story-deck="belline"]');
  await tap('[data-story-spread="box_of_nine"]');
  await tap('#btn-skip-q');
  await tap('#btn-start-picking');
  await tap('#btn-pigeon-pick-all');
  // Exercise an actual guided delivery before using the player's shortcut.
  // SwiftShader render time is not a mobile benchmark.
  await page.waitForFunction(()=>Number(document.querySelector('#viewport').dataset.placedCards)>0);
  await capture('02b-distribution');
  const skip=page.getByRole('button',{name:'Passer l’animation',exact:true});
  if(await skip.isVisible())await skip.tap();
  await wait('#viewport[data-placed-cards="9"]');
  await wait('#btn-reveal-next');
  await capture('03-neuf');
  await checkRevealButton();
  await tap('#btn-reveal-next');
  await wait('#btn-macro-current');
  await wait('#viewport[data-revealed-cards="1"]');
  const surface=await page.locator('#viewport canvas').first().elementHandle();
  for(const [size,label] of [[landscape.viewport,'04-paysage'],[device.viewport,'05-retour']]){
    await page.setViewportSize(size);
    await wait('#btn-macro-current');
    await capture(label);
    await checkRevealButton();
    assert.ok(await surface.evaluate(el=>el.isConnected),'Surface remplacée');
    assert.equal(report.steps.at(-1).placed,'9');
    assert.equal(report.steps.at(-1).revealed,'1');
  }
  await tap('#btn-macro-current');
  await page.locator('#reading-content section').first().waitFor();
  await capture('06-lecture');
  await tap('#btn-macro-exit');
  await wait('#btn-macro-current');
  await capture('07-avant-tout');
  await checkRevealButton();
  await tap('#btn-reveal-all-fast');
  // Sample after the tap. The exact animation phase depends on frame time.
  await capture('08-apres-appui');
  await wait('#viewport[data-revealed-cards="9"]');
  await wait('#btn-go-synthesis');
  await capture('09-neuf-revelees');
  await tap('#btn-settings');
  const data=page.locator('#phone-data');
  const summary=await data.inputValue();
  for(const phase of ['Distribution','Tout révéler']){
    assert.ok(summary.includes(phase+' · WebGL2'),phase+' absente du relevé');
  }
  await tap('#phone-reset');
  assert.ok(!(await data.inputValue()).includes('FPS'),'Remise à zéro incomplète');
  assert.equal(report.steps.at(-1).placed,'9');
  assert.ok(await surface.evaluate(el=>el.isConnected),'Surface remplacée pendant la révélation');
}catch(error){
  report.errors.push(String(error));
  await page?.screenshot({path:out+'/diagnostic.png',timeout:10000}).catch(()=>{});
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2));
  console.log(report);
  await browser?.close();
  await server?.httpServer.close();
}
if(report.errors.length)process.exitCode=1;
