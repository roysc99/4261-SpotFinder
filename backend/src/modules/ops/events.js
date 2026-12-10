import { EventEmitter } from "node:events";
import { createHash } from "node:crypto";

export const opsEvents = new EventEmitter();
opsEvents.setMaxListeners(200);

export function anonymize(uid) {
  if (!uid) return null;
  return createHash("sha256").update(`spotfinder-ops:${uid}`).digest("hex").slice(0, 8);
}

export function emitOpsEvent(type, payload) {
  try {
    opsEvents.emit("event", { type, at: new Date().toISOString(), ...payload });
  } catch (error) {
    console.warn("Could not publish ops event.", error);
  }
}
