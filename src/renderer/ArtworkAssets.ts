/** Resolve verified original or compact card art independently of the GPU. */
export interface CardArtSource { prefix: string; extension:'png'|'webp'; materialPrefix?:string }
interface SourceManifest { cards?: {cardId:string}[] }
interface CompactManifest {version:number; cards?:string[]; forest?:string}
interface IllustratedManifest { version:number; cards?:string[] }
export interface ArtworkCatalog { cards: Map<string,CardArtSource>; compactForest:boolean }

async function fetchJson<T>(url:string, timeoutMs=5000):Promise<T|null> {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),timeoutMs);
  try {
    const response=await fetch(url,{signal:controller.signal});
    return response.ok ? await response.json() as T : null;
  }catch{return null}
  finally{clearTimeout(timer)}
}
export function resolveArtwork(original:SourceManifest|null, compact:CompactManifest|null, preferCompact:boolean, illustrated:IllustratedManifest|null=null):ArtworkCatalog {
  const cards = new Map<string,CardArtSource>();
  const compactIds = new Set(compact?.version===1 && Array.isArray(compact.cards) ? compact.cards : []);
  if(Array.isArray(original?.cards)){
    for(const entry of original.cards){
      const diskId=entry?.cardId;
      if(typeof diskId!=='string')continue;
      const canonical=/^([a-z]+_\d{2})(?:_[a-z0-9_]+)?$/.exec(diskId)?.[1];
      if(!canonical)continue;
      cards.set(canonical,preferCompact&&compactIds.has(diskId)
        ? {prefix:'/mobile-art/'+diskId,extension:'webp'}
        : {prefix:'/pbr_pilots/'+diskId+'/'+diskId,extension:'png'});
    }
  }
  // Compact derivatives remain usable even when the optional original manifest
  // is unavailable. Desktop still falls back to procedural art in that case.
  if(preferCompact)for(const diskId of compactIds){
    if(typeof diskId!=='string')continue;
    const canonical=/^([a-z]+_\d{2})(?:_[a-z0-9_]+)?$/.exec(diskId)?.[1];
    if(canonical&&!cards.has(canonical))cards.set(canonical,{prefix:'/mobile-art/'+diskId,extension:'webp'});
  }
  // The new illustrated edition is optional and wins over the obsolete pilots.
  // Its ink is matte: all faces share a small generic paper material, not a
  // separate metallic map per illustration. No face is fetched until dealt.
  if(illustrated?.version===1&&Array.isArray(illustrated.cards)){
    for(const id of illustrated.cards){
      if(typeof id!=='string'|| !/^(belline|marseille|lenormand)_\d{2}$/.test(id))continue;
      cards.set(id,{prefix:'/oracle-art/'+id,extension:'webp',materialPrefix:'/oracle-art/paper'});
    }
  }
  return {cards,compactForest:preferCompact&&compact?.version===1&&compact.forest==='forest.webp'};
}
export async function loadArtworkCatalog(preferCompact:boolean):Promise<ArtworkCatalog> {
  const [original,compact,illustrated]=await Promise.all([
    fetchJson<SourceManifest>('/pbr_pilots/manifest_pbr.json'),
    preferCompact?fetchJson<CompactManifest>('/mobile-art/manifest.json'):Promise.resolve(null),
    fetchJson<IllustratedManifest>('/oracle-art/manifest.json'),
  ]);
  return resolveArtwork(original,compact,preferCompact,illustrated);
}
export async function resolveCabinAssetRoot(compact:boolean):Promise<string> {
  if(!compact)return '/rhosgobel';
  const marker=await fetchJson<{version:number}>('/rhosgobel/compact/manifest.json');
  return marker?.version===1?'/rhosgobel/compact':'/rhosgobel';
}
