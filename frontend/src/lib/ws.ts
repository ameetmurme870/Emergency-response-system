import { getWsBase } from './api';

export function connectWebSocket(
  path: string,
  onMessage: (data: Record<string, unknown>) => void
): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let retryTimer: number | undefined;

  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket(`${getWsBase()}${path}`);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          onMessage(parsed);
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 3000);
        }
      };
    } catch {
      if (!closed) {
        retryTimer = window.setTimeout(connect, 3000);
      }
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    if (ws) ws.close();
  };
}
