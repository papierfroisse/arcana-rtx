import {PhoneTrace,type Gesture} from '../renderer/PhoneTrace.ts';

export function phoneReport(dialog:HTMLDialogElement,viewport:HTMLElement,rain:()=>string){
  const trace=new PhoneTrace();
  const panel=document.createElement('section');
  panel.className='settings-section';
  panel.id='phone-report';
  panel.innerHTML=`<label class="field-label" for="phone-data">Fluidité du tirage · test local</label>
    <textarea readonly id="phone-data" rows="6" style="width:100%;box-sizing:border-box;font:16px/1.35 system-ui;color:inherit;background:transparent;padding:8px"></textarea>
    <button class="btn-game" type="button" id="phone-share">Partager le relevé</button>
    <button class="btn-game" type="button" id="phone-reset">Remettre à zéro</button>
    <small role="status">Aucun envoi automatique. Le relevé ne contient ni question ni carte.</small>`;
  dialog.querySelector('.settings-body')!.prepend(panel);
  const output=panel.querySelector('textarea')!;
  const status=panel.querySelector('small')!;
  const orientation=matchMedia('(orientation: portrait)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pause=()=>trace.pause();
  document.addEventListener('visibilitychange',pause);
  window.addEventListener('resize',pause);
  dialog.addEventListener('close',pause);
  const refresh=()=>{
    pause();
    output.value=trace.describe();
    output.scrollTop=0;
  };
  panel.querySelector<HTMLButtonElement>('#phone-reset')!.onclick=()=>{
    trace.reset();refresh();status.textContent='Mesure réinitialisée.';
  };
  panel.querySelector<HTMLButtonElement>('#phone-share')!.onclick=async()=>{
    const text=output.value;
    try{
      if(navigator.share){await navigator.share({text});return;}
      await navigator.clipboard.writeText(text);
      status.textContent='Relevé copié.';
    }catch(error){
      if(error instanceof Error&&error.name==='AbortError')return;
      output.focus();output.select();status.textContent='Copie le texte sélectionné.';
    }
  };
  return {refresh,frame(phase:Gesture|null,pixels:number){
    if(document.hidden||dialog.open){pause();return;}
    const d=viewport.dataset;
    const profile=phase?[d.renderBackend,d.quality,orientation.matches?'portrait':'paysage',rain(),
      reduced.matches?'mouvement réduit':'standard'].join(' · '):'';
    trace.add(performance.now(),phase,profile,pixels);
  }};
}
