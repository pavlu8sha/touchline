/** Files that stay on this device: one IndexedDB database with one store. */
export function blobs(name: string, store: string) {
  const db = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  async function tx<R>(
    mode: IDBTransactionMode,
    run: (s: IDBObjectStore) => IDBRequest<R>,
  ) {
    const base = await db();
    return new Promise<R>((resolve, reject) => {
      const req = run(base.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).finally(() => base.close());
  }
  return {
    get: (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id)),
    put: (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id)),
    remove: (id: string) => tx("readwrite", (s) => s.delete(id)),
  };
}
