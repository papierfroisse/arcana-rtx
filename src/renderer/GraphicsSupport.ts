/** Distinguish an unavailable graphics context from an asset/shader error. */
export class GraphicsUnavailableError extends Error {
  constructor(cause?:unknown){
    super('Ce navigateur ne fournit pas de contexte WebGPU ou WebGL2 utilisable.',{cause});
    this.name='GraphicsUnavailableError';
  }
}

export function isUnavailableWebGLBackend(backend:unknown):boolean{
  if(!backend || typeof backend!=='object')return false;
  const b=backend as {isWebGLBackend?:boolean;gl?:unknown};
  return b.isWebGLBackend===true && b.gl===null;
}

/**
 * Fast preflight for clients without WebGPU. A real WebGL2 context probe is
 * released immediately; WebGPU clients still attempt the normal renderer.
 */
export function canAttempt3D(
  hasWebGPU = typeof navigator !== 'undefined' && !!navigator.gpu,
  makeCanvas = () => document.createElement('canvas'),
): boolean {
  if (hasWebGPU) return true;
  try {
    const gl = makeCanvas().getContext('webgl2');
    if (!gl) return false;
    try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* Context support was already confirmed. */ }
    return true;
  } catch { return false; }
}
