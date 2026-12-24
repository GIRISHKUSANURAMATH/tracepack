import type { Local } from "./privacy";
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open("tracepack", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("sessions", { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function request<T>(
  act: (s: IDBObjectStore) => IDBRequest<T>,
  write = false,
) {
  const tx = (await db).transaction(
    "sessions",
    write ? "readwrite" : "readonly",
  );
  const q = act(tx.objectStore("sessions"));
  return new Promise<T>((resolve, reject) => {
    tx.oncomplete = () => resolve(q.result);
    tx.onabort = () => reject(tx.error);
  });
}
export const insert = (s: Local) => request((t) => t.add(s), true);
export const save = (s: Local) => request((t) => t.put(s), true);
export const list = (): Promise<Local[]> => request((t) => t.getAll());
export const remove = (id: string) => request((t) => t.delete(id), true);
export const read = (id: string): Promise<Local | undefined> =>
  request((t) => t.get(id));
