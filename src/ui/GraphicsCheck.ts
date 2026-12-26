async function checkGPU(){
  if(!navigator.gpu)return 'API absente du navigateur';
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)return 'Aucun adaptateur disponible';
  const device=await adapter.requestDevice();
  try{
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('webgpu');
    if(!context)return 'Canevas WebGPU indisponible';
    context.configure({device,format:navigator.gpu.getPreferredCanvasFormat()});
    const encoder=device.createCommandEncoder();
    encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
      clearValue:[0,1,0,1],loadOp:'clear',storeOp:'store'}]}).end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    context.unconfigure();
    return 'Commande graphique exécutée';
  }finally{device.destroy()}
}

function checkGL(){
  const canvas=document.createElement('canvas');
  let reason='';
  canvas.addEventListener('webglcontextcreationerror',e=>{reason=(e as WebGLContextEvent).statusMessage||''});
  const gl=canvas.getContext('webgl2');
  if(!gl)return reason?'Contexte refusé · '+reason.slice(0,320):'Aucun contexte disponible';
  try{
    gl.clearColor(0,1,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    const pixel=new Uint8Array(4);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    return pixel[1]===255?'Pixel de contrôle validé':'Échec du rendu de contrôle';
  }finally{gl.getExtension('WEBGL_lose_context')?.loseContext()}
}

export async function showGraphicsCheck(host:HTMLElement){
  document.body.dataset.renderState='diagnostic';
  host.innerHTML=`<section class="graphics-check">
    <small>SQUIKY VOYANCE</small><h1>Diagnostic 3D</h1>
    <p>Tests locaux du navigateur, sans envoi de données.</p>
    <dl><dt>WebGPU</dt><dd>Test en cours…</dd><dt>WebGL2</dt><dd>Test en cours…</dd></dl>
    <p role="status">Recherche du moteur disponible…</p>
    <a class="btn-game btn-gold" href="/?scene=squiky">Essayer la scène</a>
    <a class="btn-game" href="/">Retour au jeu</a>
    </section>`;
  const [gpu,gl]=host.querySelectorAll('dd');
  const message=(e:unknown)=>e instanceof Error?e.message.slice(0,200):'Accès refusé';
  try{gl.textContent=checkGL()}catch(e){gl.textContent=message(e)}
  try{
    gpu.textContent=await Promise.race([checkGPU(),new Promise<string>(resolve=>setTimeout(()=>resolve('Aucune réponse sous 6 secondes'),6000))]);
  }catch(e){gpu.textContent=message(e)}
  const useGL=gl.textContent?.startsWith('Pixel');
  const useGPU=gpu.textContent?.startsWith('Commande');
  const action=host.querySelector('a')!;
  if(useGL&&!useGPU){action.href='/?scene=squiky&gpu=webgl2';action.textContent='Essayer WebGL2'}
  host.querySelector('[role=status]')!.textContent=useGPU||useGL?
    'Le navigateur accepte la 3D. Si le jeu reste en mode simplifié, le chargement de la scène est à vérifier.':
    'Aucun des deux tests n’a abouti. La scène d’une carte peut tourner sur le processeur.';
}
