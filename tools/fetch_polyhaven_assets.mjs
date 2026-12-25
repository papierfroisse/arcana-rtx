/**
 * ARCANA RTX — Official Poly Haven CC0 Photogrammetry Asset Fetcher
 * Downloads genuine 100% free CC0 real-world laser-scanned PBR textures (2K Diffuse + OpenGL Normal + ARM),
 * real 32-bit golden-hour forest/cabin HDRI (.hdr), and real photogrammetric 3D .gltf models (1K/2K)
 * directly from https://api.polyhaven.com/ into e:\arcana-rtx\assets\rhosgobel\.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_ROOT = path.resolve(__dirname, '..', 'assets', 'rhosgobel');

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ARCANA-RTX-AssetPipeline/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  return res.json();
}

async function downloadFile(url, destPath) {
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  try {
    const st = await fs.stat(destPath);
    if (st.size > 1024) return false; // Already cached
  } catch {
    // Needs download
  }
  const res = await fetch(url, { headers: { 'User-Agent': 'ARCANA-RTX-AssetPipeline/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return true;
}

async function downloadHdri(id, resKey = '2k') {
  const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const entry = files.hdri?.[resKey]?.hdr ?? files.hdri?.['1k']?.hdr;
  if (!entry?.url) throw new Error(`No HDR found for ${id}`);
  const dest = path.join(OUT_ROOT, 'hdri', `${id}.hdr`);
  const did = await downloadFile(entry.url, dest);
  console.log(`[HDRI] ${id} (${resKey}) -> ${did ? 'downloaded' : 'cached'}`);
}

async function downloadTextureSet(id, resKey = '2k') {
  const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const dir = path.join(OUT_ROOT, 'textures', id);
  const channels = [
    ['Diffuse', 'diffuse'],
    ['nor_gl', 'normal'],
    ['arm', 'arm'],
  ];
  for (const [apiKey, localName] of channels) {
    const ch = files[apiKey]?.[resKey] ?? files[apiKey]?.['1k'];
    const fmt = ch?.jpg ?? ch?.png;
    if (!fmt?.url) {
      console.warn(`  [WARN] ${id} missing channel ${apiKey}`);
      continue;
    }
    const ext = fmt.url.endsWith('.png') ? 'png' : 'jpg';
    const dest = path.join(dir, `${localName}.${ext}`);
    await downloadFile(fmt.url, dest);
  }
  console.log(`[TEX]  ${id} (${resKey} Diffuse + Normal_GL + ARM) -> ready`);
}

async function downloadGltfModel(id, resKey = '1k') {
  const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const gltfObj = files.gltf?.[resKey]?.gltf ?? files.gltf?.['2k']?.gltf;
  if (!gltfObj?.url) throw new Error(`No glTF found for ${id}`);
  const dir = path.join(OUT_ROOT, 'models', id);
  const mainName = path.basename(new URL(gltfObj.url).pathname);
  await downloadFile(gltfObj.url, path.join(dir, mainName));

  // Download all companion .bin and texture files declared in `include` preserving relative subpaths!
  const includes = gltfObj.include ?? {};
  for (const [relPath, meta] of Object.entries(includes)) {
    if (!meta?.url) continue;
    const target = path.join(dir, relPath);
    await downloadFile(meta.url, target);
  }
  console.log(`[GLTF] ${id} (${resKey}, ${Object.keys(includes).length + 1} files) -> ready`);
}

async function main() {
  console.log('=== ARCANA RTX — Downloading Real CC0 Poly Haven Photogrammetry Assets ===');

  // 1. Real 32-bit HDRI (golden-hour autumn forest + cozy timber cabin)
  await Promise.all([
    downloadHdri('autumn_forest_02', '2k'),
    downloadHdri('cabin', '2k'),
  ]);

  // 2. Real 2K laser-scanned PBR texture sets (Diffuse + Normal_GL + ARM)
  const textures = [
    'mossy_stone_wall',
    'oak_wood_planks',
    'rough_linen',
    'bark_brown_02',
    'forest_ground_04',
    'clay_plaster',
  ];
  for (const t of textures) {
    await downloadTextureSet(t, '2k');
  }

  // 3. Real laser-scanned 3D .gltf models (1K PBR textures = crisp & fast web loading!)
  const models = [
    'brass_candleholders',
    'Lantern_01',
    'fern_02',
    'moss_01',
    'dead_tree_trunk_02',
    'dry_branches_medium_01',
    'antique_ceramic_vase_01',
    'carved_wooden_plate',
    'book_encyclopedia_set_01',
    'wooden_stool_01',
  ];
  for (const m of models) {
    await downloadGltfModel(m, '1k');
  }

  console.log('=== ALL POLY HAVEN CC0 ASSETS READY ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
