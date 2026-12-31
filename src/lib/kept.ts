/** Keep an answer in memory for ten minutes, so a busy page does not ask the database again on every visit. A failed question is not kept. */
const TTL = 10 * 60 * 1000;
const store = new Map<string, { at: number; value: Promise<unknown> }>();

export function kept<T>(key: string, ask: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as Promise<T>;
  const value = ask();
  const entry = { at: Date.now(), value };
  store.set(key, entry);
  value.catch(() => { if (store.get(key) === entry) store.delete(key); });
  return value;
}
