/** Opt-in localStorage access, shaped for useSyncExternalStore. Every call tolerates a blocked store. */

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeStored(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    notify();
    return true;
  } catch {
    return false;
  }
}

export function removeStored(key: string): boolean {
  try {
    window.localStorage.removeItem(key);
    notify();
    return true;
  } catch {
    return false;
  }
}
