import type {CardMetrics} from './TableLayout.ts';

/** Portrait-safe variants are still managed by the renderer. Landscape camera
 * stays seated: perspective changes apparent size, not actual card dimensions. */
export function nineConsultationFrame(aspect:number,metrics:CardMetrics): {position:readonly [number,number,number];look:readonly [number,number,number];fov:number} {
  if(aspect<1){
    const lens=Math.max(.70, (metrics.width*1.5+.027)/(.46*aspect*.53));
    return {position:[-.131,.40,.58] as const,look:[-.033,0,.068] as const,
      fov:2*Math.atan(lens)*180/Math.PI};
  }
  const narrow=Math.max(0,1.72-aspect);
  return {
    position:[-.005-narrow*.08,.235,.44+narrow*.075] as const,
    look:[-.005-narrow*.08,.033,-.12] as const,
    fov:51+Math.max(0,metrics.height-.098)*400+narrow*17,
  };
}

/** Macro card and reading panel occupy separate parts of the same view. The
 * world-space card remains an object, not a second screenshot of the face. */
export function macroComposition(aspect:number,metrics:CardMetrics) {
  const landscape=aspect>=1;
  const widthFraction=landscape?.42:.82;
  const heightFraction=Math.min(landscape?.73:.40,widthFraction*aspect/(metrics.width/metrics.height));
  return {x:landscape?-.5:0,y:landscape?0:.48,heightFraction, distance:.29};
}

/** Portrait view over the painted room: the square fills the width, Squiky
 * stands above it at the back of the cloth and the dock stays clear below. */
export function paintedPortraitFrame(aspect:number,metrics:CardMetrics): ReturnType<typeof nineConsultationFrame> {
  const x=-.045,y=.40,z=.62;
  const reach=Math.hypot(y,z-.09);
  const lens=Math.max(.55,(metrics.width*1.5+.069)/(aspect*reach));
  return {position:[x,y,z],look:[x,0,-.02],fov:2*Math.atan(lens)*180/Math.PI};
}
