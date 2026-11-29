// In-memory liveness only. A persisted running receipt is not proof of a live job.
let active: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
export const getLiveToolInvocations = () => active;
export const subscribeLiveToolInvocations = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export function beginLiveTool(id: string) {
  active = new Set([...active, id]);
  listeners.forEach(listener => listener());
}
export function endLiveTool(id: string) {
  if (!active.has(id)) return;
  active = new Set([...active].filter(value => value !== id));
  listeners.forEach(listener => listener());
}
