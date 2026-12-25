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
