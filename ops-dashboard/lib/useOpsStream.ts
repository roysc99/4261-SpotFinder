"use client";

import { useEffect, useRef, useState } from "react";
import type { OpsEvent } from "./types";

export type StreamStatus = "connecting" | "live" | "reconnecting";

const TYPES: OpsEvent["type"][] = ["hello", "request", "report", "prompt", "flags"];

/** Subscribe to the backend's live event stream (via this dashboard's proxy). */
export function useOpsStream(onEvent: (event: OpsEvent) => void) {
  const [status, setStatus] = useState<StreamStatus>("connecting");
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;

    const connect = () => {
      source = new EventSource("/api/ops/stream");
      source.onopen = () => setStatus("live");
      source.onerror = () => {
        setStatus("reconnecting");
        // EventSource gives up on non-200 responses (e.g. Render cold start); reopen ourselves.
        if (source?.readyState === EventSource.CLOSED && !closed) {
          retry = setTimeout(connect, 5000);
        }
      };
      for (const type of TYPES) {
        source.addEventListener(type, (message) => {
          try {
            handler.current(JSON.parse((message as MessageEvent).data) as OpsEvent);
          } catch {
            // A malformed event should not break the stream.
          }
        });
      }
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      source?.close();
    };
  }, []);

  return status;
}
