/**
 * Order references kept in this browser so a buyer can return to a purchase.
 * Holds order ids and access keys only — never report inputs.
 */

export type SavedOrder = { orderId: string; accessKey: string; productId?: string };

const ORDERS_KEY = "salaryexit.orders.v1";
/** Also written by the recovery script on the order page. */
export const CURRENT_KEY = "salaryexit.current-order.v1";
const CHECKOUT_KEY = "salaryexit.checkout.v1.";
const CHANGED = "salaryexit:orders";

// Private windows can refuse storage; the current page view still works.
const memory = new Map<string, string>();

function read(area: "local" | "session", key: string): string {
  try {
    const store = area === "local" ? window.localStorage : window.sessionStorage;
    return store.getItem(key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

function write(area: "local" | "session", key: string, value: string): void {
  memory.set(key, value);
  try {
    (area === "local" ? window.localStorage : window.sessionStorage).setItem(key, value);
  } catch {
    // Kept in memory only.
  }
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const isSaved = (value: unknown): value is SavedOrder =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as SavedOrder).orderId === "string" &&
  typeof (value as SavedOrder).accessKey === "string";

export function subscribeToOrders(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** A string, so it is stable between renders for useSyncExternalStore. */
export const ordersSnapshot = () => JSON.stringify([read("session", CURRENT_KEY), read("local", ORDERS_KEY)]);

export function parseOrders(snapshot: string): { current: SavedOrder | null; saved: SavedOrder[] } {
  const [currentRaw, savedRaw] = (parse(snapshot) as [string, string] | null) ?? ["", ""];
  const list = parse(savedRaw);
  const saved = Array.isArray(list) ? list.filter(isSaved) : [];
  const current = parse(currentRaw);
  return { current: isSaved(current) ? current : (saved[0] ?? null), saved };
}

export function rememberOrder(order: SavedOrder): void {
  const { saved } = parseOrders(ordersSnapshot());
  const previous = saved.find((o) => o.orderId === order.orderId);
  const merged = { ...previous, ...order };
  write("local", ORDERS_KEY, JSON.stringify([merged, ...saved.filter((o) => o.orderId !== order.orderId)].slice(0, 10)));
  write("session", CURRENT_KEY, JSON.stringify(merged));
  window.dispatchEvent(new Event(CHANGED));
}

export function announceOrdersChanged(): void {
  window.dispatchEvent(new Event(CHANGED));
}

const newKey = () => `${crypto.randomUUID()}-${crypto.randomUUID().slice(0, 8)}`;

/** One key per product until its order is finished, so repeat clicks reuse the order. */
export function checkoutKey(productId: string, { renew = false } = {}): string {
  const existing = read("local", CHECKOUT_KEY + productId);
  if (existing && !renew) return existing;
  const key = newKey();
  write("local", CHECKOUT_KEY + productId, key);
  return key;
}

/** The fragment is never sent to a server. */
export const recoveryLink = (origin: string, path: string, order: SavedOrder) =>
  `${origin}${path}#o=${order.orderId}&k=${order.accessKey}`;
