/**
 * Real browser QA for Squiky. Browser automation is optional for development;
 * no Playwright code or binary is shipped to the VPS or the players.
 *
 * npm install --no-save --package-lock=false playwright
 * npm run build
 * npm run capture:game             # existing Chrome, headed, local QA
 * npm run capture:game -- --url=https://your-deployed-host --channel=msedge
 */
import { parseArgs } from 'node:util';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { createInterface } from 'node:readline/promises';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const {values}=parseArgs({options:{
  url:{type:'string'},out:{type:'string',default:'screenshots'},
  channel:{type:'string',default:'chrome'},headless:{type:'boolean',default:false},
  'keep-open':{type:'boolean',default:false},'allow-compatibility':{type:'boolean',default:false},
  software:{type:'boolean',default:false},'reduced-motion':{type:'boolean',default:false},help:{type:'boolean',short:'h',default:false},
}});
if(values.help){
  console.log(`Usage: npm run capture:game -- [--url=https://...] [--out=screenshots]
  [--channel=chrome|msedge|chromium] [--headless] [--keep-open] [--allow-compatibility]
  [--software --reduced-motion]
Sans URL, ouvre le build dist/ sur un serveur de QA local (127.0.0.1:4179).
Par défaut ouvre Chrome installé. Pour Chromium, installe d'abord son binaire
avec npx playwright install chromium.
Les captures sont de vraies images du navigateur : bureau, paysage 844×390 et 667×375.
--software : SwANGLE/SwiftShader, uniquement Chromium headless sur le build local.
--reduced-motion : parcours interactif accéléré, sans la distribution guidée complète.`);
  process.exit(0);
}
if(values.headless&&values['keep-open'])throw new Error('--keep-open nécessite un navigateur visible.');
if(values.software&&(!values.headless||values.url||values.channel!=='chromium'))
  throw new Error('--software est réservé à Chromium headless sur le build local de confiance.');
const out=path.resolve(root,values.out);
const url=values.url??'http://127.0.0.1:4179/';
const parsedUrl=new URL(url);
if(!['http:','https:'].includes(parsedUrl.protocol))throw new Error('URL HTTP(S) attendue.');
await fs.mkdir(out,{recursive:true});
let browser,server;
const report={url,generatedAt:new Date().toISOString(),software:values.software,
  reducedMotion:values['reduced-motion'],results:[]};
