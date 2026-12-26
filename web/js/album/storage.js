// 찍은 사진 보관. 이 폰의 브라우저 저장소(IndexedDB)에만 두며 서버로 보내는 코드는 없다
const db = new Promise((ok) => {
  try {
    const q = indexedDB.open('photo-guide', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('shots', { keyPath: 'id' });
    q.onsuccess = () => ok(q.result);
    q.onerror = () => ok(null);
  } catch {
    ok(null);
  }
});
async function run(mode, f) {
  const d = await db;
  if (!d) return;
  return new Promise((ok) => {
    try {
      const t = d.transaction('shots', mode),
        q = f(t.objectStore('shots'));
      t.oncomplete = () => ok(q?.result);
      t.onerror = t.onabort = () => ok();
    } catch {
      ok();
    }
  });
}
export const all = () => run('readonly', (s) => s.getAll());
export const put = ({ id, blob, scene, saved }) => run('readwrite', (s) => s.put({ id, blob, scene, saved }));
export const remove = (id) => run('readwrite', (s) => s.delete(id));
export const clear = () => run('readwrite', (s) => s.clear());
