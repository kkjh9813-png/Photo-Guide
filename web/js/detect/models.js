// 사람과 물건을 찾는 인식 모델. 모두 폰 안에서 실행되고 영상은 밖으로 나가지 않는다
import { MODEL_FILES, WASM_SIZE } from '../config.js';
import { THINGS, INDOOR } from '../guide/cafe.js';
import { S } from '../state.js';
const ready = {},
  got = {};
let loading = null,
  stamp = 0;
export const status = { broken: false };
export const has = (k) => !!ready[k];
export const allReady = () => has('pose') && has('things');
export const percent = () =>
  Math.round(
    (((got.core || 0) + (got.pose || 0) + (got.things || 0)) /
      (WASM_SIZE + MODEL_FILES.pose.size + MODEL_FILES.things.size)) *
      100,
  );
const url = (p) => new URL(p, document.baseURI).href;

async function grab(path, total, cb) {
  const r = await fetch(path);
  if (!r.ok) throw Error(path + ' ' + r.status);
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(),
    parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value);
    n += value.length;
    cb(Math.min(n, total));
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function load() {
  return (loading ??= start().catch((e) => {
    console.error(e);
    loading = null;
    status.broken = true;
  }));
}
async function start() {
  const [V, wasm] = await Promise.all([
    import('../../vendor/vision.js'),
    grab('./vendor/vision.wasm', WASM_SIZE, (n) => (got.core = n)),
  ]);
  const bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  for (const key of ['pose', 'things']) {
    const { path, size } = MODEL_FILES[key],
      raw = await grab(path, size, (n) => (got[key] = n));
    const model = Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(raw))), (c) => c.charCodeAt(0));
    const make = (b) => {
      const files = { wasmLoaderPath: url('./vendor/wasm.js'), wasmBinaryPath: b },
        base = { baseOptions: { modelAssetBuffer: model.slice(), delegate: 'CPU' }, runningMode: 'IMAGE' };
      return key === 'pose'
        ? V.PoseLandmarker.createFromOptions(files, { ...base, numPoses: 1 })
        : V.ObjectDetector.createFromOptions(files, {
            ...base,
            scoreThreshold: 0.3,
            maxResults: 12,
            categoryAllowlist: [...new Set([...Object.keys(THINGS), ...INDOOR, 'dining table'])],
          });
    };
    let task;
    try {
      task = await make(bin);
    } catch (e) {
      console.warn(e);
      task = await make(url('./vendor/vision.wasm'));
    }
    ready[key] = { task, mode: 'IMAGE' };
  }
  status.broken = false;
}
export async function sense(key, canvas) {
  const q = ready[key],
    m = S.view === 'live' ? 'VIDEO' : 'IMAGE';
  if (q.mode !== m) {
    await q.task.setOptions({ runningMode: m });
    q.mode = m;
  }
  if (m === 'IMAGE') return q.task.detect(canvas);
  stamp = Math.max(stamp + 1, performance.now());
  return q.task.detectForVideo(canvas, stamp);
}