let failed=false;
const timeout=values.software?180000:120000;
async function waitForServer(){
  const until=Date.now()+25000;
  while(Date.now()<until){
    if(server.exitCode!==null)throw new Error('Le serveur Vite a quitté.');
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(1500)});
      if(response.ok)return;
    }catch{}
    await sleep(250);
  }
  throw new Error('Le serveur de QA local ne répond pas.');
}
async function captureSequence(context,profile){
  const page=await context.newPage();
  const result={profile:profile.name,viewport:profile.viewport,backend:null,shots:[],errors:[],status:'pending'};
  report.results.push(result);
  page.on('response',response=>{
    if(response.status()>=400)result.errors.push(response.status()+' '+new URL(response.url()).pathname);
  });
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
  page.setDefaultTimeout(timeout);
  const shot=async(name)=>{
    const dest=path.join(out,`${profile.name}-${name}.png`);
    // Wait two presented frames, after the application's own motion counters.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:dest});
    result.shots.push(path.relative(out,dest));
    console.log('  '+dest);
  };
  const counter=async(name,n)=>page.locator(`#viewport[data-${name}-cards="${n}"]`).waitFor();
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout});
    await page.waitForFunction(()=>['ready','unsupported','error'].includes(document.body.dataset.renderState),{},{timeout});
    const state=await page.locator('body').getAttribute('data-render-state');
    if(state!=='ready'){
      result.status=state;
      result.errors.push(await page.locator('#pigeon-heading').textContent());
      await shot('diagnostic');
      failed=true;
      return;
    }
    await counter('placed',0);
    result.backend=await page.locator('#viewport').getAttribute('data-render-backend');
    if(!['WebGPU','WebGL2',...(values['allow-compatibility']?['DOM']:[])].includes(result.backend))throw new Error('Backend 3D non confirmé. Pour tester la compatibilité 2D : --allow-compatibility.');
    await page.locator('#btn-audio[aria-pressed="true"]').click();
    await shot('01-accueil');
    if(profile.isMobile){
      const initial=page.url();
      const surface=await page.locator('#viewport > :first-child').elementHandle();
      await page.locator('[data-day]').tap();
      await page.locator('#btn-pigeon-pick-all').tap();
      await page.locator('#day-home').waitFor({timeout});
      await counter('revealed',1);
      if(page.url()!==initial||!await surface.evaluate(el=>el===document.querySelector('#viewport > :first-child')))
        throw new Error('La carte du jour a changé de table');
      await shot('01b-carte-du-jour');
      await page.locator('#btn-macro-current').tap();
      await page.locator('#reading-content section').first().waitFor();
      await page.locator('#btn-macro-exit').tap();
      await page.locator('#day-home').tap();
    }
    await page.locator('[data-story-deck="belline"]').click();
    await page.locator('[data-story-spread="box_of_nine"]').click();
    await page.locator('#btn-skip-q').click();
    await page.locator('#btn-start-picking').click();
    await page.locator('#btn-pigeon-pick-all').click();
    await page.locator('#btn-reveal-next').waitFor();
    await counter('placed',9);
    await counter('revealed',0);
    await shot('02-carre-neuf');
    await page.locator('#btn-reveal-next').click();
    await page.locator('#btn-macro-current').waitFor();
    await counter('revealed',1);
    await shot('03-premiere-revelation');
    // Browsing another deck and closing the catalogue must not reset a reading.
    await page.locator('#btn-settings').click();
    if(result.backend!=='DOM'){
      for(const q of ['ultra','performance','balanced']){
        await page.locator('[data-pick-quality="'+q+'"]').click();
        await page.locator('#viewport[data-quality="'+q+'"]').waitFor({state:'attached'});
        await page.locator('[data-pick-quality="'+q+'"][aria-pressed="true"]').waitFor();
        await counter('placed',9);await counter('revealed',1);
        if(q==='ultra')await shot('03a-qualite-haute');
      }
    }
    await page.locator('#btn-open-spreads-menu').click();
    await page.locator('[data-pick-deck="lenormand"]').click();
    await page.locator('[data-pick-spread="grand_tableau"]').waitFor();
    if(await page.locator('[data-pick-spread="celtic_cross"]').count())throw new Error('Tirage incompatible proposé à Lenormand.');
    await page.getByRole('button',{name:'Fermer le catalogue'}).click();
    await counter('placed',9);await counter('revealed',1);
    await page.locator('#btn-macro-current').click();
    await page.locator('#btn-macro-exit').waitFor();
    if(profile.isMobile){
      if(await page.locator('#btn-macro-next').isVisible())throw new Error('Navigation sur une seule carte');
    }
    await shot('03b-carte-agrandie');
    await page.locator('#btn-macro-exit').click();
    if(profile.isMobile){
      await page.setViewportSize({width:profile.viewport.height,height:profile.viewport.width});
      await page.locator('#btn-macro-current').waitFor();
      await counter('placed',9);await counter('revealed',1);
      await shot('03c-portrait');
      await page.setViewportSize(profile.viewport);

      await counter('placed',9);await counter('revealed',1);
    }
    await page.locator('#btn-reveal-all-fast').click();
    await page.locator('#btn-go-synthesis').waitFor();
    await counter('revealed',9);
    await shot('04-neuf-cartes-revelees');
    if(profile.isMobile){
      await page.locator('#btn-macro-current').tap();
      const position=page.locator('#reading-position');
      await position.waitFor();
      const index=await position.innerText();
      const content=page.locator('#reading-content');
      const saved=await content.evaluate(el=>{el.scrollTop=80;return el.scrollTop;});
      const forward=await page.locator('#btn-macro-next').isEnabled();
      await page.locator(forward?'#btn-macro-next':'#btn-macro-prev').tap();
      if(await position.innerText()===index)throw new Error('Changement de carte impossible');
      await page.locator(forward?'#btn-macro-prev':'#btn-macro-next').tap();
      if(await position.innerText()!==index||await content.evaluate(el=>el.scrollTop)!==saved)
        throw new Error('Position de la carte précédente perdue');
      await page.locator('#btn-macro-exit').tap();
    }
    await page.locator('#btn-go-synthesis').click();
    await page.locator('#btn-new-consultation').waitFor();
    await shot('05-synthese');
    if(profile.isMobile){
      await page.setViewportSize({width:320,height:568});
      const toggle=page.locator('#btn-raise-reading');
      await toggle.tap();
      const summary=page.locator('#reading-summary');
      await summary.waitFor();
      const offset=await summary.evaluate(el=>{el.scrollTop=121;return el.scrollTop;});
      if(!offset)throw new Error('Synthèse sans zone de lecture défilable');
      await toggle.tap();
      await summary.waitFor({state:'hidden'});
      await toggle.tap();
      await summary.waitFor();
      if(await summary.evaluate(el=>el.scrollTop)!==offset)throw new Error('Position de lecture perdue');
      await counter('revealed',9);
      const panelHeight=()=>page.locator('#pigeon-stage').evaluate(el=>el.offsetHeight);
      const compact=await panelHeight();
      if(compact>568*.38)throw new Error('Lecture compacte trop haute');
      await shot('05a-lecture-portrait');
      const resize=page.locator('#btn-size-reading');
      await resize.tap();
      if(await panelHeight()<=compact)throw new Error('Lecture non agrandie');
      await resize.tap();
      if(await panelHeight()!==compact)throw new Error('Lecture compacte non restaurée');
      await toggle.tap();
      await page.locator('#btn-new-consultation').waitFor();
      await counter('revealed',9);
      await page.setViewportSize(profile.viewport);
    }
    await page.locator('#btn-settings').click();
    await page.locator('#btn-open-journal-menu').click();
    await page.locator('#journal-list .journal-item').first().waitFor();
    await page.getByRole('button',{name:'Fermer le journal'}).click();
    await page.locator('#btn-new-consultation').click();
    await page.locator('[data-story-deck="belline"]').waitFor();
    await counter('placed',0);
    if(!profile.isMobile){
      // Two additional deck/spread lifecycles in the same browser session.
      await page.locator('[data-story-deck="marseille"]').click();
      await page.locator('[data-story-spread="daily_single"]').click();
      await page.locator('#btn-skip-q').click();
      await page.locator('#btn-start-picking').click();
      await page.locator('#btn-pigeon-pick-all').click();
      await page.locator('#btn-reveal-next').click();
      await counter('revealed',1);
      await page.locator('#btn-go-synthesis').click();
      await page.locator('#btn-new-consultation').click();
      await page.locator('[data-story-deck="lenormand"]').click();
      await page.locator('#btn-story-all-spreads').click();
      await page.locator('[data-pick-spread="free_table"]').click();
      await page.locator('#story-question-input').fill('QA — table libre Lenormand');
      await page.locator('#btn-submit-q').click();
      await page.locator('#btn-ritual-cut').click();
      await page.locator('#btn-start-picking').click();
      for(let i=0;i<3;i++)await page.locator('#btn-pigeon-pick-one').click();
      await counter('placed',3);
      await page.locator('#btn-free-to-reveal').click();
      await page.locator('#btn-reveal-all-fast').click();
      await counter('revealed',3);
      await page.locator('#btn-go-synthesis').click();
      await page.locator('#btn-settings').click();
      await page.locator('#btn-open-journal-menu').click();
      await page.getByText('QA — table libre Lenormand',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Fermer le journal'}).click();
      await page.locator('#btn-new-consultation').click();
      await counter('placed',0);
    }
    result.status=result.errors.length?'console-errors':'passed';
    if(result.errors.length)failed=true;
  }catch(error){
    failed=true;
    result.status='failed';result.errors.push(String(error));
    try{await shot('diagnostic');}catch{}
  }finally{
    console.log(`  ${profile.name}: ${result.status} (${result.backend??'aucun backend'})`);
  }
}
try{
  let chromium;
  try{({chromium}=await import('playwright'));}
  catch{throw new Error('Playwright manquant : npm install --no-save --package-lock=false playwright');}
  if(!values.url){
    await fs.access(path.join(root,'dist','index.html'));
    server=spawn(process.execPath,[path.join(root,'node_modules','vite','bin','vite.js'),'preview','--host','127.0.0.1','--port','4179','--strictPort'],{cwd:root,stdio:'inherit'});
    await waitForServer();
  }
  browser=await chromium.launch({
    channel:values.software?'chromium':values.channel==='chromium'?undefined:values.channel,
    headless:values.headless,
    args:values.software?['--use-gl=angle','--use-angle=swiftshader']:[],
  });
  const profiles=[
    {name:'desktop',viewport:{width:1365,height:768},isMobile:false,hasTouch:false},
    {name:'mobile-844x390',viewport:{width:844,height:390},isMobile:true,hasTouch:true},
    {name:'mobile-667x375',viewport:{width:667,height:375},isMobile:true,hasTouch:true},
  ];
  for(const profile of profiles){
    const context=await browser.newContext({viewport:profile.viewport,screen:profile.viewport,
      isMobile:profile.isMobile,hasTouch:profile.hasTouch,deviceScaleFactor:1,locale:'fr-FR',reducedMotion:values['reduced-motion']?'reduce':'no-preference'});
    await captureSequence(context,profile);
    if(!values['keep-open'])await context.close();
  }
  if(values['keep-open']){
    const rl=createInterface({input:process.stdin,output:process.stdout});
    await rl.question('Entrée pour fermer les navigateurs de contrôle…');rl.close();
  }
}catch(error){
  failed=true;report.error=String(error);console.error(error);
}finally{
  await browser?.close();
  server?.kill();
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log('Rapport : '+path.join(out,'report.json'));
  process.exitCode=failed?1:0;
}
