import { EventEmitter } from "events";

export interface CmsUpdateEvent {
  siteId: "finedge";
  version: number;
  updatedAt: string;
}

const globalForEvents = globalThis as unknown as {
  __finedgeCmsEmitter?: EventEmitter;
};

const emitter = globalForEvents.__finedgeCmsEmitter ?? new EventEmitter();
emitter.setMaxListeners(100);
globalForEvents.__finedgeCmsEmitter = emitter;

export function emitCmsUpdate(event: CmsUpdateEvent): void {
  emitter.emit("cms:update", event);
}

export function subscribeCmsUpdates(
  listener: (event: CmsUpdateEvent) => void
): () => void {
  emitter.on("cms:update", listener);
  return () => {
    emitter.off("cms:update", listener);
  };
}
