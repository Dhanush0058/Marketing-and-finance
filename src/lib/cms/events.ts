export interface SyncEventPayload {
  type: "content_updated" | "draft_saved" | "rollback" | "connected";
  siteId: string;
  version: number;
  updatedAt: string;
}

type Listener = (event: SyncEventPayload) => void;

const globalForEvents = globalThis as unknown as {
  __growthxListeners?: Set<Listener>;
};

function getListeners(): Set<Listener> {
  if (!globalForEvents.__growthxListeners) {
    globalForEvents.__growthxListeners = new Set<Listener>();
  }
  return globalForEvents.__growthxListeners;
}

export function subscribeSyncEvents(listener: Listener): () => void {
  const listeners = getListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function broadcastSyncEvent(event: SyncEventPayload): void {
  for (const listener of getListeners()) {
    try {
      listener(event);
    } catch {
      // Ignore closed listener streams
    }
  }
}
